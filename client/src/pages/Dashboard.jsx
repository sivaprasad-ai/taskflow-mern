import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import TaskForm from '../components/TaskForm';
import TaskItem from '../components/TaskItem';

const DEFAULT_FILTERS = { search: '', status: '', priority: '', sort: '-createdAt', page: 1 };

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [search, setSearch] = useState('');
  const [data, setData] = useState({ tasks: [], pages: 1, total: 0 });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | task

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
      const [list, st] = await Promise.all([api.get('/tasks', { params }), api.get('/tasks/stats')]);
      setData(list.data);
      setStats(st.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  // Debounce the search box so we don't query on every keystroke
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.search === search ? f : { ...f, search, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [search]);

  const setFilter = (key, value) => setFilters({ ...filters, [key]: value, page: 1 });

  const save = async (values) => {
    try {
      if (editing === 'new') await api.post('/tasks', values);
      else await api.patch(`/tasks/${editing.id}`, values);
    } catch (err) {
      throw new Error(errorMessage(err));
    }
    setEditing(null);
    load();
  };

  const changeStatus = async (task, status) => {
    try {
      await api.patch(`/tasks/${task.id}`, { status });
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const remove = async (task) => {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    try {
      await api.delete(`/tasks/${task.id}`);
      // If we deleted the last item on a page, step back one page
      if (data.tasks.length === 1 && filters.page > 1) setFilters({ ...filters, page: filters.page - 1 });
      else load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="container">
      <header className="top">
        <h1>TaskFlow</h1>
        <div>
          <span className="muted">Hi, {user.name} </span>
          <button className="btn" onClick={logout}>Log out</button>
        </div>
      </header>

      {stats && (
        <section className="stats" aria-label="Task statistics">
          <div><b>{stats.total}</b><span>Total</span></div>
          <div><b>{stats.byStatus.todo}</b><span>To do</span></div>
          <div><b>{stats.byStatus['in-progress']}</b><span>In progress</span></div>
          <div><b>{stats.byStatus.done}</b><span>Done</span></div>
          <div className={stats.overdue ? 'warn' : ''}><b>{stats.overdue}</b><span>Overdue</span></div>
        </section>
      )}

      <section className="toolbar">
        <input placeholder="Search tasks…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
        <select value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="todo">To do</option>
          <option value="in-progress">In progress</option>
          <option value="done">Done</option>
        </select>
        <select value={filters.priority} onChange={(e) => setFilter('priority', e.target.value)} aria-label="Filter by priority">
          <option value="">All priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)} aria-label="Sort">
          <option value="-createdAt">Newest</option>
          <option value="createdAt">Oldest</option>
          <option value="dueDate">Due soonest</option>
          <option value="priority">Priority</option>
        </select>
        <button className="btn primary" onClick={() => setEditing('new')}>+ New task</button>
      </section>

      {error && <div className="alert" role="alert">{error}</div>}

      {loading ? (
        <p className="center">Loading…</p>
      ) : data.tasks.length === 0 ? (
        <p className="center muted">No tasks found. Create your first one!</p>
      ) : (
        <ul className="tasks">
          {data.tasks.map((t) => (
            <TaskItem key={t.id} task={t} onEdit={setEditing} onDelete={remove} onStatus={changeStatus} />
          ))}
        </ul>
      )}

      {data.pages > 1 && (
        <nav className="pager">
          <button className="btn" disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Prev</button>
          <span>Page {filters.page} of {data.pages}</span>
          <button className="btn" disabled={filters.page >= data.pages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</button>
        </nav>
      )}

      {editing && <TaskForm task={editing === 'new' ? null : editing} onSave={save} onCancel={() => setEditing(null)} />}
    </div>
  );
}
