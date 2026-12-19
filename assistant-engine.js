/* Imperishable Crown church assistant — local knowledge engine.
   Pure logic (no DOM, no network) so it can be unit-tested with node --test.
   This is the offline/fallback brain: when the backend AI key is configured,
   the server-side AI answers first and this engine is the graceful fallback.
   All church facts below come from the published website. Do not add facts
   here that are not verified on the site. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ChurchAssistantEngine = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const CHURCH = {
    name: "Imperishable Crown Outreach Baptist Church",
    motto: "Reaching the unreached with the true Gospel.",
    location: "Opposite Maramu Primary School, Kwanza, Kitale, Kenya",
    phones: ["+254 723 542 142", "+254 798 491 209"],
    email: "imperishablec@gmail.com",
    services: [
      { day: "Sunday", name: "Sunday worship", times: ["8:00 AM", "10:30 AM"] },
      { day: "Wednesday", name: "Prayer meeting", times: ["6:00 PM"] },
      { day: "Friday", name: "Bible study", times: ["7:00 PM"] }
    ],
    founded: 2020,
    leaders: [
      { name: "Fred Wanyonyi", role: "Senior Pastor & Founder" },
      { name: "Pastor Sarah Wanjiku", role: "Associate Pastor" },
      { name: "Elder Peter Okoth", role: "Elder" },
      { name: "Elder Mary Atieno", role: "Elder" },
      { name: "Deacon James Omondi", role: "Deacon" },
      { name: "Deacon Lucy Wambui", role: "Deacon" },
      { name: "David Kipchoge", role: "Youth Ministry Leader" }
    ]
  };

  /* Daily scriptures: short quotations in World English Bible (public domain)
     wording where certain; otherwise a labelled paraphrase with reference. */
  const VERSES = [
    { ref: "John 3:16", text: "For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.", quote: true },
    { ref: "Psalm 23:1", text: "Yahweh is my shepherd; I shall lack nothing.", quote: true },
    { ref: "Philippians 4:13", text: "I can do all things through Christ, who strengthens me.", quote: true },
    { ref: "Proverbs 3:5", text: "Trust in Yahweh with all your heart, and don't lean on your own understanding.", quote: true },
    { ref: "Matthew 11:28", text: "Come to me, all you who labor and are heavily burdened, and I will give you rest.", quote: true },
    { ref: "Psalm 46:1", text: "God is our refuge and strength, a very present help in trouble.", quote: true },
    { ref: "Jeremiah 29:11", text: "God declares His plans for His people are plans of peace, to give them hope and a future.", quote: false },
    { ref: "Isaiah 41:10", text: "God tells His people not to fear, for He is with them and will strengthen and uphold them.", quote: false },
    { ref: "Joshua 1:9", text: "God commands Joshua to be strong and courageous, promising to be with him wherever he goes.", quote: false },
    { ref: "Romans 8:28", text: "God works all things together for good for those who love Him and are called according to His purpose.", quote: false },
    { ref: "Lamentations 3:22-23", text: "The Lord's mercies never end; His faithfulness is great and His compassions are new every morning.", quote: false },
    { ref: "Philippians 4:6-7", text: "Paul urges believers not to be anxious, but to present their requests to God in prayer with thanksgiving, and God's peace will guard their hearts and minds.", quote: false },
    { ref: "Galatians 5:22-23", text: "The fruit of the Spirit is love, joy, peace, patience, kindness, goodness, faithfulness, gentleness, and self-control.", quote: false },
    { ref: "Hebrews 11:1", text: "Faith is confidence in what we hope for and assurance about what we do not see.", quote: false }
  ];

  const ENCOURAGEMENT = {
    anxiety: { refs: ["Philippians 4:6-7", "1 Peter 5:7", "Psalm 55:22"], en: "When anxiety weighs on you, Scripture invites you to bring every worry to God in prayer rather than carrying it alone (Philippians 4:6-7), and to cast your cares on Him because He cares for you (1 Peter 5:7). You do not have to face this by yourself — our pastoral team would be glad to pray with you.", sw: "Wasiwasi unapokulemea, Maandiko yanakualika ulete kila hofu mbele za Mungu kwa maombi badala ya kuibeba peke yako (Wafilipi 4:6-7), na kumtupia fadhaa zako kwa kuwa anakujali (1 Petro 5:7). Timu yetu ya kichungaji itafurahi kuomba pamoja nawe." },
    faith: { refs: ["Hebrews 11:1", "Romans 10:17", "Mark 11:24"], en: "Faith grows as we hear and trust God's Word (Romans 10:17). Hebrews 11:1 describes faith as confidence in what we hope for and assurance about what we do not see. Start small: read a short passage daily, pray honestly, and gather with other believers.", sw: "Imani hukua tunaposikia na kuamini Neno la Mungu (Warumi 10:17). Waebrania 11:1 inaeleza imani kuwa uhakika wa mambo yanayotarajiwa. Anza kidogo: soma kifungu kifupi kila siku, omba kwa uaminifu, na kusanyika na waumini wengine." },
    forgiveness: { refs: ["Colossians 3:13", "Matthew 6:14-15", "Ephesians 4:32"], en: "Forgiveness can be a journey, not a single moment. Scripture calls us to forgive as the Lord forgave us (Colossians 3:13) and to be kind and tender-hearted toward one another (Ephesians 4:32). If the hurt is deep, please talk with a pastor or trusted counsellor — you deserve support, not pressure.", sw: "Kusamehe kunaweza kuwa safari, si jambo la mara moja. Maandiko yanatuita kusamehe kama Bwana alivyotusamehe (Wakolosai 3:13). Ikiwa maumivu ni makubwa, zungumza na mchungaji au mshauri unayemwamini." },
    prayer: { refs: ["Matthew 6:9-13", "1 Thessalonians 5:17", "James 5:16"], en: "Jesus taught His disciples to pray with reverence, trust, and honesty (Matthew 6:9-13). Prayer does not need perfect words — speak to God as a loving Father, thank Him, confess, and bring your needs and the needs of others (James 5:16).", sw: "Yesu aliwafundisha wanafunzi wake kuomba kwa heshima, imani na uaminifu (Mathayo 6:9-13). Maombi hayahitaji maneno makamilifu — zungumza na Mungu kama Baba mwenye upendo." },
    family: { refs: ["Joshua 24:15", "Colossians 3:18-21", "Psalm 127:1"], en: "Scripture honours the home: Joshua declared, in paraphrase, that he and his house would serve the Lord (Joshua 24:15), and Colossians 3 encourages love, patience, and gentleness within the family. We would love to welcome your family on Sunday.", sw: "Maandiko yanaheshimu familia: Yoshua alitangaza kuwa yeye na nyumba yake watamtumikia Bwana (Yoshua 24:15). Tungependa kuikaribisha familia yako Jumapili." },
    grief: { refs: ["Psalm 34:18", "Matthew 5:4", "Revelation 21:4"], en: "I am very sorry for your loss. Scripture says the Lord is close to the broken-hearted (Psalm 34:18) and promises comfort to those who mourn (Matthew 5:4). Please reach out — our church family wants to stand with you in this season.", sw: "Pole sana kwa msiba wako. Maandiko yanasema Bwana yu karibu na waliovunjika moyo (Zaburi 34:18). Tafadhali wasiliana nasi — familia ya kanisa inataka kusimama nawe." },
    strength: { refs: ["Isaiah 40:31", "Philippians 4:13", "2 Corinthians 12:9"], en: "When you feel weak, Isaiah 40:31 promises renewed strength to those who wait on the Lord, and Paul testified that God's grace is sufficient in weakness (2 Corinthians 12:9). Rest, pray, and let others carry the load with you.", sw: "Unapojisikia dhaifu, Isaya 40:31 inaahidi nguvu mpya kwa wanaomngoja Bwana, na neema ya Mungu inatosha katika udhaifu (2 Wakorintho 12:9)." }
  };

  const SW_WORDS = ["habari", "jambo", "karibu", "asante", "tafadhali", "kanisa", "ibada", "jumapili", "maombi", "omba", "mungu", "yesu", "biblia", "neno", "wapi", "lini", "saa", "ngapi", "nataka", "nahitaji", "msaada", "mchungaji", "sadaka", "kutoa", "watoto", "vijana", "familia", "imani", "msamaha", "samehe", "huzuni", "wasiwasi", "nguvu", "baraka", "amani", "upendo", "kujiunga", "mwanachama", "kuja", "kutembelea", "simu", "barua", "pepe", "kesho", "leo", "jumatano", "ijumaa", "somo", "mstari", "andiko", "faraja", "tumia", "nitumie", "naomba", "omba", "kwenu", "yenu", "yenu", "iko", "mahali", "anwani", "matukio", "shughuli", "huduma", "uongozi", "nani"];

  function normalize(text) {
    return String(text || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9\s:+@.-]/g, " ").replace(/\s+/g, " ").trim();
  }
  function levenshtein(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 99;
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 0; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return dp[a.length][b.length];
  }
  function tokenMatch(tokens, keyword) {
    if (keyword.includes(" ")) return tokens.join(" ").includes(keyword);
    return tokens.some(t => t === keyword || t.startsWith(keyword) || (keyword.length >= 5 && levenshtein(t, keyword) <= 1));
  }
  function detectLanguage(text) {
    const tokens = normalize(text).split(" ").filter(Boolean);
    if (!tokens.length) return "en";
    const hits = tokens.filter(t => SW_WORDS.includes(t)).length;
    return hits >= 2 || (hits === 1 && tokens.length <= 4) ? "sw" : "en";
  }
  function dailyVerse(date) {
    const d = date instanceof Date ? date : new Date();
    const start = Date.UTC(d.getFullYear(), 0, 0);
    const day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 86400000);
    return VERSES[day % VERSES.length];
  }
  function formatVerse(v, lang) {
    const label = v.quote ? (lang === "sw" ? "Nukuu (WEB, Kiingereza)" : "World English Bible") : (lang === "sw" ? "Muhtasari" : "Paraphrase");
    return `“${v.text}” — ${v.ref} (${label})`;
  }

  const LINKS = {
    visit: '<a href="contact.html">Plan a visit / contact</a>',
    services: '<a href="services.html">Service times</a>',
    about: '<a href="about.html">Our story</a>',
    leadership: '<a href="leadership.html">Leadership</a>',
    events: '<a href="events.html">Events & gatherings</a>',
    give: '<a href="donate.html">Give online</a>',
    sponsor: '<a href="children-sponsorship.html">Children sponsorship</a>',
    bible: '<a href="bible.html">Bible reader</a>',
    contact: '<a href="contact.html">Contact page</a>'
  };

  const INTENTS = [
    { id: "crisis", weight: 10, keys: ["kill myself", "suicide", "end my life", "self harm", "hurt myself", "kujiua", "kujidhuru"],
      en: () => "I am really glad you told someone. Please do not stay alone with this: call a trusted person right now, or dial emergency services on 999 (Kenya), and consider calling the church at +254 723 542 142 so someone can sit with you. Your life matters deeply to God and to us. I am a virtual assistant, not a counsellor, but a real person can help you through this moment.",
      sw: () => "Ninafurahi umemwambia mtu. Tafadhali usibaki peke yako: mpigie mtu unayemwamini sasa hivi, au piga huduma za dharura 999 (Kenya), na unaweza kuupigia kanisa +254 723 542 142. Maisha yako ni ya thamani kubwa." },
    { id: "greeting", keys: ["hello", "hi", "hey", "good morning", "good afternoon", "good evening", "habari", "jambo", "shalom", "praise god", "bwana asifiwe"],
      en: () => "Hello, and welcome to Imperishable Crown Outreach Baptist Church! How may I help you today — service times, directions, a prayer request, a Bible question, or planning a visit?",
      sw: () => "Habari, na karibu Imperishable Crown Outreach Baptist Church! Nikusaidieje leo — saa za ibada, mahali tulipo, ombi la maombi, swali la Biblia, au kupanga kutembelea?" },
    { id: "location", keys: ["where", "located", "location", "address", "directions", "direction", "find you", "wapi", "mahali", "anwani", "kwanza", "kitale"],
      en: () => `We are located ${CHURCH.location.charAt(0).toLowerCase()+CHURCH.location.slice(1)}. ${LINKS.visit} for a map and directions. We would love to welcome you.`,
      sw: () => `Tuko ${CHURCH.location}. ${LINKS.contact} kwa ramani na mwelekeo. Karibu sana.` },
    { id: "services", keys: ["service", "services", "sunday", "worship", "time", "times", "gather", "ibada", "jumapili", "saa", "lini", "jumatano", "ijumaa"],
      en: () => `Sunday worship: 8:00 AM and 10:30 AM. Wednesday prayer meeting: 6:00 PM. Friday Bible study: 7:00 PM. ${LINKS.services}.`,
      sw: () => `Ibada ya Jumapili: saa 2:00 asubuhi (8:00 AM) na saa 4:30 asubuhi (10:30 AM). Maombi Jumatano: saa 12:00 jioni (6:00 PM). Somo la Biblia Ijumaa: saa 1:00 usiku (7:00 PM).` },
    { id: "visit", keys: ["visit", "visiting", "first time", "new here", "newcomer", "come", "attend", "expect", "kutembelea", "kuja", "mgeni", "mara ya kwanza"],
      en: () => `You are warmly welcome. Come as you are to either Sunday service (8:00 AM or 10:30 AM) at ${CHURCH.location}. Expect worship, prayer, and Bible teaching, and please introduce yourself afterwards so we can greet you properly. ${LINKS.visit}.`,
      sw: () => `Karibu sana. Njoo kama ulivyo katika ibada yoyote ya Jumapili (8:00 AM au 10:30 AM), ${CHURCH.location}. Tarajia sifa, maombi na mafundisho ya Biblia.` },
    { id: "leadership", keys: ["pastor", "leader", "leadership", "elder", "deacon", "who leads", "founder", "mchungaji", "uongozi", "nani"],
      en: () => `Our Senior Pastor and Founder is Fred Wanyonyi, with Pastor Sarah Wanjiku as Associate Pastor. Elders Peter Okoth and Mary Atieno, Deacons James Omondi and Lucy Wambui, and Youth Ministry Leader David Kipchoge also serve. ${LINKS.leadership}.`,
      sw: () => `Mchungaji Mkuu na Mwanzilishi ni Fred Wanyonyi, na Mchungaji Sarah Wanjiku ni Mchungaji Msaidizi. ${LINKS.leadership}.` },
    { id: "history", weight: 2, keys: ["history", "founded", "started", "background", "about", "story", "mission", "vision", "believe", "beliefs", "motto", "historia", "kuanzishwa", "dhamira"],
      en: () => `${CHURCH.name} began in ${CHURCH.founded} with five committed believers in Kitale, Kenya. Our motto is “${CHURCH.motto}” ${LINKS.about}.`,
      sw: () => `${CHURCH.name} ilianza mwaka ${CHURCH.founded} na waumini watano waliojitolea, Kitale, Kenya. Kauli mbiu yetu: “${CHURCH.motto}”` },
    { id: "ministries", keys: ["ministry", "ministries", "department", "children", "youth", "kids", "fellowship", "huduma", "watoto", "vijana", "shughuli"],
      en: () => `We gather for worship and the Word, children and youth ministry, prayer and pastoral care, outreach and community care, hospitality, and children sponsorship. ${LINKS.services} and ${LINKS.sponsor}.`,
      sw: () => `Tunakusanyika kwa ibada na Neno, huduma ya watoto na vijana, maombi na huduma ya kichungaji, uinjilisti na huduma kwa jamii, ukarimu, na ufadhili wa watoto.` },
    { id: "sponsorship", keys: ["sponsor", "sponsorship", "orphan", "child support", "ufadhili", "mtoto"],
      en: () => `Through children sponsorship you can help support a child's wellbeing and education. Details and safeguarding information are on the ${LINKS.sponsor} page.`,
      sw: () => `Kupitia ufadhili wa watoto unaweza kusaidia ustawi na elimu ya mtoto. ${LINKS.sponsor}.` },
    { id: "giving", keys: ["give", "giving", "donate", "donation", "tithe", "offering", "mpesa", "m-pesa", "paypal", "sadaka", "kutoa", "zaka"],
      en: () => `Thank you for your generosity. You can give securely by M-PESA or PayPal on our ${LINKS.give} page. For questions, call +254 723 542 142.`,
      sw: () => `Asante kwa ukarimu wako. Unaweza kutoa kwa usalama kupitia M-PESA au PayPal kwenye ukurasa wa ${LINKS.give}.` },
    { id: "membership", keys: ["member", "membership", "join", "become", "mwanachama", "kujiunga"],
      en: () => `We would be glad to walk with you. Start by joining a Sunday service, then speak with the pastoral team or contact us at +254 723 542 142 / ${CHURCH.email} so someone can guide you on membership and getting involved.`,
      sw: () => `Tutafurahi kutembea nawe. Anza kwa kuhudhuria ibada ya Jumapili, kisha zungumza na timu ya kichungaji au tupigie +254 723 542 142.` },
    { id: "contact", keys: ["contact", "phone", "call", "email", "whatsapp", "number", "reach", "simu", "barua", "wasiliana"],
      en: () => `Call us on +254 723 542 142 or +254 798 491 209, or email ${CHURCH.email}. ${LINKS.contact}.`,
      sw: () => `Tupigie +254 723 542 142 au +254 798 491 209, au tuma barua pepe ${CHURCH.email}.` },
    { id: "events", keys: ["event", "events", "upcoming", "gathering", "conference", "matukio", "mkutano"],
      en: () => `For the latest gatherings, see our ${LINKS.events} page — I also check the church events feed when you tap “Events” below. Regular weekly gatherings: Sunday worship 8:00 & 10:30 AM, Wednesday prayer 6:00 PM, Friday Bible study 7:00 PM.`,
      sw: () => `Kwa matukio ya hivi karibuni, angalia ukurasa wa ${LINKS.events}. Ibada za kila wiki: Jumapili 8:00 na 10:30 AM, Jumatano maombi 6:00 PM, Ijumaa somo la Biblia 7:00 PM.` },
    { id: "sermons", keys: ["sermon", "sermons", "preaching", "watch", "youtube", "mahubiri"],
      en: () => `Sermon resources are managed by the church office — please contact us at +254 723 542 142 for the latest recordings. You can also read Scripture anytime in our ${LINKS.bible}.`,
      sw: () => `Mahubiri yanasimamiwa na ofisi ya kanisa — tupigie +254 723 542 142 kwa rekodi za hivi karibuni. Unaweza pia kusoma Biblia hapa: ${LINKS.bible}.` },
    { id: "thanks", keys: ["thank", "thanks", "asante", "barikiwa", "amen", "amina"],
      en: () => "You are most welcome. May God bless you — is there anything else I can help with?",
      sw: () => "Karibu sana. Mungu akubariki — kuna jambo lingine nikusaidie?" },
    { id: "bye", keys: ["bye", "goodbye", "see you", "kwaheri", "tutaonana"],
      en: () => "God bless you, and we hope to see you on Sunday. Karibu sana!",
      sw: () => "Mungu akubariki, na tunatumai kukuona Jumapili. Karibu sana!" }
  ];

  const TOPIC_KEYS = {
    anxiety: ["anxious", "anxiety", "worried", "worry", "fear", "afraid", "stress", "stressed", "wasiwasi", "hofu", "msongo"],
    faith: ["faith", "believe", "trust god", "imani"],
    forgiveness: ["forgive", "forgiveness", "hurt me", "msamaha", "samehe"],
    prayer: ["how to pray", "teach me to pray", "praying", "kuomba", "maombi yangu"],
    family: ["family", "marriage", "husband", "wife", "children at home", "familia", "ndoa"],
    grief: ["died", "death", "grief", "mourning", "lost my", "funeral", "msiba", "kifo", "huzuni"],
    strength: ["weak", "tired", "strength", "give up", "discouraged", "nguvu", "kuchoka", "kukata tamaa"]
  };

  function answerLocal(message, context) {
    const ctx = context || {};
    const lang = ctx.language === "sw" || ctx.language === "en" ? ctx.language : detectLanguage(message);
    const normalized = normalize(message);
    const tokens = normalized.split(" ").filter(Boolean);
    const reply = (text, intent, suggestions) => ({ text, intent: intent || "fallback", language: lang, source: "local", suggestions: suggestions || [] });

    /* Follow-ups using session context */
    if (/^(and|what about|how about|na|je)\b/.test(normalized) || /^(yes|yeah|ok|okay|sawa|ndiyo|ndio)\b/.test(normalized)) {
      if (ctx.lastIntent === "services" && /(wednesday|friday|jumatano|ijumaa|midweek)/.test(normalized)) {
        return reply(lang === "sw" ? "Maombi ni Jumatano 6:00 PM na somo la Biblia Ijumaa 7:00 PM." : "Midweek: Wednesday prayer at 6:00 PM and Friday Bible study at 7:00 PM.", "services");
      }
      if (ctx.lastIntent === "location" && /(park|parking|bus|matatu|transport|get there)/.test(normalized)) {
        return reply(lang === "sw" ? "Tuko mkabala na Maramu Primary School, Kwanza, Kitale. Kwa maelekezo zaidi tupigie +254 723 542 142." : `We are located ${CHURCH.location.charAt(0).toLowerCase()+CHURCH.location.slice(1)}. For help getting here, call +254 723 542 142 and someone will guide you.`, "location");
      }
      if (ctx.lastIntent === "encouragement" && ctx.lastTopic && ENCOURAGEMENT[ctx.lastTopic]) {
        const t = ENCOURAGEMENT[ctx.lastTopic];
        return reply((lang === "sw" ? "Endelea kushikilia ahadi hizi: " : "Hold on to these promises: ") + t.refs.join(", ") + ". " + (lang === "sw" ? "Ungependa tuombe pamoja nawe? Gusa “Ombi la Maombi” hapa chini." : "Would you like us to pray with you? Tap “Prayer Request” below."), "encouragement");
      }
    }
    if (/(more|explain|clarify|mean|eleza|fafanua|zaidi)/.test(normalized) && ctx.lastIntent === "history") {
      return reply(lang === "sw" ? `Kanisa lilianza ${CHURCH.founded} na waumini watano. Kauli mbiu: “${CHURCH.motto}” ${LINKS.about}.` : `The church began in ${CHURCH.founded} with five committed believers and has grown as a family reaching the unreached with the true Gospel. ${LINKS.about}.`, "history");
    }

    /* Encouragement topics */
    for (const [topic, keys] of Object.entries(TOPIC_KEYS)) {
      if (keys.some(k => tokenMatch(tokens, k))) {
        const t = ENCOURAGEMENT[topic];
        return { ...reply(lang === "sw" ? t.sw : t.en, "encouragement", ["prayer", "daily", "person"]), topic };
      }
    }

    /* Daily verse / verse requests handled by UI for live lookup; local gives daily */
    if (/(daily|verse of the day|mstari wa leo|andiko la leo|inspir)/.test(normalized)) {
      const v = dailyVerse();
      return reply((lang === "sw" ? "Andiko la leo: " : "Today's scripture: ") + formatVerse(v, lang), "daily", ["bible", "prayer"]);
    }
    if (/(bible|scripture|verse|biblia|mstari|andiko)/.test(normalized)) {
      return reply(lang === "sw"
        ? `Unaweza kusoma Biblia hapa: ${LINKS.bible}. Pia niambie kitabu na mstari (mfano “Yohana 3:16”) nami nitakutafutia.`
        : `You can read Scripture in our ${LINKS.bible}. Or tell me a reference like “John 3:16” and I will look it up for you.`, "bible", ["daily", "bible"]);
    }
    if (/(prayer request|pray for me|pray for|submit.*prayer|ombi la maombi|niombee|tuombee)/.test(normalized)) {
      return reply(lang === "sw"
        ? "Nitafurahi kukusaidia kutuma ombi la maombi. Gusa “Ombi la Maombi” hapa chini — unaweza kuchagua liwe la siri au lishirikishwe timu ya maombi."
        : "I would be glad to help you send a prayer request. Tap “Prayer Request” below — you can choose whether it stays confidential or is shared with the prayer team.", "prayer", ["prayer", "person"]);
    }

    let best = null;
    for (const intent of INTENTS) {
      const score = intent.keys.reduce((sum, k) => sum + (tokenMatch(tokens, k) ? (k.includes(" ") ? 3 : 1) : 0), 0) * (intent.weight || 1);
      if (score > 0 && (!best || score > best.score)) best = { intent, score };
    }
    if (best) {
      const fn = lang === "sw" && best.intent.sw ? best.intent.sw : best.intent.en;
      return reply(fn(), best.intent.id, suggestionsFor(best.intent.id));
    }
    return reply(lang === "sw"
      ? `Samahani, sina jibu lililothibitishwa kwa hilo bado. Tafadhali wasiliana na timu ya kanisa: +254 723 542 142 au ${CHURCH.email}. Unaweza pia kuniuliza kuhusu ibada, mahali, maombi, au Biblia.`
      : `I do not have a verified answer for that yet, and I would rather be honest than guess. Please contact the church team at +254 723 542 142 or ${CHURCH.email}. You can also ask me about services, directions, prayer, giving, or the Bible.`,
      "fallback", ["services", "visit", "prayer", "person"]);
  }
  function suggestionsFor(intent) {
    const map = {
      greeting: ["services", "visit", "daily", "prayer"],
      location: ["visit", "services", "person"],
      services: ["visit", "events", "prayer"],
      visit: ["services", "location", "person"],
      leadership: ["visit", "contact"],
      giving: ["sponsor", "services"],
      fallback: ["services", "visit", "prayer", "person"]
    };
    return map[intent] || ["services", "prayer", "daily"];
  }

  /* Bible reference parsing for verse search (common books, EN + SW names) */
  const BOOKS = [
    ["GEN", "Genesis", ["genesis", "mwanzo"]], ["EXO", "Exodus", ["exodus", "kutoka"]],
    ["PSA", "Psalms", ["psalms", "psalm", "zaburi"]], ["PRO", "Proverbs", ["proverbs", "mithali"]],
    ["ISA", "Isaiah", ["isaiah", "isaya"]], ["JER", "Jeremiah", ["jeremiah", "yeremia"]],
    ["MAT", "Matthew", ["matthew", "mathayo"]], ["MRK", "Mark", ["mark", "marko"]],
    ["LUK", "Luke", ["luke", "luka"]], ["JHN", "John", ["john", "yohana"]],
    ["ACT", "Acts", ["acts", "matendo"]], ["ROM", "Romans", ["romans", "warumi"]],
    ["1CO", "1 Corinthians", ["1 corinthians", "1 wakorintho"]], ["2CO", "2 Corinthians", ["2 corinthians", "2 wakorintho"]],
    ["GAL", "Galatians", ["galatians", "wagalatia"]], ["EPH", "Ephesians", ["ephesians", "waefeso"]],
    ["PHP", "Philippians", ["philippians", "wafilipi"]], ["COL", "Colossians", ["colossians", "wakolosai"]],
    ["HEB", "Hebrews", ["hebrews", "waebrania"]], ["JAS", "James", ["james", "yakobo"]],
    ["1PE", "1 Peter", ["1 peter", "1 petro"]], ["REV", "Revelation", ["revelation", "ufunuo"]],
    ["JOS", "Joshua", ["joshua", "yoshua"]], ["RUT", "Ruth", ["ruth", "ruthu"]],
    ["LAM", "Lamentations", ["lamentations", "maombolezo"]]
  ];
  function parseReference(text) {
    const n = normalize(text).replace(/\s*:\s*/g, ":");
    const m = n.match(/([1-3]?\s?[a-z]+)\s+(\d{1,3})(?::(\d{1,3})(?:-(\d{1,3}))?)?/);
    if (!m) return null;
    const bookQuery = m[1].trim();
    const book = BOOKS.find(([, , aliases]) => aliases.includes(bookQuery));
    if (!book) return null;
    return { bookId: book[0], bookName: book[1], chapter: Number(m[2]), verseStart: m[3] ? Number(m[3]) : null, verseEnd: m[4] ? Number(m[4]) : (m[3] ? Number(m[3]) : null) };
  }

  return { CHURCH, VERSES, ENCOURAGEMENT, normalize, detectLanguage, dailyVerse, formatVerse, answerLocal, parseReference, suggestionsFor };
});
