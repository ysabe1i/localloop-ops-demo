import { fmtRange, peso } from './format';
import type { Row } from './db';

export function fillTemplate(body: string, ctx: { merchant?: Row; event: Row; venue?: Row; em?: Row; tableLabel?: string }) {
  const { merchant, event, venue, em, tableLabel } = ctx;
  const map: Record<string, string> = {
    merchant: merchant?.name || 'there',
    event: event.name || 'our event',
    dates: fmtRange(event.start_date, event.end_date),
    venue: venue?.name || 'a venue to be announced',
    fee: peso(em?.fee ?? event.table_fee),
    table: tableLabel || 'to be assigned',
    terms: event.terms?.trim() || '(add the terms in the Terms tab)',
  };
  return body.replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
}

export const naturalCompare = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
