import { supabase, isDemo } from './supabase';
import { seed } from './seed';
import { sha256 } from './format';

export type Row = Record<string, any> & { id: string };

export const TABLES = [
  'venues',
  'events',
  'merchants',
  'event_merchants',
  'floor_tables',
  'budget_items',
  'tasks',
  'templates',
  'doc_templates',
  'agreements',
] as const;
export type TableName = (typeof TABLES)[number];

export interface Backend {
  list(t: TableName): Promise<Row[]>;
  insert(t: TableName, row: Record<string, any>): Promise<Row>;
  update(t: TableName, id: string, patch: Record<string, any>): Promise<Row>;
  remove(t: TableName, id: string): Promise<void>;
}

/* ---------- Supabase (production) ---------- */
const remote: Backend = {
  async list(t) {
    const { data, error } = await supabase!.from(t).select('*').order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []) as Row[];
  },
  async insert(t, row) {
    const { data, error } = await supabase!.from(t).insert(row).select().single();
    if (error) throw new Error(error.message);
    return data as Row;
  },
  async update(t, id, patch) {
    const { data, error } = await supabase!.from(t).update(patch).eq('id', id).select().single();
    if (error) throw new Error(error.message);
    return data as Row;
  },
  async remove(t, id) {
    const { error } = await supabase!.from(t).delete().eq('id', id);
    if (error) throw new Error(error.message);
  },
};

/* ---------- Demo (sample data kept in this browser only) ---------- */
const KEY = (t: string) => `ll_demo_${t}`;
const uuid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);

const read = (t: string): Row[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY(t)) || '[]');
  } catch {
    return [];
  }
};
const write = (t: string, rows: Row[]) => {
  try {
    localStorage.setItem(KEY(t), JSON.stringify(rows));
  } catch {
    /* storage unavailable: demo keeps working in memory only for this call */
  }
};

let memory: Record<string, Row[]> | null = null;
const load = (t: string): Row[] => (memory ? memory[t] || [] : read(t));
const save = (t: string, rows: Row[]) => {
  if (memory) memory[t] = rows;
  write(t, rows);
};

const ensureSeed = () => {
  let seeded = false;
  try {
    seeded = !!localStorage.getItem('ll_demo_seeded');
  } catch {
    seeded = false;
  }
  if (seeded) return;
  const data = seed(uuid);
  memory = {};
  TABLES.forEach((t) => {
    memory![t] = (data[t] || []) as Row[];
    write(t, memory![t]);
  });
  try {
    localStorage.setItem('ll_demo_seeded', '1');
  } catch {
    /* ignore */
  }
};

export const resetDemo = () => {
  try {
    TABLES.forEach((t) => localStorage.removeItem(KEY(t)));
    localStorage.removeItem('ll_demo_seeded');
  } catch {
    /* ignore */
  }
  memory = null;
  location.reload();
};

const demo: Backend = {
  async list(t) {
    ensureSeed();
    return load(t).map((r) => ({ ...r }));
  },
  async insert(t, row) {
    const r = { id: uuid(), created_at: new Date().toISOString(), ...row } as Row;
    save(t, [...load(t), r]);
    return { ...r };
  },
  async update(t, id, patch) {
    let out: Row | null = null;
    save(
      t,
      load(t).map((r) => {
        if (r.id !== id) return r;
        out = { ...r, ...patch };
        return out;
      }),
    );
    if (!out) throw new Error('Row not found');
    return { ...(out as Row) };
  },
  async remove(t, id) {
    save(t, load(t).filter((r) => r.id !== id));
    // mimic the database's cascade rules
    if (t === 'events') {
      ['event_merchants', 'floor_tables', 'budget_items', 'tasks', 'agreements'].forEach((c) =>
        save(c, load(c).filter((r) => r.event_id !== id)),
      );
    }
    if (t === 'merchants') {
      const gone = load('event_merchants').filter((r) => r.merchant_id === id).map((r) => r.id);
      save('event_merchants', load('event_merchants').filter((r) => r.merchant_id !== id));
      save('agreements', load('agreements').filter((r) => !gone.includes(r.event_merchant_id)));
      save('floor_tables', load('floor_tables').map((r) => (gone.includes(r.event_merchant_id) ? { ...r, event_merchant_id: null } : r)));
    }
    if (t === 'event_merchants') {
      save('agreements', load('agreements').filter((r) => r.event_merchant_id !== id));
      save('floor_tables', load('floor_tables').map((r) => (r.event_merchant_id === id ? { ...r, event_merchant_id: null } : r)));
    }
    if (t === 'venues') {
      save('events', load('events').map((r) => (r.venue_id === id ? { ...r, venue_id: null } : r)));
    }
  },
};

export const backend: Backend = isDemo ? demo : remote;

/* ---------- What a merchant can do from their private link (no login) ---------- */
export interface PublicAgreement {
  title: string;
  body: string;
  status: string;
  form: { key: string; label: string; type: string; required: boolean }[];
  defaults: Record<string, string>;
  answers: Record<string, string>;
  signature: string;
  signed_name: string;
  signed_at: string | null;
}

const pick = (a: Row): PublicAgreement => ({
  title: a.title,
  body: a.body,
  status: a.status,
  form: a.form || [],
  defaults: a.defaults || {},
  answers: a.answers || {},
  signature: a.signature || '',
  signed_name: a.signed_name || '',
  signed_at: a.signed_at || null,
});

export const publicApi = {
  async getAgreement(token: string): Promise<PublicAgreement | null> {
    if (isDemo) {
      ensureSeed();
      const a = load('agreements').find((r) => r.token === token && r.status !== 'Revoked');
      return a ? pick(a) : null;
    }
    if (!supabase) throw new Error('This site is not connected to a database.');
    const { data, error } = await supabase.rpc('get_agreement', { p_token: token });
    if (error) throw new Error(error.message);
    return (data as PublicAgreement) || null;
  },
  async sign(token: string, name: string, answers: Record<string, string>, signature: string): Promise<PublicAgreement> {
    if (isDemo) {
      ensureSeed();
      const a = load('agreements').find((r) => r.token === token);
      if (name.trim().length < 2) throw new Error('Please type your full name to sign.');
      if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(signature) || signature.length > 600000) throw new Error('Please add your signature (upload a PNG or JPG image).');
      if (!a || a.status !== 'Sent') throw new Error('This agreement is not available to sign. Ask the organizer for a new link.');
      const clean: Record<string, string> = {};
      for (const f of a.form || []) {
        const v = String(answers[f.key] ?? '').trim().slice(0, 2000);
        if (f.required && !v) throw new Error(`Please fill in: ${f.label}`);
        clean[f.key] = v;
      }
      const done = { ...a, status: 'Signed', answers: clean, signature, signed_name: name.trim(), signed_at: new Date().toISOString(), signed_body_hash: await sha256(a.body) };
      save('agreements', load('agreements').map((r) => (r.id === a.id ? done : r)));
      return pick(done);
    }
    if (!supabase) throw new Error('This site is not connected to a database.');
    const { data, error } = await supabase.rpc('sign_agreement', { p_token: token, p_name: name, p_answers: answers, p_signature: signature });
    if (error) throw new Error(error.message);
    return data as PublicAgreement;
  },
};
