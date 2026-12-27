"use strict";

/**
 * Paystack donations backend module.
 *
 * Self-contained: the parent (server.js) only has to wire it up:
 *
 *   const { initializePaystack, createPaystackRouter } = require("./paystack");
 *   await initializePaystack(pool);                       // additive DDL
 *   app.use("/api/payments", createPaystackRouter(pool, {
 *     requireAdmin, hasAdminModuleAccess,
 *   }));
 *
 * Requirements from the host app:
 *   - express.json() must populate req.rawBody (Buffer) for webhook
 *     signature verification, e.g.
 *       express.json({ verify: (req, _res, buf) => { req.rawBody = Buffer.from(buf); } })
 *   - pool is a pg Pool (anything with query(text, params) -> { rows }).
 *
 * No card data ever touches this server: donors pay on Paystack's hosted
 * checkout (authorization_url) and we only verify the result server-side.
 * The secret key is read from the environment and never returned to clients.
 *
 * See ../PAYSTACK.md for configuration and endpoint documentation.
 */

const crypto = require("node:crypto");
const express = require("express");

const CATEGORIES = Object.freeze([
  "tithes",
  "offerings",
  "general",
  "development",
  "campaigns",
]);

const STATUSES = Object.freeze(["pending", "success", "failed", "abandoned"]);

const PAYSTACK_BASE_URL = "https://api.paystack.co";
const RESEND_URL = "https://api.resend.com/emails";
const DEFAULT_CALLBACK_URL =
  "https://isaacnyongesa459-jpg.github.io/imperishable-church-website/give-thank-you.html";

const DEFAULT_MAX_AMOUNT_MAJOR = 10000; // PAYSTACK_MAX_AMOUNT (major units)
const DEFAULT_RATE_LIMIT_MAX = 10; // initialize attempts per IP per window
const DEFAULT_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

// ---------------------------------------------------------------------------
// Pure helpers (exported for tests)
// ---------------------------------------------------------------------------

function cleanText(value, maxLength) {
  if (typeof value !== "string") return "";
  // Strip control characters, trim, and hard-cap length.
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, maxLength);
}

function isValidEmail(email) {
  return (
    typeof email === "string" &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
  );
}

function currencyOf(env) {
  const raw = cleanText((env && env.PAYSTACK_CURRENCY) || "USD", 3).toUpperCase();
  return /^[A-Z]{3}$/.test(raw) ? raw : "USD";
}

function maxAmountMajor(env) {
  const parsed = Number(env && env.PAYSTACK_MAX_AMOUNT);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_AMOUNT_MAJOR;
}

/**
 * Validate an initialize-donation request body.
 *
 * Amount is accepted in MAJOR units as `amount` (e.g. 25 or "25.50"), or
 * explicitly in minor units as `amount_minor` (integer). It is stored and
 * sent to Paystack in minor units (amount x 100).
 *
 * Returns { valid, errors: [string], value: {...} | null }.
 */
function validateInitialize(body, env = process.env) {
  const errors = [];
  const input = body && typeof body === "object" ? body : {};

  const donorName = cleanText(input.name ?? input.donor_name, 100);
  if (donorName.length < 2) errors.push("A donor name of at least 2 characters is required.");

  const email = cleanText(input.email, 254).toLowerCase();
  if (!isValidEmail(email)) errors.push("A valid email address is required.");

  const category = cleanText(input.category || "general", 32).toLowerCase();
  if (!CATEGORIES.includes(category)) {
    errors.push(`Category must be one of: ${CATEGORIES.join(", ")}.`);
  }

  const phone = cleanText(input.phone, 25);
  if (phone && !/^\+?[\d\s()-]{7,25}$/.test(phone)) {
    errors.push("Phone number is not valid.");
  }

  const message = cleanText(input.message, 500);

  const maxMajor = maxAmountMajor(env);
  let amountMinor = null;
  if (input.amount_minor !== undefined && input.amount_minor !== null && input.amount_minor !== "") {
    const minor = Number(input.amount_minor);
    if (!Number.isInteger(minor) || minor <= 0) {
      errors.push("Amount must be greater than zero.");
    } else if (minor > Math.round(maxMajor * 100)) {
      errors.push(`Amount must not exceed ${maxMajor} ${currencyOf(env)}.`);
    } else {
      amountMinor = minor;
    }
  } else {
    const major = Number(input.amount);
    if (!Number.isFinite(major) || major <= 0) {
      errors.push("Amount must be greater than zero.");
    } else if (major > maxMajor) {
      errors.push(`Amount must not exceed ${maxMajor} ${currencyOf(env)}.`);
    } else {
      amountMinor = Math.round(major * 100);
      if (amountMinor <= 0) errors.push("Amount is too small.");
    }
  }

  if (errors.length > 0) return { valid: false, errors, value: null };
  return {
    valid: true,
    errors: [],
    value: {
      donor_name: donorName,
      email,
      phone: phone || null,
      message: message || null,
      category,
      amount_minor: amountMinor,
      currency: currencyOf(env),
    },
  };
}

/**
 * Verify a Paystack webhook signature: HMAC SHA512 (hex) of the raw request
 * body, keyed with the secret key, compared in constant time.
 */
function verifySignature(rawBody, signature, secret) {
  if (!secret || typeof signature !== "string" || !signature) return false;
  if (rawBody === undefined || rawBody === null) return false;
  const bodyBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), "utf8");
  const expected = crypto.createHmac("sha512", secret).update(bodyBuffer).digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  const signatureBuffer = Buffer.from(signature.trim().toLowerCase(), "utf8");
  return (
    expectedBuffer.length === signatureBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, signatureBuffer)
  );
}

function generateReference() {
  return `ICOC-${Date.now()}-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
}

function modeOf(secret) {
  if (!secret) return "not_configured";
  if (secret.startsWith("sk_test_")) return "test";
  if (secret.startsWith("sk_live_")) return "live";
  return "unknown";
}

/** Map a Paystack transaction status onto our donation status. */
function mapPaystackStatus(status) {
  switch (String(status || "").toLowerCase()) {
    case "success":
      return "success";
    case "failed":
    case "reversed":
      return "failed";
    case "abandoned":
      return "abandoned";
    default:
      // pending, processing, ongoing, queued, unknown -> still pending
      return "pending";
  }
}

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------

async function initializePaystack(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS paystack_donations (
      id BIGSERIAL PRIMARY KEY,
      reference VARCHAR(80) NOT NULL UNIQUE,
      category VARCHAR(32) NOT NULL DEFAULT 'general'
        CHECK (category IN ('tithes', 'offerings', 'general', 'development', 'campaigns')),
      donor_name VARCHAR(100) NOT NULL,
      email VARCHAR(254) NOT NULL,
      phone VARCHAR(25),
      message VARCHAR(500),
      amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
      currency VARCHAR(3) NOT NULL DEFAULT 'USD',
      status VARCHAR(16) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'success', 'failed', 'abandoned')),
      paystack_status VARCHAR(32),
      channel VARCHAR(32),
      paid_at TIMESTAMPTZ,
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(
    "CREATE INDEX IF NOT EXISTS idx_paystack_donations_status_created ON paystack_donations (status, created_at DESC)"
  );
  await pool.query(
    "CREATE INDEX IF NOT EXISTS idx_paystack_donations_category_status ON paystack_donations (category, status)"
  );
  await pool.query(
    "CREATE INDEX IF NOT EXISTS idx_paystack_donations_email ON paystack_donations (email)"
  );
}

function normalizeRow(row) {
  if (!row) return null;
  return {
    ...row,
    id: row.id === undefined || row.id === null ? row.id : Number(row.id),
    amount_minor: Number(row.amount_minor),
    metadata:
      row.metadata && typeof row.metadata === "object" ? row.metadata : {},
  };
}

async function findByReference(pool, reference) {
  const result = await pool.query(
    "/* paystack:select-by-reference */ SELECT * FROM paystack_donations WHERE reference = $1",
    [reference]
  );
  return normalizeRow(result.rows[0]);
}

async function insertDonation(pool, value, reference) {
  const result = await pool.query(
    `/* paystack:insert */ INSERT INTO paystack_donations
       (reference, category, donor_name, email, phone, message, amount_minor, currency, status, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9::jsonb)
     RETURNING *`,
    [
      reference,
      value.category,
      value.donor_name,
      value.email,
      value.phone,
      value.message,
      value.amount_minor,
      value.currency,
      JSON.stringify({ source: "paystack", category: value.category }),
    ]
  );
  return normalizeRow(result.rows[0]);
}

/**
 * Idempotent status transition.
 *
 * Rules: success is terminal (never downgraded); failed/abandoned are
 * terminal except that a later verified success may still upgrade them
 * (e.g. webhook arrives after a premature verify); pending may move
 * anywhere. A repeat of the current status is a no-op.
 *
 * The UPDATE is conditional on the status we read, so concurrent
 * verify/webhook calls cannot double-transition (and therefore cannot
 * double-send the receipt email).
 *
 * Returns { row, transitioned, firstSuccess }.
 */
async function transitionStatus(pool, current, nextStatus, details = {}) {
  const noOp = { row: current, transitioned: false, firstSuccess: false };
  if (!current || !STATUSES.includes(nextStatus)) return noOp;
  if (current.status === nextStatus) return noOp;
  if (current.status === "success") return noOp;
  if (
    (current.status === "failed" || current.status === "abandoned") &&
    nextStatus !== "success"
  ) {
    return noOp;
  }

  const metadata = {
    ...current.metadata,
    ...(details.metadata || {}),
  };
  const result = await pool.query(
    `/* paystack:update-status */ UPDATE paystack_donations
        SET status = $2,
            paystack_status = $3,
            channel = COALESCE($4, channel),
            paid_at = COALESCE($5, paid_at),
            metadata = $6::jsonb,
            updated_at = NOW()
      WHERE reference = $1 AND status = $7
      RETURNING *`,
    [
      current.reference,
      nextStatus,
      details.paystack_status || nextStatus,
      details.channel || null,
      details.paid_at || null,
      JSON.stringify(metadata),
      current.status,
    ]
  );
  if (!result.rows[0]) {
    // Lost a race: another request transitioned first. Re-read, no-op.
    const fresh = await findByReference(pool, current.reference);
    return { row: fresh || current, transitioned: false, firstSuccess: false };
  }
  return {
    row: normalizeRow(result.rows[0]),
    transitioned: true,
    firstSuccess: nextStatus === "success" && current.status !== "success",
  };
}

// ---------------------------------------------------------------------------
// Email receipt (optional, env-gated, never fatal)
// ---------------------------------------------------------------------------

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

async function sendReceiptEmail(fetchImpl, env, row) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return false;
  const amount = (row.amount_minor / 100).toFixed(2);
  const lines = [
    `Thank you, ${row.donor_name}, for your ${row.category} donation.`,
    "",
    `Amount: ${row.currency} ${amount}`,
    `Reference: ${row.reference}`,
    row.paid_at ? `Date: ${new Date(row.paid_at).toISOString()}` : null,
    "",
    "Imperishable Crown Outreach Baptist Church",
  ].filter((line) => line !== null);
  try {
    const response = await fetchImpl(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [row.email],
        subject: `Donation receipt ${row.reference}`,
        text: lines.join("\n"),
        html: lines.map((line) => `<p>${escapeHtml(line)}</p>`).join(""),
      }),
    });
    if (response && response.ok === false) {
      console.error(`Paystack receipt email failed for ${row.reference}: HTTP ${response.status}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error(`Paystack receipt email failed for ${row.reference}: ${error.message}`);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

function createPaystackRouter(pool, options = {}) {
  const {
    requireAdmin,
    hasAdminModuleAccess,
    fetchImpl = typeof fetch === "function" ? fetch : null,
    env = process.env,
  } = options;

  const router = express.Router();
  const secret = () => cleanText(env.PAYSTACK_SECRET_KEY, 200) || null;

  const rateLimitMax = Number(env.PAYSTACK_RATE_LIMIT_MAX) > 0
    ? Number(env.PAYSTACK_RATE_LIMIT_MAX)
    : DEFAULT_RATE_LIMIT_MAX;
  const rateLimitWindowMs = Number(env.PAYSTACK_RATE_LIMIT_WINDOW_MS) > 0
    ? Number(env.PAYSTACK_RATE_LIMIT_WINDOW_MS)
    : DEFAULT_RATE_LIMIT_WINDOW_MS;
  const initializeAttempts = new Map(); // ip -> [timestamps]

  function rateLimited(req) {
    const now = Date.now();
    const ip = req.ip || (req.socket && req.socket.remoteAddress) || "unknown";
    const recent = (initializeAttempts.get(ip) || []).filter(
      (ts) => now - ts < rateLimitWindowMs
    );
    if (recent.length >= rateLimitMax) {
      initializeAttempts.set(ip, recent);
      return true;
    }
    recent.push(now);
    initializeAttempts.set(ip, recent);
    if (initializeAttempts.size > 10000) {
      for (const [key, stamps] of initializeAttempts) {
        if (stamps.every((ts) => now - ts >= rateLimitWindowMs)) {
          initializeAttempts.delete(key);
        }
      }
    }
    return false;
  }

  async function paystackRequest(path, init = {}) {
    if (!fetchImpl) throw new Error("fetch is not available");
    const response = await fetchImpl(`${PAYSTACK_BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${secret()}`,
        "Content-Type": "application/json",
        ...(init.headers || {}),
      },
      signal:
        typeof AbortSignal !== "undefined" && AbortSignal.timeout
          ? AbortSignal.timeout(15000)
          : undefined,
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    return { ok: Boolean(response.ok), status: response.status, payload };
  }

  function receiptOf(row) {
    return {
      reference: row.reference,
      donor_name: row.donor_name,
      email: row.email,
      category: row.category,
      amount: row.amount_minor / 100,
      amount_minor: row.amount_minor,
      currency: row.currency,
      status: row.status,
      channel: row.channel || null,
      paid_at: row.paid_at || null,
    };
  }

  function adminGuard(req, res, next) {
    if (typeof requireAdmin !== "function" || typeof hasAdminModuleAccess !== "function") {
      return res.status(503).json({
        success: false,
        message: "Administrator access is not configured for payments.",
      });
    }
    return requireAdmin(req, res, (error) => {
      if (error) return next(error);
      if (!hasAdminModuleAccess(req.admin, "donations")) {
        return res.status(403).json({
          success: false,
          message: "Your administrator role cannot access donations.",
        });
      }
      return next();
    });
  }

  // -- GET /health ---------------------------------------------------------
  router.get("/health", (_req, res) => {
    const key = secret();
    return res.json({
      success: true,
      configured: Boolean(key),
      mode: modeOf(key),
      currency: currencyOf(env),
    });
  });

  // -- POST /initialize ----------------------------------------------------
  router.post("/initialize", async (req, res) => {
    try {
      if (rateLimited(req)) {
        return res.status(429).json({
          success: false,
          message: "Too many donation attempts. Please wait a few minutes and try again.",
        });
      }
      const { valid, errors, value } = validateInitialize(req.body, env);
      if (!valid) {
        return res.status(400).json({ success: false, message: errors[0], errors });
      }
      if (!secret()) {
        return res.status(503).json({
          success: false,
          message: "Online card donations are not configured yet. Please use another giving option.",
        });
      }

      const reference = generateReference();
      // Record the pending donation BEFORE calling Paystack, so a verified
      // payment can always be matched back to an amount we asked for.
      const pending = await insertDonation(pool, value, reference);

      const callbackUrl =
        cleanText(env.PAYSTACK_CALLBACK_URL, 500) ||
        (cleanText(env.FRONTEND_ORIGIN, 300)
          ? `${cleanText(env.FRONTEND_ORIGIN, 300).replace(/\/+$/, "")}/give-thank-you.html`
          : DEFAULT_CALLBACK_URL);

      let result;
      try {
        result = await paystackRequest("/transaction/initialize", {
          method: "POST",
          body: JSON.stringify({
            email: value.email,
            amount: value.amount_minor,
            currency: value.currency,
            reference,
            callback_url: callbackUrl,
            metadata: {
              donor_name: value.donor_name,
              category: value.category,
              phone: value.phone,
              message: value.message,
            },
          }),
        });
      } catch (error) {
        console.error(`Paystack initialize request failed for ${reference}: ${error.message}`);
        result = null;
      }

      const authorizationUrl =
        result && result.ok && result.payload && result.payload.data
          ? result.payload.data.authorization_url
          : null;
      if (!authorizationUrl) {
        await transitionStatus(pool, pending, "failed", {
          paystack_status: "initialize_failed",
          metadata: { initialize_error: true },
        }).catch((error) =>
          console.error(`Paystack mark-failed failed for ${reference}: ${error.message}`)
        );
        return res.status(502).json({
          success: false,
          message: "The payment provider could not start this donation. Please try again.",
          reference,
        });
      }

      return res.status(201).json({
        success: true,
        authorization_url: authorizationUrl,
        reference,
        amount: value.amount_minor / 100,
        amount_minor: value.amount_minor,
        currency: value.currency,
        category: value.category,
      });
    } catch (error) {
      console.error("Paystack initialize error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Unable to start this donation. Please try again.",
      });
    }
  });

  // -- GET /verify/:reference ----------------------------------------------
  router.get("/verify/:reference", async (req, res) => {
    try {
      const reference = cleanText(req.params.reference, 80);
      const row = await findByReference(pool, reference);
      if (!row) {
        return res.status(404).json({ success: false, message: "Donation reference not found." });
      }
      if (row.status === "success") {
        // Already verified (e.g. by webhook): idempotent, no provider call.
        return res.json({ success: true, verified: true, receipt: receiptOf(row) });
      }
      if (!secret()) {
        return res.status(503).json({
          success: false,
          message: "Online card donations are not configured yet.",
        });
      }

      let result;
      try {
        result = await paystackRequest(
          `/transaction/verify/${encodeURIComponent(reference)}`,
          { method: "GET" }
        );
      } catch (error) {
        console.error(`Paystack verify request failed for ${reference}: ${error.message}`);
        return res.status(502).json({
          success: false,
          verified: false,
          message: "The payment provider could not be reached to verify this donation.",
          reference,
        });
      }
      const data = result.payload && result.payload.data;
      if (!result.ok || !data) {
        return res.status(502).json({
          success: false,
          verified: false,
          message: "The payment provider could not verify this donation.",
          reference,
        });
      }

      const outcome = await applyProviderResult(pool, row, data);
      if (outcome.mismatch) {
        return res.status(409).json({
          success: false,
          verified: false,
          error: "mismatch",
          message:
            "The payment details do not match this donation record, so it has not been marked as paid. Please contact the church office with your reference.",
          reference,
        });
      }
      if (outcome.firstSuccess) {
        await sendReceiptEmail(fetchImpl, env, outcome.row);
      }
      if (outcome.row.status === "success") {
        return res.json({ success: true, verified: true, receipt: receiptOf(outcome.row) });
      }
      return res.json({
        success: true,
        verified: false,
        status: outcome.row.status,
        reference,
      });
    } catch (error) {
      console.error("Paystack verify error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Unable to verify this donation. Please try again.",
      });
    }
  });

  /**
   * Shared verify/webhook logic: confirm the provider result matches the
   * amount/currency/reference we recorded, then transition idempotently.
   * On mismatch nothing is marked paid.
   */
  async function applyProviderResult(poolRef, row, data) {
    const providerReference = cleanText(data.reference, 80);
    const providerAmount = Number(data.amount);
    const providerCurrency = cleanText(data.currency, 3).toUpperCase();
    const mismatch =
      providerReference !== row.reference ||
      !Number.isInteger(providerAmount) ||
      providerAmount !== row.amount_minor ||
      providerCurrency !== String(row.currency).toUpperCase();
    if (mismatch) {
      console.error(
        `Paystack mismatch for ${row.reference}: provider amount=${data.amount} currency=${data.currency} reference=${data.reference}; recorded amount_minor=${row.amount_minor} currency=${row.currency}`
      );
      return { mismatch: true, row, transitioned: false, firstSuccess: false };
    }
    const nextStatus = mapPaystackStatus(data.status);
    const paidAt =
      nextStatus === "success"
        ? data.paid_at || data.paidAt || new Date().toISOString()
        : null;
    const transition = await transitionStatus(poolRef, row, nextStatus, {
      paystack_status: cleanText(data.status, 32) || nextStatus,
      channel: cleanText(data.channel, 32) || null,
      paid_at: paidAt,
      metadata: {
        paystack_id: data.id === undefined ? null : data.id,
        gateway_response: cleanText(data.gateway_response, 120) || null,
      },
    });
    return { mismatch: false, ...transition };
  }

  // -- POST /webhook ---------------------------------------------------------
  router.post("/webhook", async (req, res) => {
    try {
      if (!secret()) {
        return res.status(503).json({ success: false, message: "Payments are not configured." });
      }
      const signature = req.get ? req.get("x-paystack-signature") : req.headers["x-paystack-signature"];
      if (!verifySignature(req.rawBody, signature, secret())) {
        return res.status(401).json({ success: false, message: "Invalid webhook signature." });
      }
      let event = req.body;
      if (!event || typeof event !== "object" || !event.event) {
        try {
          event = JSON.parse(Buffer.from(req.rawBody).toString("utf8"));
        } catch {
          event = null;
        }
      }
      const data = event && event.data;
      const reference = data ? cleanText(data.reference, 80) : "";
      if (!reference) {
        return res.json({ success: true, received: true, ignored: true });
      }
      const row = await findByReference(pool, reference);
      if (!row) {
        // Acknowledge so Paystack stops retrying a reference we never issued.
        return res.json({ success: true, received: true, ignored: true });
      }
      // charge.success carries data.status === "success"; other charge
      // events carry their own status. Non-charge events are acknowledged.
      if (!String(event.event).startsWith("charge.")) {
        return res.json({ success: true, received: true, ignored: true });
      }
      const providerData = { ...data };
      if (event.event === "charge.success" && !providerData.status) {
        providerData.status = "success";
      }
      const outcome = await applyProviderResult(pool, row, providerData);
      if (outcome.firstSuccess) {
        await sendReceiptEmail(fetchImpl, env, outcome.row);
      }
      // Valid signature always gets 200 (even on mismatch/duplicate), so
      // Paystack does not retry; mismatches are logged for investigation.
      return res.json({
        success: true,
        received: true,
        duplicate: !outcome.transitioned,
        mismatch: Boolean(outcome.mismatch),
      });
    } catch (error) {
      console.error("Paystack webhook error:", error.message);
      return res.status(500).json({ success: false, message: "Webhook processing failed." });
    }
  });

  // -- Admin history ---------------------------------------------------------
  function historyFilters(query) {
    const conditions = [];
    const params = [];
    const add = (condition, value) => {
      params.push(value);
      conditions.push(condition.replace("?", `$${params.length}`));
    };
    const category = cleanText(query.category, 32).toLowerCase();
    if (category && CATEGORIES.includes(category)) add("category = ?", category);
    const status = cleanText(query.status, 16).toLowerCase();
    if (status && STATUSES.includes(status)) add("status = ?", status);
    const from = cleanText(query.from, 32);
    if (from && !Number.isNaN(Date.parse(from))) add("created_at >= ?", new Date(from).toISOString());
    const to = cleanText(query.to, 32);
    if (to && !Number.isNaN(Date.parse(to))) {
      // Date-only "to" is inclusive of that whole day.
      const toDate = new Date(to);
      if (/^\d{4}-\d{2}-\d{2}$/.test(to)) toDate.setUTCDate(toDate.getUTCDate() + 1);
      add("created_at < ?", toDate.toISOString());
    }
    const search = cleanText(query.search, 100);
    if (search) {
      params.push(`%${search.replace(/[%_\\]/g, "\\$&")}%`);
      const placeholder = `$${params.length}`;
      conditions.push(
        `(donor_name ILIKE ${placeholder} OR email ILIKE ${placeholder} OR reference ILIKE ${placeholder})`
      );
    }
    return {
      where: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
      params,
    };
  }

  function publicDonation(row) {
    const normalized = normalizeRow(row);
    return {
      id: normalized.id,
      reference: normalized.reference,
      category: normalized.category,
      donor_name: normalized.donor_name,
      email: normalized.email,
      phone: normalized.phone || null,
      message: normalized.message || null,
      amount: normalized.amount_minor / 100,
      amount_minor: normalized.amount_minor,
      currency: normalized.currency,
      status: normalized.status,
      paystack_status: normalized.paystack_status || null,
      channel: normalized.channel || null,
      paid_at: normalized.paid_at || null,
      created_at: normalized.created_at,
      updated_at: normalized.updated_at,
    };
  }

  function csvCell(value) {
    let text = value === null || value === undefined ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; // spreadsheet formula guard
    return `"${text.replace(/"/g, '""')}"`;
  }

  router.get("/history", adminGuard, async (req, res) => {
    try {
      const { where, params } = historyFilters(req.query || {});
      const format = cleanText(req.query.format, 10).toLowerCase();

      if (format === "csv") {
        const result = await pool.query(
          `/* paystack:history-list */ SELECT * FROM paystack_donations ${where}
            ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
          [...params, 5000, 0]
        );
        const header = [
          "reference", "category", "donor_name", "email", "phone", "message",
          "amount", "currency", "status", "channel", "paid_at", "created_at",
        ];
        const lines = [header.join(",")];
        for (const row of result.rows) {
          const donation = publicDonation(row);
          lines.push(header.map((key) => csvCell(donation[key])).join(","));
        }
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="paystack-donations.csv"'
        );
        return res.send(lines.join("\r\n"));
      }

      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
      const offset = (page - 1) * limit;

      const [listResult, countResult, totalsResult, campaignResult] = await Promise.all([
        pool.query(
          `/* paystack:history-list */ SELECT * FROM paystack_donations ${where}
            ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
          [...params, limit, offset]
        ),
        pool.query(
          `/* paystack:history-count */ SELECT COUNT(*)::int AS count FROM paystack_donations ${where}`,
          params
        ),
        // Totals respect the active filters.
        pool.query(
          `/* paystack:history-totals */ SELECT status, COUNT(*)::int AS count,
                  COALESCE(SUM(amount_minor), 0)::bigint AS total_minor
             FROM paystack_donations ${where} GROUP BY status`,
          params
        ),
        // Campaign progress is overall (unfiltered) successful giving.
        pool.query(
          `/* paystack:campaign-progress */ SELECT category, COUNT(*)::int AS count,
                  COALESCE(SUM(amount_minor), 0)::bigint AS total_minor
             FROM paystack_donations WHERE status = 'success' GROUP BY category`,
          []
        ),
      ]);

      const total = Number(countResult.rows[0] ? countResult.rows[0].count : 0);
      const totalsByStatus = {};
      for (const status of STATUSES) {
        totalsByStatus[status] = { count: 0, total_minor: 0, total: 0 };
      }
      for (const row of totalsResult.rows) {
        if (totalsByStatus[row.status]) {
          totalsByStatus[row.status] = {
            count: Number(row.count),
            total_minor: Number(row.total_minor),
            total: Number(row.total_minor) / 100,
          };
        }
      }

      const raisedByCategory = new Map(
        campaignResult.rows.map((row) => [
          row.category,
          { count: Number(row.count), total_minor: Number(row.total_minor) },
        ])
      );
      // Goals: PAYSTACK_GOAL_<CATEGORY> in MAJOR units (e.g. 50000 = 50,000.00).
      const campaigns = CATEGORIES.map((category) => {
        const raised = raisedByCategory.get(category) || { count: 0, total_minor: 0 };
        const goalMajor = Number(env[`PAYSTACK_GOAL_${category.toUpperCase()}`]);
        const goalMinor =
          Number.isFinite(goalMajor) && goalMajor > 0 ? Math.round(goalMajor * 100) : null;
        return {
          category,
          donations: raised.count,
          raised_minor: raised.total_minor,
          raised: raised.total_minor / 100,
          goal_minor: goalMinor,
          goal: goalMinor === null ? null : goalMinor / 100,
          remaining_minor:
            goalMinor === null ? null : Math.max(0, goalMinor - raised.total_minor),
          progress_percent:
            goalMinor === null
              ? null
              : Math.min(100, Math.round((raised.total_minor / goalMinor) * 1000) / 10),
          currency: currencyOf(env),
        };
      });

      return res.json({
        success: true,
        donations: listResult.rows.map(publicDonation),
        pagination: {
          page,
          limit,
          total,
          total_pages: Math.max(1, Math.ceil(total / limit)),
        },
        totals_by_status: totalsByStatus,
        campaigns,
        currency: currencyOf(env),
      });
    } catch (error) {
      console.error("Paystack history error:", error.message);
      return res.status(500).json({ success: false, message: "Unable to load donation history." });
    }
  });

  router.get("/history/:reference", adminGuard, async (req, res) => {
    try {
      const row = await findByReference(pool, cleanText(req.params.reference, 80));
      if (!row) {
        return res.status(404).json({ success: false, message: "Donation reference not found." });
      }
      return res.json({ success: true, donation: publicDonation(row) });
    } catch (error) {
      console.error("Paystack history detail error:", error.message);
      return res.status(500).json({ success: false, message: "Unable to load this donation." });
    }
  });

  return router;
}

module.exports = {
  initializePaystack,
  createPaystackRouter,
  validateInitialize,
  verifySignature,
  CATEGORIES,
  STATUSES,
  mapPaystackStatus,
  generateReference,
};
