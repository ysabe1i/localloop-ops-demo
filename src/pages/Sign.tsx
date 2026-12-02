import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { publicApi, type PublicAgreement } from '../lib/db';
import { isDemo } from '../lib/supabase';
import { fmtDateTime } from '../lib/format';
import { parseSections } from '../lib/agreements';

/** Shrinks an uploaded signature to a small PNG so it stays light. */
async function readSignature(file: File): Promise<string> {
  if (!/^image\/(png|jpeg)$/.test(file.type)) throw new Error('Please choose a PNG or JPG image of your signature.');
  if (file.size > 8 * 1024 * 1024) throw new Error('That image is too large. Please choose one under 8 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('That file could not be read as an image.'));
      i.src = url;
    });
    const scale = Math.min(1, 600 / img.width, 220 / img.height);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function Sign() {
  const { token = '' } = useParams();
  const [sp] = useSearchParams();
  const preview = sp.get('preview') === '1';
  const nav = useNavigate();
  const [ag, setAg] = useState<PublicAgreement | null | undefined>(undefined);
  const [loadErr, setLoadErr] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [name, setName] = useState('');
  const [sig, setSig] = useState('');
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = 'Merchant agreement';
    publicApi
      .getAgreement(token)
      .then((a) => {
        setAg(a);
        if (a) setAnswers({ ...a.defaults });
      })
      .catch((e) => setLoadErr(e.message));
  }, [token]);

  const back = isDemo ? (
    <button className="link" onClick={() => nav(-1)}>
      ← Back to the demo
    </button>
  ) : null;

  if (loadErr) return <div className="sign"><div className="sign-card"><h1>Something went wrong</h1><p>{loadErr}</p></div></div>;
  if (ag === undefined) return <div className="sign"><div className="sign-card">Loading…</div></div>;
  if (ag === null)
    return (
      <div className="sign">
        <div className="sign-card">
          {back}
          <h1>This link isn't working</h1>
          <p>It may have been cancelled or typed incorrectly. Please ask the organizer for a new link.</p>
        </div>
      </div>
    );

  const sections = parseSections(ag.body);
  const missing = ag.form.filter((f) => f.required && !(answers[f.key] || '').trim());

  if (ag.status === 'Signed')
    return (
      <div className="sign">
        <div className="sign-card">
          {back}
          <h1>Thank you, {ag.signed_name}!</h1>
          <p>Your form and signature were sent to the organizers on {fmtDateTime(ag.signed_at)}. You don't need to do anything else.</p>
          <div className="answers">
            {ag.form.map((f) => (
              <div className="ans" key={f.key}>
                <span className="muted small">{f.label}</span>
                <div className="pre">{ag.answers[f.key] || '–'}</div>
              </div>
            ))}
          </div>
          {ag.signature && <div className="sigbox"><img src={ag.signature} alt="Your signature" /></div>}
        </div>
      </div>
    );

  const upload = async (f?: File) => {
    if (!f) return;
    setErr('');
    try {
      setSig(await readSignature(f));
    } catch (e: any) {
      setSig('');
      setErr(e.message);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (preview) return setErr('This is a preview, so nothing is sent.');
    if (missing.length) return setErr(`Please fill in: ${missing.map((m) => m.label).join(', ')}`);
    if (name.trim().length < 2) return setErr('Please type your full name to sign.');
    if (!sig) return setErr('Please upload your signature.');
    if (!agree) return setErr('Please tick the box to confirm you agree.');
    setBusy(true);
    try {
      setAg(await publicApi.sign(token, name, answers, sig));
      window.scrollTo(0, 0);
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  };

  return (
    <div className="sign">
      <form className="sign-card" onSubmit={submit} noValidate>
        {back}
        {preview && <div className="warn">Preview only. This is what the merchant sees; submitting is turned off.</div>}
        <h1>{ag.title}</h1>
        <p className="muted">Read everything below, fill in your details, upload your signature and press Submit. It goes straight to the organizers.</p>

        {sections.map((s, i) => (
          <section className="sign-sec" key={i}>
            {s.heading && <h2>{s.heading}</h2>}
            <div className="pre">{s.text}</div>
          </section>
        ))}

        <section className="sign-sec">
          <h2>Your details</h2>
          <p className="muted small">We filled in what we already had. Please check it and correct anything that's wrong.</p>
          {ag.form.map((f) => {
            const common = {
              id: `f-${f.key}`,
              value: answers[f.key] || '',
              onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setAnswers({ ...answers, [f.key]: e.target.value }),
              maxLength: 2000,
              autoComplete: 'off',
            };
            return (
              <label className="field" key={f.key} htmlFor={`f-${f.key}`}>
                <span className="field-l">
                  {f.label}
                  {f.required && <span className="req"> *</span>}
                </span>
                {f.type === 'long' ? <textarea rows={4} {...common} /> : <input type={f.type === 'email' ? 'email' : f.type === 'phone' ? 'tel' : 'text'} {...common} />}
              </label>
            );
          })}
        </section>

        <section className="sign-sec">
          <h2>Sign</h2>
          <label className="field">
            <span className="field-l">Type your full name <span className="req">*</span></span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoComplete="off" />
          </label>
          <div className="field">
            <span className="field-l">Upload your signature <span className="req">*</span></span>
            <input ref={file} type="file" accept="image/png,image/jpeg" onChange={(e) => upload(e.target.files?.[0])} aria-label="Upload your signature" />
            <span className="hint">A clear photo or scan of your signature on white paper, or a PNG or JPG file.</span>
            {sig && (
              <div className="sigbox">
                <img src={sig} alt="Your signature preview" />
                <button type="button" className="link" onClick={() => { setSig(''); if (file.current) file.current.value = ''; }}>
                  Remove
                </button>
              </div>
            )}
          </div>
          <label className="check">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I have read the terms, guidelines and agreement above, and I agree to them.
          </label>
        </section>

        {err && <div className="warn" role="alert">{err}</div>}
        <button className="btn primary big" disabled={busy}>
          {busy ? 'Sending…' : 'Submit'}
        </button>
      </form>
    </div>
  );
}
