import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { isDemo, isMisconfigured, isShowcase, supabase } from './lib/supabase';
import { resetDemo, type Row } from './lib/db';
import { useAgreementTools } from './pages/event/AgreementModal';
import { activeAgreement } from './lib/agreements';
import { DataProvider, useStore } from './lib/store';
import { downloadFile, todayStr } from './lib/format';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Events from './pages/Events';
import EventDetail from './pages/EventDetail';
import Merchants from './pages/Merchants';
import Venues from './pages/Venues';
import Templates from './pages/Templates';
import Sign from './pages/Sign';

const NAV = [
  { to: '/', label: 'Dashboard', icon: '◧', end: true },
  { to: '/events', label: 'Events', icon: '◷' },
  { to: '/merchants', label: 'Merchants', icon: '☺' },
  { to: '/venues', label: 'Venues', icon: '⌂' },
  { to: '/templates', label: 'Message templates', icon: '✎' },
];

/** Demo only: jumps to the page a merchant sees, creating a sample agreement link first if needed. */
function MerchantViewButton({ event }: { event: Row }) {
  const { rows } = useStore();
  const { create } = useAgreementTools(event);
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setBusy(true);
    try {
      const ems = rows.event_merchants.filter((m) => m.event_id === event.id && m.status === 'Confirmed');
      const active = ems.map((m) => activeAgreement(rows.agreements, m.id)).filter(Boolean) as Row[];
      let ag = active.find((a) => a.status === 'Sent');
      if (!ag) {
        const fresh = ems.find((m) => !activeAgreement(rows.agreements, m.id));
        ag = fresh ? await create(fresh.id) : active[0];
      }
      if (ag) nav(`/sign/${ag.token}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button className="btn" disabled={busy} onClick={go}>
      {busy ? 'Opening…' : 'View as a merchant'}
    </button>
  );
}

function Shell({ email }: { email?: string }) {
  const { rows, notice, clearNotice } = useStore();
  const merchantEvent = isDemo ? rows.events.find((e) => (e.terms || e.guidelines || e.agreement || '').trim()) : undefined;
  return (
    <div className="app">
      <aside className="sidebar no-print">
        <div className="brand">
          <span className="brand-mark" />
          <div>
            <div className="brand-t">Local Loop</div>
            <div className="brand-s">Ops</div>
          </div>
        </div>
        <nav>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => 'nav' + (isActive ? ' on' : '')}>
              <span className="nav-i">{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          {!isShowcase && (
            <button className="link" onClick={() => downloadFile(`local-loop-backup-${todayStr()}.json`, JSON.stringify(rows, null, 2))}>
              Download backup
            </button>
          )}
          {isDemo ? (
            <>
              {merchantEvent && <MerchantViewButton event={merchantEvent} />}
              <div className="muted small">{isShowcase ? 'Demo with sample data. Anything you change stays in your browser and is never sent anywhere.' : 'Demo mode: sample data stored only in this browser.'}</div>
              <button className="link" onClick={resetDemo}>
                Reset sample data
              </button>
            </>
          ) : (
            <>
              <div className="muted small ellipsis" title={email}>
                {email}
              </div>
              <button className="link" onClick={() => supabase!.auth.signOut()}>
                Sign out
              </button>
            </>
          )}
        </div>
      </aside>
      <main className="main">
        {notice && (
          <div className="toast" onClick={clearNotice}>
            {notice} <span className="muted">(click to dismiss)</span>
          </div>
        )}
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:id" element={<EventDetail />} />
          <Route path="/merchants" element={<Merchants />} />
          <Route path="/venues" element={<Venues />} />
          <Route path="/templates" element={<Templates />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function Private() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(isDemo || isMisconfigured);

  useEffect(() => {
    if (isDemo || isMisconfigured) return;
    supabase!.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase!.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (isMisconfigured)
    return (
      <div className="boot">
        <h2>Not connected to a database yet</h2>
        <p>
          This site needs <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> set in Vercel
          (Project Settings &gt; Environment Variables), then redeployed.
        </p>
        <p className="muted">See the README, step 4. Nothing has been loaded or saved.</p>
      </div>
    );
  if (!ready) return <div className="boot">Loading…</div>;
  if (!isDemo && !session) return <Login />;
  return (
    <DataProvider>
      <Shell email={session?.user.email} />
    </DataProvider>
  );
}

/** The merchant link is public (no login) and lives outside the private app. */
export default function App() {
  return (
    <Routes>
      <Route path="/sign/:token" element={<Sign />} />
      <Route path="*" element={<Private />} />
    </Routes>
  );
}
