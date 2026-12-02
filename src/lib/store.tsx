import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { backend, TABLES, type Row, type TableName } from './db';

type State = Record<TableName, Row[]>;

interface Store {
  rows: State;
  add: (t: TableName, row: Record<string, any>) => Promise<Row>;
  patch: (t: TableName, id: string, p: Record<string, any>) => Promise<void>;
  del: (t: TableName, id: string) => Promise<void>;
  notice: string;
  clearNotice: () => void;
  refresh: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export const useStore = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore outside provider');
  return c;
};

const loadAll = async (): Promise<State> => {
  const entries = await Promise.all(TABLES.map(async (t) => [t, await backend.list(t)] as const));
  return Object.fromEntries(entries) as State;
};

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const reload = useCallback(async () => {
    try {
      setState(await loadAll());
    } catch (e: any) {
      setError(e.message || 'Could not load data');
    }
  }, []);

  useEffect(() => {
    reload();
    // pick up changes made elsewhere (for example a merchant signing) when you come back to this tab
    const onVis = () => document.visibilityState === 'visible' && reload();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [reload]);

  const api = useMemo(
    () => ({
      async add(t: TableName, row: Record<string, any>) {
        try {
          const r = await backend.insert(t, row);
          setState((s) => (s ? { ...s, [t]: [...s[t], r] } : s));
          return r;
        } catch (e: any) {
          setNotice(`Could not save: ${e.message}`);
          throw e;
        }
      },
      async patch(t: TableName, id: string, p: Record<string, any>) {
        setState((s) => (s ? { ...s, [t]: s[t].map((r) => (r.id === id ? { ...r, ...p } : r)) } : s));
        try {
          await backend.update(t, id, p);
        } catch (e: any) {
          setNotice(`Could not save: ${e.message}`);
          reload();
        }
      },
      async del(t: TableName, id: string) {
        try {
          await backend.remove(t, id);
          await reload();
        } catch (e: any) {
          setNotice(`Could not delete: ${e.message}`);
        }
      },
    }),
    [reload],
  );

  if (error)
    return (
      <div className="boot">
        <h2>Could not load the data</h2>
        <p>{error}</p>
        <p className="muted">If you just set this up, check that schema.sql was run and your email is in allowed_emails.</p>
      </div>
    );
  if (!state) return <div className="boot">Loading…</div>;

  return <Ctx.Provider value={{ rows: state, ...api, notice, clearNotice: () => setNotice(''), refresh: reload }}>{children}</Ctx.Provider>;
}
