# Local Loop Ops

A private workspace for running events: a merchant database, events with table fees and payments, floor plans with a printable table guide, budgets, checklists, venue records and message templates.

It is built with React and Supabase, and hosted on Vercel. Only the emails you list can sign in.

## What's inside

| Page | What it does |
| --- | --- |
| Dashboard | Upcoming events, unpaid table fees, next tasks |
| Events | Create events, copy a past event's terms and merchants |
| Event > Merchants & fees | Invite merchants, track Invited/Confirmed/Declined, fees and paid, copy a filled-in message |
| Event > Floor plan | Drag tables, assign merchants, print or copy the table guide |
| Event > Budget | Income, expenses and profit; table fees collected are added automatically |
| Event > Checklist | Tasks with dates; one click adds a standard 60-days-before to 7-days-after timeline |
| Event > Terms & agreement | Write the terms, guidelines and agreement, load or save reusable templates, choose the questions merchants answer; venue conditions shown beside |
| Event > Merchants & fees > Agreement | One private link per merchant: they read the terms, answer a form (pre-filled from your database), upload their signature and submit. Answers and signature arrive in the app |
| Merchants | The full database, with search, categories, CSV import and CSV export |
| Venues | Rates, conditions and contacts, with the events held there |
| Message templates | Messages with fill-in fields: `{merchant} {event} {dates} {venue} {fee} {table} {terms}` |

Instagram does not allow apps to send messages, so the app writes each message and gives you a copy button and an "Open Instagram chat" link. You send it yourself.

## Merchant agreements (no login for merchants)

1. In an event's **Terms & agreement** tab, write the terms, guidelines and agreement (or load a template) and choose the form questions. Fields like `{merchant}` `{dates}` `{fee}` fill in per merchant.
2. In **Merchants**, click the Agreement cell for a merchant (or "Create agreements for confirmed"), then copy the link or invite message and send it yourself.
3. The merchant opens the link, reads, checks their pre-filled details, uploads a PNG/JPG of their signature, types their name, ticks agree and submits. Status turns to **Signed** (refresh or return to the tab) and you see their answers and signature.

Security notes: the link contains a long secret and works for one submission only; anyone holding it can fill it in, so send it only to that merchant. The site stores the exact text they agreed to plus a fingerprint, so later edits never change a signed copy. An uploaded image of a signature is a simple electronic signature; for high-value contracts ask a lawyer whether it is enough. After updating, re-run `supabase/schema.sql` (safe to run again).

## The real site and the demo are separate

| | Real site (you and Danica) | Demo (to show people) |
| --- | --- | --- |
| Data | Your Supabase database, empty at the start | Fake sample merchants, saved only in the visitor's own browser |
| Login | Invited emails only | None |
| Built with | `npm run build` and the two Supabase keys | `npm run build:demo` (one HTML file, no keys) |

The real site can never fall back to the demo. If the two Supabase keys are missing, it shows "Not connected to a database yet" and loads nothing, so real merchant data can't end up in the wrong place. The real build also contains none of the demo code or sample names.

## Try it on your computer (no accounts needed)

```bash
npm install
npm run dev
```

With no Supabase keys, `npm run dev` runs in demo mode with the fake sample data. To develop against your real database instead, copy `.env.example` to `.env.local` and fill in both keys.

## Load your merchants

On **Merchants > Import CSV**, choose a file with a header row and these columns (only `name` is required): `name, ig_handle, contact, category, notes`. Names already in the list are skipped, so it is safe to import twice. A starter file with your Loop 5 lineup names is provided separately (`merchants-starter.csv`); keep real merchant lists out of this repository (all `.csv` files are git-ignored).

## Set it up for real

### 1. Create the database (about 10 minutes)

1. Create a free project at [supabase.com](https://supabase.com). Choose the **Southeast Asia (Singapore)** region so it loads quickly in the Philippines.
2. Open **SQL Editor > New query**, paste all of `supabase/schema.sql`, and click **Run**.
3. In a new query, add the two people allowed in (use the emails they sign in with):

   ```sql
   insert into allowed_emails (email) values ('you@example.com'), ('danica@example.com');
   ```

### 2. Lock sign-ups

1. Go to **Authentication > Sign In / Providers**.
2. Under **Email**, turn **off** "Allow new users to sign up". Leave Email enabled.
3. Go to **Authentication > Users > Add user > Send invitation** and invite both emails.

The app signs people in with a one-time link sent to their email (no passwords). Even if someone got around the login, the database itself returns nothing unless the email is in `allowed_emails`.

### 3. Get your keys

Go to **Project Settings > API** and copy the **Project URL** and the **anon public** key. The anon key is meant to be in the app; it is safe because of the database rules above. Never use the `service_role` key.

### 4. Put it online with Vercel

1. Put this folder in a **private** GitHub repository.
2. On [vercel.com](https://vercel.com), choose **Add New > Project** and import the repository.
3. Add two environment variables, with the values from step 3 (do not add `VITE_DEMO`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Click **Deploy**. Vercel gives you an address like `localloop-ops.vercel.app`.

### 5. Tell Supabase where the app lives

In **Authentication > URL Configuration**, set **Site URL** to your Vercel address and add the same address under **Redirect URLs**. Without this, the sign-in links will not bring people back to the app.

### 6. Optional

- **Custom domain:** add one in Vercel under Settings > Domains.
- **Extra gate:** put Cloudflare Access (free for up to 50 users) in front of the site, so people must pass an email code before the app even loads.
- **Backups:** the sidebar's **Download backup** button saves everything as one file. Supabase's free plan has no automatic backups, so use the button regularly, or upgrade to Pro for daily backups.

## Notes for whoever maintains this

- All data access goes through `src/lib/db.ts`. It uses Supabase when the two environment variables are set, and sample data in the browser when they are not.
- The database rules live in `supabase/schema.sql`. If you add a table, add it to the list in the "Lock every table" block, and to `TABLES` in `src/lib/db.ts`.
- The app does not search engines: it has `noindex` tags, `robots.txt` and an `X-Robots-Tag` header.
- Table fees, terms and floor plans are entered by the organizer. The app stores and applies them and never sets them.
