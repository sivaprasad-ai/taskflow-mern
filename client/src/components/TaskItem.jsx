const NEXT = { todo: 'in-progress', 'in-progress': 'done', done: 'todo' };
const LABEL = { todo: 'To do', 'in-progress': 'In progress', done: 'Done' };

export const isOverdue = (task) => task.status !== 'done' && task.dueDate && new Date(task.dueDate) < new Date();

export default function TaskItem({ task, onEdit, onDelete, onStatus }) {
  return (
    <li className={`task ${task.status}`}>
      <div className="task-main">
        <h3>{task.title}</h3>
        {task.description && <p className="muted">{task.description}</p>}
        <div className="meta">
          <span className={`pill ${task.priority}`}>{task.priority}</span>
          <span className="pill status">{LABEL[task.status]}</span>
          {task.dueDate && (
            <span className={isOverdue(task) ? 'overdue' : 'muted'}>
              Due {new Date(task.dueDate).toLocaleDateString()}{isOverdue(task) && ' (overdue)'}
            </span>
          )}
        </div>
      </div>
      <div className="actions">
        <button className="btn" onClick={() => onStatus(task, NEXT[task.status])} title="Advance status">
          → {LABEL[NEXT[task.status]]}
        </button>
        <button className="btn" onClick={() => onEdit(task)}>Edit</button>
        <button className="btn danger" onClick={() => onDelete(task)}>Delete</button>
      </div>
    </li>
  );
}
