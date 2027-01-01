# Church backend on SadeNet — deploy guide

Imperishable Crown Outreach Baptist Church backend (`mpesa-backend/`),
moving from Render (`imperishable-church-backend.onrender.com`) to
SadeNet (https://panel.sadenet.tech/). The public website stays on
GitHub Pages; only the backend moves. **Keep the Render service running
until the SadeNet copy is verified live** (step 6), then retire it.

No secret values are in this file. Copy every value from Render →
`imperishable-church-backend` → Environment, straight into the SadeNet
panel. Never paste values into chat, GitHub, or this file.

## 1. Create the SadeNet app

In the SadeNet panel, create a new app / deploy from GitHub:

| Setting | Value |
| --- | --- |
| Repository | `isaacnyongesa459-jpg/imperishable-church-website` |
| Branch | `main` |
| Root directory | `mpesa-backend` |
| Runtime | Node.js 20 or newer (`engines: >=20` in `package.json`) |
| Build / install command | `npm install` |
| Start command | `npm start` (runs `node server.js`) |
| Port | Leave SadeNet's assigned port — the server already binds `0.0.0.0:$PORT` (`app.listen(PORT, "0.0.0.0", …)` in `server.js`), defaulting to 3000 locally. Do not hard-code a port. |

If the panel has no root-directory field, set the working directory /
app path to `mpesa-backend` instead; `package.json` lives there, not at
the repository root.

## 2. Database (PostgreSQL — required)

The backend needs PostgreSQL (`pg` driver, `DATABASE_URL`). It exits at
boot naming any missing required variables, and `/health` runs
`SELECT 1`, so a wrong database shows up immediately. SSL is enabled
with `rejectUnauthorized: false`, which suits hosted Postgres.

Pick one:

- **A. Keep the existing Render Postgres (fastest, no data move).**
  In Render → the church database → Connect, copy the **External**
  Database URL (the Internal URL's private hostname only resolves
  inside Render and will fail on SadeNet). Paste it as `DATABASE_URL`
  in SadeNet. Note: the database then still lives on Render — if that
  database is ever deleted, the SadeNet backend loses its data.
- **B. New Postgres (SadeNet's own if offered, or Neon/Supabase).**
  Create the database, copy its connection string as `DATABASE_URL`,
  and migrate the existing data before switching traffic:
  `pg_dump "<old external URL>" | psql "<new URL>"`
  (run from a machine with PostgreSQL tools; never commit either URL).
  Verify row counts (donations, admin users, messages) match before
  step 6. Do not reset or drop the old database until the new one is
  verified and a backup exists.

## 3. Environment variables (copy from Render)

Set these in the SadeNet panel. Names only — values come from Render.

**Required to boot** (server exits and names what's missing):

- `DATABASE_URL` — from step 2
- `MPESA_SHORTCODE`
- `MPESA_CONSUMER_KEY`
- `MPESA_CONSUMER_SECRET`
- `MPESA_PASSKEY`

**Admin dashboard** (copy exactly, or the real login won't work):

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `ADMIN_SESSION_SECRET`

**M-PESA / callbacks:**

- `MPESA_ENV` (`sandbox` or `live` — copy Render's value)
- `MPESA_TRANSACTION_TYPE` (optional; defaults to `CustomerPayBillOnline`)
- `MPESA_ACCOUNT_REFERENCE` (optional; defaults to `ChurchDon`)
- `MPESA_CALLBACK_BASE_URL` — **change this one**: set it to the new
  SadeNet backend URL (e.g. `https://<your-sadenet-app-url>`), no
  trailing slash. Do not copy the Render URL, or Safaricom callbacks
  will keep going to Render.

**PayPal giving** (copy from Render):

- `PAYPAL_ENV`
- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`

**Paystack giving** (copy from Render; test keys first):

- `PAYSTACK_SECRET_KEY`
- `PAYSTACK_MODE` (`test` or `live`)
- `PAYSTACK_CURRENCY`
- `PAYSTACK_CALLBACK_URL` (the GitHub Pages thank-you page — unchanged)
- Optional: `PAYSTACK_GOAL_<CATEGORY>`, `RESEND_API_KEY`, `EMAIL_FROM`
  (receipt email)

**Optional extras** (copy if present in Render):

- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
  (sponsor/child photos)
- `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` (church assistant cloud AI;
  without `AI_API_KEY` the verified local engine answers)

Do **not** set `PORT` yourself unless SadeNet instructs it — the panel
assigns it and the server reads it.

## 4. Deploy

Deploy / restart the app in the panel and watch the logs. A healthy
boot prints `Church backend listening on port <PORT>`. If it exits
naming missing variables, add them (step 3) and redeploy. A database
error in the logs usually means an Internal (Render-only) URL was used
instead of the External one.

## 5. Verify on SadeNet (before touching the website)

Replace `<sadenet-url>` with the app URL the panel gives you:

1. Health (labelled check, not the website):
   `https://<sadenet-url>/health` → `{"status":"ok","database":"connected"}`
   (503 `Database connection failed` = fix `DATABASE_URL` first.)
2. Demo dashboard (read-only sample data):
   `https://<sadenet-url>/admin/demo` → labelled
   “DEMO — SAMPLE DATA ONLY”.
3. Real admin login page:
   `https://<sadenet-url>/admin/login` → sign in with the existing
   admin login and confirm real data loads. (Forgot it? The demo in
   step 2 still works; resetting the real login is a separate step —
   the demo cannot recover it.)
4. Paystack health: `https://<sadenet-url>/api/payments/health` →
   reports configured/mode once the Paystack variables are set.
5. Root `https://<sadenet-url>/` → “Imperishable Crown Church backend
   is running.”

Do not proceed until 1–3 pass. No real payment test is needed for the
move itself; giving is re-verified after the switch (step 6) in test
mode / sandbox first.

## 6. Switch the website + providers to SadeNet

Only after step 5 passes — this is a code change Muse makes and
pushes, not a panel step:

1. Replace `https://imperishable-church-backend.onrender.com` with the
   SadeNet URL in the frontend files that reference it (currently
   `church-assistant.js`, `donate.js`, `paystack-give.js`,
   `give-thank-you.js`, `site.js`, `redesign.js`,
   `children-sponsorship.js`, `contact-booking.js`, `leadership.js`
   and several HTML pages), bump the service-worker cache version,
   push, and verify the live GitHub Pages site calls the new backend.
   CORS already allows the GitHub Pages origin, so no backend change
   is needed for that.
2. Paystack dashboard → webhook URL →
   `https://<sadenet-url>/api/payments/webhook`.
3. Confirm `MPESA_CALLBACK_BASE_URL` (step 3) points at SadeNet.
4. Test-mode giving check: one Paystack test donation and, if M-PESA
   is live, confirm the callback arrives in the SadeNet logs — no
   real-money test without Isaac's explicit approval.
5. Keep Render running for a few days as fallback. Retire
   `imperishable-church-backend` (and, if option B was used, the old
   database) only after the SadeNet backend has served real traffic
   cleanly — deleting Render first removes the rollback path.

## Rollback

If anything fails after step 6, revert the frontend URL change (one
commit) so the site points back at Render, and restore the Paystack
webhook to the Render URL. Data written to the database during the
SadeNet window stays in whichever database option was chosen in
step 2 — with option A both backends share one database, so rollback
loses nothing.
