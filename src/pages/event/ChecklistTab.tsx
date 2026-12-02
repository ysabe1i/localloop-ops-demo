import { useState } from 'react';
import { useStore } from '../../lib/store';
import { addDays, fmtDate, todayStr } from '../../lib/format';
import { ConfirmButton, EditText, Empty } from '../../components/ui';
import type { Row } from '../../lib/db';

const TIMELINE: [number, string][] = [
  [-60, 'Book the venue and confirm its terms'],
  [-45, 'Invite merchants'],
  [-30, 'Confirm the merchant lineup and collect table fees'],
  [-21, 'Finalize the floor plan'],
  [-14, 'Release the poster and merchant lineup graphic'],
  [-7, 'Send load-in details and terms to merchants'],
  [-2, 'Prepare the table guide'],
  [-1, 'Post "see you tomorrow" with the table guide'],
  [0, 'Event day: setup and merchant check-in'],
  [2, 'Post a thank-you and message merchants'],
  [7, 'Final budget wrap-up'],
];

export default function ChecklistTab({ event }: { event: Row }) {
  const { rows, add, patch, del } = useStore();
  const [title, setTitle] = useState('');
  const tasks = rows.tasks
    .filter((t) => t.event_id === event.id)
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.due_date || '9999').localeCompare(b.due_date || '9999'));
  const today = todayStr();

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await add('tasks', { event_id: event.id, title: title.trim(), due_date: null, done: false });
    setTitle('');
  };

  const addTimeline = async () => {
    if (!event.start_date) return;
    for (const [off, t] of TIMELINE)
      if (!tasks.some((x) => x.title === t)) await add('tasks', { event_id: event.id, title: t, due_date: addDays(event.start_date, off), done: false });
  };

  return (
    <div>
      <div className="toolbar">
        <form onSubmit={addTask} className="inline-form">
          <input placeholder="Add a task and press Enter…" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button className="btn primary">Add</button>
        </form>
        <span className="spacer" />
        <button className="btn" disabled={!event.start_date} onClick={addTimeline} title={event.start_date ? '' : 'Set the event start date first'}>
          Add the standard timeline
        </button>
      </div>

      {tasks.length === 0 ? (
        <Empty title="No tasks yet">Add your own, or use "Add the standard timeline" to create dated tasks from the event start date (60 days before to 7 days after).</Empty>
      ) : (
        <ul className="tasks">
          {tasks.map((t) => (
            <li key={t.id} className={t.done ? 'done' : ''}>
              <input type="checkbox" checked={t.done} aria-label="Done" onChange={(e) => patch('tasks', t.id, { done: e.target.checked })} />
              <EditText className="task-title" value={t.title} onCommit={(v) => patch('tasks', t.id, { title: v })} />
              <input type="date" className="task-date" value={t.due_date || ''} onChange={(e) => patch('tasks', t.id, { due_date: e.target.value || null })} />
              {!t.done && t.due_date && t.due_date < today && <span className="pill red">Overdue {fmtDate(t.due_date)}</span>}
              <ConfirmButton className="small" label="✕" confirmLabel="Sure?" onConfirm={() => del('tasks', t.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
