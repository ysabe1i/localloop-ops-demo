import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { daysUntil, fmtDate, fmtRange, peso, todayStr } from '../lib/format';
import { Empty, Pill, statusTone } from '../components/ui';

export default function Dashboard() {
  const { rows, patch } = useStore();
  const nav = useNavigate();
  const today = todayStr();

  const upcoming = rows.events
    .filter((e) => e.status !== 'Done' && e.status !== 'Cancelled' && (!e.end_date || e.end_date >= today))
    .sort((a, b) => (a.start_date || '9999').localeCompare(b.start_date || '9999'));
  const upcomingIds = new Set(upcoming.map((e) => e.id));

  const ems = rows.event_merchants.filter((m) => upcomingIds.has(m.event_id) && m.status === 'Confirmed');
  const unpaid = ems.filter((m) => !m.paid);
  const unpaidTotal = unpaid.reduce((s, m) => s + (Number(m.fee) || 0), 0);

  const openTasks = rows.tasks
    .filter((t) => !t.done && upcomingIds.has(t.event_id))
    .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'))
    .slice(0, 8);
  const eventName = (id: string) => rows.events.find((e) => e.id === id)?.name || '';

  const merchantCount = (eid: string) => rows.event_merchants.filter((m) => m.event_id === eid && m.status === 'Confirmed').length;

  return (
    <div className="page">
      <div className="page-h">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">What's coming up and what needs attention.</p>
        </div>
        <button className="btn primary" onClick={() => nav('/events?new=1')}>
          + New event
        </button>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="stat-n">{upcoming.length}</div>
          <div className="stat-l">Upcoming events</div>
        </div>
        <div className="stat">
          <div className="stat-n">{rows.merchants.length}</div>
          <div className="stat-l">Merchants in the database</div>
        </div>
        <div className="stat">
          <div className="stat-n">{unpaid.length}</div>
          <div className="stat-l">Unpaid table fees{unpaid.length ? ` (${peso(unpaidTotal)})` : ''}</div>
        </div>
        <div className="stat">
          <div className="stat-n">{rows.tasks.filter((t) => !t.done && upcomingIds.has(t.event_id)).length}</div>
          <div className="stat-l">Open tasks</div>
        </div>
      </div>

      <div className="two">
        <section className="card">
          <h2>Upcoming events</h2>
          {upcoming.length === 0 ? (
            <Empty title="Nothing scheduled">Create an event to start tracking merchants, fees and tasks.</Empty>
          ) : (
            <ul className="list">
              {upcoming.map((e) => {
                const d = daysUntil(e.start_date);
                return (
                  <li key={e.id}>
                    <Link to={`/events/${e.id}`} className="list-main">
                      <strong>{e.name || 'Untitled event'}</strong>
                      <span className="muted small">
                        {fmtRange(e.start_date, e.end_date)} · {merchantCount(e.id)} confirmed merchants
                        {d !== null && d >= 0 ? ` · in ${d} day${d === 1 ? '' : 's'}` : ''}
                      </span>
                    </Link>
                    <Pill tone={statusTone(e.status)}>{e.status}</Pill>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card">
          <h2>Next tasks</h2>
          {openTasks.length === 0 ? (
            <Empty title="All caught up">Open tasks from your events show up here.</Empty>
          ) : (
            <ul className="list">
              {openTasks.map((t) => {
                const late = t.due_date && t.due_date < today;
                return (
                  <li key={t.id}>
                    <label className="check">
                      <input type="checkbox" checked={t.done} onChange={() => patch('tasks', t.id, { done: true })} />
                      <span>
                        {t.title}
                        <span className="muted small block">
                          {eventName(t.event_id)}
                          {t.due_date ? ` · due ${fmtDate(t.due_date)}` : ''}
                        </span>
                      </span>
                    </label>
                    {late && <Pill tone="red">Overdue</Pill>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
