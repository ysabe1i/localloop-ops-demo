import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import { EVENT_STATUSES } from '../lib/format';
import { ConfirmButton, EditText } from '../components/ui';
import Overview from './event/Overview';
import MerchantsTab from './event/MerchantsTab';
import FloorTab from './event/FloorTab';
import BudgetTab from './event/BudgetTab';
import ChecklistTab from './event/ChecklistTab';
import TermsTab from './event/TermsTab';

const TABS = [
  ['overview', 'Overview'],
  ['merchants', 'Merchants & fees'],
  ['floor', 'Floor plan'],
  ['budget', 'Budget'],
  ['checklist', 'Checklist'],
  ['terms', 'Terms & agreement'],
] as const;

export default function EventDetail() {
  const { id } = useParams();
  const { rows, patch, del } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const event = rows.events.find((e) => e.id === id);
  const tab = params.get('tab') || 'overview';

  if (!event)
    return (
      <div className="page">
        <h1>Event not found</h1>
        <Link to="/events">Back to events</Link>
      </div>
    );

  const set = (p: Record<string, any>) => patch('events', event.id, p);

  return (
    <div className="page">
      <div className="crumbs no-print">
        <Link to="/events">Events</Link> / <span>{event.name || 'Untitled'}</span>
      </div>
      <div className="event-h">
        <EditText className="title-input" value={event.name} onCommit={(v) => set({ name: v })} placeholder="Untitled event" />
        <div className="props no-print">
          <label>
            <span>Status</span>
            <select value={event.status} onChange={(e) => set({ status: e.target.value })}>
              {EVENT_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Starts</span>
            <input type="date" value={event.start_date || ''} onChange={(e) => set({ start_date: e.target.value || null, end_date: event.end_date && event.end_date >= e.target.value ? event.end_date : e.target.value || null })} />
          </label>
          <label>
            <span>Ends</span>
            <input type="date" value={event.end_date || ''} min={event.start_date || undefined} onChange={(e) => set({ end_date: e.target.value || null })} />
          </label>
          <label>
            <span>Venue</span>
            <select value={event.venue_id || ''} onChange={(e) => set({ venue_id: e.target.value || null })}>
              <option value="">No venue yet</option>
              {rows.venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Table fee (₱)</span>
            <EditText type="number" className="narrow" value={event.table_fee} onCommit={(v) => set({ table_fee: Number(v) || 0 })} />
          </label>
        </div>
      </div>

      <div className="tabs no-print" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setParams({ tab: k }, { replace: true })}>
            {label}
          </button>
        ))}
      </div>

      <div className="tab-body">
        {tab === 'overview' && <Overview event={event} go={(k) => setParams({ tab: k })} />}
        {tab === 'merchants' && <MerchantsTab event={event} />}
        {tab === 'floor' && <FloorTab event={event} />}
        {tab === 'budget' && <BudgetTab event={event} />}
        {tab === 'checklist' && <ChecklistTab event={event} />}
        {tab === 'terms' && <TermsTab event={event} />}
      </div>

      <div className="danger-zone no-print">
        <ConfirmButton
          label="Delete this event"
          confirmLabel="Click again: deletes its merchants list, floor plan, budget and tasks"
          onConfirm={async () => {
            await del('events', event.id);
            nav('/events');
          }}
        />
      </div>
    </div>
  );
}
