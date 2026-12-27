# Paystack Donations — Backend

Card/online donations via [Paystack](https://paystack.com), implemented as a
self-contained module: [`mpesa-backend/paystack.js`](mpesa-backend/paystack.js).
Donors pay on Paystack's hosted checkout — **no card data ever touches this
server** — and the backend only marks a donation paid after server-side
verification (verify endpoint or signed webhook) confirms the reference,
amount, and currency match the pending record created before checkout.

## Wiring (server.js — done by the parent, not in this module)

```js
const { initializePaystack, createPaystackRouter } = require("./paystack");

// express.json() must keep the raw body for webhook signature checks
// (server.js already does this):
app.use(express.json({
  limit: "100kb",
  verify: (req, _res, buffer) => { req.rawBody = Buffer.from(buffer); },
}));

await initializePaystack(pool); // additive CREATE TABLE/INDEX IF NOT EXISTS
app.use("/api/payments", createPaystackRouter(pool, {
  requireAdmin,          // existing admin session middleware
  hasAdminModuleAccess,  // existing (admin, moduleName) -> boolean
  // fetchImpl, env are optional overrides (used by tests)
}));
```

Exports: `initializePaystack(pool)`, `createPaystackRouter(pool, options)`,
plus pure helpers for tests: `validateInitialize(body, env)`,
`verifySignature(rawBody, signature, secret)`, `CATEGORIES`
(`tithes`, `offerings`, `general`, `development`, `campaigns`), `STATUSES`,
`mapPaystackStatus`, `generateReference`.

## Environment variables

Set these on the backend host (Render) only — never in frontend code or git.

| Variable | Required | Meaning |
|---|---|---|
| `PAYSTACK_SECRET_KEY` | Yes, to enable | `sk_test_…` for testing, `sk_live_…` for real donations. Without it, initialize/verify/webhook return an honest `503` and `/health` reports `configured: false`. |
| `PAYSTACK_CURRENCY` | No (default `USD`) | ISO currency sent to Paystack, e.g. `USD`, `KES`, `NGN`. Must be enabled on the Paystack account. |
| `PAYSTACK_CALLBACK_URL` | No | Where Paystack returns the donor after checkout. Default: `$FRONTEND_ORIGIN/give-thank-you.html` if `FRONTEND_ORIGIN` is set, otherwise `https://isaacnyongesa459-jpg.github.io/imperishable-church-website/give-thank-you.html`. Paystack appends `?reference=…&trxref=…` itself. |
| `PAYSTACK_MAX_AMOUNT` | No (default `10000`) | Maximum single donation, in **major** units (e.g. `10000` = 10,000.00). |
| `PAYSTACK_GOAL_TITHES` / `_OFFERINGS` / `_GENERAL` / `_DEVELOPMENT` / `_CAMPAIGNS` | No | Campaign goal per category, in **major** units (e.g. `50000` = 50,000.00). Unset = no goal shown (`null`). |
| `PAYSTACK_RATE_LIMIT_MAX` / `PAYSTACK_RATE_LIMIT_WINDOW_MS` | No (default `10` / `600000`) | Per-IP initialize attempts per window (in-memory). |
| `RESEND_API_KEY` + `EMAIL_FROM` | No | Both set → a receipt email is sent via Resend on the **first** transition to `success` only. Failures are logged, never fail the payment. `EMAIL_FROM` e.g. `Imperishable Crown <giving@yourdomain>`. |

In the Paystack dashboard, set the webhook URL to
`https://<backend-host>/api/payments/webhook`.

## Database

`initializePaystack(pool)` creates (additively, `IF NOT EXISTS` — safe to run
on every boot, never drops or alters existing data):

- Table `paystack_donations`: `id`, `reference` (unique, `ICOC-<timestamp>-<random>`),
  `category` (CHECK: the five categories), `donor_name`, `email`, `phone`,
  `message`, `amount_minor` (BIGINT, minor units — major × 100), `currency`,
  `status` (CHECK: `pending`/`success`/`failed`/`abandoned`),
  `paystack_status`, `channel`, `paid_at`, `metadata` (JSONB, minimal:
  category/source, Paystack id, gateway response — never card data),
  `created_at`, `updated_at`.
- Indexes on `(status, created_at DESC)`, `(category, status)`, and `email`.

Status transitions are idempotent and race-safe: `success` is terminal and
never downgraded; `failed`/`abandoned` can only be upgraded by a later
verified success; duplicate verify/webhook deliveries are no-ops (so the
receipt email is sent at most once).

## Endpoints (router mounted at `/api/payments`)

### `GET /api/payments/health`
Public. `{ success, configured, mode: "test"|"live"|"not_configured"|"unknown", currency }`.
Never returns the secret key. Use it to show/hide the card option honestly.

### `POST /api/payments/initialize`
Public, rate-limited per IP (default 10 / 10 min → `429`).

Request JSON — `amount` is in **major** units (or send integer
`amount_minor` instead); `category` defaults to `general`; `phone` and
`message` are optional (sanitized, length-capped):

```json
{ "name": "Jane Doe", "email": "jane@example.org", "phone": "+2547…",
  "category": "tithes", "amount": 25.50, "message": "…" }
```

Validation: name ≥ 2 chars, valid email, category in the list, amount > 0 and
≤ `PAYSTACK_MAX_AMOUNT` → otherwise `400 { success:false, message, errors }`.
No secret key configured → `503`. The pending donation is inserted **before**
calling `POST https://api.paystack.co/transaction/initialize`; if Paystack
rejects or is unreachable the record is marked `failed` and the response is
`502`. Success → `201`:

```json
{ "success": true, "authorization_url": "https://checkout.paystack.com/…",
  "reference": "ICOC-…", "amount": 25.5, "amount_minor": 2550,
  "currency": "USD", "category": "tithes" }
```

Redirect the donor's browser to `authorization_url`.

### `GET /api/payments/verify/:reference`
Public. Called from the thank-you page with the reference Paystack appended
to the callback URL. Unknown reference → `404`. Already-successful donations
return their receipt immediately (idempotent, no provider call). Otherwise it
calls `GET https://api.paystack.co/transaction/verify/:reference` and checks
reference, amount, and currency against the stored record:

- Match + provider `success` → marked `success`, receipt email sent (if
  configured), `200 { success:true, verified:true, receipt:{ reference,
  donor_name, email, category, amount, amount_minor, currency, status,
  channel, paid_at } }`.
- Match + `failed`/`abandoned`/still pending → status updated accordingly,
  `200 { success:true, verified:false, status, reference }` (no receipt).
- **Mismatch** (amount/currency/reference differ) → nothing is marked paid,
  `409 { success:false, verified:false, error:"mismatch", … }`, logged for
  investigation.
- Provider unreachable/error → `502`; not configured → `503`.

Only trust `verified: true` — never the browser's return from checkout alone.

### `POST /api/payments/webhook`
Paystack server-to-server. The `x-paystack-signature` header is verified as
HMAC-SHA512 of the **raw** body (`req.rawBody`) with the secret key, compared
in constant time; invalid → `401`. Valid `charge.*` events go through the
same amount/currency/reference check and idempotent transition as verify
(receipt email on first success only). Valid signatures always get `200`
(`{ received:true, duplicate, mismatch }`) so Paystack stops retrying —
including duplicates, unknown references, and mismatches (logged, not marked
paid). Not configured → `503`.

### `GET /api/payments/history` (admin)
Requires `requireAdmin` **and** `hasAdminModuleAccess(admin, "donations")`,
else `401`/`403` (from the host middleware / this module respectively).

Query params: `category`, `status`, `from`, `to` (ISO date/datetime; a
date-only `to` includes that whole day), `search` (matches donor name, email,
or reference), `page` (default 1), `limit` (default 25, max 100).

Response: `{ success, donations[], pagination{page,limit,total,total_pages},
totals_by_status{pending|success|failed|abandoned:{count,total_minor,total}},
campaigns[], currency }`. Totals respect the active filters; `campaigns` is
overall successful giving per category with `raised`, `goal` (from
`PAYSTACK_GOAL_<CATEGORY>`, major units), `remaining`, and
`progress_percent` (`null` when no goal is set). Amounts are given in both
major (`amount`/`total`/`raised`) and minor (`*_minor`) units.

`?format=csv` returns the filtered list (max 5,000 rows) as a
`paystack-donations.csv` download, with spreadsheet-formula injection guarded.

### `GET /api/payments/history/:reference` (admin)
Same admin guard. `200 { success, donation }` or `404`.

## Tests

```bash
cd mpesa-backend
npm install          # provides express
node --test tests/paystack.test.js
```

14 tests (`node:test`) with an in-memory fake pool (pattern-matches the
module's SQL) and a mocked `fetch` — no database, network, real key, or real
payment: validation/signature helpers, health without secret leakage,
initialize success (pending inserted before the provider call), honest `503`
when unconfigured, provider failure marking `failed`, rate limiting, verify
success + single receipt email + idempotent re-verify, verify amount-mismatch
`409` staying `pending`, verify `404`, webhook bad signature `401` +
duplicate delivery idempotency, admin `401`/`403`, and history
filters/totals/campaign goals/CSV/detail.

## Notes / limits

- Amounts are stored in minor units (×100) for every currency; confirm the
  chosen `PAYSTACK_CURRENCY` is enabled on the Paystack account and that its
  subunit convention matches before going live.
- The rate limiter is in-memory per process; it resets on restart and does
  not span multiple instances.
- Refunds/disputes are not handled here: a provider `reversed` status maps
  to `failed` only if the donation was not already `success` (success is
  never auto-downgraded) — reconcile refunds in the Paystack dashboard.
- Test with a `sk_test_…` key and Paystack test cards first; switch to
  `sk_live_…` only when ready for real donations.
