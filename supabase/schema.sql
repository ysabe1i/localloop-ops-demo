-- Local Loop Ops: database schema
-- Run this whole file once in Supabase: SQL Editor > New query > paste > Run.
-- Then add the two allowed emails (see the bottom of this file).

create extension if not exists "pgcrypto";

-- Who may use the app. Anyone not in this table sees and changes nothing.
create table if not exists allowed_emails (
  email text primary key
);

create or replace function is_allowed() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from allowed_emails
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create table if not exists venues (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null default '',
  location text not null default '',
  contact text not null default '',
  rates text not null default '',
  conditions text not null default '',
  notes text not null default ''
);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null default '',
  start_date date,
  end_date date,
  venue_id uuid references venues(id) on delete set null,
  status text not null default 'Planning',
  table_fee numeric not null default 0,
  terms text not null default '',
  notes text not null default ''
);

create table if not exists merchants (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null default '',
  ig_handle text not null default '',
  contact text not null default '',
  category text not null default '',
  notes text not null default ''
);

create table if not exists event_merchants (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  event_id uuid not null references events(id) on delete cascade,
  merchant_id uuid not null references merchants(id) on delete cascade,
  status text not null default 'Invited',
  fee numeric not null default 0,
  paid boolean not null default false,
  notes text not null default '',
  unique (event_id, merchant_id)
);

create table if not exists floor_tables (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  event_id uuid not null references events(id) on delete cascade,
  label text not null default '',
  x numeric not null default 10,
  y numeric not null default 10,
  event_merchant_id uuid references event_merchants(id) on delete set null
);

create table if not exists budget_items (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  event_id uuid not null references events(id) on delete cascade,
  kind text not null default 'expense',
  label text not null default '',
  amount numeric not null default 0,
  note text not null default ''
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  event_id uuid not null references events(id) on delete cascade,
  title text not null default '',
  due_date date,
  done boolean not null default false
);

create table if not exists templates (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null default '',
  stage text not null default '',
  body text not null default ''
);

-- Written by the organizers for each event (shown to merchants on their agreement page).
alter table events add column if not exists guidelines text not null default '';
alter table events add column if not exists agreement text not null default '';
-- The questions merchants answer on their page: [{key,label,type,required,options,prefill}]
alter table events add column if not exists form_fields jsonb not null default '[]'::jsonb;

-- Reusable starting texts for terms, guidelines and agreements. kind: terms | guidelines | agreement
create table if not exists doc_templates (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null default '',
  kind text not null default 'terms',
  body text not null default ''
);

-- One row per agreement sent to a merchant. "body" is a frozen copy of exactly what the merchant sees,
-- so later edits to the event's terms never change what was signed.
create table if not exists agreements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  event_id uuid not null references events(id) on delete cascade,
  event_merchant_id uuid not null references event_merchants(id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  title text not null default '',
  body text not null default '',
  body_hash text not null default '',
  status text not null default 'Sent',          -- Sent | Signed | Revoked
  form jsonb not null default '[]'::jsonb,       -- frozen copy of the questions the merchant was asked
  defaults jsonb not null default '{}'::jsonb,   -- answers pre-filled from the merchant database
  answers jsonb not null default '{}'::jsonb,    -- what the merchant typed
  signature text not null default '',            -- their uploaded or drawn signature (small PNG/JPEG as a data URL)
  signed_name text not null default '',
  signed_at timestamptz,
  signed_body_hash text not null default ''
);
alter table agreements add column if not exists form jsonb not null default '[]'::jsonb;
alter table agreements add column if not exists defaults jsonb not null default '{}'::jsonb;
alter table agreements add column if not exists answers jsonb not null default '{}'::jsonb;
alter table agreements add column if not exists signature text not null default '';

-- Lock every table: only logged-in users whose email is in allowed_emails get through.
do $$
declare t text;
begin
  foreach t in array array['venues','events','merchants','event_merchants','floor_tables','budget_items','tasks','templates','doc_templates','agreements']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "allowed only" on %I', t);
    execute format('create policy "allowed only" on %I for all to authenticated using (is_allowed()) with check (is_allowed())', t);
  end loop;
end $$;

-- allowed_emails itself is not readable or writable from the app at all.
alter table allowed_emails enable row level security;

-- Starter message templates (edit them in the app afterwards).
insert into templates (name, stage, body)
select * from (values
  ('Invite', 'Invite', E'Hi {merchant}! We''re putting together {event} on {dates} at {venue}. Would you like to join us as a merchant? Table fee is {fee}. Let us know and we''ll send the details!'),
  ('Confirmation', 'Confirmation', E'Hi {merchant}, you''re in for {event}! Dates: {dates}. Venue: {venue}. Table fee: {fee}. Your table: {table}. Please read the terms and conditions below and confirm.\n\n{terms}'),
  ('Payment reminder', 'Payment', E'Hi {merchant}, a friendly reminder that the table fee of {fee} for {event} is still open. Let us know once it''s sent so we can lock in your table. Thank you!'),
  ('Load-in details', 'Load-in', E'Hi {merchant}! Load-in details for {event} at {venue}. Dates: {dates}. Your table: {table}. See you there!'),
  ('See you tomorrow', 'Day before', E'Hi {merchant}! See you tomorrow at {event}, {venue}. Your table is {table}. Dates: {dates}.'),
  ('Thank you', 'After', E'Hi {merchant}, thank you for being part of {event}! We loved having you. We''ll reach out about the next one soon.')
) as v(name, stage, body)
where not exists (select 1 from templates);

-- ---------------------------------------------------------------
-- What merchants can do WITHOUT logging in: two narrow functions, nothing else.
-- A merchant needs the long secret token from their private link. They can read only that one
-- agreement's text and sign it once. They cannot list, search or read any other data.
-- ---------------------------------------------------------------
create or replace function get_agreement(p_token text) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('title', a.title, 'body', a.body, 'status', a.status,
                            'form', a.form, 'defaults', a.defaults, 'answers', a.answers,
                            'signature', a.signature, 'signed_name', a.signed_name, 'signed_at', a.signed_at)
  from agreements a
  where a.token = p_token and a.status <> 'Revoked'
  limit 1;
$$;

-- A merchant submits their answers and signature. Works once per link. Only the questions on the form are kept.
create or replace function sign_agreement(p_token text, p_name text, p_answers jsonb, p_signature text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  a agreements;
  f jsonb;
  clean jsonb := '{}'::jsonb;
  v text;
begin
  if length(trim(coalesce(p_name, ''))) < 2 then
    raise exception 'Please type your full name to sign.';
  end if;
  if p_signature is null or length(p_signature) > 600000
     or p_signature !~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/=]+$' then
    raise exception 'Please add your signature (upload a PNG or JPG image).';
  end if;
  select * into a from agreements where token = p_token and status = 'Sent' for update;
  if not found then
    raise exception 'This agreement is not available to sign. Ask the organizer for a new link.';
  end if;
  for f in select * from jsonb_array_elements(coalesce(a.form, '[]'::jsonb)) loop
    v := left(trim(coalesce(p_answers ->> (f ->> 'key'), '')), 2000);
    if coalesce((f ->> 'required')::boolean, false) and v = '' then
      raise exception 'Please fill in: %', f ->> 'label';
    end if;
    clean := clean || jsonb_build_object(f ->> 'key', v);
  end loop;
  update agreements
     set status = 'Signed', answers = clean, signature = p_signature,
         signed_name = left(trim(p_name), 200), signed_at = now(),
         signed_body_hash = encode(digest(a.body, 'sha256'), 'hex')
   where id = a.id;
  return get_agreement(p_token);
end $$;

revoke all on function get_agreement(text) from public;
drop function if exists sign_agreement(text, text);
revoke all on function sign_agreement(text, text, jsonb, text) from public;
grant execute on function get_agreement(text) to anon, authenticated;
grant execute on function sign_agreement(text, text, jsonb, text) to anon, authenticated;

-- ---------------------------------------------------------------
-- LAST STEP: add the emails allowed to use the app (replace these).
-- insert into allowed_emails (email) values ('you@example.com'), ('danica@example.com');
-- ---------------------------------------------------------------
