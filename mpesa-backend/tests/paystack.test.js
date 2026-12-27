"use strict";

/**
 * Tests for ../paystack.js — run with:  node --test tests/paystack.test.js
 * (from mpesa-backend/, after `npm install` so express is available).
 *
 * Uses an in-memory fake pool that pattern-matches the module's SQL markers
 * (/* paystack:... *\/) and a mocked fetch, so no database, network, real
 * Paystack key, or real payment is involved.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");

const {
  initializePaystack,
  createPaystackRouter,
  validateInitialize,
  verifySignature,
  CATEGORIES,
} = require("../paystack");

// ---------------------------------------------------------------------------
// Fake pool: implements just the queries paystack.js issues.
// ---------------------------------------------------------------------------

function applyHistoryFilters(rows, text, params) {
  let result = [...rows];
  const param = (placeholder) => params[Number(placeholder.slice(1)) - 1];

  const category = text.match(/category = (\$\d+)/);
  if (category) result = result.filter((row) => row.category === param(category[1]));

  const status = text.match(/(?:^|\s)status = (\$\d+)/);
  if (status) result = result.filter((row) => row.status === param(status[1]));

  const from = text.match(/created_at >= (\$\d+)/);
  if (from) result = result.filter((row) => row.created_at >= param(from[1]));

  const to = text.match(/created_at < (\$\d+)/);
  if (to) result = result.filter((row) => row.created_at < param(to[1]));

  const search = text.match(/donor_name ILIKE (\$\d+)/);
  if (search) {
    const needle = String(param(search[1])).replace(/%/g, "").toLowerCase();
    result = result.filter((row) =>
      [row.donor_name, row.email, row.reference].some((field) =>
        String(field).toLowerCase().includes(needle)
      )
    );
  }
  return result;
}

function createFakePool() {
  const pool = {
    rows: [],
    nextId: 1,
    async query(text, params = []) {
      if (/CREATE (TABLE|INDEX)/.test(text)) return { rows: [] };

      if (text.includes("paystack:insert")) {
        const [reference, category, donor_name, email, phone, message, amount_minor, currency, metadata] = params;
        if (pool.rows.some((row) => row.reference === reference)) {
          throw Object.assign(new Error("duplicate reference"), { code: "23505" });
        }
        const now = new Date().toISOString();
        const row = {
          id: pool.nextId++,
          reference, category, donor_name, email, phone, message,
          amount_minor, currency,
          status: "pending",
          paystack_status: null,
          channel: null,
          paid_at: null,
          metadata: JSON.parse(metadata),
          created_at: now,
          updated_at: now,
        };
        pool.rows.push(row);
        return { rows: [{ ...row }] };
      }

      if (text.includes("paystack:select-by-reference")) {
        const row = pool.rows.find((entry) => entry.reference === params[0]);
        return { rows: row ? [{ ...row }] : [] };
      }

      if (text.includes("paystack:update-status")) {
        const [reference, status, paystack_status, channel, paid_at, metadata, expectedStatus] = params;
        const row = pool.rows.find((entry) => entry.reference === reference);
        if (!row || row.status !== expectedStatus) return { rows: [] };
        row.status = status;
        row.paystack_status = paystack_status;
        if (channel) row.channel = channel;
        if (paid_at) row.paid_at = paid_at;
        row.metadata = JSON.parse(metadata);
        row.updated_at = new Date().toISOString();
        return { rows: [{ ...row }] };
      }

      if (text.includes("paystack:history-list")) {
        const limit = params[params.length - 2];
        const offset = params[params.length - 1];
        const filtered = applyHistoryFilters(pool.rows, text, params)
          .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
        return { rows: filtered.slice(offset, offset + limit).map((row) => ({ ...row })) };
      }

      if (text.includes("paystack:history-count")) {
        return { rows: [{ count: applyHistoryFilters(pool.rows, text, params).length }] };
      }

      if (text.includes("paystack:history-totals")) {
        const groups = new Map();
        for (const row of applyHistoryFilters(pool.rows, text, params)) {
          const group = groups.get(row.status) || { status: row.status, count: 0, total_minor: 0 };
          group.count += 1;
          group.total_minor += Number(row.amount_minor);
          groups.set(row.status, group);
        }
        return { rows: [...groups.values()] };
      }

      if (text.includes("paystack:campaign-progress")) {
        const groups = new Map();
        for (const row of pool.rows.filter((entry) => entry.status === "success")) {
          const group = groups.get(row.category) || { category: row.category, count: 0, total_minor: 0 };
          group.count += 1;
          group.total_minor += Number(row.amount_minor);
          groups.set(row.category, group);
        }
        return { rows: [...groups.values()] };
      }

      throw new Error(`Fake pool does not understand query: ${text}`);
    },
  };
  return pool;
}

// ---------------------------------------------------------------------------
// Test server harness
// ---------------------------------------------------------------------------

const TEST_SECRET = "sk_test_unit_test_only";

async function startServer({ env = {}, fetchImpl, adminModules = null } = {}) {
  const pool = createFakePool();
  await initializePaystack(pool);

  const requireAdmin = (req, res, next) => {
    if (!adminModules) {
      return res.status(401).json({ success: false, message: "Administrator sign-in required." });
    }
    req.admin = { username: "test-admin", modules: adminModules };
    return next();
  };
  const hasAdminModuleAccess = (admin, moduleName) =>
    Boolean(admin && (admin.modules.includes("*") || admin.modules.includes(moduleName)));

  const app = express();
  app.use(
    express.json({
      limit: "100kb",
      verify: (req, _res, buffer) => {
        req.rawBody = Buffer.from(buffer);
      },
    })
  );
  app.use(
    "/api/payments",
    createPaystackRouter(pool, {
      requireAdmin,
      hasAdminModuleAccess,
      fetchImpl,
      env: { PAYSTACK_SECRET_KEY: TEST_SECRET, PAYSTACK_CURRENCY: "USD", ...env },
    })
  );

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/payments`;
  return {
    pool,
    base,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function jsonResponse(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => payload };
}

const validDonation = {
  name: "Test Donor",
  email: "donor@example.org",
  phone: "+254700000000",
  category: "tithes",
  amount: 25.5,
  message: "Test donation",
};

async function postJson(url, body, headers = {}) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  const text = await response.text();
  let parsed = null;
  try { parsed = JSON.parse(text); } catch { /* CSV etc. */ }
  return { status: response.status, body: parsed, text, headers: response.headers };
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

test("validateInitialize accepts a valid donation and converts to minor units", () => {
  const result = validateInitialize(validDonation, {});
  assert.equal(result.valid, true);
  assert.equal(result.value.amount_minor, 2550);
  assert.equal(result.value.currency, "USD");
  assert.deepEqual([...CATEGORIES], ["tithes", "offerings", "general", "development", "campaigns"]);
});

test("validateInitialize rejects bad email, category, and amounts", () => {
  for (const body of [
    { ...validDonation, email: "not-an-email" },
    { ...validDonation, category: "building-fund" },
    { ...validDonation, amount: 0 },
    { ...validDonation, amount: -5 },
    { ...validDonation, amount: 999999 },
    { ...validDonation, name: "x" },
    {},
  ]) {
    assert.equal(validateInitialize(body, {}).valid, false, JSON.stringify(body));
  }
});

test("verifySignature accepts a correct HMAC SHA512 and rejects tampering", () => {
  const raw = Buffer.from(JSON.stringify({ event: "charge.success", data: {} }));
  const signature = crypto.createHmac("sha512", TEST_SECRET).update(raw).digest("hex");
  assert.equal(verifySignature(raw, signature, TEST_SECRET), true);
  assert.equal(verifySignature(Buffer.from("{}"), signature, TEST_SECRET), false);
  assert.equal(verifySignature(raw, "deadbeef", TEST_SECRET), false);
  assert.equal(verifySignature(raw, signature, ""), false);
  assert.equal(verifySignature(null, signature, TEST_SECRET), false);
});

// ---------------------------------------------------------------------------
// Health / initialize
// ---------------------------------------------------------------------------

test("GET /health reports configuration without leaking the secret", async (t) => {
  const { base, close } = await startServer({
    fetchImpl: async () => { throw new Error("must not be called"); },
  });
  t.after(close);
  const response = await fetch(`${base}/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.configured, true);
  assert.equal(body.mode, "test");
  assert.equal(body.currency, "USD");
  assert.ok(!JSON.stringify(body).includes(TEST_SECRET));
});

test("POST /initialize inserts pending first, then returns authorization_url", async (t) => {
  const calls = [];
  let poolRef = null;
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    // The pending row must already exist before Paystack is called.
    assert.equal(poolRef.rows.length, 1);
    assert.equal(poolRef.rows[0].status, "pending");
    return jsonResponse({
      status: true,
      data: { authorization_url: "https://checkout.paystack.com/test123", reference: poolRef.rows[0].reference },
    });
  };
  const started = await startServer({ fetchImpl });
  poolRef = started.pool;
  t.after(started.close);

  const { status, body } = await postJson(`${started.base}/initialize`, validDonation);
  assert.equal(status, 201);
  assert.equal(body.authorization_url, "https://checkout.paystack.com/test123");
  assert.match(body.reference, /^ICOC-\d+-[0-9A-F]{12}$/);
  assert.equal(body.amount_minor, 2550);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.paystack.co/transaction/initialize");
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${TEST_SECRET}`);
  const sent = JSON.parse(calls[0].init.body);
  assert.equal(sent.amount, 2550);
  assert.equal(sent.currency, "USD");
  assert.equal(sent.reference, body.reference);
  assert.match(sent.callback_url, /give-thank-you\.html$/);
  assert.equal(sent.metadata.category, "tithes");
});

test("POST /initialize returns honest 503 when the secret key is not configured", async (t) => {
  let fetchCalled = false;
  const { base, pool, close } = await startServer({
    env: { PAYSTACK_SECRET_KEY: "" },
    fetchImpl: async () => { fetchCalled = true; return jsonResponse({}); },
  });
  t.after(close);
  const { status, body } = await postJson(`${base}/initialize`, validDonation);
  assert.equal(status, 503);
  assert.equal(body.success, false);
  assert.equal(fetchCalled, false);
  assert.equal(pool.rows.length, 0);
});

test("POST /initialize marks the donation failed when Paystack rejects it", async (t) => {
  const { base, pool, close } = await startServer({
    fetchImpl: async () => jsonResponse({ status: false, message: "Invalid key" }, 401),
  });
  t.after(close);
  const { status, body } = await postJson(`${base}/initialize`, validDonation);
  assert.equal(status, 502);
  assert.equal(body.success, false);
  assert.equal(pool.rows.length, 1);
  assert.equal(pool.rows[0].status, "failed");
  assert.equal(pool.rows[0].paystack_status, "initialize_failed");
});

test("POST /initialize validates input and rate-limits per IP", async (t) => {
  const { base, close } = await startServer({
    env: { PAYSTACK_RATE_LIMIT_MAX: "2" },
    fetchImpl: async () =>
      jsonResponse({ status: true, data: { authorization_url: "https://checkout.paystack.com/x" } }),
  });
  t.after(close);
  const invalid = await postJson(`${base}/initialize`, { ...validDonation, amount: 0 });
  assert.equal(invalid.status, 400);
  assert.equal((await postJson(`${base}/initialize`, validDonation)).status, 201);
  // Invalid attempt counted too: third attempt in the window is limited.
  assert.equal((await postJson(`${base}/initialize`, validDonation)).status, 429);
});

// ---------------------------------------------------------------------------
// Verify
// ---------------------------------------------------------------------------

async function seedPendingDonation(started) {
  const { body } = await postJson(`${started.base}/initialize`, validDonation);
  return body.reference;
}

test("GET /verify marks success, returns a receipt, and emails it once", async (t) => {
  const calls = [];
  let reference;
  const fetchImpl = async (url, init) => {
    calls.push(url);
    if (url.endsWith("/transaction/initialize")) {
      return jsonResponse({ status: true, data: { authorization_url: "https://checkout.paystack.com/x" } });
    }
    if (url.includes("/transaction/verify/")) {
      return jsonResponse({
        status: true,
        data: {
          reference, amount: 2550, currency: "USD", status: "success",
          channel: "card", paid_at: "2026-12-27T10:00:00.000Z", id: 12345,
        },
      });
    }
    if (url.includes("api.resend.com")) return jsonResponse({ id: "email_1" });
    throw new Error(`Unexpected fetch: ${url}`);
  };
  const started = await startServer({
    env: { RESEND_API_KEY: "re_test", EMAIL_FROM: "Church <giving@example.org>" },
    fetchImpl,
  });
  t.after(started.close);
  reference = await seedPendingDonation(started);

  const first = await fetch(`${started.base}/verify/${reference}`);
  const firstBody = await first.json();
  assert.equal(first.status, 200);
  assert.equal(firstBody.verified, true);
  assert.equal(firstBody.receipt.reference, reference);
  assert.equal(firstBody.receipt.amount, 25.5);
  assert.equal(firstBody.receipt.category, "tithes");
  assert.equal(started.pool.rows[0].status, "success");

  const callsAfterFirst = calls.length;
  const second = await fetch(`${started.base}/verify/${reference}`);
  assert.equal((await second.json()).verified, true);
  // Idempotent: no second provider call and no second receipt email.
  assert.equal(calls.length, callsAfterFirst);
  assert.equal(calls.filter((url) => url.includes("api.resend.com")).length, 1);
});

test("GET /verify refuses to mark paid on amount mismatch (409, stays pending)", async (t) => {
  const calls = [];
  let reference;
  const fetchImpl = async (url) => {
    calls.push(url);
    if (url.endsWith("/transaction/initialize")) {
      return jsonResponse({ status: true, data: { authorization_url: "https://checkout.paystack.com/x" } });
    }
    return jsonResponse({
      status: true,
      data: { reference, amount: 100, currency: "USD", status: "success", channel: "card" },
    });
  };
  const started = await startServer({ fetchImpl });
  t.after(started.close);
  reference = await seedPendingDonation(started);

  const response = await fetch(`${started.base}/verify/${reference}`);
  const body = await response.json();
  assert.equal(response.status, 409);
  assert.equal(body.verified, false);
  assert.equal(body.receipt, undefined);
  assert.equal(started.pool.rows[0].status, "pending");
});

test("GET /verify returns 404 for an unknown reference", async (t) => {
  const { base, close } = await startServer({
    fetchImpl: async () => { throw new Error("must not be called"); },
  });
  t.after(close);
  const response = await fetch(`${base}/verify/ICOC-unknown`);
  assert.equal(response.status, 404);
});

// ---------------------------------------------------------------------------
// Webhook
// ---------------------------------------------------------------------------

test("POST /webhook rejects a bad signature and is idempotent on duplicates", async (t) => {
  const calls = [];
  let reference;
  const fetchImpl = async (url) => {
    calls.push(url);
    if (url.endsWith("/transaction/initialize")) {
      return jsonResponse({ status: true, data: { authorization_url: "https://checkout.paystack.com/x" } });
    }
    if (url.includes("api.resend.com")) return jsonResponse({ id: "email_1" });
    throw new Error(`Unexpected fetch: ${url}`);
  };
  const started = await startServer({
    env: { RESEND_API_KEY: "re_test", EMAIL_FROM: "Church <giving@example.org>" },
    fetchImpl,
  });
  t.after(started.close);
  reference = await seedPendingDonation(started);

  const payload = JSON.stringify({
    event: "charge.success",
    data: {
      reference, amount: 2550, currency: "USD", status: "success",
      channel: "card", paid_at: "2026-12-27T10:00:00.000Z", id: 999,
    },
  });
  const signature = crypto.createHmac("sha512", TEST_SECRET).update(payload).digest("hex");

  const bad = await postJson(`${started.base}/webhook`, payload, {
    "x-paystack-signature": "0".repeat(128),
  });
  assert.equal(bad.status, 401);
  assert.equal(started.pool.rows[0].status, "pending");

  const good = await postJson(`${started.base}/webhook`, payload, {
    "x-paystack-signature": signature,
  });
  assert.equal(good.status, 200);
  assert.equal(good.body.duplicate, false);
  assert.equal(started.pool.rows[0].status, "success");

  const duplicate = await postJson(`${started.base}/webhook`, payload, {
    "x-paystack-signature": signature,
  });
  assert.equal(duplicate.status, 200);
  assert.equal(duplicate.body.duplicate, true);
  assert.equal(started.pool.rows[0].status, "success");
  // Receipt email sent exactly once across both deliveries.
  assert.equal(calls.filter((url) => url.includes("api.resend.com")).length, 1);
});

// ---------------------------------------------------------------------------
// Admin history
// ---------------------------------------------------------------------------

test("GET /history requires an admin with donations access (401 / 403)", async (t) => {
  const fetchImpl = async () => jsonResponse({});
  const anonymous = await startServer({ fetchImpl, adminModules: null });
  t.after(anonymous.close);
  assert.equal((await fetch(`${anonymous.base}/history`)).status, 401);

  const noAccess = await startServer({ fetchImpl, adminModules: ["sermons"] });
  t.after(noAccess.close);
  const forbidden = await fetch(`${noAccess.base}/history`);
  assert.equal(forbidden.status, 403);
  assert.equal((await fetch(`${noAccess.base}/history/ICOC-x`)).status, 403);
});

test("GET /history filters, totals, campaign progress, CSV, and detail", async (t) => {
  let reference;
  const fetchImpl = async (url) => {
    if (url.endsWith("/transaction/initialize")) {
      return jsonResponse({ status: true, data: { authorization_url: "https://checkout.paystack.com/x" } });
    }
    if (url.includes("/transaction/verify/")) {
      return jsonResponse({
        status: true,
        data: { reference, amount: 2550, currency: "USD", status: "success", channel: "card" },
      });
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };
  const started = await startServer({
    env: { PAYSTACK_GOAL_TITHES: "100" },
    fetchImpl,
    adminModules: ["donations"],
  });
  t.after(started.close);
  reference = await seedPendingDonation(started);
  await fetch(`${started.base}/verify/${reference}`);
  // A second, still-pending offering.
  await postJson(`${started.base}/initialize`, {
    ...validDonation, category: "offerings", amount: 10, email: "second@example.org",
  });

  const history = await (await fetch(`${started.base}/history?category=tithes`)).json();
  assert.equal(history.success, true);
  assert.equal(history.donations.length, 1);
  assert.equal(history.donations[0].reference, reference);
  assert.equal(history.pagination.total, 1);
  assert.equal(history.totals_by_status.success.total_minor, 2550);
  const tithes = history.campaigns.find((campaign) => campaign.category === "tithes");
  assert.equal(tithes.raised, 25.5);
  assert.equal(tithes.goal, 100);
  assert.equal(tithes.progress_percent, 25.5);

  const searched = await (await fetch(`${started.base}/history?search=second@example.org`)).json();
  assert.equal(searched.donations.length, 1);
  assert.equal(searched.donations[0].status, "pending");

  const csv = await fetch(`${started.base}/history?format=csv`);
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get("content-type"), /text\/csv/);
  const csvText = await csv.text();
  assert.match(csvText, /^reference,category,donor_name/);
  assert.ok(csvText.includes(reference));

  const detail = await (await fetch(`${started.base}/history/${reference}`)).json();
  assert.equal(detail.donation.status, "success");
  assert.equal((await fetch(`${started.base}/history/ICOC-missing`)).status, 404);
});
