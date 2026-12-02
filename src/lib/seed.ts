import { addDays, todayStr } from './format';

type R = Record<string, any>;

// Sample data for demo mode only. Nothing here is saved to a real database.
export function seed(uuid: () => string): Record<string, any[]> {
  const now = new Date().toISOString();
  const row = (o: R) => ({ id: uuid(), created_at: now, ...o });
  const today = todayStr();

  const jb = row({
    name: 'Sample Venue A',
    location: 'Sample address, City',
    contact: '',
    rates: 'Sample: flat rate per day, power included',
    conditions: 'Sample: load-in from 12 NN. No open flames. Teardown by 10 PM.',
    notes: '',
  });
  const sm = row({
    name: 'Sample Venue B (mall atrium)',
    location: 'Sample address, City',
    contact: '',
    rates: 'Sample: mall rate per day',
    conditions: 'Sample: mall rules apply, ID required for load-in.',
    notes: '',
  });
  const venues = [jb, sm];

  const names: [string, string, string][] = [
    ['Green Whisk Co.', 'greenwhisk.sample', 'Matcha'],
    ['Cloud Nine Matcha', 'cloudnine.sample', 'Matcha'],
    ['Kopi Corner', 'kopicorner.sample', 'Coffee'],
    ['Bake Haus', 'bakehaus.sample', 'Dessert'],
    ['Sugar & Spice', 'sugarspice.sample', 'Dessert'],
    ['The Matcha Lab', 'matchalab.sample', 'Matcha'],
    ['Sunday Sips', 'sundaysips.sample', 'Drinks'],
    ['Pine & Petal', 'pinepetal.sample', 'Plants'],
    ['Little Leaf Tea', 'littleleaf.sample', 'Drinks'],
    ['Brewed Awakening', 'brewedawakening.sample', 'Coffee'],
    ['Cocoa Cove', 'cocoacove.sample', 'Dessert'],
    ['Mochi Moon', 'mochimoon.sample', 'Dessert'],
    ['Tea Tangle', 'teatangle.sample', 'Drinks'],
    ['Whisk Wonder', 'whiskwonder.sample', 'Matcha'],
    ['Hello Halo', 'hellohalo.sample', 'Dessert'],
    ['Crumb Club', 'crumbclub.sample', 'Food'],
    ['Sip Society', 'sipsociety.sample', 'Drinks'],
    ['Leaf & Latte', 'leaflatte.sample', 'Coffee'],
    ['Moss Matcha', 'mossmatcha.sample', 'Matcha'],
  ];
  const merchants = names.map(([name, ig, category]) =>
    row({ name, ig_handle: '@' + ig, contact: '', category, notes: '' }),
  );

  const market1 = row({
    name: 'Sample Market 1',
    start_date: addDays(today, -4),
    end_date: addDays(today, -2),
    venue_id: jb.id,
    status: 'Done',
    table_fee: 3500,
    terms: 'Sample terms: table fee is non-refundable once the table is confirmed. Merchants provide their own tents, tables and power strips.',
    guidelines: 'Sample guidelines: load in from 12 NN on the first day. Keep your table tidy. Stay at your table during event hours.',
    agreement: 'Sample agreement: I confirm I will take part in {event} on {dates} at {venue} and agree to the terms and guidelines above.',
    notes: 'Sample event with sample numbers.',
  });
  const market2 = row({
    name: 'Sample Market 2',
    start_date: addDays(today, 70),
    end_date: addDays(today, 72),
    venue_id: jb.id,
    status: 'Planning',
    table_fee: 3800,
    terms: '',
    guidelines: '',
    agreement: '',
    notes: 'Sample event. Replace with your real plans.',
  });
  const events = [market1, market2];

  const event_merchants = merchants.map((m, i) =>
    row({ event_id: market1.id, merchant_id: m.id, status: 'Confirmed', fee: 3500, paid: i % 6 !== 5, notes: '' }),
  );
  market2 &&
    merchants.slice(0, 4).forEach((m, i) =>
      event_merchants.push(
        row({ event_id: market2.id, merchant_id: m.id, status: i < 2 ? 'Confirmed' : 'Invited', fee: 3800, paid: i === 0, notes: '' }),
      ),
    );

  const floor_tables = event_merchants.slice(0, 8).map((em, i) =>
    row({
      event_id: market1.id,
      label: 'T' + (i + 1),
      x: 8 + (i % 4) * 23,
      y: 12 + Math.floor(i / 4) * 40,
      event_merchant_id: em.id,
    }),
  );

  const budget_items = [
    row({ event_id: market1.id, kind: 'income', label: 'Sponsor (sample)', amount: 15000, note: '' }),
    row({ event_id: market1.id, kind: 'expense', label: 'Venue', amount: 30000, note: 'Sample figure' }),
    row({ event_id: market1.id, kind: 'expense', label: 'Printing and signage', amount: 6500, note: '' }),
    row({ event_id: market1.id, kind: 'expense', label: 'Giveaway prizes', amount: 4000, note: '' }),
  ];

  const tasks = [
    row({ event_id: market2.id, title: 'Book the venue and confirm terms', due_date: addDays(today, 10), done: false }),
    row({ event_id: market2.id, title: 'Send invites to returning merchants', due_date: addDays(today, 14), done: false }),
    row({ event_id: market2.id, title: 'Collect table fees', due_date: addDays(today, 40), done: false }),
  ];

  const SAMPLE = 'Sample text only. Replace this with your own wording.';
  const doc_templates = [
    row({ name: 'Standard terms (sample)', kind: 'terms', body: `${SAMPLE}\n\n1. The table fee of {fee} is due before {event}.\n2. Fees are non-refundable once your table is confirmed.\n3. Bring your own tent, table and power strips unless told otherwise.` }),
    row({ name: 'Standard guidelines (sample)', kind: 'guidelines', body: `${SAMPLE}\n\n- Load in on the first day at the time given by the organizers.\n- Keep your table and aisle clear and tidy.\n- Stay at your table during event hours.` }),
    row({ name: 'Merchant agreement (sample)', kind: 'agreement', body: `${SAMPLE}\n\nI, the merchant named above, confirm that I will take part in {event} on {dates} at {venue}, that I have read and agree to the terms and guidelines in this document, and that I will pay the table fee of {fee}.` }),
  ];

  const T = (name: string, stage: string, body: string) => row({ name, stage, body });
  const templates = [
    T('Invite', 'Invite', "Hi {merchant}! We're putting together {event} on {dates} at {venue}. Would you like to join us as a merchant? Table fee is {fee}. Let us know and we'll send the details!"),
    T('Confirmation', 'Confirmation', "Hi {merchant}, you're in for {event}! Dates: {dates}. Venue: {venue}. Table fee: {fee}. Your table: {table}.\n\nPlease read the terms and conditions and confirm:\n\n{terms}"),
    T('Payment reminder', 'Payment', "Hi {merchant}, a friendly reminder that the table fee of {fee} for {event} is still open. Let us know once it's sent so we can lock in your table. Thank you!"),
    T('Load-in details', 'Load-in', 'Hi {merchant}! Load-in details for {event} at {venue}. Dates: {dates}. Your table: {table}. See you there!'),
    T('See you tomorrow', 'Day before', 'Hi {merchant}! See you tomorrow at {event}, {venue}. Your table is {table}. Dates: {dates}.'),
    T('Thank you', 'After', "Hi {merchant}, thank you for being part of {event}! We loved having you. We'll reach out about the next one soon."),
  ];

  return { venues, events, merchants, event_merchants, floor_tables, budget_items, tasks, templates, doc_templates, agreements: [] };
}
