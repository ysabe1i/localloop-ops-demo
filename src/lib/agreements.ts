import { fmtRange, peso } from './format';
import { fillTemplate } from './messages';
import type { Row } from './db';

/** Builds the frozen text a merchant sees: event details + terms + guidelines + agreement, with the merchant's own details filled in. */
export function buildAgreement(ctx: { event: Row; venue?: Row; merchant?: Row; em?: Row; tableLabel?: string }) {
  const { event, venue, merchant, em, tableLabel } = ctx;
  const f = (t: string) => fillTemplate(t || '', ctx).trim();
  const details = [
    `Merchant: ${merchant?.name || ''}`,
    `Event: ${event.name || ''}`,
    `Dates: ${fmtRange(event.start_date, event.end_date)}`,
    `Venue: ${venue?.name || 'To be announced'}`,
    `Table fee: ${peso(em?.fee ?? event.table_fee)}`,
    `Table: ${tableLabel || 'To be assigned'}`,
  ].join('\n');
  const parts: [string, string][] = [['Event details', details]];
  if (event.terms?.trim()) parts.push(['Terms and conditions', f(event.terms)]);
  if (event.guidelines?.trim()) parts.push(['Guidelines', f(event.guidelines)]);
  if (event.agreement?.trim()) parts.push(['Agreement', f(event.agreement)]);
  return {
    title: `${event.name || 'Event'} merchant agreement`,
    body: parts.map(([h, t]) => `## ${h}\n\n${t}`).join('\n\n'),
    hasText: !!(event.terms?.trim() || event.guidelines?.trim() || event.agreement?.trim()),
  };
}

export const agreementUrl = (token: string) => `${window.location.origin}${window.location.pathname}#/sign/${token}`;

/** The agreement currently in force for a merchant: the newest one that is not revoked. */
export function activeAgreement(all: Row[], emId: string): Row | undefined {
  return all
    .filter((a) => a.event_merchant_id === emId && a.status !== 'Revoked')
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
}

export const parseSections = (body: string): { heading: string; text: string }[] => {
  const out: { heading: string; text: string }[] = [];
  let cur: { heading: string; text: string } | null = null;
  for (const line of body.split('\n')) {
    const m = line.match(/^## (.*)$/);
    if (m) {
      cur = { heading: m[1], text: '' };
      out.push(cur);
    } else if (cur) cur.text += (cur.text ? '\n' : '') + line;
    else if (line.trim()) out.push((cur = { heading: '', text: line }));
  }
  return out.map((s) => ({ ...s, text: s.text.trim() }));
};

// ---- The form merchants fill in ----
export type FieldType = 'text' | 'long' | 'email' | 'phone';
export interface FormField {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  /** Filled in automatically from the merchant database: business | instagram | contact */
  prefill?: '' | 'business' | 'instagram' | 'contact';
}

export const FIELD_TYPES: [FieldType, string][] = [
  ['text', 'Short answer'],
  ['long', 'Long answer'],
  ['email', 'Email'],
  ['phone', 'Phone number'],
];
export const PREFILLS: [string, string][] = [
  ['', 'Leave empty'],
  ['business', 'Merchant name'],
  ['instagram', 'Instagram handle'],
  ['contact', 'Contact'],
];

export const DEFAULT_FIELDS: FormField[] = [
  { key: 'business_name', label: 'Business / brand name', type: 'text', required: true, prefill: 'business' },
  { key: 'owner_name', label: 'Owner or representative full name', type: 'text', required: true, prefill: '' },
  { key: 'contact_number', label: 'Contact number', type: 'phone', required: true, prefill: 'contact' },
  { key: 'email', label: 'Email address', type: 'email', required: false, prefill: '' },
  { key: 'instagram', label: 'Instagram handle', type: 'text', required: false, prefill: 'instagram' },
  { key: 'products', label: 'What will you sell? (list your products)', type: 'long', required: true, prefill: '' },
];

/** The questions an event uses: its own list, or the standard ones. */
export const fieldsFor = (event: Row): FormField[] => (Array.isArray(event.form_fields) && event.form_fields.length ? event.form_fields : DEFAULT_FIELDS);

/** What the page already knows about the merchant, typed into the form for them. */
export function prefillAnswers(fields: FormField[], merchant?: Row): Record<string, string> {
  const src: Record<string, string> = { business: merchant?.name || '', instagram: merchant?.ig_handle || '', contact: merchant?.contact || '' };
  const out: Record<string, string> = {};
  for (const f of fields) if (f.prefill && src[f.prefill]) out[f.key] = src[f.prefill];
  return out;
}

export const newFieldKey = (label: string, taken: string[]) => {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'question';
  let k = base,
    i = 2;
  while (taken.includes(k)) k = `${base}_${i++}`;
  return k;
};
