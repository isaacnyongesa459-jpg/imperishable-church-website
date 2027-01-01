"use strict";

/**
 * SadeNet readiness tests — run with:
 *   node --test tests/sadenet.test.js   (from mpesa-backend/)
 * No database, network or credentials are involved.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const backendDir = path.join(__dirname, "..");
const serverSource = fs.readFileSync(path.join(backendDir, "server.js"), "utf8");
const pkg = JSON.parse(fs.readFileSync(path.join(backendDir, "package.json"), "utf8"));
const guide = fs.readFileSync(path.join(backendDir, "SADENET.md"), "utf8");

test("server binds 0.0.0.0 on the platform-assigned $PORT", () => {
  assert.match(serverSource, /const PORT = process\.env\.PORT \|\| 3000;/);
  assert.match(serverSource, /app\.listen\(PORT, "0\.0\.0\.0"/);
});

test("start command and Node engine suit a panel deploy", () => {
  assert.equal(pkg.scripts.start, "node server.js");
  assert.match(pkg.engines.node, />=20/);
  assert.ok(pkg.dependencies.express && pkg.dependencies.pg);
});

test("boot fails loudly naming missing required env vars", () => {
  for (const name of [
    "MPESA_SHORTCODE",
    "MPESA_CONSUMER_KEY",
    "MPESA_CONSUMER_SECRET",
    "MPESA_PASSKEY",
    "DATABASE_URL",
  ]) {
    assert.match(serverSource, new RegExp(`"${name}"`));
  }
  assert.match(serverSource, /Missing required environment variables/);
});

test("health and demo routes exist for post-deploy verification", () => {
  assert.match(serverSource, /app\.get\(\["\/health", "\/api\/health"\]/);
  assert.match(serverSource, /app\.get\("\/admin\/demo"/);
  assert.match(serverSource, /app\.get\(\["\/admin", "\/admin\/login"\]/);
});

test("SADENET.md covers repo, root dir, commands, env names, database, verify and switch", () => {
  assert.match(guide, /isaacnyongesa459-jpg\/imperishable-church-website/);
  assert.match(guide, /Root directory \| `mpesa-backend`/);
  assert.match(guide, /npm install/);
  assert.match(guide, /npm start/);
  for (const name of [
    "DATABASE_URL",
    "MPESA_CALLBACK_BASE_URL",
    "ADMIN_SESSION_SECRET",
    "PAYPAL_CLIENT_SECRET",
    "PAYSTACK_SECRET_KEY",
    "CLOUDINARY_API_SECRET",
    "AI_API_KEY",
  ]) {
    assert.ok(guide.includes(name), `guide names ${name}`);
  }
  assert.match(guide, /External/);
  assert.match(guide, /\/health/);
  assert.match(guide, /\/admin\/demo/);
  assert.match(guide, /api\/payments\/webhook/);
});

test("SADENET.md contains no secret values", () => {
  assert.doesNotMatch(guide, /postgres(ql)?:\/\/[^\s<]+:[^\s<]+@/);
  assert.doesNotMatch(guide, /sk_(test|live)_[A-Za-z0-9]/);
  assert.doesNotMatch(guide, /(SECRET|PASSWORD|PASSKEY|API_KEY)\s*=\s*\S+/);
});
