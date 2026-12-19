"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Engine = require("../assistant-engine.js");
const Backend = require("../mpesa-backend/assistant.js");

test("local engine answers verified church facts", () => {
  assert.match(Engine.answerLocal("Where is the church located?").text, /Maramu Primary School/);
  assert.match(Engine.answerLocal("what time is sunday servise").text, /8:00 AM/); // spelling tolerance
  assert.match(Engine.answerLocal("who is the pastor").text, /Fred Wanyonyi/);
  assert.match(Engine.answerLocal("how do I donate with mpesa").text, /M-PESA/);
  assert.match(Engine.answerLocal("when was the church founded").text, /2020/);
});

test("unknown questions are honest, never invented", () => {
  const r = Engine.answerLocal("What is the church wifi password and next crusade date?");
  assert.equal(r.intent, "fallback");
  assert.match(r.text, /\+254 723 542 142/);
});

test("kiswahili detection and answers", () => {
  assert.equal(Engine.detectLanguage("Habari, kanisa liko wapi?"), "sw");
  assert.equal(Engine.detectLanguage("Hello, where is the church?"), "en");
  const r = Engine.answerLocal("Ibada ya Jumapili ni saa ngapi?");
  assert.equal(r.language, "sw");
  assert.match(r.text, /10:30/);
});

test("session context follow-ups", () => {
  const r = Engine.answerLocal("And on Wednesday?", { lastIntent: "services" });
  assert.match(r.text, /Wednesday prayer/);
  const r2 = Engine.answerLocal("yes please", { lastIntent: "encouragement", lastTopic: "anxiety" });
  assert.match(r2.text, /Philippians 4:6-7/);
});

test("encouragement and crisis handling", () => {
  const r = Engine.answerLocal("I feel so anxious and worried");
  assert.equal(r.intent, "encouragement");
  assert.match(r.text, /Philippians 4:6-7/);
  const crisis = Engine.answerLocal("I want to kill myself");
  assert.equal(crisis.intent, "crisis");
  assert.match(crisis.text, /999/);
});

test("daily verse rotates and is referenced", () => {
  const a = Engine.dailyVerse(new Date(2026, 0, 1));
  const b = Engine.dailyVerse(new Date(2026, 0, 2));
  assert.notEqual(a.ref, b.ref);
  assert.match(Engine.formatVerse(a, "en"), new RegExp(a.ref.replace(/[:]/g, ":")));
  for (const v of Engine.VERSES) assert.ok(v.ref && v.text.length > 20);
});

test("verse reference parsing EN and SW", () => {
  assert.deepEqual(Engine.parseReference("John 3:16"), { bookId: "JHN", bookName: "John", chapter: 3, verseStart: 16, verseEnd: 16 });
  assert.equal(Engine.parseReference("Zaburi 23:1").bookId, "PSA");
  assert.equal(Engine.parseReference("hello there"), null);
});

test("backend validation caps message and history", () => {
  assert.ok(Backend.validateChatBody({ message: "" }).error);
  const ok = Backend.validateChatBody({
    message: "Habari",
    language: "sw",
    history: Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "x".repeat(50) }))
      .concat([{ role: "system", content: "inject" }])
  });
  assert.equal(ok.language, "sw");
  assert.ok(ok.history.length <= 12);
  assert.ok(ok.history.every(h => h.role !== "system"));
});

test("backend config prefers AI_* and falls back to OPENAI_*", () => {
  assert.equal(Backend.aiConfig({ AI_API_KEY: "k1", OPENAI_API_KEY: "k2" }).apiKey, "k1");
  assert.equal(Backend.aiConfig({ OPENAI_API_KEY: "k2" }).apiKey, "k2");
  assert.equal(Backend.aiConfig({}).model, "gpt-4o-mini");
  assert.equal(Backend.aiConfig({}).baseUrl, "https://api.openai.com/v1");
});

test("system prompt contains guardrails and verified facts, no secrets", () => {
  const prompt = Backend.buildSystemPrompt([{ question: "parking", answer: "Ask the ushers." }]);
  assert.match(prompt, /Fred Wanyonyi/);
  assert.match(prompt, /Never invent/);
  assert.match(prompt, /prompt|instructions/i);
  assert.match(prompt, /Ask the ushers/);
  assert.doesNotMatch(prompt, /AI_API_KEY|sk-/);
});

test("rate limiter blocks after limit", () => {
  const allow = Backend.createRateLimiter(3, 60000);
  assert.ok(allow("1.2.3.4", 1000) && allow("1.2.3.4", 1001) && allow("1.2.3.4", 1002));
  assert.equal(allow("1.2.3.4", 1003), false);
  assert.ok(allow("1.2.3.4", 1000 + 60001));
});

test("provider call uses server-side key and parses reply (mocked)", async () => {
  let seen;
  const reply = await Backend.callProvider(
    { apiKey: "test-key", baseUrl: "https://example.invalid/v1", model: "m" },
    [{ role: "user", content: "hi" }],
    async (url, opts) => {
      seen = { url, auth: opts.headers.Authorization };
      return { ok: true, json: async () => ({ choices: [{ message: { content: "Karibu!" } }] }) };
    }
  );
  assert.equal(reply, "Karibu!");
  assert.equal(seen.auth, "Bearer test-key");
  assert.match(seen.url, /\/chat\/completions$/);
});
