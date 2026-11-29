"use strict";

const express = require("express");

const HELLOAO_ROOT = "https://bible.helloao.org/api";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map();
const DAILY_REFERENCES = [
  ["GEN", 1, 1], ["PSA", 23, 1], ["PRO", 3, 5], ["ISA", 41, 10],
  ["MAT", 5, 14], ["JHN", 3, 16], ["ROM", 8, 28], ["PHP", 4, 13],
  ["HEB", 11, 1], ["1PE", 5, 7],
];
const FEATURED_LANGUAGES = new Set(["eng", "swh", "kik", "luo", "spy"]);

function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry || entry.expiresAt <= Date.now()) {
    if (entry) cache.delete(key);
    return null;
  }
  return entry.value;
}
function cacheSet(key, value, ttl = CACHE_TTL_MS) {
  cache.set(key, { value, expiresAt: Date.now() + ttl });
}
async function requestJson(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { headers: { Accept: "application/json" }, signal: controller.signal });
    if (!response.ok) {
      const error = new Error(`Bible provider returned ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return await response.json();
  } finally { clearTimeout(timer); }
}
function apiUrl(path) { return `${HELLOAO_ROOT}${path}`; }
function validToken(value) { return typeof value === "string" && /^[A-Za-z0-9._-]{1,100}$/.test(value); }
function errorResponse(res, error) {
  if (error.name === "AbortError") return res.status(504).json({ error: "The Bible provider took too long to respond. Please try again." });
  if (error.status === 404) return res.status(404).json({ error: "That Bible passage or selection could not be found." });
  console.error("HelloAO Bible API request failed:", error.message);
  return res.status(502).json({ error: "The Bible provider is temporarily unavailable. Please try again shortly." });
}
async function getTranslations() {
  const cached = cacheGet("translations");
  if (cached) return cached;
  const data = await requestJson(apiUrl("/available_translations.json"));
  const translations = (data.translations || [])
    .filter((item) => FEATURED_LANGUAGES.has(item.language))
    .filter((item) => Array.isArray(item.availableFormats) && item.availableFormats.includes("json"))
    .map((item) => ({
      id: item.id,
      name: item.name || item.englishName,
      englishName: item.englishName || item.name,
      language: item.languageName || item.languageEnglishName || item.language,
      languageCode: item.language,
      provider: "HelloAO Free Use Bible API",
      copyright: item.licenseNotice || "",
      licenseUrl: item.licenseUrl || item.website || "",
      licenseNotice: item.licenseNotice || "",
      offlineAllowed: false,
    }))
    .sort((a, b) => `${a.language}:${a.name}`.localeCompare(`${b.language}:${b.name}`));
  cacheSet("translations", translations, 60 * 60 * 1000);
  return translations;
}
async function requireTranslation(id) {
  const translations = await getTranslations();
  const selected = translations.find((item) => item.id === id);
  if (!selected) {
    const error = new Error("That translation is not available in the selected HelloAO catalog.");
    error.status = 400;
    throw error;
  }
  return selected;
}
async function getBooks(translation) {
  const key = `books:${translation}`;
  const cached = cacheGet(key);
  if (cached) return cached;
  const data = await requestJson(apiUrl(`/${encodeURIComponent(translation)}/books.json`));
  const books = (data.books || []).map((book) => ({ id: book.id, name: book.name || book.commonName, chapters: book.numberOfChapters }));
  cacheSet(key, books);
  return books;
}
async function getChapter(translation, book, chapter) {
  const key = `chapter:${translation}:${book}:${chapter}`;
  const cached = cacheGet(key);
  if (cached) return cached;
  const data = await requestJson(apiUrl(`/${encodeURIComponent(translation)}/${encodeURIComponent(book)}/${encodeURIComponent(chapter)}.simple.json`));
  const verses = (data.chapter?.content || [])
    .filter((item) => item.type === "verse" && Number.isInteger(Number(item.number)))
    .map((item) => ({ book_id: book, chapter: Number(chapter), verse: Number(item.number), text: item.text || "" }));
  const result = {
    provider: "HelloAO Free Use Bible API",
    translation: data.translation?.name || translation,
    bookId: book,
    book: data.book?.name || book,
    chapter: Number(chapter),
    reference: `${data.book?.name || book} ${chapter}`,
    verses,
    copyright: data.translation?.licenseNotice || (data.translation?.licenseUrl ? `License: ${data.translation.licenseUrl}` : ""),
    licenseUrl: data.translation?.licenseUrl || "",
    offlineAllowed: false,
    audioLinks: data.thisChapterAudioLinks || {},
  };
  cacheSet(key, result);
  return result;
}
function errorForSearch(res) {
  return res.status(503).json({ error: "Full-text keyword search is not provided by HelloAO. Select a book and chapter, or search by a Bible reference." });
}
function routerFactory() {
  const router = express.Router();
  router.get("/api/bible/daily", async (_req, res) => {
    try {
      const day = Math.floor(Date.now() / 86400000);
      const [book, chapter, verse] = DAILY_REFERENCES[day % DAILY_REFERENCES.length];
      const data = await getChapter("AAB", book, chapter);
      const item = data.verses.find((entry) => entry.verse === verse) || data.verses[0];
      return res.json({ verse: { text: item.text, reference: `${data.book} ${chapter}:${item.verse}`, translation: data.translation, copyright: data.copyright } });
    } catch (error) { return errorResponse(res, error); }
  });
  router.get("/api/bible/translations", async (_req, res) => {
    try { return res.json({ translations: await getTranslations(), providerConfigured: true, provider: "HelloAO Free Use Bible API" }); }
    catch (error) { return errorResponse(res, error); }
  });
  router.get("/api/bible/books", async (req, res) => {
    try { if (!validToken(req.query.translation)) return res.status(400).json({ error: "Choose a valid Bible translation." }); return res.json({ books: await getBooks(req.query.translation) }); }
    catch (error) { return errorResponse(res, error); }
  });
  router.get("/api/bible/chapters", async (req, res) => {
    try {
      const { translation, book } = req.query;
      if (!validToken(translation) || !validToken(book)) return res.status(400).json({ error: "Choose a valid translation and book." });
      await requireTranslation(translation);
      const books = await getBooks(translation);
      const selected = books.find((item) => item.id === book);
      if (!selected) return res.status(404).json({ error: "That Bible book is unavailable." });
      return res.json({ chapters: Array.from({ length: Number(selected.chapters) || 0 }, (_, index) => ({ id: String(index + 1), number: index + 1 })) });
    } catch (error) { return errorResponse(res, error); }
  });
  router.get("/api/bible/chapter", async (req, res) => {
    try {
      const { translation, book, chapter } = req.query;
      if (!validToken(translation) || !validToken(book) || !/^\d{1,3}$/.test(String(chapter || ""))) return res.status(400).json({ error: "Choose a valid translation, book and chapter." });
      await requireTranslation(translation);
      return res.json(await getChapter(translation, book, Number(chapter)));
    } catch (error) { return errorResponse(res, error); }
  });
  router.get("/api/bible/verse", async (req, res) => {
    try {
      const translation = String(req.query.translation || "");
      const reference = String(req.query.reference || "").trim();
      const match = reference.match(/^(.+?)\s+(\d{1,3}):([0-9]+)(?:-([0-9]+))?$/);
      if (!validToken(translation) || !match) return res.status(400).json({ error: "Enter a Bible reference such as John 3:16." });
      await requireTranslation(translation);
      const books = await getBooks(translation);
      const book = books.find((item) => item.name.toLowerCase() === match[1].toLowerCase() || item.id.toLowerCase() === match[1].toLowerCase());
      if (!book) return res.status(404).json({ error: "That Bible book could not be found in this translation." });
      const chapter = Number(match[2]);
      const start = Number(match[3]);
      const end = Number(match[4] || start);
      const data = await getChapter(translation, book.id, chapter);
      const verses = data.verses.filter((item) => item.verse >= start && item.verse <= end);
      if (!verses.length) return res.status(404).json({ error: "That Bible reference could not be found." });
      return res.json({ ...data, reference: `${book.name} ${chapter}:${start}${end !== start ? `-${end}` : ""}`, verses });
    } catch (error) { return errorResponse(res, error); }
  });
  router.get("/api/bible/search", (_req, res) => errorForSearch(res));
  router.get("/api/bible/audio", (_req, res) => res.status(404).json({ error: "No audio endpoint is enabled for this reader." }));
  return router;
}
module.exports = { createBibleApiRouter: routerFactory };
