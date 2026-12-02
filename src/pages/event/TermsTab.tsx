import { useState } from 'react';
import { useStore } from '../../lib/store';
import { ConfirmButton, EditText } from '../../components/ui';
import { DEFAULT_FIELDS, FIELD_TYPES, PREFILLS, fieldsFor, newFieldKey, type FormField } from '../../lib/agreements';
import type { Row } from '../../lib/db';

const MERGE = ['{merchant}', '{event}', '{dates}', '{venue}', '{fee}', '{table}'];

function DocEditor({ event, kind, title, hint }: { event: Row; kind: 'terms' | 'guidelines' | 'agreement'; title: string; hint: string }) {
  const { rows, add, patch } = useStore();
  const [note, setNote] = useState('');
  const templates = rows.doc_templates.filter((t) => t.kind === kind);
  const say = (m: string) => {
    setNote(m);
    setTimeout(() => setNote(''), 2500);
  };
  const load = (id: string) => {
    const t = rows.doc_templates.find((x) => x.id === id);
    if (!t) return;
    if (event[kind]?.trim() && !window.confirm(`Replace the current ${title.toLowerCase()} with "${t.name}"?`)) return;
    patch('events', event.id, { [kind]: t.body });
  };
  const saveAs = async () => {
    if (!event[kind]?.trim()) return say('Nothing to save yet.');
    const name = window.prompt('Name for this template:', `${event.name} ${title.toLowerCase()}`);
    if (!name?.trim()) return;
    await add('doc_templates', { name: name.trim(), kind, body: event[kind] });
    say('Saved as a template.');
  };
  return (
    <section className="card">
      <h2>{title}</h2>
      <p className="muted small">{hint}</p>
      <EditText multiline rows={kind === 'agreement' ? 7 : 11} value={event[kind]} onCommit={(v) => patch('events', event.id, { [kind]: v })} placeholder={`Write the ${title.toLowerCase()} here…`} />
      <div className="actions between">
        <select value="" aria-label={`Load ${title} from a template`} onChange={(e) => e.target.value && load(e.target.value)}>
          <option value="">Load from a template…</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <span className="gap">
          {note && <span className="muted small">{note}</span>}
          <button className="btn" onClick={saveAs}>
            Save as template
          </button>
        </span>
      </div>
    </section>
  );
}

function FormEditor({ event }: { event: Row }) {
  const { patch } = useStore();
  const fields = fieldsFor(event);
  const custom = Array.isArray(event.form_fields) && event.form_fields.length > 0;
  const save = (next: FormField[]) => patch('events', event.id, { form_fields: next });
  const edit = (i: number, p: Partial<FormField>) => save(fields.map((f, j) => (j === i ? { ...f, ...p } : f)));
  const move = (i: number, d: number) => {
    const n = [...fields];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x);
    save(n);
  };
  return (
    <section className="card">
      <h2>Form merchants fill in</h2>
      <p className="muted small">
        These are the questions on the merchant's page. The ones with "Auto-fill" are typed in for them from your merchant database; they can still change them. They also upload their signature and type their full name.
      </p>
      {fields.map((f, i) => (
        <div className="qrow" key={f.key}>
          <input aria-label="Question" value={f.label} onChange={(e) => edit(i, { label: e.target.value })} />
          <select aria-label="Answer type" value={f.type} onChange={(e) => edit(i, { type: e.target.value as FormField['type'] })}>
            {FIELD_TYPES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <select aria-label="Auto-fill" value={f.prefill || ''} onChange={(e) => edit(i, { prefill: e.target.value as FormField['prefill'] })}>
            {PREFILLS.map(([v, l]) => (
              <option key={v} value={v}>
                {v ? `Auto-fill: ${l}` : l}
              </option>
            ))}
          </select>
          <label className="small">
            <input type="checkbox" checked={f.required} onChange={(e) => edit(i, { required: e.target.checked })} /> Required
          </label>
          <span className="gap">
            <button className="btn small" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
            <button className="btn small" disabled={i === fields.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
            <button className="btn small" onClick={() => save(fields.filter((_, j) => j !== i))} aria-label="Remove question">✕</button>
          </span>
        </div>
      ))}
      <div className="actions between">
        <button className="btn" onClick={() => save([...fields, { key: newFieldKey('question', fields.map((f) => f.key)), label: 'New question', type: 'text', required: false, prefill: '' }])}>
          + Add question
        </button>
        {custom && <ConfirmButton label="Reset to standard questions" confirmLabel="Click again to reset" onConfirm={() => save(DEFAULT_FIELDS)} />}
      </div>
      <p className="muted small">Agreements you already sent keep the questions they were sent with. Create a new version to use changes.</p>
    </section>
  );
}

export default function TermsTab({ event }: { event: Row }) {
  const { rows } = useStore();
  const venue = rows.venues.find((v) => v.id === event.venue_id);
  return (
    <div>
      <p className="muted merge-hint">
        Merge fields that fill in per merchant: {MERGE.map((f) => <code key={f} className="code">{f}</code>)} Write these three, fill in the form below, then send each merchant their link from the Merchants tab.
      </p>
      <div className="two">
        <div className="stack">
          <DocEditor event={event} kind="terms" title="Terms and conditions" hint="Fee rules, refunds, load-in, conduct. Shown to the merchant first." />
          <DocEditor event={event} kind="guidelines" title="Guidelines" hint="Practical do's and don'ts for the day." />
          <DocEditor event={event} kind="agreement" title="Agreement" hint="The statement they agree to by signing." />
        </div>
        <div className="stack">
          <FormEditor event={event} />
          <section className="card">
            <h2>Venue conditions</h2>
            {venue ? (
              <>
                <div className="strong">{venue.name}</div>
                {venue.rates && <div className="kv"><b>Rates</b> {venue.rates}</div>}
                <div className="kv pre">{venue.conditions || <span className="muted">No conditions saved for this venue yet. Add them under Venues.</span>}</div>
              </>
            ) : (
              <div className="muted">Pick a venue for this event to see its conditions here.</div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
