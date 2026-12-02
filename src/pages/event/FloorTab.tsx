import { useRef, useState } from 'react';
import { useStore } from '../../lib/store';
import { isShowcase } from '../../lib/supabase';
import { copyText } from '../../lib/format';
import { naturalCompare } from '../../lib/messages';
import { ConfirmButton, EditText, Empty } from '../../components/ui';
import type { Row } from '../../lib/db';

export default function FloorTab({ event }: { event: Row }) {
  const { rows, add, patch, del } = useStore();
  const canvas = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; ox: number; oy: number } | null>(null);
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({});
  const [count, setCount] = useState(5);
  const [copied, setCopied] = useState(false);

  const tables = rows.floor_tables.filter((t) => t.event_id === event.id);
  const ems = rows.event_merchants.filter((m) => m.event_id === event.id && m.status !== 'Declined');
  const merchantOf = (emId: string | null) => {
    const em = rows.event_merchants.find((m) => m.id === emId);
    return em ? rows.merchants.find((m) => m.id === em.merchant_id) : undefined;
  };
  const selected = tables.find((t) => t.id === sel);
  const venue = rows.venues.find((v) => v.id === event.venue_id);

  const addTables = async (n: number) => {
    let start = tables.length;
    for (let i = 0; i < n; i++) {
      const idx = start + i;
      await add('floor_tables', {
        event_id: event.id,
        label: 'T' + (idx + 1),
        x: 3 + (idx % 8) * 11.5,
        y: 6 + (Math.floor(idx / 8) % 5) * 18,
        event_merchant_id: null,
      });
    }
  };

  const down = (e: React.PointerEvent, t: Row) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setDrag({ id: t.id, ox: e.clientX - box.left, oy: e.clientY - box.top });
    setSel(t.id);
  };
  const move = (e: React.PointerEvent, t: Row) => {
    if (!drag || drag.id !== t.id || !canvas.current) return;
    const c = canvas.current.getBoundingClientRect();
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const wPct = (box.width / c.width) * 100;
    const hPct = (box.height / c.height) * 100;
    const x = Math.min(100 - wPct, Math.max(0, ((e.clientX - c.left - drag.ox) / c.width) * 100));
    const y = Math.min(100 - hPct, Math.max(0, ((e.clientY - c.top - drag.oy) / c.height) * 100));
    setPos((p) => ({ ...p, [t.id]: { x, y } }));
  };
  const up = (t: Row) => {
    if (drag && pos[t.id]) patch('floor_tables', t.id, { x: Math.round(pos[t.id].x * 10) / 10, y: Math.round(pos[t.id].y * 10) / 10 });
    setDrag(null);
  };

  const sorted = [...tables].sort((a, b) => naturalCompare(a.label, b.label));
  const assignedEm = new Set(tables.map((t) => t.event_merchant_id).filter(Boolean));
  const unassigned = ems.filter((m) => !assignedEm.has(m.id) && m.status === 'Confirmed');
  const guideText = sorted.map((t) => `${t.label} – ${merchantOf(t.event_merchant_id)?.name || '(open)'}`).join('\n');

  return (
    <div>
      <div className="toolbar no-print">
        <span className="muted small">Drag tables to match the venue layout. Click a table to name it or assign a merchant.</span>
        <span className="spacer" />
        <input type="number" min={1} max={60} className="narrow" value={count} onChange={(e) => setCount(Math.max(1, Math.min(60, Number(e.target.value) || 1)))} aria-label="How many tables to add" />
        <button className="btn primary" onClick={() => addTables(count)}>
          + Add {count} table{count === 1 ? '' : 's'}
        </button>
      </div>

      <div className="floor">
        <div className="canvas-wrap">
          <div className="canvas-title print-only">
            {event.name} · {venue?.name}
          </div>
          <div className="canvas" ref={canvas} onPointerDown={(e) => e.target === e.currentTarget && setSel(null)}>
            {tables.length === 0 && <div className="canvas-empty">No tables yet. Use "Add tables" above.</div>}
            {tables.map((t) => {
              const p = pos[t.id] && drag?.id === t.id ? pos[t.id] : { x: Number(t.x), y: Number(t.y) };
              const m = merchantOf(t.event_merchant_id);
              return (
                <div
                  key={t.id}
                  className={'ftable' + (sel === t.id ? ' sel' : '') + (m ? ' taken' : '')}
                  style={{ left: p.x + '%', top: p.y + '%' }}
                  onPointerDown={(e) => down(e, t)}
                  onPointerMove={(e) => move(e, t)}
                  onPointerUp={() => up(t)}
                  title={m?.name || 'Open table'}
                >
                  <b>{t.label}</b>
                  <span>{m?.name || 'Open'}</span>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="card side-panel no-print">
          {selected ? (
            <>
              <h2>Table {selected.label}</h2>
              <label className="field">
                <span className="field-l">Label</span>
                <EditText value={selected.label} onCommit={(v) => patch('floor_tables', selected.id, { label: v })} />
              </label>
              <label className="field">
                <span className="field-l">Merchant</span>
                <select value={selected.event_merchant_id || ''} onChange={(e) => patch('floor_tables', selected.id, { event_merchant_id: e.target.value || null })}>
                  <option value="">Open (no merchant)</option>
                  {ems
                    .map((m) => ({ m, mer: rows.merchants.find((x) => x.id === m.merchant_id), at: tables.find((t) => t.event_merchant_id === m.id && t.id !== selected.id) }))
                    .sort((a, b) => (a.mer?.name || '').localeCompare(b.mer?.name || ''))
                    .map(({ m, mer, at }) => (
                      <option key={m.id} value={m.id} disabled={!!at}>
                        {mer?.name}
                        {m.status !== 'Confirmed' ? ` (${m.status})` : ''}
                        {at ? ` – on ${at.label}` : ''}
                      </option>
                    ))}
                </select>
              </label>
              <ConfirmButton label="Delete table" confirmLabel="Click again to delete" onConfirm={() => (setSel(null), del('floor_tables', selected.id))} />
            </>
          ) : (
            <>
              <h2>Not assigned yet</h2>
              {unassigned.length === 0 ? (
                <div className="muted small">Every confirmed merchant has a table.</div>
              ) : (
                <ul className="plain">
                  {unassigned.map((m) => (
                    <li key={m.id}>{rows.merchants.find((x) => x.id === m.merchant_id)?.name}</li>
                  ))}
                </ul>
              )}
              <div className="muted small">Click a table to assign a merchant.</div>
            </>
          )}
        </aside>
      </div>

      <section className="card guide">
        <div className="card-h">
          <h2>Table guide</h2>
          <span className="gap no-print">
            <button
              className="btn"
              onClick={async () => {
                await copyText(guideText);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? 'Copied' : 'Copy as text'}
            </button>
            {!isShowcase && (
              <button className="btn" onClick={() => window.print()}>
                Print / save as PDF
              </button>
            )}
          </span>
        </div>
        {sorted.length === 0 ? (
          <Empty title="No tables yet" />
        ) : (
          <ol className="guide-list">
            {sorted.map((t) => {
              const m = merchantOf(t.event_merchant_id);
              return (
                <li key={t.id}>
                  <b>{t.label}</b> {m ? m.name : <span className="muted">Open</span>}
                  {m?.category && <span className="tag">{m.category}</span>}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
