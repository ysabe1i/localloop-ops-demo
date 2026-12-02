import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [err, setErr] = useState('');

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setState('sending');
    const { error } = await supabase!.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin + window.location.pathname },
    });
    if (error) {
      setErr('We could not send a link to that email. Only invited people can sign in.');
      setState('idle');
    } else setState('sent');
  };

  return (
    <div className="login">
      <div className="login-card">
        <span className="brand-mark big" />
        <h1>Local Loop Ops</h1>
        <p className="muted">Private workspace. Sign in with your invited email and we'll send you a one-time link.</p>
        {state === 'sent' ? (
          <div className="banner ok">Check your inbox for the sign-in link. You can close this tab.</div>
        ) : (
          <form onSubmit={send}>
            <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            <button className="btn primary" disabled={state === 'sending'}>
              {state === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
            </button>
            {err && <div className="banner err">{err}</div>}
          </form>
        )}
      </div>
    </div>
  );
}
