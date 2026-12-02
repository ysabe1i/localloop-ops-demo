import { useMemo, useState } from 'react';
import { useStore } from '../../lib/store';
import { CATEGORIES, MERCHANT_STATUSES, copyText, peso } from '../../lib/format';
import { fillTemplate } from '../../lib/messages';
import AgreementModal, { useAgreementTools } from './AgreementModal';
import { activeAgreement, agreementUrl } from '../../lib/agreements';
import { ConfirmButton, EditText, Empty, Field, Modal, Pill } from '../../components/ui';
import type { Row } from '../../lib/db';

export default function MerchantsTab({ event }: { event: Row }) {
  const { rows, add, patch, del } = useStore();
  const [adding, setAdding] = useState(false);
  const [msgFor, setMsgFor] = useState<string | null>(null);
  const [agFor, setAgFor] = useState<string | null>(null);
  const [bulkNote, setBulkNote] = useState('');
  const tools = useAgreementTools(event);
  const [filter, setFilter] = useState('All');

  const ems = rows.event_merchants.filter((m) => m.event_id === event.id);
  const merchantOf = (id: string) => rows.merchants.find((m) => m.id === id);
  const tableOf = (emId: string) => rows.floor_tables.find((t) => t.event_id === event.id && t.event_merchant_id === emId)?.label || '';

  const list = ems
    .filter((m) => filter === 'All' || m.status === filter)
    .sort((a, b) => (merchantOf(a.merchant_id)?.name || '').localeCompare(merchantOf(b.merchant_id)?.name || ''));

  const confirmed = ems.filter((m) => m.status === 'Confirmed');
  const expected = confirmed.reduce((s, m) => s + (Number(m.fee) || 0), 0);
  const collected = confirmed.filter((m) => m.paid).reduce((s, m) => s + (Number(m.fee) || 0), 0);

  const agOf = (emId: string) => activeAgreement(rows.agreements, emId);
  const createAll = async () => {
    const todo = confirmed.filter((m) => !agOf(m.id));
    for (const m of todo) await tools.create(m.id);
    setBulkNote(todo.length ? `Created ${todo.length} link${todo.length === 1 ? '' : 's'}.` : 'Every confirmed merchant already has one.');
  };
  const copyLinks = async () => {
    const lines = ems.map((m) => ({ m, a: agOf(m.id) })).filter((x) => x.a && x.a.status === 'Sent').map((x) => `${merchantOf(x.m.merchant_id)?.name}: ${agreementUrl(x.a!.token)}`);
    await copyText(lines.join('\n'));
    setBulkNote(lines.length ? `Copied ${lines.length} link${lines.length === 1 ? '' : 's'}.` : 'No open links to copy.');
  };

  const applyFee = async () => {
    for (const m of ems.filter((x) => !x.paid)) await patch('event_merchants', m.id, { fee: Number(event.table_fee) || 0 });
  };

  return (
    <div>
      <div className="toolbar">
        {['All', ...MERCHANT_STATUSES].map((s) => (
          <button key={s} className={'chip' + (filter === s ? ' on' : '')} onClick={() => setFilter(s)}>
            {s} {s === 'All' ? ems.length : ems.filter((m) => m.status === s).length}
          </button>
        ))}
        <span className="spacer" />
        {bulkNote && <span className="muted small">{bulkNote}</span>}
        <button className="btn" disabled={!tools.hasText} title={tools.hasText ? 'Makes a private agreement link for every confirmed merchant that has none' : 'Write the terms first (Terms & agreement tab)'} onClick={createAll}>
          Create agreements for confirmed
        </button>
        <button className="btn" onClick={copyLinks}>
          Copy all links
        </button>
        <button className="btn" onClick={applyFee} title="Sets every unpaid merchant's fee to the event's table fee">
          Apply table fee ({peso(event.table_fee)}) to unpaid
        </button>
        <button className="btn primary" onClick={() => setAdding(true)}>
          + Add merchants
        </button>
      </div>

      {list.length === 0 ? (
        <Empty title={ems.length ? 'Nothing in this filter' : 'No merchants in this event yet'}>
          {ems.length ? 'Pick a different filter.' : 'Use "Add merchants" to invite people from your database, or create a new one.'}
        </Empty>
      ) : (
        <div className="tablewrap">
          <table className="table">
            <thead>
              <tr>
                <th>Merchant</th>
                <th>Status</th>
                <th className="num">Fee (₱)</th>
                <th>Paid</th>
                <th>Table</th>
                <th>Agreement</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((m) => {
                const mer = merchantOf(m.merchant_id);
                return (
                  <tr key={m.id}>
                    <td>
                      <span className="strong">{mer?.name}</span>
                      {mer?.category && <span className="tag">{mer.category}</span>}
                    </td>
                    <td>
                      <select className={'status-sel ' + m.status} value={m.status} onChange={(e) => patch('event_merchants', m.id, { status: e.target.value })}>
                        {MERCHANT_STATUSES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="num">
                      <EditText type="number" className="narrow right" value={m.fee} onCommit={(v) => patch('event_merchants', m.id, { fee: Number(v) || 0 })} />
                    </td>
                    <td>
                      <input type="checkbox" aria-label={`Paid by ${mer?.name}`} checked={m.paid} onChange={(e) => patch('event_merchants', m.id, { paid: e.target.checked })} />
                    </td>
                    <td>{tableOf(m.id) || <span className="muted">–</span>}</td>
                    <td>
                      <button className="linkbtn" onClick={() => setAgFor(m.id)} aria-label={`Agreement for ${mer?.name}`}>
                        {(() => {
                          const a = agOf(m.id);
                          return a ? <Pill tone={a.status === 'Signed' ? 'green' : 'amber'}>{a.status === 'Signed' ? 'Signed' : 'Sent'}</Pill> : <span className="muted">Not sent</span>;
                        })()}
                      </button>
                    </td>
                    <td className="row-actions">
                      <button className="btn small" onClick={() => setMsgFor(m.id)}>
                        Message
                      </button>
                      <ConfirmButton className="small" label="Remove" confirmLabel="Sure?" onConfirm={() => del('event_merchants', m.id)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>
                  <b>{confirmed.length}</b> confirmed
                </td>
                <td className="num" colSpan={5}>
                  Collected <b>{peso(collected)}</b> of <b>{peso(expected)}</b> · still to collect <b>{peso(expected - collected)}</b>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {adding && <AddMerchants event={event} onClose={() => setAdding(false)} />}
      {agFor && <AgreementModal event={event} emId={agFor} onClose={() => setAgFor(null)} />}
      {msgFor && <MessageModal event={event} emId={msgFor} onClose={() => setMsgFor(null)} />}
    </div>
  );
}

function AddMerchants({ event, onClose }: { event: Row; onClose: () => void }) {
  const { rows, add } = useStore();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('');
  const [busy, setBusy] = useState(false);

  const inEvent = useMemo(() => new Set(rows.event_merchants.filter((m) => m.event_id === event.id).map((m) => m.merchant_id)), [rows.event_merchants, event.id]);
  const avail = rows.merchants
    .filter((m) => !inEvent.has(m.id))
    .filter((m) => !q || `${m.name} ${m.ig_handle} ${m.category}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const submit = async () => {
    setBusy(true);
    const ids = [...picked];
    if (newName.trim()) {
      const r = await add('merchants', { name: newName.trim(), ig_handle: '', contact: '', category: newCat, notes: '' });
      ids.push(r.id);
    }
    for (const mid of ids) await add('event_merchants', { event_id: event.id, merchant_id: mid, status: 'Invited', fee: Number(event.table_fee) || 0, paid: false, notes: '' });
    setBusy(false);
    onClose();
  };

  return (
    <Modal title="Add merchants to this event" onClose={onClose} wide>
      <div className="form">
        <input className="search" autoFocus placeholder="Search your merchant database…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="pick-list">
          {avail.length === 0 && <div className="muted pad">{rows.merchants.length === inEvent.size ? 'Everyone in your database is already in this event.' : 'No matches.'}</div>}
          {avail.map((m) => (
            <label key={m.id} className="pick">
              <input type="checkbox" checked={picked.includes(m.id)} onChange={() => toggle(m.id)} />
              <span className="strong">{m.name}</span>
              <span className="muted small">{m.ig_handle}</span>
              {m.category && <span className="tag">{m.category}</span>}
            </label>
          ))}
        </div>
        <div className="divider">or create a new merchant</div>
        <div className="row2">
          <Field label="New merchant name">
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Name" />
          </Field>
          <Field label="Category">
            <input list="cats2" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
            <datalist id="cats2">
              {CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
        </div>
        <div className="actions between">
          <span className="muted small">
            {picked.length + (newName.trim() ? 1 : 0)} selected · added as "Invited" with the event's table fee
          </span>
          <span className="gap">
            <button className="btn" onClick={onClose}>
              Cancel
            </button>
            <button className="btn primary" disabled={busy || picked.length + (newName.trim() ? 1 : 0) === 0} onClick={submit}>
              Add to event
            </button>
          </span>
        </div>
      </div>
    </Modal>
  );
}

function MessageModal({ event, emId, onClose }: { event: Row; emId: string; onClose: () => void }) {
  const { rows } = useStore();
  const em = rows.event_merchants.find((m) => m.id === emId)!;
  const merchant = rows.merchants.find((m) => m.id === em.merchant_id);
  const venue = rows.venues.find((v) => v.id === event.venue_id);
  const tableLabel = rows.floor_tables.find((t) => t.event_id === event.id && t.event_merchant_id === em.id)?.label;
  const suggested = em.paid ? 'Load-in details' : em.status === 'Confirmed' ? 'Payment reminder' : 'Invite';
  const [tid, setTid] = useState(rows.templates.find((t) => t.name === suggested)?.id || rows.templates[0]?.id || '');
  const tpl = rows.templates.find((t) => t.id === tid);
  const [text, setText] = useState(tpl ? fillTemplate(tpl.body, { merchant, event, venue, em, tableLabel }) : '');
  const [copied, setCopied] = useState(false);

  const pick = (id: string) => {
    setTid(id);
    const t = rows.templates.find((x) => x.id === id);
    if (t) setText(fillTemplate(t.body, { merchant, event, venue, em, tableLabel }));
  };
  const handle = (merchant?.ig_handle || '').replace('@', '').trim();

  return (
    <Modal title={`Message ${merchant?.name}`} onClose={onClose} wide>
      <div className="form">
        {rows.templates.length === 0 ? (
          <div className="muted">No templates yet. Create one under "Message templates".</div>
        ) : (
          <Field label="Template">
            <select value={tid} onChange={(e) => pick(e.target.value)}>
              {rows.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Message (edit freely before copying)">
          <textarea rows={11} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <div className="actions between">
          <span className="muted small">
            {merchant?.ig_handle && `IG ${merchant.ig_handle}`} {merchant?.contact && `· ${merchant.contact}`}
          </span>
          <span className="gap">
            {handle && (
              <a className="btn" href={`https://ig.me/m/${handle}`} target="_blank" rel="noreferrer">
                Open Instagram chat
              </a>
            )}
            <button
              className="btn primary"
              onClick={async () => {
                await copyText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
            >
              {copied ? 'Copied!' : 'Copy message'}
            </button>
          </span>
        </div>
      </div>
    </Modal>
  );
}
