import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import TaskItem, { isOverdue } from './TaskItem';

const base = { id: '1', title: 'Write report', description: 'Q4', status: 'todo', priority: 'high', dueDate: null };

describe('TaskItem', () => {
  it('renders title, priority and status', () => {
    render(<TaskItem task={base} onEdit={() => {}} onDelete={() => {}} onStatus={() => {}} />);
    expect(screen.getByText('Write report')).toBeInTheDocument();
    expect(screen.getByText('high')).toBeInTheDocument();
    expect(screen.getByText('To do')).toBeInTheDocument();
  });

  it('advances status todo -> in-progress when the arrow button is clicked', () => {
    const onStatus = vi.fn();
    render(<TaskItem task={base} onEdit={() => {}} onDelete={() => {}} onStatus={onStatus} />);
    fireEvent.click(screen.getByTitle('Advance status'));
    expect(onStatus).toHaveBeenCalledWith(base, 'in-progress');
  });

  it('flags overdue only for unfinished tasks with a past due date', () => {
    expect(isOverdue({ ...base, dueDate: '2020-01-01' })).toBe(true);
    expect(isOverdue({ ...base, dueDate: '2020-01-01', status: 'done' })).toBe(false);
    expect(isOverdue({ ...base, dueDate: '2999-01-01' })).toBe(false);
  });
});
