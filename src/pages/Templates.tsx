import { useState } from 'react';
import { useStore } from '../lib/store';
import { DOC_KINDS, copyText } from '../lib/format';
import { ConfirmButton, EditText, Empty } from '../components/ui';

export const FIELDS = ['{merchant}', '{event}', '{dates}', '{venue}', '{fee}', '{table}', '{terms}'];

function MessageTemplates() {
  const { rows, add, patch, del } = useStore();
  const [sel, setSel] = useState<string | null>(rows.templates[0]?.id ?? null);
  const [copied, setCopied] = useState(false);
  const t = rows.templates.find((x) => x.id === sel) || rows.templates[0];

  const create = async () => {
    const r = await add('templates', { name: 'New template', stage: '', body: 'Hi {merchant}! ' });
    setSel(r.id);
  };

  return (
    <>
      <div className="page-h">
        <div>
          <h1>Message templates</h1>
          <p className="muted">Write a message once. In each event, it fills in the merchant, dates, fee and table, ready to copy.</p>
        </div>
        <button className="btn primary" onClick={create}>
          + New template
        </button>
      </div>

      {rows.templates.length === 0 ? (
        <Empty title="No templates yet">Create one for invites, reminders or thank-yous.</Empty>
      ) : (
        <div className="split">
          <ul className="side-list">
            {rows.templates.map((x) => (
              <li key={x.id}>
                <button className={'side-item' + (t?.id === x.id ? ' on' : '')} onClick={() => setSel(x.id)}>
                  <strong>{x.name || 'Untitled'}</strong>
                  <span className="muted small">{x.stage}</span>
                </button>
              </li>
            ))}
          </ul>
          {t && (
            <section className="card editor" key={t.id}>
              <div className="row2">
                <label className="field">
                  <span className="field-l">Name</span>
                  <EditText value={t.name} onCommit={(v) => patch('templates', t.id, { name: v })} />
                </label>
                <label className="field">
                  <span className="field-l">When it's used</span>
                  <EditText value={t.stage} onCommit={(v) => patch('templates', t.id, { stage: v })} placeholder="Invite, payment, day before…" />
                </label>
              </div>
              <label className="field">
                <span className="field-l">Message</span>
                <EditText multiline rows={10} value={t.body} onCommit={(v) => patch('templates', t.id, { body: v })} />
              </label>
              <div className="muted small">
                Fill-in fields, typed exactly like this:{' '}
                {FIELDS.map((f) => (
                  <code key={f} className="code">
                    {f}
                  </code>
                ))}
              </div>
              <div className="actions between">
                <ConfirmButton onConfirm={() => del('templates', t.id)} label="Delete template" />
                <button
                  className="btn"
                  onClick={async () => {
                    await copyText(t.body);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  {copied ? 'Copied' : 'Copy raw text'}
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}

function DocTemplates() {
  const { rows, add, patch, del } = useStore();
  const [sel, setSel] = useState<string | null>(rows.doc_templates[0]?.id ?? null);
  const t = rows.doc_templates.find((x) => x.id === sel) || rows.doc_templates[0];
  const create = async () => {
    const r = await add('doc_templates', { name: 'New document template', kind: 'terms', body: '' });
    setSel(r.id);
  };
  return (
    <>
      <div className="page-h">
        <p className="muted">Reusable terms, guidelines and agreements. In any event, open "Terms &amp; agreement" and load one. Fields like {'{merchant}'}, {'{event}'}, {'{dates}'}, {'{venue}'}, {'{fee}'}, {'{table}'} fill in per merchant.</p>
        <button className="btn primary" onClick={create}>
          + New document template
        </button>
      </div>
      {rows.doc_templates.length === 0 ? (
        <Empty title="No document templates yet">Create one, or open an event's "Terms &amp; agreement" tab and use "Save as template".</Empty>
      ) : (
        <div className="split">
          <ul className="side-list">
            {rows.doc_templates.map((x) => (
              <li key={x.id}>
                <button className={'side-item' + (t?.id === x.id ? ' on' : '')} onClick={() => setSel(x.id)}>
                  <strong>{x.name || 'Untitled'}</strong>
                  <span className="muted small">{DOC_KINDS.find(([k]) => k === x.kind)?.[1]}</span>
                </button>
              </li>
            ))}
          </ul>
          {t && (
            <section className="card editor" key={t.id}>
              <div className="row2">
                <label className="field">
                  <span className="field-l">Name</span>
                  <EditText value={t.name} onCommit={(v) => patch('doc_templates', t.id, { name: v })} />
                </label>
                <label className="field">
                  <span className="field-l">Kind</span>
                  <select value={t.kind} onChange={(e) => patch('doc_templates', t.id, { kind: e.target.value })}>
                    {DOC_KINDS.map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="field">
                <span className="field-l">Text</span>
                <EditText multiline rows={16} value={t.body} onCommit={(v) => patch('doc_templates', t.id, { body: v })} />
              </label>
              <div className="actions">
                <ConfirmButton onConfirm={() => del('doc_templates', t.id)} label="Delete template" />
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}

export default function Templates() {
  const [mode, setMode] = useState<'messages' | 'docs'>('messages');
  return (
    <div className="page">
      <div className="toolbar">
        <button className={'chip' + (mode === 'messages' ? ' on' : '')} onClick={() => setMode('messages')}>
          Messages
        </button>
        <button className={'chip' + (mode === 'docs' ? ' on' : '')} onClick={() => setMode('docs')}>
          Terms, guidelines &amp; agreements
        </button>
      </div>
      {mode === 'messages' ? <MessageTemplates /> : <DocTemplates />}
    </div>
  );
}
