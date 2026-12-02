import { useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { isShowcase } from '../lib/supabase';
import { CATEGORIES, downloadFile, parseCsv, toCsv, todayStr } from '../lib/format';
import { ConfirmButton, Empty, Field, Modal } from '../components/ui';

const blank = { name: '', ig_handle: '', contact: '', category: '', notes: '' };

export default function Merchants() {
  const { rows, add, patch, del } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [form, setForm] = useState<any>(blank);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState('');

  const importCsv = async (file: File) => {
    const rowsIn = parseCsv(await file.text());
    if (rowsIn.length < 2) return setImportMsg('That file has no rows. Use the columns: name, ig_handle, contact, category, notes.');
    const head = rowsIn[0].map((h) => h.trim().toLowerCase());
    const col = (n: string) => head.indexOf(n);
    if (col('name') < 0) return setImportMsg('The first row must be a header that includes a "name" column.');
    const have = new Set(rows.merchants.map((m) => m.name.trim().toLowerCase()));
    let added = 0;
    let skipped = 0;
    for (const r of rowsIn.slice(1)) {
      const name = (r[col('name')] || '').trim();
      if (!name || have.has(name.toLowerCase())) {
        skipped++;
        continue;
      }
      have.add(name.toLowerCase());
      const get = (n: string) => (col(n) >= 0 ? (r[col(n)] || '').trim() : '');
      await add('merchants', { name, ig_handle: get('ig_handle'), contact: get('contact'), category: get('category'), notes: get('notes') });
      added++;
    }
    setImportMsg(`Imported ${added} merchant${added === 1 ? '' : 's'}${skipped ? `, skipped ${skipped} (blank or already in the list)` : ''}.`);
  };

  const cats = useMemo(() => ['All', ...Array.from(new Set([...CATEGORIES, ...rows.merchants.map((m) => m.category).filter(Boolean)]))], [rows.merchants]);

  const history = (mid: string) => {
    const ems = rows.event_merchants.filter((m) => m.merchant_id === mid && m.status === 'Confirmed');
    const evs = ems.map((m) => rows.events.find((e) => e.id === m.event_id)).filter(Boolean) as any[];
    evs.sort((a, b) => (b.start_date || '').localeCompare(a.start_date || ''));
    return evs;
  };

  const list = rows.merchants
    .filter((m) => cat === 'All' || m.category === cat)
    .filter((m) => !q || `${m.name} ${m.ig_handle} ${m.contact}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const openNew = () => {
    setForm(blank);
    setEditing('new');
  };
  const openEdit = (m: any) => {
    setForm({ name: m.name, ig_handle: m.ig_handle, contact: m.contact, category: m.category, notes: m.notes });
    setEditing(m.id);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const data = { ...form, name: form.name.trim() };
    if (editing === 'new') await add('merchants', data);
    else if (editing) await patch('merchants', editing, data);
    setEditing(null);
  };

  return (
    <div className="page">
      <div className="page-h">
        <div>
          <h1>Merchants</h1>
          <p className="muted">Everyone you've worked with or want to invite, in one list.</p>
        </div>
        <button className="btn primary" onClick={openNew}>
          + Add merchant
        </button>
      </div>

      <div className="toolbar">
        <input className="search" placeholder="Search name, Instagram or contact…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={cat} onChange={(e) => setCat(e.target.value)}>
          {cats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <span className="muted small">{list.length} of {rows.merchants.length}</span>
        <span className="spacer" />
        <button className="btn" onClick={() => fileRef.current?.click()}>
          Import CSV
        </button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => (e.target.files?.[0] && importCsv(e.target.files[0]), (e.target.value = ''))} />
        {!isShowcase && (
          <button className="btn" onClick={() => downloadFile(`merchants-${todayStr()}.csv`, toCsv(list, ['name', 'ig_handle', 'contact', 'category', 'notes']), 'text/csv')}>
            Export CSV
          </button>
        )}
      </div>

      {importMsg && (
        <div className="banner ok" style={{ marginBottom: 12 }}>
          {importMsg}
        </div>
      )}
      {list.length === 0 ? (
        <Empty title={rows.merchants.length ? 'No matches' : 'No merchants yet'}>{rows.merchants.length ? 'Try a different search.' : 'Add your first merchant.'}</Empty>
      ) : (
        <div className="tablewrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Instagram</th>
                <th>Contact</th>
                <th>Category</th>
                <th>Events joined</th>
              </tr>
            </thead>
            <tbody>
              {list.map((m) => {
                const h = history(m.id);
                return (
                  <tr key={m.id} className="click" onClick={() => openEdit(m)}>
                    <td className="strong">{m.name}</td>
                    <td>{m.ig_handle}</td>
                    <td>{m.contact}</td>
                    <td>{m.category && <span className="tag">{m.category}</span>}</td>
                    <td>
                      {h.length}
                      {h[0] && <span className="muted small"> · latest {h[0].name}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'Add merchant' : 'Edit merchant'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="form">
            <Field label="Merchant name">
              <input autoFocus required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <div className="row2">
              <Field label="Instagram">
                <input value={form.ig_handle} onChange={(e) => setForm({ ...form, ig_handle: e.target.value })} placeholder="@handle" />
              </Field>
              <Field label="Category">
                <input list="cats" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Matcha, Food, Crafts…" />
                <datalist id="cats">
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
            </div>
            <Field label="Contact (number or email)">
              <input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
            </Field>
            <Field label="Notes">
              <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Preferences, requirements, past issues…" />
            </Field>
            {editing !== 'new' && (
              <div className="muted small">
                Past events: {history(editing).map((e: any) => e.name).join(', ') || 'none yet'}
              </div>
            )}
            <div className="actions between">
              {editing !== 'new' ? (
                <ConfirmButton
                  label="Delete merchant"
                  confirmLabel="Click again: removes them from all events"
                  onConfirm={async () => {
                    await del('merchants', editing);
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
