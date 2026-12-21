import { useState } from 'react';

const EMPTY = { title: '', description: '', status: 'todo', priority: 'medium', dueDate: '' };

const toForm = (task) =>
  task
    ? { ...EMPTY, ...task, description: task.description || '', dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '' }
    : EMPTY;

export default function TaskForm({ task, onSave, onCancel }) {
  const [form, setForm] = useState(toForm(task));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { title, description, status, priority, dueDate } = form;
      await onSave({ title, description, status, priority, dueDate: dueDate || null });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="modal" onClick={onCancel}>
      <form className="card" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{task ? 'Edit task' : 'New task'}</h2>
        {error && <div className="alert" role="alert">{error}</div>}
        <label>Title<input name="title" value={form.title} onChange={onChange} maxLength={120} required autoFocus /></label>
        <label>Description<textarea name="description" value={form.description} onChange={onChange} rows={3} maxLength={1000} /></label>
        <div className="row">
          <label>Status
            <select name="status" value={form.status} onChange={onChange}>
              <option value="todo">To do</option>
              <option value="in-progress">In progress</option>
              <option value="done">Done</option>
            </select>
          </label>
          <label>Priority
            <select name="priority" value={form.priority} onChange={onChange}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
          <label>Due date<input type="date" name="dueDate" value={form.dueDate} onChange={onChange} /></label>
        </div>
        <div className="row end">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  );
}
