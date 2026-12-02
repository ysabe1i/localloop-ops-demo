import { useStore } from '../../lib/store';
import { daysUntil, fmtRange, peso } from '../../lib/format';
import { EditText } from '../../components/ui';
import type { Row } from '../../lib/db';

export default function Overview({ event, go }: { event: Row; go: (tab: string) => void }) {
  const { rows, patch } = useStore();
  const ems = rows.event_merchants.filter((m) => m.event_id === event.id);
  const confirmed = ems.filter((m) => m.status === 'Confirmed');
  const invited = ems.filter((m) => m.status === 'Invited');
  const declined = ems.filter((m) => m.status === 'Declined');
  const expected = confirmed.reduce((s, m) => s + (Number(m.fee) || 0), 0);
  const collected = confirmed.filter((m) => m.paid).reduce((s, m) => s + (Number(m.fee) || 0), 0);
  const items = rows.budget_items.filter((b) => b.event_id === event.id);
  const income = collected + items.filter((b) => b.kind === 'income').reduce((s, b) => s + (Number(b.amount) || 0), 0);
  const expense = items.filter((b) => b.kind === 'expense').reduce((s, b) => s + (Number(b.amount) || 0), 0);
  const tasks = rows.tasks.filter((t) => t.event_id === event.id);
  const doneTasks = tasks.filter((t) => t.done).length;
  const tables = rows.floor_tables.filter((t) => t.event_id === event.id);
  const venue = rows.venues.find((v) => v.id === event.venue_id);
  const agSigned = confirmed.filter((m) => rows.agreements.some((a) => a.event_merchant_id === m.id && a.status === 'Signed')).length;
  const d = daysUntil(event.start_date);

  return (
    <div>
      <div className="stats">
        <button className="stat click" onClick={() => go('merchants')}>
          <div className="stat-n">{confirmed.length}</div>
          <div className="stat-l">Confirmed merchants · {invited.length} invited · {declined.length} declined</div>
        </button>
        <button className="stat click" onClick={() => go('merchants')}>
          <div className="stat-n">{peso(collected)}</div>
          <div className="stat-l">Table fees collected of {peso(expected)}</div>
        </button>
        <button className="stat click" onClick={() => go('budget')}>
          <div className="stat-n">{peso(income - expense)}</div>
          <div className="stat-l">Profit so far ({peso(income)} in, {peso(expense)} out)</div>
        </button>
        <button className="stat click" onClick={() => go('merchants')}>
          <div className="stat-n">
            {agSigned}/{confirmed.length}
          </div>
          <div className="stat-l">Confirmed merchants who signed</div>
        </button>
        <button className="stat click" onClick={() => go('checklist')}>
          <div className="stat-n">
            {doneTasks}/{tasks.length}
          </div>
          <div className="stat-l">Tasks done</div>
        </button>
      </div>

      <div className="two">
        <section className="card">
          <h2>Summary</h2>
          <div className="kv"><b>When</b> {fmtRange(event.start_date, event.end_date)}{d !== null && d >= 0 ? ` (in ${d} day${d === 1 ? '' : 's'})` : ''}</div>
          <div className="kv"><b>Venue</b> {venue?.name || <span className="muted">Not set</span>}{venue?.location ? ` · ${venue.location}` : ''}</div>
          <div className="kv"><b>Floor plan</b> {tables.length} tables, {tables.filter((t) => t.event_merchant_id).length} assigned</div>
          {venue?.conditions && (
            <div className="kv">
              <b>Venue conditions</b> {venue.conditions}
            </div>
          )}
        </section>
        <section className="card">
          <h2>Notes</h2>
          <EditText multiline rows={7} value={event.notes} onCommit={(v) => patch('events', event.id, { notes: v })} placeholder="Anything worth remembering about this event…" />
        </section>
      </div>
    </div>
  );
}
