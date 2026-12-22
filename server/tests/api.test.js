process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';

const { describe, it, before, after, afterEach, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../src/app');
const Task = require('../src/models/Task');
const User = require('../src/models/User');

// Tests need a running MongoDB (e.g. `docker run -d -p 27017:27017 mongo:7`).
// A separate database is used and dropped afterwards, so dev data is never touched.
const TEST_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/taskflow_test';
let app;

// Asserts that every key in `subset` matches the same key in `actual`
const match = (actual, subset) => {
  for (const [k, v] of Object.entries(subset)) assert.deepEqual(actual[k], v, `field "${k}"`);
};
const status = (res, code) => assert.equal(res.status, code, JSON.stringify(res.body));

before(async () => {
  await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 5000 });
  await User.init();
  app = createApp();
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

afterEach(async () => {
  await Promise.all([Task.deleteMany({}), User.deleteMany({})]);
});

const register = async (email = 'a@test.com') => {
  const res = await request(app).post('/api/auth/register').send({ name: 'Alice', email, password: 'secret123' });
  return res.body.token;
};
const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe('auth', () => {
  it('registers, hashes the password, and never returns it', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'A@Test.com', password: 'secret123' });
    status(res, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'a@test.com');
    assert.equal(res.body.user.password, undefined);
    const stored = await User.findOne({ email: 'a@test.com' }).select('+password');
    assert.notEqual(stored.password, 'secret123');
  });

  it('rejects duplicate email with 409', async () => {
    await register();
    const res = await request(app).post('/api/auth/register').send({ name: 'B', email: 'a@test.com', password: 'secret123' });
    status(res, 409);
  });

  it('rejects invalid registration input with 400 and field details', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: '', email: 'nope', password: '123' });
    status(res, 400);
    assert.deepEqual(res.body.details.map((d) => d.field).sort(), ['email', 'name', 'password']);
  });

  it('logs in with correct credentials and rejects wrong ones identically', async () => {
    await register();
    const ok = await request(app).post('/api/auth/login').send({ email: 'a@test.com', password: 'secret123' });
    status(ok, 200);
    const badPw = await request(app).post('/api/auth/login').send({ email: 'a@test.com', password: 'wrong-pass' });
    const badUser = await request(app).post('/api/auth/login').send({ email: 'x@test.com', password: 'secret123' });
    status(badPw, 401);
    status(badUser, 401);
    assert.equal(badPw.body.message, badUser.body.message);
  });

  it('protects /me', async () => {
    status(await request(app).get('/api/auth/me'), 401);
    status(await request(app).get('/api/auth/me').set(auth('garbage')), 401);
    const token = await register();
    const res = await request(app).get('/api/auth/me').set(auth(token));
    status(res, 200);
    assert.equal(res.body.user.name, 'Alice');
  });
});

describe('tasks', () => {
  it('requires authentication', async () => {
    status(await request(app).get('/api/tasks'), 401);
  });

  it('creates a task with defaults and persists it in MongoDB', async () => {
    const token = await register();
    const res = await request(app).post('/api/tasks').set(auth(token)).send({ title: '  Write tests ' });
    status(res, 201);
    match(res.body.task, { title: 'Write tests', status: 'todo', priority: 'medium' });
    assert.equal(await Task.countDocuments(), 1);
  });

  it('validates task input', async () => {
    const token = await register();
    const res = await request(app)
      .post('/api/tasks')
      .set(auth(token))
      .send({ title: '', status: 'bogus', dueDate: 'not-a-date' });
    status(res, 400);
    assert.ok(res.body.details.length >= 3);
    assert.equal(await Task.countDocuments(), 0);
  });

  it('updates (partial) and rejects empty or invalid updates', async () => {
    const token = await register();
    const { body } = await request(app).post('/api/tasks').set(auth(token)).send({ title: 'T' });
    const id = body.task.id;
    const ok = await request(app).patch(`/api/tasks/${id}`).set(auth(token)).send({ status: 'done' });
    status(ok, 200);
    match(ok.body.task, { title: 'T', status: 'done' });
    status(await request(app).patch(`/api/tasks/${id}`).set(auth(token)).send({}), 400);
    status(await request(app).patch(`/api/tasks/${id}`).set(auth(token)).send({ priority: 'urgent' }), 400);
  });

  it('clears an existing dueDate with null via PATCH and updates overdue stats', async () => {
    const token = await register();
    const { body } = await request(app).post('/api/tasks').set(auth(token)).send({ title: 'Overdue', dueDate: '2020-01-01' });
    const before = await request(app).get('/api/tasks/stats').set(auth(token));
    assert.equal(before.body.overdue, 1);

    const cleared = await request(app).patch(`/api/tasks/${body.task.id}`).set(auth(token)).send({ dueDate: null });
    status(cleared, 200);
    assert.equal(cleared.body.task.dueDate, null);

    const after = await request(app).get('/api/tasks/stats').set(auth(token));
    assert.equal(after.body.overdue, 0);
  });

  it('deletes a task', async () => {
    const token = await register();
    const { body } = await request(app).post('/api/tasks').set(auth(token)).send({ title: 'T' });
    status(await request(app).delete(`/api/tasks/${body.task.id}`).set(auth(token)), 204);
    assert.equal(await Task.countDocuments(), 0);
    status(await request(app).delete(`/api/tasks/${body.task.id}`).set(auth(token)), 404);
  });

  it('returns 400 for a malformed id and 404 for an unknown one', async () => {
    const token = await register();
    status(await request(app).get('/api/tasks/123').set(auth(token)), 400);
    const unknown = new mongoose.Types.ObjectId();
    status(await request(app).get(`/api/tasks/${unknown}`).set(auth(token)), 404);
  });

  it("isolates users: cannot read, edit or delete another user's task", async () => {
    const alice = await register('a@test.com');
    const bob = await register('b@test.com');
    const { body } = await request(app).post('/api/tasks').set(auth(alice)).send({ title: 'Private' });
    const id = body.task.id;
    status(await request(app).get(`/api/tasks/${id}`).set(auth(bob)), 404);
    status(await request(app).patch(`/api/tasks/${id}`).set(auth(bob)).send({ title: 'x' }), 404);
    status(await request(app).delete(`/api/tasks/${id}`).set(auth(bob)), 404);
    const list = await request(app).get('/api/tasks').set(auth(bob));
    assert.equal(list.body.total, 0);
  });

  describe('listing', () => {
    let token;
    beforeEach(async () => {
      token = await register();
      const mk = (t) => request(app).post('/api/tasks').set(auth(token)).send(t);
      await mk({ title: 'Buy milk', priority: 'low' });
      await mk({ title: 'Fix login bug', priority: 'high', status: 'in-progress' });
      await mk({ title: 'Deploy app', priority: 'medium', status: 'done', description: 'to prod (v1.0)' });
    });

    it('filters by status and priority', async () => {
      const a = await request(app).get('/api/tasks?status=done').set(auth(token));
      assert.deepEqual(a.body.tasks.map((t) => t.title), ['Deploy app']);
      const b = await request(app).get('/api/tasks?priority=high').set(auth(token));
      assert.deepEqual(b.body.tasks.map((t) => t.title), ['Fix login bug']);
    });

    it('searches title/description case-insensitively and treats regex chars literally', async () => {
      const a = await request(app).get('/api/tasks?search=LOGIN').set(auth(token));
      assert.equal(a.body.total, 1);
      const b = await request(app).get('/api/tasks?search=(v1.0)').set(auth(token));
      assert.equal(b.body.total, 1);
      const c = await request(app).get('/api/tasks?search=.*').set(auth(token));
      assert.equal(c.body.total, 0);
    });

    it('paginates', async () => {
      const res = await request(app).get('/api/tasks?limit=2&page=2').set(auth(token));
      match(res.body, { total: 3, pages: 2, page: 2 });
      assert.equal(res.body.tasks.length, 1);
    });

    it('returns empty tasks when page is beyond the last page', async () => {
      const res = await request(app).get('/api/tasks?limit=2&page=99').set(auth(token));
      status(res, 200);
      match(res.body, { total: 3, pages: 2, page: 99 });
      assert.equal(res.body.tasks.length, 0);
    });

    it('sorts by priority (high first)', async () => {
      const res = await request(app).get('/api/tasks?sort=priority').set(auth(token));
      assert.deepEqual(res.body.tasks.map((t) => t.priority), ['high', 'medium', 'low']);
      assert.ok(res.body.tasks[0].id);
    });

    it('rejects invalid query params', async () => {
      status(await request(app).get('/api/tasks?status=nope').set(auth(token)), 400);
      status(await request(app).get('/api/tasks?limit=1000').set(auth(token)), 400);
    });

    it('reports stats including overdue', async () => {
      await request(app).post('/api/tasks').set(auth(token)).send({ title: 'Late', dueDate: '2020-01-01' });
      const res = await request(app).get('/api/tasks/stats').set(auth(token));
      assert.deepEqual(res.body, { total: 4, byStatus: { todo: 2, 'in-progress': 1, done: 1 }, overdue: 1 });
    });
  });
});

describe('misc', () => {
  it('returns JSON 404 for unknown routes and 400 for malformed JSON', async () => {
    const nf = await request(app).get('/api/nope');
    status(nf, 404);
    assert.match(nf.body.message, /not found/i);
    const bad = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    status(bad, 400);
  });
});
