# TaskFlow – MERN Task Manager

A full-stack task manager where each user signs up, logs in and manages a private list of tasks (create, edit, delete, filter, search, sort, paginate) with a live statistics bar and overdue tracking.

**Problem it solves:** a lightweight personal task board with real authentication and per-user data isolation, built to demonstrate a clean full-stack architecture.

## Features

- Register / login with JWT authentication (passwords hashed with bcrypt)
- Task CRUD with title, description, status (`todo`, `in-progress`, `done`), priority and due date
- One-click status advance, edit modal, delete with confirmation
- Search (title/description), filter by status and priority, sort (newest, oldest, due date, priority), pagination
- Dashboard statistics (total, per status, overdue) via a MongoDB aggregation
- Server-side validation (zod) and client-side error display
- Users can only access their own tasks (ownership enforced in every query)

## Tech stack

MongoDB + Mongoose · Express 5 · React 19 (Vite) + React Router + Axios · Node.js 20
Security/tooling: bcryptjs, jsonwebtoken, helmet, cors, express-rate-limit, zod, Node test runner + Supertest, Vitest + Testing Library

## Architecture

```
client (React, Vite, :5173)  --/api proxy-->  server (Express, :5000)  -->  MongoDB
```

```
server/src
  app.js            Express app factory (middleware + routes) – testable without a DB connection
  server.js         Entry point: env check, Mongo connection, listen
  models/           User, Task (Mongoose schemas, indexes)
  controllers/      Request handlers + zod schemas
  routes/           Route definitions
  middleware/       auth (JWT), validate (zod), error (central JSON errors)
  utils/ApiError.js Error class + asyncHandler
server/tests        API integration tests (real MongoDB in memory)
client/src
  api/              Axios instance, token storage, error helper
  context/          AuthContext (session restore, login, register, logout)
  pages/            AuthPage, Dashboard
  components/       TaskForm, TaskItem
```

### API

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account, returns `{token, user}` |
| POST | `/api/auth/login` | Login, returns `{token, user}` |
| GET | `/api/auth/me` | Current user (auth) |
| GET | `/api/tasks?status&priority&search&sort&page&limit` | List own tasks (auth) |
| GET | `/api/tasks/stats` | Counts per status + overdue (auth) |
| POST | `/api/tasks` | Create task (auth) |
| GET/PATCH/DELETE | `/api/tasks/:id` | Read / partial update / delete (auth) |

Errors are always JSON: `{ "message": "...", "details": [{ "field", "message" }] }` with codes 400/401/404/409/500.

## Setup

Prerequisites: Node 20+, and MongoDB (local, Atlas, or Docker: `docker run -d -p 27017:27017 --name mongo mongo:7`).

```bash
git clone <your-repo-url> && cd <repo>

# backend
cd server
cp .env.example .env        # then set JWT_SECRET to a long random string
npm install

# frontend
cd ../client
npm install
```

## Run

```bash
# terminal 1
cd server && npm run dev     # http://localhost:5000

# terminal 2
cd client && npm run dev     # http://localhost:5173
```

## Tests

```bash
cd server && npm test        # 21 API integration tests; needs MongoDB running on localhost:27017
                             # (uses a separate `taskflow_test` database and drops it afterwards;
                             #  override with TEST_MONGO_URI)
cd client && npm test        # component tests
```

## Known limitations

- JWT is stored in `localStorage` (simple, but exposed to XSS); an httpOnly cookie would be safer.
- No password reset / email verification.
- Search uses a case-insensitive regex (fine for small data; a text index would scale better).
- No refresh tokens: sessions end when the 7-day token expires.
- Tests do not cover the browser end to end (no Cypress/Playwright).

## Screenshots

| Login | Dashboard |
|---|---|
| ![Login](docs/login.png) | ![Dashboard](docs/dashboard.png) |

| Filtering by priority | New task form |
|---|---|
| ![Filtered](docs/filtered.png) | ![Task form](docs/task-form.png) |

## AI development experience – Code0

Used the **Code0 VS Code Extension (`frigga.code0` v2.3.7)** inside VS Code during review, testing, and verification of the TaskFlow codebase:

### 1. Understanding Express 5 query vs. body validation (`server/src/middleware/validate.js`)
- **What I asked Code0:** *"Explain how `validate` handles query params vs body in Express 5 and why `req.validatedQuery` is used."*
- **How it helped:** Code0 traced `validate.js` and its call sites in `routes/tasks.js` and `routes/auth.js`, explaining that in Express 5 `req.query` is a getter (not a writable property like in Express 4), so `validate(..., 'query')` stores Zod-parsed/coerced values in `req.validatedQuery` while body validation overwrites `req.body` directly.
- **What I verified myself:** Checked `server/src/middleware/validate.js` and `server/src/controllers/tasks.js` (`listTasks` reading `req.validatedQuery` for coerced `page`/`limit`), and confirmed query validation rejects invalid params (`400`) in the test suite.
- **Outcome:** Confirmed the validation middleware pattern and documented the Express 5 `req.query` behaviour accurately in `docs/UNDERSTANDING.md`.

### 2. Security & user-isolation review (`server/src/controllers/tasks.js`)
- **What I asked Code0:** *"Review `server/src/controllers/tasks.js` for user isolation and search regex escaping—are there any edge cases?"*
- **How it helped:** Code0 audited `listTasks`, `getOwnedTask`, `createTask`, `updateTask`, and `stats`, confirming every query scopes by `user: req.user._id`, `escapeRegex` escapes JS regex metacharacters to prevent regex/ReDoS injection, and `querySchema` blocks NoSQL operator injection (e.g., `?status[$ne]=done`). It also flagged two minor non-security edge cases (`page` having no upper bound and ASCII-only `/i` case folding).
- **What I verified myself:** Checked `protect` in `server/src/middleware/auth.js` and ran the isolation and regex-literal search tests in `server/tests/api.test.js`.
- **Outcome:** Verified there are no cross-user data leaks or regex injection vulnerabilities in task queries.

### 3. Identifying missing API edge-case tests (`server/tests/api.test.js`)
- **What I asked Code0:** *"Look at `server/tests/api.test.js` and suggest 2 edge-case API tests we're missing for `/api/tasks`."*
- **How it helped:** Code0 identified two untested paths: requesting a `page` far beyond `pages` (`?page=99`) and clearing an existing `dueDate` via `PATCH` (`dueDate: null`) and checking that `/api/tasks/stats` drops the overdue count afterward.
- **What I verified myself:** Added both integration tests to `server/tests/api.test.js` and ran the full backend test suite with Node 20 against MongoDB.
- **Outcome:** Expanded backend test coverage from 19 to 21 passing integration tests.

### 4. Reviewing frontend search debouncing & pagination state (`client/src/pages/Dashboard.jsx`)
- **What I asked Code0:** *"Check `client/src/pages/Dashboard.jsx` to see how search debouncing and pagination reset work when filters change or the last item on a page is deleted."*
- **How it helped:** Code0 walked through the 300 ms `search` `useEffect` (functional `setFilters` update with equality guard and `page: 1` reset), `setFilter` resetting `page: 1`, and `remove` stepping back one page when `data.tasks.length === 1 && filters.page > 1`. It also noted the minor UX edge case that deleting the last item on a middle page steps back one page rather than recomputing from total.
- **What I verified myself:** Inspected `client/src/pages/Dashboard.jsx` and ran the Vitest component suite (`npm test`) to confirm frontend tests pass.
- **Outcome:** Verified pagination and debounced search state transitions work without stale page numbers or extra API calls.
