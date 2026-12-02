export const todayStr = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

export const addDays = (dateStr: string, n: number) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parts = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return { y, m: m - 1, d };
};

export const fmtDate = (s?: string | null) => {
  if (!s) return '';
  const { y, m, d } = parts(s);
  return `${MONTHS[m]} ${d}, ${y}`;
};

export const fmtRange = (a?: string | null, b?: string | null) => {
  if (!a) return 'No date yet';
  if (!b || b === a) return fmtDate(a);
  const A = parts(a);
  const B = parts(b);
  if (A.y === B.y && A.m === B.m) return `${MONTHS[A.m]} ${A.d}–${B.d}, ${A.y}`;
  if (A.y === B.y) return `${MONTHS[A.m]} ${A.d} – ${MONTHS[B.m]} ${B.d}, ${A.y}`;
  return `${fmtDate(a)} – ${fmtDate(b)}`;
};

export const peso = (n: number | string | null | undefined) => {
  const v = Number(n) || 0;
  return (v < 0 ? '-' : '') + '₱' + Math.abs(v).toLocaleString('en-PH', { maximumFractionDigits: 2 });
};

export const daysUntil = (s?: string | null) => {
  if (!s) return null;
  const a = new Date(todayStr() + 'T00:00:00Z').getTime();
  const b = new Date(s + 'T00:00:00Z').getTime();
  return Math.round((b - a) / 86400000);
};

export const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }
};

export const EVENT_STATUSES = ['Planning', 'Inviting merchants', 'Confirmed', 'Done', 'Cancelled'];
export const MERCHANT_STATUSES = ['Invited', 'Confirmed', 'Declined'];
export const CATEGORIES = ['Matcha', 'Coffee', 'Food', 'Dessert', 'Drinks', 'Crafts', 'Fashion', 'Plants', 'Art', 'Other'];

export const downloadFile = (name: string, text: string, type = 'application/json') => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const toCsv = (rows: Record<string, any>[], cols: string[]) => {
  const esc = (v: any) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
};

/** Small CSV reader: handles quoted fields, commas and line breaks inside quotes. */
export const parseCsv = (text: string): string[][] => {
  const out: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"' && src[i + 1] === '"') (cur += '"'), i++;
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') (row.push(cur), (cur = ''));
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cur);
      cur = '';
      if (row.some((x) => x.trim() !== '')) out.push(row);
      row = [];
    } else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x.trim() !== '')) out.push(row);
  return out;
};

export const randomToken = () => {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
};

export const sha256 = async (text: string) => {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, '0')).join('');
  } catch {
    return '';
  }
};

export const fmtDateTime = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

export const DOC_KINDS: [string, string][] = [
  ['terms', 'Terms and conditions'],
  ['guidelines', 'Guidelines'],
  ['agreement', 'Agreement'],
];
