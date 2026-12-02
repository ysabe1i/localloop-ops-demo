import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store';
import { fmtRange } from '../lib/format';
import { ConfirmButton, Empty, Field, Modal } from '../components/ui';

const blank = { name: '', location: '', contact: '', rates: '', conditions: '', notes: '' };

export default function Venues() {
  const { rows, add, patch, del } = useStore();
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [form, setForm] = useState<any>(blank);

  const openNew = () => {
    setForm(blank);
    setEditing('new');
  };
  const openEdit = (v: any) => {
    setForm({ name: v.name, location: v.location, contact: v.contact, rates: v.rates, conditions: v.conditions, notes: v.notes });
    setEditing(v.id);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const data = { ...form, name: form.name.trim() };
    if (editing === 'new') await add('venues', data);
    else if (editing) await patch('venues', editing, data);
    setEditing(null);
  };

  return (
    <div className="page">
      <div className="page-h">
        <div>
          <h1>Venues</h1>
          <p className="muted">Rates, conditions and terms for every venue, so they don't have to be re-asked.</p>
        </div>
        <button className="btn primary" onClick={openNew}>
          + Add venue
        </button>
      </div>

      {rows.venues.length === 0 ? (
        <Empty title="No venues yet">Add a venue to keep its rates and conditions in one place.</Empty>
      ) : (
        <div className="cards">
          {rows.venues.map((v) => {
            const evs = rows.events.filter((e) => e.venue_id === v.id).sort((a, b) => (b.start_date || '').localeCompare(a.start_date || ''));
            return (
              <article key={v.id} className="card venue">
                <div className="card-h">
                  <h2>{v.name}</h2>
                  <button className="btn small" onClick={() => openEdit(v)}>
                    Edit
                  </button>
                </div>
                <div className="muted">{v.location || 'No address yet'}</div>
                {v.contact && <div className="kv"><b>Contact</b> {v.contact}</div>}
                {v.rates && <div className="kv"><b>Rates</b> {v.rates}</div>}
                {v.conditions && <div className="kv"><b>Conditions</b> {v.conditions}</div>}
                <div className="kv">
                  <b>Events here</b>{' '}
                  {evs.length ? (
                    evs.map((e, i) => (
                      <span key={e.id}>
                        {i > 0 && ', '}
                        <Link to={`/events/${e.id}`}>{e.name}</Link> <span className="muted small">({fmtRange(e.start_date, e.end_date)})</span>
                      </span>
                    ))
                  ) : (
                    <span className="muted">none yet</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'Add venue' : 'Edit venue'} onClose={() => setEditing(null)} wide>
          <form onSubmit={save} className="form">
            <div className="row2">
              <Field label="Venue name">
                <input autoFocus required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="Location">
                <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </Field>
            </div>
            <div className="row2">
              <Field label="Venue contact person">
                <input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
              </Field>
              <Field label="Rates">
                <input value={form.rates} onChange={(e) => setForm({ ...form, rates: e.target.value })} placeholder="Fees, deposits, per-day rates" />
              </Field>
            </div>
            <Field label="Conditions and terms from the venue" hint="Load-in times, power, rules, teardown, security…">
              <textarea rows={5} value={form.conditions} onChange={(e) => setForm({ ...form, conditions: e.target.value })} />
            </Field>
            <Field label="Notes">
              <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>
            <div className="actions between">
              {editing !== 'new' ? (
                <ConfirmButton
                  label="Delete venue"
                  confirmLabel="Click again to delete"
                  onConfirm={async () => {
                    await del('venues', editing);
                    setEditing(null);
                  }}
                />
              ) : (
                <span />
              )}
              <span className="gap">
                <button type="button" className="btn" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button className="btn primary">Save</button>
              </span>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
