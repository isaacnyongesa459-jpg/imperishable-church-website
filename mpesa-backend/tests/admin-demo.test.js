"use strict";

/**
 * Tests for the read-only demo dashboard — run with:
 *   node --test tests/admin-demo.test.js   (from mpesa-backend/)
 * No database, network or credentials are involved.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { demoDashboard } = require("../admin-demo");
const adminViews = require("../admin-views");
const serverSource = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");

test("demo dashboard is clearly labelled demo, sample-only and read-only", () => {
  assert.match(demoDashboard, /DEMO — SAMPLE DATA ONLY/);
  assert.match(demoDashboard, /Read-only preview/);
  assert.match(demoDashboard, /not connected to the church database/);
  assert.match(demoDashboard, /no real donations, contacts, prayer requests or member records/i);
  assert.match(demoDashboard, /Sample Donor A/);
});

test("demo dashboard has no forms, scripts, API calls or enabled actions", () => {
  assert.doesNotMatch(demoDashboard, /<form\b/i);
  assert.doesNotMatch(demoDashboard, /<script\b/i);
  assert.doesNotMatch(demoDashboard, /fetch\s*\(/);
  assert.doesNotMatch(demoDashboard, /\/api\//);
  const buttons = demoDashboard.match(/<button\b[^>]*>/gi) || [];
  assert.ok(buttons.length > 0, "expected disabled demo action buttons");
  for (const button of buttons) assert.match(button, /\bdisabled\b/);
});

test("demo route creates no admin session and is registered before protected admin pages", () => {
  const demoRoute = serverSource.indexOf('app.get("/admin/demo"');
  const sectionRoute = serverSource.indexOf('app.get("/admin/:section"');
  assert.ok(demoRoute > -1, "demo route missing");
  assert.ok(sectionRoute > -1, "admin section route missing");
  assert.ok(demoRoute < sectionRoute, "demo route must precede /admin/:section");
  const handler = serverSource.slice(demoRoute, sectionRoute);
  assert.doesNotMatch(handler, /res\.cookie|signAdminPayload|loadAdminSession|requireAdmin|pool\.query/);
  assert.match(handler, /demoDashboard/);
});

test("real admin login is preserved and links to the demo", () => {
  assert.match(adminViews.login, /id="loginForm"/);
  assert.match(adminViews.login, /Administrator Login/);
  assert.match(adminViews.login, /href="\/admin\/demo">View demo dashboard</);
  assert.match(adminViews.login, /sample data, read-only/i);
  assert.match(adminViews.login, /does not sign you in/i);
});

test("demo links back to the real sign-in without claiming credential recovery", () => {
  assert.match(demoDashboard, /href="\/admin\/login"/);
  assert.match(demoDashboard, /demo cannot recover or reset it/i);
});
