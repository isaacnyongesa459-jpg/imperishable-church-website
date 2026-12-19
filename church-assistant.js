/* Advanced "Ask the Church" assistant UI.
   Tries the backend AI endpoint first (server-side key, history + guardrails);
   falls back seamlessly to the verified local engine (assistant-engine.js).
   Prayer/callback requests go through the existing /api/contact admin inbox. */
(() => {
  "use strict";
  const Engine = window.ChurchAssistantEngine;
  if (!Engine) return;
  const BACKEND = "https://imperishable-church-backend.onrender.com";
  const BIBLE_API = "https://bible.helloao.org/api";
  const CONTACTS = { phone1: "+254723542142", phone2: "+254798491209", email: "imperishablec@gmail.com" };

  const STR = {
    en: {
      trigger: "Ask the Church", title: "Church Assistant", subtitle: "Imperishable Crown · here to help",
      welcome: "Welcome to Imperishable Crown Outreach Baptist Church! I'm your virtual church assistant. How may I help you today? Whether you want to learn about our church, explore God's Word, submit a prayer request, or plan a visit, I'm here to help.",
      placeholder: "Ask about the church, the Bible…", send: "Send message", close: "Close assistant",
      maximize: "Expand assistant", minimize: "Shrink assistant", clear: "Clear conversation",
      privacy: "Conversations are not stored. Prayer requests go privately to the church team.",
      copy: "Copy", copied: "Copied", helpful: "Helpful", notHelpful: "Not helpful", thanksFeedback: "Thank you for your feedback.",
      quick: { visit: "Plan a Visit", services: "Service Times", prayer: "Prayer Request", daily: "Daily Scripture", bible: "Bible Verse Search", events: "Events", give: "Giving", person: "Talk to a Person", location: "Directions", sponsor: "Sponsor a Child", contact: "Contact" },
      askVerse: "Tell me a reference, for example “John 3:16” or “Psalm 23:1”, and I will look it up in the Berean Standard Bible.",
      verseFail: "I could not load that passage just now. You can read it in our <a href=\"bible.html\">Bible reader</a>.",
      eventsNone: "No upcoming events are published right now. Our regular gatherings continue: Sunday worship 8:00 & 10:30 AM, Wednesday prayer 6:00 PM, Friday Bible study 7:00 PM. See the <a href=\"events.html\">Events page</a> for updates.",
      eventsFail: "I could not load the latest events just now. Regular gatherings: Sunday worship 8:00 & 10:30 AM, Wednesday prayer 6:00 PM, Friday Bible study 7:00 PM. <a href=\"events.html\">Events page</a>.",
      person: `Of course — a real person is glad to help:\n• Call: <a href="tel:${CONTACTS.phone1}">+254 723 542 142</a> or <a href="tel:${CONTACTS.phone2}">+254 798 491 209</a>\n• WhatsApp / call: <a href="https://wa.me/254723542142" target="_blank" rel="noopener noreferrer">wa.me/254723542142</a>\n• Email: <a href="mailto:${CONTACTS.email}">${CONTACTS.email}</a>\nOr tap “Request a callback” and we will reach out.`,
      callback: "Request a callback",
      prayerIntro: "I will help you send a prayer request privately to the church team. First, what kind of request is it?",
      prayerTypes: { personal: "Personal", family: "For my family", urgent: "Urgent", pastoral: "Pastoral support", testimony: "Testimony / answered prayer" },
      prayerText: "Please type your prayer request. Share only what you are comfortable sharing.",
      prayerName: "What name should we use when praying for you? (You may type “anonymous”.)",
      prayerEmail: "The church inbox needs an email to receive your request and follow up. Please type your email address.",
      prayerEmailInvalid: "That email does not look complete. Please check it and try again, or call +254 723 542 142.",
      prayerConsent: "Finally: should this stay confidential with the pastoral team, or may we share it with the church prayer team?",
      confidential: "Keep confidential", shareTeam: "Share with prayer team",
      prayerSending: "Sending your request securely…",
      prayerDone: "Thank you — your prayer request has been received privately by the church team. We will pray with you. God bless you.",
      prayerFail: `We could not send that just now. Please call +254 723 542 142 or email ${CONTACTS.email} and the team will receive your request.`,
      callbackIntro: "I will pass your callback request to the church team. What is your name?",
      callbackPhone: "What phone number should we call you on?",
      callbackDone: "Thank you — your callback request has been received. The church team will reach out. You can also call +254 723 542 142.",
      cancelled: "No problem, I have cancelled that. How else may I help?",
      typeCancel: "Type “cancel” anytime to stop."
    },
    sw: {
      trigger: "Uliza Kanisa", title: "Msaidizi wa Kanisa", subtitle: "Imperishable Crown · tuko hapa kukusaidia",
      welcome: "Karibu Imperishable Crown Outreach Baptist Church! Mimi ni msaidizi wako wa kanisa. Nikusaidieje leo? Iwe unataka kujua kuhusu kanisa letu, kuchunguza Neno la Mungu, kutuma ombi la maombi, au kupanga kutembelea, niko hapa kukusaidia.",
      placeholder: "Uliza kuhusu kanisa, Biblia…", send: "Tuma ujumbe", close: "Funga msaidizi",
      maximize: "Panua msaidizi", minimize: "Punguza msaidizi", clear: "Futa mazungumzo",
      privacy: "Mazungumzo hayahifadhiwi. Maombi hutumwa kwa faragha kwa timu ya kanisa.",
      copy: "Nakili", copied: "Imenakiliwa", helpful: "Imenisaidia", notHelpful: "Haikunisaidia", thanksFeedback: "Asante kwa maoni yako.",
      quick: { visit: "Panga Kutembelea", services: "Saa za Ibada", prayer: "Ombi la Maombi", daily: "Andiko la Leo", bible: "Tafuta Mstari", events: "Matukio", give: "Kutoa Sadaka", person: "Zungumza na Mtu", location: "Mahali Tulipo", sponsor: "Fadhili Mtoto", contact: "Wasiliana Nasi" },
      askVerse: "Niambie andiko, kwa mfano “Yohana 3:16” au “Zaburi 23:1”, nami nitakutafutia.",
      verseFail: "Sikuweza kupata kifungu hicho sasa. Unaweza kukisoma hapa: <a href=\"bible.html\">Biblia</a>.",
      eventsNone: "Hakuna matukio yaliyochapishwa kwa sasa. Ibada za kawaida zinaendelea: Jumapili 8:00 na 10:30 AM, Jumatano maombi 6:00 PM, Ijumaa somo la Biblia 7:00 PM.",
      eventsFail: "Sikuweza kupata matukio ya hivi karibuni. Ibada: Jumapili 8:00 na 10:30 AM, Jumatano 6:00 PM, Ijumaa 7:00 PM.",
      person: `Bila shaka — mtu halisi atafurahi kukusaidia:\n• Piga simu: <a href="tel:${CONTACTS.phone1}">+254 723 542 142</a> au <a href="tel:${CONTACTS.phone2}">+254 798 491 209</a>\n• WhatsApp / simu: <a href="https://wa.me/254723542142" target="_blank" rel="noopener noreferrer">wa.me/254723542142</a>\n• Barua pepe: <a href="mailto:${CONTACTS.email}">${CONTACTS.email}</a>`,
      callback: "Omba kupigiwa simu",
      prayerIntro: "Nitakusaidia kutuma ombi la maombi kwa faragha kwa timu ya kanisa. Kwanza, ni ombi la aina gani?",
      prayerTypes: { personal: "Binafsi", family: "Kwa familia yangu", urgent: "La haraka", pastoral: "Msaada wa kichungaji", testimony: "Ushuhuda / jibu la maombi" },
      prayerText: "Tafadhali andika ombi lako la maombi. Shiriki tu unachojisikia huru kushiriki.",
      prayerName: "Tutumie jina gani tunapokuombea? (Unaweza kuandika “anonymous”.)",
      prayerEmail: "Sanduku la kanisa linahitaji barua pepe kupokea ombi lako. Tafadhali andika barua pepe yako.",
      prayerEmailInvalid: "Barua pepe hiyo haionekani kukamilika. Iangalie tena, au piga +254 723 542 142.",
      prayerConsent: "Mwisho: ombi hili libaki siri kwa timu ya kichungaji, au tunaweza kulishirikisha timu ya maombi?",
      confidential: "Liwe siri", shareTeam: "Shirikisha timu ya maombi",
      prayerSending: "Inatuma ombi lako kwa usalama…",
      prayerDone: "Asante — ombi lako la maombi limepokelewa kwa faragha na timu ya kanisa. Tutaomba pamoja nawe. Mungu akubariki.",
      prayerFail: `Hatukuweza kutuma sasa. Tafadhali piga +254 723 542 142 au tuma barua pepe ${CONTACTS.email}.`,
      callbackIntro: "Nitapitisha ombi lako la kupigiwa simu kwa timu ya kanisa. Jina lako ni nani?",
      callbackPhone: "Tukupigie kwa namba gani ya simu?",
      callbackDone: "Asante — ombi lako limepokelewa. Timu ya kanisa itawasiliana nawe.",
      cancelled: "Sawa, nimeghairi. Nikusaidieje tena?",
      typeCancel: "Andika “cancel” wakati wowote kusitisha."
    }
  };

  let lang = "en";
  try { lang = localStorage.getItem("imperishable-assistant-lang") === "sw" ? "sw" : "en"; } catch { /* private mode */ }
  const t = () => STR[lang];
  const history = [];           // {role, content} session context
  const context = { lastIntent: null, lastTopic: null };
  let flow = null;              // prayer / callback state machine
  let awaitingVerse = false;
  let busy = false;

  const root = document.createElement("div");
  root.innerHTML = `
    <button class="ca-trigger" type="button" aria-expanded="false" aria-controls="churchAssistantPanel">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-8 7.45A8.7 8.7 0 0 1 7.8 18L4 19.5l1.15-3.65A7.4 7.4 0 0 1 4.5 11.5 7.5 7.5 0 0 1 12 4a7.5 7.5 0 0 1 8 7.5Z"/></svg>
      <span class="ca-trigger-label"></span><span class="ca-dot" aria-hidden="true"></span>
    </button>
    <section class="ca-panel" id="churchAssistantPanel" role="dialog" aria-modal="false" aria-labelledby="caTitle" hidden>
      <header class="ca-head">
        <img src="church-logo-mark.png" alt="">
        <div><strong id="caTitle"></strong><small class="ca-subtitle"></small></div>
        <div class="ca-head-actions">
          <button class="ca-icon-btn ca-lang" type="button" aria-label="Change language / Badili lugha"></button>
          <button class="ca-icon-btn ca-max" type="button" aria-label="Expand">⛶</button>
          <button class="ca-icon-btn ca-close" type="button" aria-label="Close">×</button>
        </div>
      </header>
      <div class="ca-messages" aria-live="polite" aria-label="Conversation"></div>
      <div class="ca-quick" aria-label="Quick actions"></div>
      <form class="ca-form">
        <input name="message" maxlength="1000" autocomplete="off">
        <button class="ca-send" type="submit" aria-label="Send">↑</button>
      </form>
      <div class="ca-foot"><span class="ca-privacy"></span> <button type="button" class="ca-clear"></button></div>
    </section>`;
  document.body.append(root);
  const $ = (s) => root.querySelector(s);
  const trigger = $(".ca-trigger"), panel = $(".ca-panel"), messages = $(".ca-messages"),
    quick = $(".ca-quick"), form = $(".ca-form"), input = form.elements.message, sendBtn = $(".ca-send");

  const isSafeLink = (href) => {
    try {
      const url = new URL(href, location.href);
      return ["http:", "https:", "tel:", "mailto:"].includes(url.protocol);
    } catch { return false; }
  };
  function renderRich(text, container) {
    const source = new DOMParser().parseFromString(String(text || "").replace(/\n/g, "<br>"), "text/html");
    const walk = (node, parent) => {
      if (node.nodeType === Node.TEXT_NODE) { parent.append(document.createTextNode(node.nodeValue)); return; }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.tagName === "BR") { parent.append(document.createElement("br")); return; }
      if (node.tagName === "A" && isSafeLink(node.getAttribute("href"))) {
        const a = document.createElement("a");
        a.href = node.getAttribute("href");
        a.textContent = node.textContent || a.href;
        if (/^https?:/.test(a.href) && new URL(a.href).origin !== location.origin) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
        parent.append(a); return;
      }
      [...node.childNodes].forEach(c => walk(c, parent));
    };
    [...source.body.childNodes].forEach(n => walk(n, container));
  }
  function scrollDown() { messages.scrollTop = messages.scrollHeight; }
  function addMessage(text, role = "assistant", tools = true) {
    const el = document.createElement("div");
    el.className = `ca-msg ${role}`;
    if (role === "user") el.textContent = text; else renderRich(text, el);
    if (role === "assistant" && tools) {
      const bar = document.createElement("div"); bar.className = "ca-msg-tools";
      const copy = document.createElement("button"); copy.type = "button"; copy.textContent = t().copy;
      copy.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(el.innerText.replace(/\n(Copy|Nakili).*$/s, "").trim()); copy.textContent = t().copied; }
        catch { copy.textContent = t().copy; }
        setTimeout(() => { copy.textContent = t().copy; }, 1800);
      });
      bar.append(copy);
      for (const rating of ["up", "down"]) {
        const b = document.createElement("button"); b.type = "button";
        b.textContent = rating === "up" ? "👍" : "👎";
        b.setAttribute("aria-label", rating === "up" ? t().helpful : t().notHelpful);
        b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", () => {
          bar.querySelectorAll("[aria-pressed]").forEach(x => x.setAttribute("aria-pressed", "false"));
          b.setAttribute("aria-pressed", "true");
          fetch(`${BACKEND}/api/assistant/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rating }) }).catch(() => {});
        });
        bar.append(b);
      }
      el.append(bar);
    }
    messages.append(el); scrollDown();
    return el;
  }
  function showTyping() {
    const el = document.createElement("div");
    el.className = "ca-msg assistant";
    el.innerHTML = '<span class="ca-typing" aria-label="Assistant is typing"><i></i><i></i><i></i></span>';
    messages.append(el); scrollDown(); return el;
  }
  function setQuick(actions) {
    quick.replaceChildren();
    for (const action of actions) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "ca-chip" + (action.gold ? " gold" : "");
      b.textContent = action.label;
      b.addEventListener("click", action.onClick);
      quick.append(b);
    }
  }
  const QUICK_DEFS = ["visit", "services", "prayer", "daily", "bible", "events", "give", "person"];
  function defaultQuick() {
    setQuick(QUICK_DEFS.map(id => ({ label: t().quick[id], gold: id === "prayer", onClick: () => quickAction(id) })));
  }
  function suggestionChips(ids) {
    if (!ids || !ids.length) return defaultQuick();
    const valid = ids.filter(id => t().quick[id]);
    setQuick([...valid.map(id => ({ label: t().quick[id], onClick: () => quickAction(id) })),
      { label: t().quick.prayer, gold: true, onClick: () => quickAction("prayer") }]);
  }

  async function fetchJson(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs || 15000);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    } finally { clearTimeout(timer); }
  }
  async function submitContact(payload) {
    return fetchJson(`${BACKEND}/api/contact`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
    }, 15000);
  }

  async function answerWithBackendOrLocal(question) {
    try {
      const data = await fetchJson(`${BACKEND}/api/assistant/chat`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question, history: history.slice(-12), language: lang, page: location.pathname })
      }, 25000);
      if (data && data.reply) return { text: data.reply, intent: "ai", suggestions: [] };
      throw new Error("ai-unconfigured");
    } catch {
      const local = Engine.answerLocal(question, { language: lang, lastIntent: context.lastIntent, lastTopic: context.lastTopic });
      return local;
    }
  }

  async function lookupVerse(ref) {
    const url = `${BIBLE_API}/BSB/${ref.bookId}/${ref.chapter}.simple.json`;
    const data = await fetchJson(url, { headers: { Accept: "application/json" } }, 15000);
    const content = Array.isArray(data.chapter?.content) ? data.chapter.content : [];
    const verses = content.filter(i => i.type === "verse" && Number.isInteger(Number(i.number)));
    const picked = ref.verseStart
      ? verses.filter(v => Number(v.number) >= ref.verseStart && Number(v.number) <= (ref.verseEnd || ref.verseStart))
      : verses.slice(0, 3);
    if (!picked.length) throw new Error("not-found");
    const label = `${ref.bookName} ${ref.chapter}${ref.verseStart ? ":" + ref.verseStart + (ref.verseEnd > ref.verseStart ? "-" + ref.verseEnd : "") : ""}`;
    return `“${picked.map(v => v.text).join(" ")}” — ${label} (Berean Standard Bible)\n<a href="bible.html">Read more in the Bible reader</a>`;
  }
  async function showEvents() {
    const typing = showTyping();
    try {
      const data = await fetchJson(`${BACKEND}/api/events`, {}, 12000);
      const events = Array.isArray(data.events) ? data.events : [];
      typing.remove();
      if (!events.length) { addMessage(t().eventsNone); return; }
      const lines = events.slice(0, 5).map(ev => {
        const when = ev.event_date ? new Date(ev.event_date).toLocaleString(lang === "sw" ? "sw-KE" : "en-KE", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
        return `• ${ev.title}${when ? " — " + when : ""}${ev.location ? " · " + ev.location : ""}`;
      });
      addMessage((lang === "sw" ? "Matukio yajayo:\n" : "Upcoming events:\n") + lines.join("\n") + '\n<a href="events.html">Events page</a>');
    } catch { typing.remove(); addMessage(t().eventsFail); }
    defaultQuick();
  }

  /* ---- Prayer / callback flows ---- */
  function startPrayer() {
    flow = { kind: "prayer", step: "type", data: {} };
    addMessage(t().prayerIntro + " " + t().typeCancel);
    setQuick(Object.entries(t().prayerTypes).map(([id, label]) => ({
      label, onClick: () => { addMessage(label, "user"); flow.data.type = id; flow.step = "text"; addMessage(t().prayerText); defaultQuick(); input.focus(); }
    })));
  }
  function startCallback() {
    flow = { kind: "callback", step: "name", data: {} };
    addMessage(t().callbackIntro + " " + t().typeCancel);
    defaultQuick(); input.focus();
  }
  async function handleFlow(text) {
    if (/^(cancel|ghairi|acha)$/i.test(text.trim())) { flow = null; addMessage(t().cancelled); defaultQuick(); return; }
    if (flow.kind === "prayer") {
      if (flow.step === "type") { flow.data.type = "personal"; flow.step = "text"; addMessage(t().prayerText); return; }
      if (flow.step === "text") {
        if (text.trim().length < 5) { addMessage(t().prayerText); return; }
        flow.data.text = text.trim(); flow.step = "name"; addMessage(t().prayerName); return;
      }
      if (flow.step === "name") { flow.data.name = text.trim(); flow.step = "email"; addMessage(t().prayerEmail); return; }
      if (flow.step === "email") {
        const email = text.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { addMessage(t().prayerEmailInvalid); return; }
        flow.data.email = email; flow.step = "consent"; addMessage(t().prayerConsent);
        setQuick([
          { label: t().confidential, onClick: () => finishPrayer("confidential") },
          { label: t().shareTeam, gold: true, onClick: () => finishPrayer("share") }
        ]);
        return;
      }
      if (flow.step === "consent") {
        return finishPrayer(/share|shirikisha|timu/i.test(text) ? "share" : "confidential");
      }
    }
    if (flow.kind === "callback") {
      if (flow.step === "name") { flow.data.name = text.trim(); flow.step = "phone"; addMessage(t().callbackPhone); return; }
      if (flow.step === "phone") {
        const phone = text.trim();
        const name = flow.data.name || "Website visitor";
        flow = null;
        const typing = showTyping();
        try {
          await submitContact({
            name, email: CONTACTS.email,
            subject: "Callback request (church assistant)",
            message: `Callback requested via church assistant.\nName: ${name}\nPhone: ${phone}`
          });
          typing.remove(); addMessage(t().callbackDone);
        } catch { typing.remove(); addMessage(t().prayerFail); }
        defaultQuick(); return;
      }
    }
  }
  async function finishPrayer(consent) {
    const data = flow.data; flow = null;
    addMessage(consent === "share" ? t().shareTeam : t().confidential, "user");
    const typing = showTyping();
    const typeLabel = STR.en.prayerTypes[data.type] || "Personal";
    try {
      await submitContact({
        name: data.name && !/^anonymous$/i.test(data.name) ? data.name : "Anonymous (prayer request)",
        email: data.email,
        subject: `Prayer request (${typeLabel})${consent === "confidential" ? " — CONFIDENTIAL" : " — may share with prayer team"}`,
        message: `Type: ${typeLabel}\nConsent: ${consent === "confidential" ? "Confidential — pastoral team only" : "May be shared with the church prayer team"}\nName for prayer: ${data.name || "Anonymous"}\n\n${data.text}`
      });
      typing.remove(); addMessage(t().prayerDone);
    } catch { typing.remove(); addMessage(t().prayerFail); }
    defaultQuick();
  }

  function quickAction(id) {
    if (busy) return;
    if (id === "prayer") { addMessage(t().quick.prayer, "user"); startPrayer(); return; }
    if (id === "daily") {
      addMessage(t().quick.daily, "user");
      const v = Engine.dailyVerse();
      addMessage((lang === "sw" ? "Andiko la leo: " : "Today's scripture: ") + Engine.formatVerse(v, lang));
      suggestionChips(["bible", "prayer"]); return;
    }
    if (id === "bible") { addMessage(t().quick.bible, "user"); awaitingVerse = true; addMessage(t().askVerse); input.focus(); return; }
    if (id === "events") { addMessage(t().quick.events, "user"); showEvents(); return; }
    if (id === "person") {
      addMessage(t().quick.person, "user"); addMessage(t().person);
      setQuick([{ label: t().callback, gold: true, onClick: () => { addMessage(t().callback, "user"); startCallback(); } },
        { label: t().quick.prayer, onClick: () => quickAction("prayer") }]);
      return;
    }
    const questions = {
      visit: lang === "sw" ? "Nataka kutembelea kanisa" : "I want to plan a visit",
      services: lang === "sw" ? "Ibada ni saa ngapi?" : "What time are the services?",
      give: lang === "sw" ? "Nataka kutoa sadaka" : "How can I give?",
      location: lang === "sw" ? "Kanisa liko wapi?" : "Where is the church located?",
      sponsor: lang === "sw" ? "Nataka kufadhili mtoto" : "How can I sponsor a child?",
      contact: lang === "sw" ? "Nawasilianaje na kanisa?" : "How can I contact the church?"
    };
    handleUserText(questions[id] || id);
  }

  async function handleUserText(text) {
    const question = text.trim();
    if (!question || busy) return;
    addMessage(question, "user");
    if (flow) { await handleFlow(question); return; }
    /* Auto language detection (only switches on clear Kiswahili) */
    const detected = Engine.detectLanguage(question);
    if (detected === "sw" && lang !== "sw") setLanguage("sw", false);
    if (awaitingVerse || Engine.parseReference(question)) {
      awaitingVerse = false;
      const ref = Engine.parseReference(question);
      if (ref) {
        busy = true; sendBtn.disabled = true;
        const typing = showTyping();
        try { const verse = await lookupVerse(ref); typing.remove(); addMessage(verse); }
        catch { typing.remove(); addMessage(t().verseFail); }
        busy = false; sendBtn.disabled = false; suggestionChips(["daily", "prayer"]);
        history.push({ role: "user", content: question });
        return;
      }
    }
    busy = true; sendBtn.disabled = true;
    const typing = showTyping();
    const result = await answerWithBackendOrLocal(question);
    typing.remove();
    addMessage(result.text);
    history.push({ role: "user", content: question }, { role: "assistant", content: result.text.replace(/<[^>]+>/g, "") });
    if (history.length > 24) history.splice(0, history.length - 24);
    context.lastIntent = result.intent; context.lastTopic = result.topic || context.lastTopic;
    suggestionChips(result.suggestions);
    busy = false; sendBtn.disabled = false;
  }

  function setLanguage(next, announce = true) {
    lang = next;
    try { localStorage.setItem("imperishable-assistant-lang", lang); } catch { /* ignore */ }
    $(".ca-trigger-label").textContent = t().trigger;
    $("#caTitle").textContent = t().title;
    $(".ca-subtitle").textContent = t().subtitle;
    $(".ca-lang").textContent = lang === "en" ? "SW" : "EN";
    $(".ca-close").setAttribute("aria-label", t().close);
    $(".ca-max").setAttribute("aria-label", panel.classList.contains("is-max") ? t().minimize : t().maximize);
    input.placeholder = t().placeholder;
    input.setAttribute("aria-label", t().placeholder);
    sendBtn.setAttribute("aria-label", t().send);
    $(".ca-privacy").textContent = t().privacy;
    $(".ca-clear").textContent = t().clear;
    defaultQuick();
    if (announce) addMessage(t().welcome);
  }
  function openPanel() {
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add("is-open"));
    trigger.setAttribute("aria-expanded", "true");
    input.focus();
  }
  function closePanel() {
    panel.classList.remove("is-open");
    trigger.setAttribute("aria-expanded", "false");
    setTimeout(() => { if (!panel.classList.contains("is-open")) panel.hidden = true; }, 260);
    trigger.focus();
  }
  trigger.addEventListener("click", () => panel.classList.contains("is-open") ? closePanel() : openPanel());
  $(".ca-close").addEventListener("click", closePanel);
  $(".ca-max").addEventListener("click", () => {
    panel.classList.toggle("is-max");
    $(".ca-max").setAttribute("aria-label", panel.classList.contains("is-max") ? t().minimize : t().maximize);
    input.focus();
  });
  $(".ca-lang").addEventListener("click", () => setLanguage(lang === "en" ? "sw" : "en"));
  $(".ca-clear").addEventListener("click", () => {
    messages.replaceChildren(); history.length = 0; flow = null; awaitingVerse = false;
    context.lastIntent = null; context.lastTopic = null;
    addMessage(t().welcome); defaultQuick(); input.focus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && panel.classList.contains("is-open")) closePanel();
    if (e.key === "Tab" && panel.classList.contains("is-open") && panel.classList.contains("is-max")) {
      const focusables = [...panel.querySelectorAll("button, input, a[href]")].filter(el => !el.disabled && el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const value = input.value; input.value = "";
    handleUserText(value);
  });

  setLanguage(lang, false);
  addMessage(t().welcome);
})();
