(() => {
  "use strict";

  const API_ROOT = "https://bible.helloao.org/api";
  const STUDY_KEY = "imperishable-bible-study-v1";
  const CACHE_PREFIX = "imperishable-bible-cache-v1:";
  const CATALOG_TTL = 7 * 86400000;
  const BOOKS_TTL = 30 * 86400000;
  const ENGLISH_IDS = [
    "BSB",
    "AAB",
    "ENGWEBP",
    "eng_kjv",
    "eng_asv",
    "eng_web",
    "eng_leb",
    "eng_ylt",
    "eng_fbv",
    "eng_bbe",
  ];
  const LANGUAGE_ORDER = ["eng", "swh", "kik", "luo", "spy"];
  const LANGUAGE_LABELS = {
    eng: "English",
    swh: "Kiswahili",
    kik: "Gikuyu",
    luo: "Dholuo",
    spy: "Kalenjin (Sabaot)",
  };
  const CANON = [
    ["GEN", "Genesis", ["Gen", "Ge", "Gn"]],
    ["EXO", "Exodus", ["Exod", "Ex", "Exo"]],
    ["LEV", "Leviticus", ["Lev", "Le", "Lv"]],
    ["NUM", "Numbers", ["Num", "Nu", "Nm", "Nb"]],
    ["DEU", "Deuteronomy", ["Deut", "Dt", "De"]],
    ["JOS", "Joshua", ["Josh", "Jos"]],
    ["JDG", "Judges", ["Judg", "Jdg", "Jg"]],
    ["RUT", "Ruth", ["Rth", "Ru"]],
    ["1SA", "1 Samuel", ["1 Sam", "1 Sa", "First Samuel", "I Samuel", "1Samuel"]],
    ["2SA", "2 Samuel", ["2 Sam", "2 Sa", "Second Samuel", "II Samuel", "2Samuel"]],
    ["1KI", "1 Kings", ["1 Kgs", "1 Ki", "First Kings", "I Kings", "1Kings"]],
    ["2KI", "2 Kings", ["2 Kgs", "2 Ki", "Second Kings", "II Kings", "2Kings"]],
    ["1CH", "1 Chronicles", ["1 Chron", "1 Chr", "First Chronicles", "I Chronicles", "1Chronicles"]],
    ["2CH", "2 Chronicles", ["2 Chron", "2 Chr", "Second Chronicles", "II Chronicles", "2Chronicles"]],
    ["EZR", "Ezra", ["Ezr"]],
    ["NEH", "Nehemiah", ["Neh", "Ne"]],
    ["EST", "Esther", ["Esth", "Est"]],
    ["JOB", "Job", ["Jb"]],
    ["PSA", "Psalms", ["Psalm", "Ps", "Psa", "Psm"]],
    ["PRO", "Proverbs", ["Prov", "Pr", "Pro"]],
    ["ECC", "Ecclesiastes", ["Eccles", "Eccl", "Ecc", "Qoheleth"]],
    ["SNG", "Song of Solomon", ["Song of Songs", "Canticles", "Song", "SOS", "Cant"]],
    ["ISA", "Isaiah", ["Isa", "Is"]],
    ["JER", "Jeremiah", ["Jer", "Je"]],
    ["LAM", "Lamentations", ["Lam", "La"]],
    ["EZK", "Ezekiel", ["Ezek", "Eze", "Ezk"]],
    ["DAN", "Daniel", ["Dan", "Da", "Dn"]],
    ["HOS", "Hosea", ["Hos", "Ho"]],
    ["JOL", "Joel", ["Jl", "Joe"]],
    ["AMO", "Amos", ["Am"]],
    ["OBA", "Obadiah", ["Obad", "Ob"]],
    ["JON", "Jonah", ["Jon", "Jnh"]],
    ["MIC", "Micah", ["Mic", "Mi"]],
    ["NAM", "Nahum", ["Nah", "Na"]],
    ["HAB", "Habakkuk", ["Hab", "Hb"]],
    ["ZEP", "Zephaniah", ["Zeph", "Zep", "Zp"]],
    ["HAG", "Haggai", ["Hag", "Hg"]],
    ["ZEC", "Zechariah", ["Zech", "Zec", "Zc"]],
    ["MAL", "Malachi", ["Mal", "Ml"]],
    ["MAT", "Matthew", ["Matt", "Mt"]],
    ["MRK", "Mark", ["Mk", "Mrk", "Mr"]],
    ["LUK", "Luke", ["Lk", "Luk"]],
    ["JHN", "John", ["Jn", "Jhn", "Joh"]],
    ["ACT", "Acts", ["Ac", "Act"]],
    ["ROM", "Romans", ["Rom", "Ro", "Rm"]],
    ["1CO", "1 Corinthians", ["1 Cor", "1 Co", "First Corinthians", "I Corinthians", "1Corinthians"]],
    ["2CO", "2 Corinthians", ["2 Cor", "2 Co", "Second Corinthians", "II Corinthians", "2Corinthians"]],
    ["GAL", "Galatians", ["Gal", "Ga"]],
    ["EPH", "Ephesians", ["Eph", "Ep"]],
    ["PHP", "Philippians", ["Phil", "Php", "Pp"]],
    ["COL", "Colossians", ["Col", "Co"]],
    ["1TH", "1 Thessalonians", ["1 Thess", "1 Thes", "1 Th", "First Thessalonians", "I Thessalonians", "1Thessalonians"]],
    ["2TH", "2 Thessalonians", ["2 Thess", "2 Thes", "2 Th", "Second Thessalonians", "II Thessalonians", "2Thessalonians"]],
    ["1TI", "1 Timothy", ["1 Tim", "1 Ti", "First Timothy", "I Timothy", "1Timothy"]],
    ["2TI", "2 Timothy", ["2 Tim", "2 Ti", "Second Timothy", "II Timothy", "2Timothy"]],
    ["TIT", "Titus", ["Tit", "Ti"]],
    ["PHM", "Philemon", ["Philem", "Phm", "Pm"]],
    ["HEB", "Hebrews", ["Heb", "He"]],
    ["JAS", "James", ["Jas", "Ja"]],
    ["1PE", "1 Peter", ["1 Pet", "1 Pe", "First Peter", "I Peter", "1Peter"]],
    ["2PE", "2 Peter", ["2 Pet", "2 Pe", "Second Peter", "II Peter", "2Peter"]],
    ["1JN", "1 John", ["1 Jn", "1 Jhn", "First John", "I John", "1John"]],
    ["2JN", "2 John", ["2 Jn", "2 Jhn", "Second John", "II John", "2John"]],
    ["3JN", "3 John", ["3 Jn", "3 Jhn", "Third John", "III John", "3John"]],
    ["JUD", "Jude", ["Jud", "Jd"]],
    ["REV", "Revelation", ["Rev", "Re", "Revelations", "Apocalypse"]],
  ];
  const DAILY = [
    ["JHN", 3, 16],
    ["PSA", 23, 1],
    ["ROM", 8, 28],
    ["PHP", 4, 13],
    ["ISA", 41, 10],
    ["MAT", 11, 28],
    ["PRO", 3, 5],
    ["HEB", 11, 1],
    ["1PE", 5, 7],
    ["JOS", 1, 9],
  ];
  const EXPLORER_LANGUAGES = [
    { id: "swh_bib", words: ["kiswahili", "swahili", "kwa kiswahili"] },
    { id: "kik_bib", words: ["gikuyu", "kikuyu", "kikuyu"] },
    { id: "luo_bib", words: ["dholuo", "luo", "dhog luo"] },
    { id: "spy_wbt", words: ["kalenjin", "sabaot"] },
    { id: "BSB", words: ["english", "kiingereza", "in english"] },
  ];
  const LOCAL_BOOK_ALIASES = {
    Mathayo: "MAT",
    Yohana: "JHN",
    Mwanzo: "GEN",
    Zaburi: "PSA",
    Warumi: "ROM",
    Waebrania: "HEB",
    Yakobo: "JAS",
    Matendo: "ACT",
  };
  const EXPLORER_TOPICS = [
    {
      id: "prayer",
      words: ["prayer", "pray", "praying", "maombi", "kuomba"],
      label: "prayer",
      refs: [["MAT", 7, 7], ["PHP", 4, 6], ["1TH", 5, 17], ["JAS", 5, 16]],
    },
    {
      id: "faith",
      words: ["faith", "believe", "trusting god", "imani", "kuamini"],
      label: "faith",
      refs: [["HEB", 11, 1], ["ROM", 10, 17], ["PRO", 3, 5], ["2CO", 5, 7]],
    },
    {
      id: "hope",
      words: ["hope", "difficult times", "hard times", "tumaini", "shida"],
      label: "hope",
      refs: [["ROM", 15, 13], ["JER", 29, 11], ["PSA", 42, 5], ["ISA", 41, 10]],
    },
    {
      id: "love",
      words: ["love", "loving", "upendo", "mapenzi"],
      label: "love",
      refs: [["1CO", 13, 4], ["JHN", 3, 16], ["1JN", 4, 8], ["MAT", 22, 37]],
    },
    {
      id: "forgiveness",
      words: ["forgiveness", "forgive", "forgiving", "msamaha", "kusamehe"],
      label: "forgiveness",
      refs: [["MAT", 6, 14], ["EPH", 4, 32], ["COL", 3, 13], ["1JN", 1, 9]],
    },
    {
      id: "salvation",
      words: ["salvation", "saved", "save me", "wokovu", "kuokoka"],
      label: "salvation",
      refs: [["JHN", 3, 16], ["ROM", 10, 9], ["EPH", 2, 8], ["ACT", 4, 12]],
    },
  ];
  const $ = (selector) => document.querySelector(selector);
  const chapterCache = new Map();

  const state = {
    translations: [],
    translation: null,
    books: [],
    book: null,
    chapter: 1,
    current: null,
    currentText: "",
    explorer: {
      lastReference: null,
      lastTopic: null,
    },
    study: loadStudy(),
  };

  const els = {
    translation: $("#translationSelect"),
    book: $("#bookSelect"),
    chapter: $("#chapterSelect"),
    nav: $("#bibleNavigation"),
    search: $("#bibleSearch"),
    query: $("#searchQuery"),
    compareForm: $("#bibleCompare"),
    compare: $("#compareTranslation"),
    status: $("#bibleStatus"),
    retry: $("#bibleRetry"),
    read: $("#openChapter"),
    reader: $("#bibleReader"),
    title: $("#chapterTitle"),
    label: $("#translationLabel"),
    text: $("#scriptureContent"),
    copyright: $("#scriptureCopyright"),
    previous: $("#previousChapter"),
    next: $("#nextChapter"),
    font: $("#fontSize"),
    fontValue: $("#fontSizeValue"),
    readingMode: $("#readingMode"),
    shareChapter: $("#shareChapter"),
    comparison: $("#bibleComparison"),
    comparisonGrid: $("#comparisonGrid"),
    tools: $("#verseTools"),
    savedList: $("#savedVerseList"),
    daily: $("#dailyVerse"),
    dailyText: $("#dailyVerseText"),
    dailyRef: $("#dailyVerseReference"),
    dailyAttr: $("#dailyVerseAttribution"),
    explorer: $("#scriptureExplorer"),
    explorerQuery: $("#explorerQuery"),
    explorerConversation: $("#explorerConversation"),
  };

  const params = new URLSearchParams(location.search);
  const initial = {
    translation: params.get("translation"),
    book: params.get("book"),
    chapter: Number(params.get("chapter")) || null,
    verse: Number(params.get("verse")) || null,
  };
  const legacyReference = params.get("ref");
  if (legacyReference) {
    const parsed = parseReference(legacyReference);
    if (parsed) {
      initial.book = parsed.book.id;
      initial.chapter = parsed.chapter;
      initial.verse = parsed.verseStart;
    }
  }

  function loadStudy() {
    const fallback = { bookmarks: {}, notes: {}, highlights: {}, preferences: {} };
    try {
      const parsed = JSON.parse(localStorage.getItem(STUDY_KEY) || "null");
      if (!parsed || typeof parsed !== "object") return fallback;
      return {
        bookmarks:
          parsed.bookmarks && typeof parsed.bookmarks === "object" ? parsed.bookmarks : {},
        notes: parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {},
        highlights:
          parsed.highlights && typeof parsed.highlights === "object"
            ? parsed.highlights
            : {},
        preferences:
          parsed.preferences && typeof parsed.preferences === "object"
            ? parsed.preferences
            : {},
      };
    } catch {
      return fallback;
    }
  }

  function persistStudy() {
    try {
      localStorage.setItem(STUDY_KEY, JSON.stringify(state.study));
    } catch {
      setStatus("Your note could not be saved on this device.", "error");
    }
  }

  function setStatus(message, kind = "") {
    els.status.textContent = message;
    els.status.dataset.state = kind;
  }

  function friendlyMessage(error) {
    if (error?.name === "AbortError") {
      return "This is taking longer than usual. Please try again.";
    }
    if (error?.status === 404) {
      return "That passage is not available in this translation.";
    }
    return "We couldn't load the Bible just now. Please check your connection and try again.";
  }

  async function fetchJson(url, timeout = 15000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        const error = new Error("request-failed");
        error.status = response.status;
        throw error;
      }
      return await response.json();
    } finally {
      window.clearTimeout(timer);
    }
  }

  function readCache(key, maxAge) {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        !Array.isArray(parsed.data) ||
        Date.now() - Number(parsed.savedAt) > maxAge
      ) {
        localStorage.removeItem(CACHE_PREFIX + key);
        return null;
      }
      return parsed.data;
    } catch {
      return null;
    }
  }

  function writeCache(key, data) {
    try {
      localStorage.setItem(
        CACHE_PREFIX + key,
        JSON.stringify({ savedAt: Date.now(), data }),
      );
    } catch {
      /* The reader still works when storage is unavailable. */
    }
  }

  function normalizeBook(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[.'’]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^([1-3])(?=[a-z])/, "$1 ");
  }

  function findCanonBook(part) {
    const query = normalizeBook(part);
    if (!query) return null;
    let match = null;
    for (const [id, name, aliases] of CANON) {
      for (const alias of [name, id, ...aliases]) {
        if (normalizeBook(alias) !== query) continue;
        if (!match || name.length > match.name.length) match = { id, name };
      }
    }
    return match;
  }

  function findBook(part) {
    const canon = findCanonBook(part);
    if (canon) {
      const local = state.books.find((book) => book.id === canon.id);
      return local
        ? { id: local.id, name: local.name || canon.name }
        : { id: canon.id, name: canon.name, missing: true };
    }
    const query = normalizeBook(part);
    const local = state.books.find((book) =>
      [book.name, book.commonName, book.shortName, book.id].some(
        (value) => normalizeBook(value) === query,
      ),
    );
    return local ? { id: local.id, name: local.name || local.commonName } : null;
  }

  function parseReference(input) {
    const raw = String(input || "").trim().replace(/\s+/g, " ");
    if (!raw) return null;
    let bookPart = raw;
    let chapter = null;
    let verseStart = null;
    let verseEnd = null;
    const match = raw.match(
      /^(.*?)\s+(\d{1,3})(?:\s*:\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?$/,
    );
    if (match && match[1].trim()) {
      bookPart = match[1].trim();
      chapter = Number(match[2]);
      verseStart = match[3] ? Number(match[3]) : null;
      verseEnd = match[4] ? Number(match[4]) : verseStart;
    }
    const book = findBook(bookPart);
    if (!book) return null;
    return { book, chapter: chapter || 1, verseStart, verseEnd };
  }

  async function getChapter(translationId, bookId, chapter) {
    const key = `${translationId}:${bookId}:${chapter}`;
    if (chapterCache.has(key)) return chapterCache.get(key);
    const data = await fetchJson(
      `${API_ROOT}/${encodeURIComponent(translationId)}/${encodeURIComponent(bookId)}/${encodeURIComponent(chapter)}.simple.json`,
    );
    chapterCache.set(key, data);
    if (chapterCache.size > 24) {
      chapterCache.delete(chapterCache.keys().next().value);
    }
    return data;
  }

  async function loadCatalog() {
    const cached = readCache("catalog", CATALOG_TTL);
    if (cached) return cached;
    const data = await fetchJson(`${API_ROOT}/available_translations.json`);
    const list = (data.translations || [])
      .filter((item) => LANGUAGE_ORDER.includes(item.language))
      .filter(
        (item) =>
          Array.isArray(item.availableFormats) &&
          item.availableFormats.includes("json"),
      )
      .filter(
        (item) =>
          item.language !== "eng" ||
          (ENGLISH_IDS.includes(item.id) && Number(item.numberOfBooks) >= 66),
      )
      .map((item) => ({
        id: item.id,
        name: item.name,
        englishName: item.englishName || item.name,
        shortName: item.shortName || "",
        language: item.language,
        languageName: item.languageName || "",
        numberOfBooks: Number(item.numberOfBooks) || 0,
        licenseNotice: item.licenseNotice || "",
        licenseUrl: item.licenseUrl || "",
        publicDomain: Boolean(item.license?.publicDomain),
      }))
      .sort((a, b) => {
        const language =
          LANGUAGE_ORDER.indexOf(a.language) - LANGUAGE_ORDER.indexOf(b.language);
        if (language) return language;
        if (a.language === "eng") {
          const aIndex = ENGLISH_IDS.indexOf(a.id);
          const bIndex = ENGLISH_IDS.indexOf(b.id);
          return (aIndex < 0 ? 99 : aIndex) - (bIndex < 0 ? 99 : bIndex);
        }
        return (a.englishName || a.name).localeCompare(b.englishName || b.name);
      });
    if (!list.length) throw new Error("empty-catalog");
    writeCache("catalog", list);
    return list;
  }

  function buildTranslationSelect() {
    els.translation.replaceChildren();
    let group = null;
    let groupLanguage = null;
    for (const translation of state.translations) {
      if (translation.language !== groupLanguage) {
        groupLanguage = translation.language;
        group = document.createElement("optgroup");
        group.label =
          LANGUAGE_LABELS[translation.language] ||
          translation.languageName ||
          translation.language;
        els.translation.append(group);
      }
      const option = document.createElement("option");
      option.value = translation.id;
      option.textContent = translation.englishName || translation.name;
      group.append(option);
    }
  }

  function chooseTranslation() {
    const saved = state.study.preferences.last?.translation;
    const browserSwahili = String(navigator.language || "")
      .toLowerCase()
      .startsWith("sw");
    const candidates = [
      initial.translation,
      saved,
      browserSwahili ? "swh_bib" : "BSB",
      "BSB",
      "swh_bib",
    ].filter(Boolean);
    const selected =
      candidates
        .map((id) => state.translations.find((item) => item.id === id))
        .find(Boolean) ||
      state.translations.find((item) => item.language === "eng") ||
      state.translations[0];
    state.translation = selected;
    els.translation.value = selected.id;
  }

  function updateCompareOptions() {
    els.compare.replaceChildren();
    let group = null;
    let groupLanguage = null;
    for (const translation of state.translations) {
      if (translation.id === state.translation?.id) continue;
      if (translation.language !== groupLanguage) {
        groupLanguage = translation.language;
        group = document.createElement("optgroup");
        group.label =
          LANGUAGE_LABELS[translation.language] ||
          translation.languageName ||
          translation.language;
        els.compare.append(group);
      }
      const option = document.createElement("option");
      option.value = translation.id;
      option.textContent = translation.englishName || translation.name;
      group.append(option);
    }
    const hasOptions = els.compare.options.length > 0;
    els.compare.disabled = !hasOptions;
    els.compareForm.hidden = !hasOptions;
  }

  function buildBookSelect() {
    els.book.replaceChildren();
    const groups = [
      ["Old Testament", (book) => !book.isApocryphal && book.order >= 1 && book.order <= 39],
      ["New Testament", (book) => !book.isApocryphal && book.order >= 40 && book.order <= 66],
      ["Other books", (book) => book.isApocryphal || book.order > 66],
    ];
    let added = 0;
    for (const [label, test] of groups) {
      const books = state.books.filter(test);
      if (!books.length) continue;
      const group = document.createElement("optgroup");
      group.label = label;
      for (const book of books) {
        const option = document.createElement("option");
        option.value = book.id;
        option.textContent = book.name;
        group.append(option);
      }
      els.book.append(group);
      added += books.length;
    }
    if (!added) {
      for (const book of state.books) {
        const option = document.createElement("option");
        option.value = book.id;
        option.textContent = book.name;
        els.book.append(option);
      }
    }
  }

  function buildChapterSelect(preferred = null) {
    if (!state.book) return;
    const first = Number(state.book.firstChapterNumber) || 1;
    const count = Number(state.book.numberOfChapters) || 0;
    els.chapter.replaceChildren();
    for (let number = first; number < first + count; number += 1) {
      const option = document.createElement("option");
      option.value = String(number);
      option.textContent = String(number);
      els.chapter.append(option);
    }
    if (!els.chapter.options.length) throw new Error("empty-chapters");
    const target =
      preferred &&
      [...els.chapter.options].some(
        (option) => Number(option.value) === Number(preferred),
      )
        ? Number(preferred)
        : first;
    els.chapter.value = String(target);
    els.chapter.disabled = false;
    state.chapter = target;
  }

  async function loadBooks({ bookId = null, chapter = null } = {}) {
    if (!state.translation) return;
    els.book.disabled = true;
    els.chapter.disabled = true;
    setStatus("Loading books…", "loading");
    try {
      const cacheKey = `books:${state.translation.id}`;
      let books = readCache(cacheKey, BOOKS_TTL);
      if (!books) {
        const data = await fetchJson(
          `${API_ROOT}/${encodeURIComponent(state.translation.id)}/books.json`,
        );
        books = (data.books || []).map((book) => ({
          id: book.id,
          name: book.name || book.commonName || book.id,
          commonName: book.commonName || book.name || book.id,
          shortName: book.shortName || "",
          order: Number(book.order) || 0,
          numberOfChapters: Number(book.numberOfChapters) || 0,
          firstChapterNumber: Number(book.firstChapterNumber) || 1,
          isApocryphal: Boolean(book.isApocryphal),
        }));
        if (!books.length) throw new Error("empty-books");
        writeCache(cacheKey, books);
      }
      state.books = books;
      buildBookSelect();
      const saved = state.study.preferences.last;
      const target =
        state.books.find((book) => book.id === bookId) ||
        state.books.find((book) => book.id === saved?.book) ||
        state.books[0];
      state.book = target;
      els.book.value = target.id;
      els.book.disabled = false;
      buildChapterSelect(chapter);
      setStatus("");
    } catch (error) {
      setStatus(friendlyMessage(error), "error");
      throw error;
    }
  }

  function renderCopyright() {
    els.copyright.replaceChildren();
    if (!state.translation) return;
    const translation = state.translation;
    const parts = [translation.englishName || translation.name];
    if (translation.publicDomain) parts.push("Public domain");
    else if (translation.licenseNotice) parts.push(translation.licenseNotice);
    els.copyright.append(
      document.createTextNode(parts.filter(Boolean).join(" · ")),
    );
    if (translation.licenseUrl) {
      const link = document.createElement("a");
      link.href = translation.licenseUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "License";
      els.copyright.append(document.createTextNode(" · "), link);
    }
  }

  function renderChapter(data) {
    state.current = data;
    const bookName = data.book?.name || state.book?.name || "";
    const chapterNumber = Number(data.chapter?.number) || state.chapter;
    state.chapter = chapterNumber;
    els.text.replaceChildren();
    const content = Array.isArray(data.chapter?.content) ? data.chapter.content : [];
    const fragment = document.createDocumentFragment();
    const verseTexts = [];
    for (const item of content) {
      if (item.type === "heading" && item.text) {
        const heading = document.createElement("h3");
        heading.textContent = item.text;
        fragment.append(heading);
        continue;
      }
      if (item.type !== "verse" || !Number.isInteger(Number(item.number))) continue;
      const paragraph = document.createElement("p");
      paragraph.className = "scripture-paragraph";
      const number = document.createElement("sup");
      number.className = "verse-number";
      number.textContent = String(item.number);
      const span = document.createElement("span");
      span.dataset.verseRef = `${state.book?.id || data.book?.id}.${chapterNumber}.${item.number}`;
      span.textContent = item.text || "";
      paragraph.append(number, span);
      fragment.append(paragraph);
      verseTexts.push(item.text || "");
    }
    if (!verseTexts.length) {
      const paragraph = document.createElement("p");
      paragraph.textContent = "This chapter is not available in the selected translation.";
      fragment.append(paragraph);
    }
    els.text.append(fragment);
    els.title.textContent = `${bookName} ${chapterNumber}`;
    els.label.textContent =
      state.translation?.englishName || state.translation?.name || "";
    renderCopyright();
    els.reader.hidden = false;
    applyFontSize(Number(state.study.preferences.fontSize) || 20, false);
    state.currentText = verseTexts.join(" ");
    els.text.querySelectorAll("[data-verse-ref]").forEach((node) => {
      if (state.study.highlights[node.dataset.verseRef]) {
        node.classList.add("is-highlighted");
      }
    });
    updateNavigation();
  }

  function applyFontSize(size, persist = true) {
    const value = Math.min(30, Math.max(16, Number(size) || 20));
    els.text.style.fontSize = `${value}px`;
    els.font.value = String(value);
    els.fontValue.textContent = `${value} px`;
    if (persist) {
      state.study.preferences.fontSize = value;
      persistStudy();
    }
  }

  function updateNavigation() {
    const bookIndex = state.books.findIndex(
      (book) => book.id === state.book?.id,
    );
    const chapterIndex = els.chapter.selectedIndex;
    const lastChapter = els.chapter.options.length - 1;
    els.previous.disabled = bookIndex <= 0 && chapterIndex <= 0;
    els.next.disabled =
      bookIndex >= state.books.length - 1 && chapterIndex >= lastChapter;
  }

  function focusVerse(number) {
    const verse = Number(number);
    if (!verse || !state.book) return;
    const node = els.text.querySelector(
      `[data-verse-ref="${state.book.id}.${state.chapter}.${verse}"]`,
    );
    if (!node) return;
    node.classList.add("is-focused");
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => node.classList.remove("is-focused"), 3500);
  }

  function updateUrl(verse = null) {
    if (!state.translation || !state.book) return;
    const url = new URL(location.href);
    url.search = "";
    url.searchParams.set("translation", state.translation.id);
    url.searchParams.set("book", state.book.id);
    url.searchParams.set("chapter", String(state.chapter));
    if (verse) url.searchParams.set("verse", String(verse));
    history.replaceState(null, "", url);
  }

  function saveProgress() {
    state.study.preferences.last = {
      translation: state.translation.id,
      book: state.book.id,
      chapter: state.chapter,
    };
    persistStudy();
  }

  async function loadChapter({ verse = null, quiet = false } = {}) {
    if (!state.translation || !state.book) return;
    const chapter = Number(els.chapter.value) || state.chapter;
    state.chapter = chapter;
    if (!quiet) setStatus("Loading…", "loading");
    els.reader.setAttribute("aria-busy", "true");
    try {
      const data = await getChapter(
        state.translation.id,
        state.book.id,
        chapter,
      );
      renderChapter(data);
      setStatus("");
      updateUrl(verse);
      saveProgress();
      if (!els.comparison.hidden) loadComparison({ quiet: true });
      if (verse) focusVerse(verse);
    } catch (error) {
      setStatus(friendlyMessage(error), "error");
    } finally {
      els.reader.removeAttribute("aria-busy");
    }
  }

  function comparisonPanel(translation, data) {
    const panel = document.createElement("article");
    panel.className = "comparison-panel";
    const title = document.createElement("h3");
    title.textContent = translation.englishName || translation.name;
    panel.append(title);
    const content = Array.isArray(data.chapter?.content)
      ? data.chapter.content
      : [];
    let count = 0;
    for (const item of content) {
      if (item.type !== "verse" || !Number.isInteger(Number(item.number))) continue;
      const paragraph = document.createElement("p");
      const number = document.createElement("sup");
      number.textContent = String(item.number);
      paragraph.append(number, document.createTextNode(item.text || ""));
      panel.append(paragraph);
      count += 1;
    }
    if (!count) {
      const message = document.createElement("p");
      message.className = "comparison-empty";
      message.textContent = "This chapter is not available in this translation.";
      panel.append(message);
    }
    return panel;
  }

  function unavailablePanel(translation) {
    const panel = document.createElement("article");
    panel.className = "comparison-panel";
    const title = document.createElement("h3");
    title.textContent = translation.englishName || translation.name;
    const message = document.createElement("p");
    message.className = "comparison-empty";
    message.textContent = "This book is not included in this translation.";
    panel.append(title, message);
    return panel;
  }

  async function loadComparison({ quiet = false } = {}) {
    if (!state.translation || !state.book || !state.current) return;
    const other = state.translations.find(
      (translation) => translation.id === els.compare.value,
    );
    if (!other || other.id === state.translation.id) {
      els.comparison.hidden = true;
      return;
    }
    if (!quiet) setStatus("Loading comparison…", "loading");
    try {
      const data = await getChapter(other.id, state.book.id, state.chapter);
      els.comparisonGrid.replaceChildren(
        comparisonPanel(state.translation, state.current),
        comparisonPanel(other, data),
      );
      els.comparison.hidden = false;
      if (!quiet) setStatus("");
    } catch (error) {
      if (error?.status === 404) {
        els.comparisonGrid.replaceChildren(
          comparisonPanel(state.translation, state.current),
          unavailablePanel(other),
        );
        els.comparison.hidden = false;
        if (!quiet) setStatus("");
        return;
      }
      setStatus(friendlyMessage(error), "error");
    }
  }

  async function changeChapter(delta) {
    const chapterIndex = els.chapter.selectedIndex + delta;
    if (chapterIndex >= 0 && chapterIndex < els.chapter.options.length) {
      els.chapter.selectedIndex = chapterIndex;
      await loadChapter();
      return;
    }
    const bookIndex =
      state.books.findIndex((book) => book.id === state.book?.id) + delta;
    const nextBook = state.books[bookIndex];
    if (!nextBook) return;
    state.book = nextBook;
    els.book.value = nextBook.id;
    try {
      buildChapterSelect(delta > 0 ? nextBook.firstChapterNumber : null);
    } catch (error) {
      setStatus(friendlyMessage(error), "error");
      return;
    }
    if (delta < 0) els.chapter.selectedIndex = els.chapter.options.length - 1;
    await loadChapter();
  }

  async function findPassage(query) {
    if (!state.books.length) {
      setStatus("The Bible is still loading. Please try again in a moment.", "error");
      return;
    }
    const parsed = parseReference(query);
    if (!parsed) {
      setStatus(
        "Enter a book and chapter, or a verse reference such as John 3:16.",
        "error",
      );
      return;
    }
    const target = state.books.find((book) => book.id === parsed.book.id);
    if (!target) {
      setStatus(`${parsed.book.name} is not included in this translation.`, "error");
      return;
    }
    state.book = target;
    els.book.value = target.id;
    try {
      buildChapterSelect(parsed.chapter);
    } catch (error) {
      setStatus(friendlyMessage(error), "error");
      return;
    }
    if (Number(els.chapter.value) !== Number(parsed.chapter)) {
      setStatus(`${target.name} does not have chapter ${parsed.chapter}.`, "error");
      return;
    }
    await loadChapter({ verse: parsed.verseStart });
    if (parsed.verseStart) {
      const found = [...els.text.querySelectorAll("[data-verse-ref]")].some(
        (node) => node.dataset.verseRef.endsWith(`.${parsed.verseStart}`),
      );
      if (!found) {
        setStatus(
          `${target.name} ${parsed.chapter} does not include verse ${parsed.verseStart}.`,
          "error",
        );
      }
    }
  }

  function displayReference(reference) {
    const [bookId, chapter, verse] = String(reference).split(".");
    const book = state.books.find((item) => item.id === bookId);
    const canon = CANON.find(([id]) => id === bookId);
    return `${book?.name || canon?.[1] || bookId} ${chapter}:${verse}`;
  }

  function makeReaderButton(label, handler) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "reader-mode";
    button.textContent = label;
    button.addEventListener("click", handler);
    return button;
  }

  function selectVerse(node) {
    const reference = node.dataset.verseRef;
    if (!reference) return;
    const text = (node.textContent || "").trim();
    els.tools.hidden = false;
    els.savedList.replaceChildren();
    const panel = document.createElement("div");
    panel.className = "selected-verse";
    const title = document.createElement("strong");
    title.textContent = displayReference(reference);
    const quote = document.createElement("blockquote");
    quote.textContent = text;
    const label = document.createElement("label");
    label.htmlFor = "verseNote";
    label.textContent = "Your note";
    const textarea = document.createElement("textarea");
    textarea.id = "verseNote";
    textarea.maxLength = 2000;
    textarea.placeholder = "Write a note for yourself";
    textarea.value = state.study.notes[reference] || "";
    const actions = document.createElement("div");
    actions.className = "selected-actions";
    const save = makeReaderButton("Save note", () => {
      state.study.notes[reference] = textarea.value.trim();
      persistStudy();
      renderSaved();
      setStatus("Note saved.");
    });
    const bookmark = makeReaderButton(
      state.study.bookmarks[reference] ? "Remove bookmark" : "Bookmark",
      () => {
        if (state.study.bookmarks[reference]) {
          delete state.study.bookmarks[reference];
        } else {
          state.study.bookmarks[reference] = {
            reference,
            text,
            translation:
              state.translation.englishName || state.translation.name,
          };
        }
        persistStudy();
        renderSaved();
        selectVerse(node);
      },
    );
    const highlight = makeReaderButton(
      state.study.highlights[reference] ? "Remove highlight" : "Highlight",
      () => {
        if (state.study.highlights[reference]) {
          delete state.study.highlights[reference];
          node.classList.remove("is-highlighted");
        } else {
          state.study.highlights[reference] = true;
          node.classList.add("is-highlighted");
        }
        persistStudy();
        renderSaved();
        selectVerse(node);
      },
    );
    const share = makeReaderButton("Share verse", () =>
      shareVerse(reference, text),
    );
    actions.append(save, bookmark, highlight, share);
    panel.append(title, quote, label, textarea, actions);
    els.savedList.append(panel);
    els.tools.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function renderSaved() {
    const bookmarks = Object.entries(state.study.bookmarks);
    const notes = Object.entries(state.study.notes).filter(([, note]) => note);
    const references = new Set([
      ...bookmarks.map(([reference]) => reference),
      ...notes.map(([reference]) => reference),
    ]);
    if (!references.size) {
      els.tools.hidden = true;
      return;
    }
    els.tools.hidden = false;
    els.savedList.replaceChildren();
    for (const reference of references) {
      const item = document.createElement("article");
      item.className = "saved-item";
      const title = document.createElement("strong");
      title.textContent = displayReference(reference);
      const text = document.createElement("p");
      text.textContent = state.study.bookmarks[reference]?.text || "";
      const note = document.createElement("p");
      note.textContent = state.study.notes[reference] || "";
      item.append(title);
      if (text.textContent) item.append(text);
      if (note.textContent) item.append(note);
      const open = makeReaderButton("Open", () =>
        openSavedReference(reference),
      );
      item.append(open);
      els.savedList.append(item);
    }
  }

  async function openSavedReference(reference) {
    const [bookId, chapter, verse] = String(reference).split(".");
    const target = state.books.find((book) => book.id === bookId);
    if (!target) {
      setStatus("This verse is not available in the selected translation.", "error");
      return;
    }
    state.book = target;
    els.book.value = target.id;
    try {
      buildChapterSelect(Number(chapter));
    } catch (error) {
      setStatus(friendlyMessage(error), "error");
      return;
    }
    await loadChapter({ verse: Number(verse) });
  }

  async function sharePayload(data) {
    try {
      if (navigator.share) {
        await navigator.share(data);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${data.text}\n${data.url}`);
        setStatus("Link copied.");
      } else {
        setStatus("Sharing is not available on this device.", "error");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        setStatus("Sharing is not available on this device.", "error");
      }
    }
  }

  function shareVerse(reference, text) {
    const readable = displayReference(reference);
    const [bookId, chapter, verse] = String(reference).split(".");
    const url = new URL("bible.html", location.href);
    url.search = "";
    url.searchParams.set("translation", state.translation.id);
    url.searchParams.set("book", bookId);
    url.searchParams.set("chapter", chapter);
    url.searchParams.set("verse", verse);
    return sharePayload({
      title: `${readable} · Read the Bible`,
      text: `“${text}” — ${readable}`,
      url: url.href,
    });
  }

  function shareChapter() {
    if (!state.translation || !state.book) return;
    const reference = els.title.textContent;
    const url = new URL("bible.html", location.href);
    url.search = "";
    url.searchParams.set("translation", state.translation.id);
    url.searchParams.set("book", state.book.id);
    url.searchParams.set("chapter", String(state.chapter));
    return sharePayload({
      title: `${reference} · Read the Bible`,
      text: `${reference} — ${state.currentText.slice(0, 360)}…`,
      url: url.href,
    });
  }

  function explorerLanguage(query) {
    const lower = String(query || "").toLowerCase();
    const match = EXPLORER_LANGUAGES.find((language) =>
      language.words.some((word) => lower.includes(word)),
    );
    return match?.id || state.translation?.id || "BSB";
  }

  function explorerReference(query) {
    const text = String(query || "").replace(/[\n?!.]+/g, " ").replace(/\s+/g, " ").trim();
    const books = [...CANON]
      .flatMap(([id, name, aliases]) => [[id, name], ...aliases.map((alias) => [id, alias])])
      .sort((a, b) => b[1].length - a[1].length);
    for (const [id, label] of books) {
      const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const match = text.match(new RegExp(`(?:^|\\s)(${escaped})\\s+(\\d{1,3})(?:\\s*:\\s*(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?)?`, "i"));
      if (match) {
        return {
          book: { id, name: CANON.find(([canonId]) => canonId === id)?.[1] || label },
          chapter: Number(match[2]),
          verseStart: match[3] ? Number(match[3]) : null,
          verseEnd: match[4] ? Number(match[4]) : match[3] ? Number(match[3]) : null,
        };
      }
    }
    const local = text.match(/\b(Mathayo|Yohana|Mwanzo|Zaburi|Warumi|Waebrania|Yakobo|Matendo)\s+(\d{1,3})(?:\s*:\s*(\d{1,3}))?/i);
    if (local) {
      const id = LOCAL_BOOK_ALIASES[Object.keys(LOCAL_BOOK_ALIASES).find((key) => key.toLowerCase() === local[1].toLowerCase())];
      return { book: { id, name: CANON.find(([canonId]) => canonId === id)?.[1] || local[1] }, chapter: Number(local[2]), verseStart: local[3] ? Number(local[3]) : null, verseEnd: local[3] ? Number(local[3]) : null };
    }
    return null;
  }

  function explorerTopic(query) {
    const lower = String(query || "").toLowerCase();
    return EXPLORER_TOPICS.find((topic) => topic.words.some((word) => lower.includes(word))) || null;
  }

  function explorerIntent(query) {
    const lower = String(query || "").toLowerCase();
    return {
      asksForExplanation: /explain|meaning|teach|what does|maana|nifafanulie|inafundisha/.test(lower),
      asksForRelated: /related|similar|more verses|other verses|mistari mingine|mistari inayohusiana/.test(lower),
    };
  }

  function explorerMessage(kind, content, options = {}) {
    const message = document.createElement("div");
    message.className = `explorer-message ${kind}`;
    if (options.title) {
      const title = document.createElement("strong");
      title.textContent = options.title;
      message.append(title);
    }
    if (content) message.append(document.createTextNode(content));
    if (options.card) message.append(options.card);
    if (options.actions?.length) {
      const actions = document.createElement("div");
      actions.className = "explorer-actions";
      for (const action of options.actions) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "explorer-action";
        button.textContent = action.label;
        button.addEventListener("click", action.handler);
        actions.append(button);
      }
      message.append(actions);
    }
    els.explorerConversation.append(message);
    els.explorerConversation.lastElementChild?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function explorerPassageCard(data, reference) {
    const card = document.createElement("div");
    card.className = "explorer-passage-card";
    const verses = (data.chapter?.content || []).filter((item) => item.type === "verse");
    const selected = reference.verseStart
      ? verses.filter((item) => Number(item.number) >= reference.verseStart && Number(item.number) <= (reference.verseEnd || reference.verseStart))
      : verses.slice(0, 4);
    const paragraph = document.createElement("p");
    paragraph.textContent = selected.map((item) => `${item.number} ${item.text || ""}`).join(" ");
    card.append(paragraph);
    return card;
  }

  function explorerReferenceLabel(reference) {
    const canon = CANON.find(([id]) => id === reference.book.id);
    return `${canon?.[1] || reference.book.name} ${reference.chapter}${reference.verseStart ? `:${reference.verseStart}${reference.verseEnd && reference.verseEnd !== reference.verseStart ? `–${reference.verseEnd}` : ""}` : ""}`;
  }

  function explorerTopicActions(topic) {
    return topic.refs.map(([book, chapter, verse]) => ({
      label: `${CANON.find(([id]) => id === book)?.[1] || book} ${chapter}:${verse}`,
      handler: () => exploreScripture(`${CANON.find(([id]) => id === book)?.[1] || book} ${chapter}:${verse}`),
    }));
  }

  async function openExplorerReference(reference, requestedTranslation, intent) {
    const translation = state.translations.find((item) => item.id === requestedTranslation) || state.translation;
    if (!translation) {
      explorerMessage("assistant", "The Bible is still loading. Please try again in a moment.", { title: "Please wait" });
      return;
    }
    const previousTranslationId = state.translation?.id;
    state.translation = translation;
    els.translation.value = translation.id;
    updateCompareOptions();
    const currentBook = state.books.find((book) => book.id === reference.book.id);
    if (!currentBook || translation.id !== previousTranslationId) {
      await loadBooks({ bookId: reference.book.id, chapter: reference.chapter });
    }
    const target = state.books.find((book) => book.id === reference.book.id);
    if (!target) {
      explorerMessage("assistant", `${reference.book.name} is not available in ${translation.englishName || translation.name}. Choose another passage or language.`, { title: "That book is unavailable" });
      return;
    }
    state.book = target;
    els.book.value = target.id;
    buildChapterSelect(reference.chapter);
    if (Number(els.chapter.value) !== Number(reference.chapter)) {
      explorerMessage("assistant", `${target.name} does not have chapter ${reference.chapter} in this translation.`, { title: "Chapter unavailable" });
      return;
    }
    await loadChapter({ verse: reference.verseStart });
    state.explorer.lastReference = reference;
    const label = explorerReferenceLabel(reference);
    const translationName = translation.englishName || translation.name;
    let explanation = `I opened ${label} in ${translationName}. The full chapter is available in the reader below.`;
    if (intent.asksForExplanation) {
      explanation += " This Scripture Explorer does not generate explanations, but it can show the passage and related Bible references without inventing Scripture.";
    }
    explorerMessage("assistant", explanation, {
      title: "Passage found",
      card: explorerPassageCard(state.current, reference),
      actions: [
        { label: "Read the full chapter", handler: () => els.reader.scrollIntoView({ behavior: "smooth", block: "start" }) },
        { label: "Related verses", handler: () => exploreScripture(`Related verses about ${state.explorer.lastTopic || "this passage"}`) },
      ],
    });
  }

  async function exploreScripture(query) {
    const clean = String(query || "").trim();
    if (!clean) return;
    explorerMessage("user", clean);
    const intent = explorerIntent(clean);
    const reference = explorerReference(clean);
    const requestedTranslation = explorerLanguage(clean);
    const topic = explorerTopic(clean);
    if (reference) {
      setStatus("Opening your passage…", "loading");
      try {
        await openExplorerReference(reference, requestedTranslation, intent);
      } catch (error) {
        explorerMessage("assistant", friendlyMessage(error), { title: "Unable to open that passage" });
      }
      return;
    }
    if (topic) {
      state.explorer.lastTopic = topic.label;
      const related = topic.refs.map(([book, chapter, verse]) => `${CANON.find(([id]) => id === book)?.[1] || book} ${chapter}:${verse}`).join(", ");
      explorerMessage("assistant", `Here are passages about ${topic.label}: ${related}. Select one to open it in ${state.translation?.englishName || state.translation?.name || "your selected translation"}.`, { title: "Related Scriptures", actions: explorerTopicActions(topic) });
      if (intent.asksForExplanation) {
        explorerMessage("assistant", "This site can retrieve and compare actual Bible passages, but it does not provide generated theological explanations. You can open any reference above and read the full chapter below.", { title: "About this search" });
      }
      return;
    }
    if (intent.asksForRelated && state.explorer.lastTopic) {
      const savedTopic = EXPLORER_TOPICS.find((item) => item.id === state.explorer.lastTopic || item.label === state.explorer.lastTopic);
      if (savedTopic) {
        explorerMessage("assistant", `Here are more passages about ${savedTopic.label}.`, { title: "Related Scriptures", actions: explorerTopicActions(savedTopic) });
        return;
      }
    }
    explorerMessage("assistant", "Try a Bible reference such as John 3:16, add a language such as ‘in Kiswahili’, or search a theme such as prayer, faith, hope, love, forgiveness or salvation. This reader does not generate explanations, but it will always show the actual Scripture text returned by the selected translation.", { title: "Search Scripture" });
  }

  async function loadDailyVerse() {
    const translation =
      state.translations.find((item) => item.id === "BSB") ||
      state.translations.find((item) => item.id === "AAB") ||
      state.translations.find((item) => item.language === "eng");
    if (!translation) return;
    const day = Math.floor(Date.now() / 86400000);
    const [book, chapter, verse] = DAILY[day % DAILY.length];
    try {
      const data = await getChapter(translation.id, book, chapter);
      const item = (data.chapter?.content || []).find(
        (entry) => entry.type === "verse" && Number(entry.number) === verse,
      );
      if (!item) return;
      els.dailyText.textContent = `“${item.text}”`;
      els.dailyRef.textContent = `${data.book?.name || book} ${chapter}:${verse}`;
      els.dailyAttr.textContent = translation.englishName || translation.name;
      els.daily.hidden = false;
    } catch {
      /* Today's verse stays hidden if it cannot be loaded. */
    }
  }

  async function init() {
    els.translation.disabled = true;
    els.read.disabled = true;
    els.retry.hidden = true;
    setStatus("Loading…", "loading");
    try {
      state.translations = await loadCatalog();
      buildTranslationSelect();
      chooseTranslation();
      updateCompareOptions();
      els.translation.disabled = false;
      await loadBooks({ bookId: initial.book, chapter: initial.chapter });
      await loadChapter({ verse: initial.verse });
      els.read.disabled = false;
      renderSaved();
      loadDailyVerse();
    } catch (error) {
      setStatus(friendlyMessage(error), "error");
      els.compareForm.hidden = true;
      els.retry.hidden = false;
    }
  }

  els.nav.addEventListener("submit", (event) => {
    event.preventDefault();
    loadChapter();
  });
  els.explorer.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = els.explorerQuery.value;
    els.explorerQuery.value = "";
    exploreScripture(query);
  });
  document.querySelectorAll("[data-explorer-example]").forEach((button) => {
    button.addEventListener("click", () => {
      els.explorerQuery.value = button.dataset.explorerExample || "";
      els.explorerQuery.focus();
    });
  });
  els.translation.addEventListener("change", async () => {
    const next = state.translations.find(
      (translation) => translation.id === els.translation.value,
    );
    if (!next || next.id === state.translation?.id) return;
    state.translation = next;
    els.comparison.hidden = true;
    updateCompareOptions();
    const bookId = state.book?.id || null;
    const chapter = state.chapter;
    try {
      await loadBooks({ bookId, chapter });
      await loadChapter();
    } catch {
      /* The status message already explains the problem. */
    }
  });
  els.book.addEventListener("change", async () => {
    const next = state.books.find((book) => book.id === els.book.value);
    if (!next) return;
    state.book = next;
    try {
      buildChapterSelect(null);
      await loadChapter();
    } catch (error) {
      setStatus(friendlyMessage(error), "error");
    }
  });
  els.chapter.addEventListener("change", () => loadChapter());
  els.search.addEventListener("submit", (event) => {
    event.preventDefault();
    findPassage(els.query.value);
  });
  els.compareForm.addEventListener("submit", (event) => {
    event.preventDefault();
    loadComparison();
  });
  els.previous.addEventListener("click", () => changeChapter(-1));
  els.next.addEventListener("click", () => changeChapter(1));
  els.text.addEventListener("click", (event) => {
    const node = event.target.closest("[data-verse-ref]");
    if (node) selectVerse(node);
  });
  els.font.addEventListener("input", () =>
    applyFontSize(Number(els.font.value)),
  );
  els.shareChapter.addEventListener("click", shareChapter);
  els.retry.addEventListener("click", init);

  const dark = state.study.preferences.readerDark === true;
  $("#main-content").classList.toggle("reader-dark", dark);
  els.readingMode.setAttribute("aria-pressed", String(dark));
  els.readingMode.textContent = dark ? "Day mode" : "Night mode";
  els.readingMode.addEventListener("click", () => {
    const active = $("#main-content").classList.toggle("reader-dark");
    els.readingMode.setAttribute("aria-pressed", String(active));
    els.readingMode.textContent = active ? "Day mode" : "Night mode";
    state.study.preferences.readerDark = active;
    persistStudy();
  });

  init();
})();
