/* Imperishable Crown — 2026 redesign behaviours.
   Progressive enhancement only: every page remains fully usable without it. */
(() => {
  "use strict";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Header shadow on scroll */
  const onScroll = () => document.body.classList.toggle("rd-scrolled", window.scrollY > 12);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Reveal on scroll */
  const revealTargets = document.querySelectorAll(
    "main section, .card, .belief, .rd-card, .rd-gallery figure"
  );
  if (!reduceMotion && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("rd-in"); io.unobserve(e.target); }
      }),
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    revealTargets.forEach((el) => { el.classList.add("rd-reveal"); io.observe(el); });
  }

  /* Site search */
  const INDEX = [
    ["Home", "home.html", "Welcome, Sunday worship, faith hope and love in Kitale"],
    ["About our church", "about.html", "Our story, mission, vision, motto and beliefs"],
    ["Services & gatherings", "services.html", "Sunday worship 8:00 and 10:30, Wednesday prayer, Friday Bible study, children, youth"],
    ["Leadership", "leadership.html", "Pastor Fred Wanyonyi, Pastor Sarah Wanjiku, elders, deacons and ministry leaders"],
    ["Children Sponsorship", "children-sponsorship.html", "Support orphans, vulnerable children and families"],
    ["Events & community", "events.html", "Upcoming events, celebrations and regular gatherings"],
    ["Read the Bible", "bible.html", "Holy Bible reader, translations, bookmarks and notes"],
    ["Contact & plan a visit", "contact.html", "Directions, phone, email, office hours, map and visit booking"],
    ["Prayer request", "contact.html#prayer", "Ask the church to pray with you"],
    ["Give online", "donate.html", "M-PESA and PayPal giving, support the mission"],
  ];
  const headerInner = document.querySelector(".header-inner");
  if (headerInner) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rd-search-btn";
    btn.setAttribute("aria-label", "Search this website");
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>';

    const overlay = document.createElement("div");
    overlay.className = "rd-search";
    overlay.innerHTML =
      '<div class="rd-search-panel" role="dialog" aria-modal="true" aria-label="Search this website">' +
      '<input type="search" placeholder="Search services, events, giving…" aria-label="Search this website">' +
      '<ul class="rd-results"></ul></div>';
    document.body.appendChild(overlay);
    const input = overlay.querySelector("input");
    const results = overlay.querySelector(".rd-results");

    const render = (q) => {
      const query = q.trim().toLowerCase();
      const hits = INDEX.filter(([t, , d]) =>
        !query || (t + " " + d).toLowerCase().includes(query));
      results.innerHTML = hits.length
        ? hits.map(([t, href, d]) =>
            `<li><a href="${href}"><strong>${t}</strong><small>${d}</small></a></li>`).join("")
        : '<li class="rd-empty">No matches — try “services”, “events” or “give”.</li>';
    };
    const open = () => { overlay.classList.add("rd-open"); render(""); input.value = ""; input.focus(); };
    const close = () => { overlay.classList.remove("rd-open"); btn.focus(); };
    btn.addEventListener("click", open);
    input.addEventListener("input", () => render(input.value));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const first = results.querySelector("a");
        if (first) window.location.href = first.getAttribute("href");
      }
    });
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && overlay.classList.contains("rd-open")) close();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open(); }
    });
    const menuToggle = headerInner.querySelector(".menu-toggle");
    headerInner.insertBefore(btn, menuToggle || null);
  }

  /* Back to top */
  const top = document.createElement("button");
  top.type = "button";
  top.className = "rd-backtop";
  top.setAttribute("aria-label", "Back to top");
  top.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  top.addEventListener("click", () =>
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }));
  document.body.appendChild(top);
  window.addEventListener("scroll", () =>
    top.classList.toggle("rd-show", window.scrollY > 700), { passive: true });

  /* Prayer request form — posts through the existing church contact endpoint,
     exactly like the contact form; falls back to a clear error + phone/email. */
  const prayer = document.querySelector("#prayerForm");
  if (prayer) {
    const status = prayer.querySelector(".rd-status");
    prayer.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!prayer.reportValidity()) return;
      const data = new FormData(prayer);
      const submit = prayer.querySelector('[type="submit"]');
      if (submit) submit.disabled = true;
      if (status) status.textContent = "Sending your prayer request…";
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch("https://imperishable-church-backend.onrender.com/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: String(data.get("name") || "").trim(),
            email: String(data.get("email") || "").trim(),
            subject: "Prayer request",
            message: String(data.get("request") || "").trim(),
          }),
          signal: controller.signal,
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Could not send your request.");
        prayer.reset();
        if (status) status.textContent =
          "Thank you — your prayer request has been received. We will pray with you.";
      } catch (error) {
        if (status) status.textContent =
          "We could not send that just now. Please call +254 723 542 142 or email imperishablec@gmail.com.";
      } finally {
        window.clearTimeout(timeout);
        if (submit) submit.disabled = false;
      }
    });
  }
})();
