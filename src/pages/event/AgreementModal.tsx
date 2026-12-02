import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../lib/store';
import { copyText, fmtDateTime, randomToken, sha256 } from '../../lib/format';
import { isShowcase } from '../../lib/supabase';
import { Modal, Pill } from '../../components/ui';
import { activeAgreement, agreementUrl, buildAgreement, fieldsFor, prefillAnswers } from '../../lib/agreements';
import type { Row } from '../../lib/db';

export function useAgreementTools(event: Row) {
  const { rows, add, patch } = useStore();
  const ctxFor = (emId: string) => {
    const em = rows.event_merchants.find((m) => m.id === emId)!;
    const merchant = rows.merchants.find((m) => m.id === em.merchant_id);
    const venue = rows.venues.find((v) => v.id === event.venue_id);
    const tableLabel = rows.floor_tables.find((t) => t.event_id === event.id && t.event_merchant_id === em.id)?.label;
    return { event, venue, merchant, em, tableLabel };
  };
  /** Freeze the current text and questions into a new agreement for one merchant. */
  const create = async (emId: string) => {
    const ctx = ctxFor(emId);
    const built = buildAgreement(ctx);
    const form = fieldsFor(event);
    const old = activeAgreement(rows.agreements, emId);
    const row = await add('agreements', {
      event_id: event.id,
      event_merchant_id: emId,
      token: randomToken(),
      title: built.title,
      body: built.body,
      body_hash: await sha256(built.body),
      status: 'Sent',
      form,
      defaults: prefillAnswers(form, ctx.merchant),
      answers: {},
      signature: '',
      signed_name: '',
      signed_at: null,
      signed_body_hash: '',
    });
    if (old && old.status === 'Sent') await patch('agreements', old.id, { status: 'Revoked' });
    return row;
  };
  return { ctxFor, create, hasText: !!(event.terms?.trim() || event.guidelines?.trim() || event.agreement?.trim()) };
}

export default function AgreementModal({ event, emId, onClose }: { event: Row; emId: string; onClose: () => void }) {
  const { rows, patch } = useStore();
  const nav = useNavigate();
  const { ctxFor, create, hasText } = useAgreementTools(event);
  const ctx = ctxFor(emId);
  const ag = activeAgreement(rows.agreements, emId);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const [err, setErr] = useState('');

  const url = ag ? agreementUrl(ag.token) : '';
  const stale = ag && ag.status === 'Sent' && ag.body_hash !== undefined && buildHashChanged(ag, ctx);
  const copy = async (what: string, text: string) => {
    await copyText(text);
    setCopied(what);
    setTimeout(() => setCopied(''), 1800);
  };
  const run = async () => {
    setBusy(true);
    setErr('');
    try {
      await create(emId);
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  };
  const invite = `Hi ${ctx.merchant?.name || ''}! Please read the terms and guidelines for ${event.name}, fill in your details, upload your signature and submit here: ${url}`;

  return (
    <Modal title={`Agreement · ${ctx.merchant?.name}`} onClose={onClose} wide>
      <div className="form">
        {!ag && (
          <>
            <p>
              This makes a private link for <b>{ctx.merchant?.name}</b>. They open it, read the terms and guidelines, answer the form (we fill in what we already know), upload their signature and submit. It arrives here.
            </p>
            {!hasText && <div className="warn">This event has no terms, guidelines or agreement text yet. Write them in the event's "Terms &amp; agreement" tab first.</div>}
            {err && <div className="warn">{err}</div>}
            <div className="actions">
              <button className="btn primary" disabled={busy || !hasText} onClick={run}>
                Create agreement link
              </button>
            </div>
          </>
        )}

        {ag && ag.status === 'Sent' && (
          <>
            <div>
              <Pill tone="amber">Sent, waiting for the merchant</Pill>
            </div>
            <label className="field">
              <span className="field-l">Private link for {ctx.merchant?.name}</span>
              <input readOnly value={url} onFocus={(e) => e.target.select()} />
              <span className="hint">Anyone with this link can fill it in, so send it only to this merchant. It works once; after they submit it can't be used again.</span>
            </label>
            {stale && <div className="warn">The event's terms, form or details changed after this was sent. The merchant still sees the old version. Use "Create new version" to replace it with the current one.</div>}
            <div className="actions between">
              <span className="gap">
                <button className="btn primary" onClick={() => copy('link', url)}>
                  {copied === 'link' ? 'Copied!' : 'Copy link'}
                </button>
                <button className="btn" onClick={() => copy('msg', invite)}>
                  {copied === 'msg' ? 'Copied!' : 'Copy invite message'}
                </button>
                {isShowcase ? (
                  <button className="btn" onClick={() => nav(`/sign/${ag.token}`)}>
                    Try signing as the merchant
                  </button>
                ) : (
                  <a className="btn" href={`${url}?preview=1`} target="_blank" rel="noreferrer">
                    Preview as merchant
                  </a>
                )}
              </span>
              <span className="gap">
                {stale && (
                  <button className="btn" disabled={busy} onClick={run}>
                    Create new version
                  </button>
                )}
                <button className="btn danger" onClick={() => patch('agreements', ag.id, { status: 'Revoked' })}>
                  Cancel link
                </button>
              </span>
            </div>
          </>
        )}

        {ag && ag.status === 'Signed' && (
          <>
            <div>
              <Pill tone="green">Signed</Pill> <span className="muted small">by {ag.signed_name} · {fmtDateTime(ag.signed_at)}</span>
            </div>
            <div className="answers">
              {(ag.form || []).map((f: any) => (
                <div className="ans" key={f.key}>
                  <span className="muted small">{f.label}</span>
                  <div className="pre">{ag.answers?.[f.key] || '–'}</div>
                </div>
              ))}
            </div>
            {ag.signature && (
              <div>
                <div className="muted small">Signature</div>
                <div className="sigbox">
                  <img src={ag.signature} alt={`Signature of ${ag.signed_name}`} />
                </div>
              </div>
            )}
            <details>
              <summary>What they agreed to (frozen copy)</summary>
              <pre className="doc-pre">{ag.body}</pre>
              <p className="muted small">Fingerprint: <code>{(ag.signed_body_hash || '').slice(0, 16)}…</code> {ag.signed_body_hash === ag.body_hash ? '(matches the text that was sent)' : ''}</p>
            </details>
            <div className="actions between">
              <button className="btn" onClick={() => copy('sum', summaryText(ag, ctx.merchant?.name))}>
                {copied === 'sum' ? 'Copied!' : 'Copy answers'}
              </button>
              {!isShowcase && <span className="muted small">Download backup (sidebar) saves signatures too.</span>}
            </div>
          </>
        )}

        {ag && ag.status === 'Revoked' && null}
      </div>
    </Modal>
  );
}

function buildHashChanged(ag: Row, ctx: ReturnType<ReturnType<typeof useAgreementTools>['ctxFor']>) {
  // compared as plain text: the saved body versus what would be built now
  return buildAgreement(ctx).body !== ag.body || JSON.stringify(fieldsFor(ctx.event)) !== JSON.stringify(ag.form || []);
}

const summaryText = (ag: Row, name?: string) =>
  [`${name} signed ${ag.title} on ${fmtDateTime(ag.signed_at)}`, ...(ag.form || []).map((f: any) => `${f.label}: ${ag.answers?.[f.key] || ''}`), `Signed by: ${ag.signed_name}`].join('\n');
