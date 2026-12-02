import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import { EVENT_STATUSES, fmtRange, peso } from '../lib/format';
import { Empty, Field, Modal, Pill, statusTone } from '../components/ui';

export default function Events() {
  const { rows, add } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(params.get('new') === '1');
  const [filter, setFilter] = useState('All');
  const [form, setForm] = useState({ name: '', start_date: '', end_date: '', venue_id: '', table_fee: '', status: 'Planning', copy_from: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (params.get('new') === '1') setOpen(true);
  }, [params]);

  const close = () => {
    setOpen(false);
    if (params.get('new')) setParams({});
  };

  const venueName = (id: string) => rows.venues.find((v) => v.id === id)?.name || '';
  const list = rows.events
    .filter((e) => filter === 'All' || e.status === filter)
    .sort((a, b) => (b.start_date || '9999').localeCompare(a.start_date || '9999'));

  const stats = (eid: string) => {
    const ems = rows.event_merchants.filter((m) => m.event_id === eid && m.status === 'Confirmed');
    return {
      n: ems.length,
      expected: ems.reduce((s, m) => s + (Number(m.fee) || 0), 0),
      collected: ems.filter((m) => m.paid).reduce((s, m) => s + (Number(m.fee) || 0), 0),
    };
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      const src = rows.events.find((x) => x.id === form.copy_from);
      const ev = await add('events', {
        name: form.name.trim(),
        start_date: form.start_date || null,
        end_date: form.end_date || form.start_date || null,
        venue_id: form.venue_id || null,
        status: form.status,
        table_fee: Number(form.table_fee) || 0,
        terms: src?.terms || '',
        guidelines: src?.guidelines || '',
        agreement: src?.agreement || '',
        form_fields: src?.form_fields || [],
        notes: '',
      });
      if (src) {
        // carry over the lineup as "Invited" so returning merchants don't need re-adding
        const prev = rows.event_merchants.filter((m) => m.event_id === src.id && m.status !== 'Declined');
        for (const m of prev)
          await add('event_merchants', { event_id: ev.id, merchant_id: m.merchant_id, status: 'Invited', fee: Number(form.table_fee) || 0, paid: false, notes: '' });
      }
      setBusy(false);
      close();
      nav(`/events/${ev.id}`);
    } catch {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="page-h">
        <div>
          <h1>Events</h1>
          <p className="muted">Every market and event, with merchants, fees and progress.</p>
        </div>
        <button className="btn primary" onClick={() => setOpen(true)}>
          + New event
        </button>
      </div>

      <div className="toolbar">
        {['All', ...EVENT_STATUSES].map((s) => (
          <button key={s} className={'chip' + (filter === s ? ' on' : '')} onClick={() => setFilter(s)}>
            {s}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <Empty title="No events yet">Click "New event" to create your first one.</Empty>
      ) : (
        <div className="tablewrap">
          <table className="table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Date</th>
                <th>Venue</th>
                <th>Status</th>
                <th className="num">Merchants</th>
                <th className="num">Table fees collected</th>
              </tr>
            </thead>
            <tbody>
              {list.map((e) => {
                const s = stats(e.id);
                return (
                  <tr key={e.id}>
                    <td>
                      <Link to={`/events/${e.id}`} className="strong">
                        {e.name || 'Untitled event'}
                      </Link>
                    </td>
                    <td>{fmtRange(e.start_date, e.end_date)}</td>
                    <td>{venueName(e.venue_id) || <span className="muted">No venue</span>}</td>
                    <td>
                      <Pill tone={statusTone(e.status)}>{e.status}</Pill>
                    </td>
                    <td className="num">{s.n}</td>
                    <td className="num">
                      {peso(s.collected)} <span className="muted small">/ {peso(s.expected)}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <Modal title="New event" onClose={close}>
          <form onSubmit={create} className="form">
            <Field label="Event name">
              <input autoFocus required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Matcha Loop 6" />
            </Field>
            <div className="row2">
              <Field label="Start date">
                <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
              </Field>
              <Field label="End date">
                <input type="date" value={form.end_date} min={form.start_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
              </Field>
            </div>
            <div className="row2">
              <Field label="Venue">
                <select value={form.venue_id} onChange={(e) => setForm({ ...form, venue_id: e.target.value })}>
                  <option value="">No venue yet</option>
                  {rows.venues.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Table fee (₱)">
                <input type="number" min="0" value={form.table_fee} onChange={(e) => setForm({ ...form, table_fee: e.target.value })} placeholder="0" />
              </Field>
            </div>
            <div className="row2">
              <Field label="Status">
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {EVENT_STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="Start from a past event" hint="Copies its terms and invites its merchants again.">
                <select value={form.copy_from} onChange={(e) => setForm({ ...form, copy_from: e.target.value })}>
                  <option value="">Start empty</option>
                  {rows.events.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="actions">
              <button type="button" className="btn" onClick={close}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy}>
                {busy ? 'Creating…' : 'Create event'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
