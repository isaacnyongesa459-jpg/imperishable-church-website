/* Paystack giving card for donate.html.
   Talks only to the church backend; no Paystack secret ever reaches the browser.
   Flow: health check -> donor details -> review -> POST initialize -> redirect
   to the Paystack-hosted checkout (authorization_url). Success is only ever
   confirmed server-side on give-thank-you.html via the verify endpoint. */
(() => {
  "use strict";

  const API_BASE = "https://imperishable-church-backend.onrender.com";
  // Backend category slugs (labels live in the <option> text).
  const CATEGORIES = ["tithes", "offerings", "general", "development", "campaigns"];

  const form = document.getElementById("paystackForm");
  if (!form) return;

  const $ = (id) => document.getElementById(id);
  const categoryEl = $("paystackCategory");
  const amountEl = $("paystackAmount");
  const nameEl = $("paystackName");
  const emailEl = $("paystackEmail");
  const phoneEl = $("paystackPhone");
  const messageEl = $("paystackMessage");
  const reviewBtn = $("paystackReviewBtn");
  const editBtn = $("paystackEditBtn");
  const confirmBtn = $("paystackConfirmBtn");
  const formStep = $("paystackFormStep");
  const reviewStep = $("paystackReviewStep");
  const summaryEl = $("paystackSummary");
  const statusEl = $("paystackStatus");
  const healthEl = $("paystackHealth");
  const currencyNoteEl = $("paystackCurrencyNote");
  const amountLabelEl = $("paystackAmountLabel");
  const pickBtns = Array.from(form.querySelectorAll(".paystack-amount-btn"));

  let currency = "USD";
  let configured = null; // null = health check not finished / unreachable
  let busy = false;

  const money = (value) => {
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(Number(value) || 0);
    } catch {
      return `${currency} ${Number(value || 0).toFixed(2)}`;
    }
  };

  function setStatus(text, state) {
    if (!statusEl) return;
    statusEl.textContent = text || "";
    statusEl.dataset.state = state || "";
  }

  function setBusy(next, label) {
    busy = next;
    [reviewBtn, editBtn, confirmBtn].forEach((btn) => {
      if (btn) btn.disabled = next || configured === false;
    });
    if (confirmBtn) {
      confirmBtn.classList.toggle("paystack-loading", next);
      const text = confirmBtn.querySelector(".paystack-btn-text");
      if (text) text.textContent = next ? label || "Please wait…" : "Confirm & pay securely";
    }
    form.setAttribute("aria-busy", String(next));
  }

  function applyCurrency(code) {
    if (!code || typeof code !== "string") return;
    currency = code.toUpperCase();
    if (amountLabelEl) amountLabelEl.textContent = `Donation amount (${currency})`;
    pickBtns.forEach((btn) => {
      btn.textContent = `${currency} ${btn.dataset.amount}`;
    });
    if (currencyNoteEl) {
      currencyNoteEl.textContent =
        `Amounts are in ${currency}, subject to the church's Paystack account ` +
        `currency support. You will complete payment securely on Paystack.`;
    }
  }

  async function checkHealth() {
    try {
      const res = await fetch(`${API_BASE}/api/payments/health`, {
        headers: { Accept: "application/json" },
      });
      const data = await res.json().catch(() => ({}));
      const health = data.paystack || data.data || data;
      applyCurrency(health.currency);
      configured = health.configured !== false && res.ok;
      if (!healthEl) return;
      if (!configured) {
        healthEl.textContent =
          "Paystack giving is not available right now. Please use M-PESA or PayPal above, or try again later.";
        healthEl.dataset.state = "error";
        setBusy(false);
      } else if (String(health.mode || "").toLowerCase() === "test") {
        healthEl.textContent =
          "Paystack is currently in test mode, so no real money will be taken.";
        healthEl.dataset.state = "test";
      } else {
        healthEl.textContent = "";
        healthEl.dataset.state = "";
      }
    } catch {
      configured = null;
      if (healthEl) {
        healthEl.textContent =
          "We could not confirm Paystack availability just now. You can still try below, or use M-PESA or PayPal above.";
        healthEl.dataset.state = "warn";
      }
    }
  }

  function readForm() {
    return {
      category: categoryEl.value.trim(),
      categoryLabel: categoryEl.selectedOptions[0] ? categoryEl.selectedOptions[0].textContent.trim() : "",
      amount: Number(amountEl.value),
      name: nameEl.value.trim(),
      email: emailEl.value.trim(),
      phone: phoneEl.value.trim(),
      message: messageEl.value.trim(),
    };
  }

  function validate(values) {
    if (!CATEGORIES.includes(values.category))
      return { el: categoryEl, msg: "Please choose what this gift is for." };
    if (!Number.isFinite(values.amount) || values.amount <= 0)
      return { el: amountEl, msg: "Please enter a donation amount greater than zero." };
    if (values.amount < 1)
      return { el: amountEl, msg: `The minimum Paystack gift is ${currency} 1.` };
    if (values.amount > 10000)
      return { el: amountEl, msg: "That amount looks too large. Please check it, or contact the church office." };
    if (values.name.length < 2)
      return { el: nameEl, msg: "Please enter your full name." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email))
      return { el: emailEl, msg: "Please enter a valid email address so we can send your receipt." };
    if (values.phone && !/^[+()\-.\s\d]{7,20}$/.test(values.phone))
      return { el: phoneEl, msg: "That phone number does not look right. You can also leave it blank." };
    return null;
  }

  function showReview(values) {
    const rows = [
      ["Giving towards", values.categoryLabel || values.category],
      ["Amount", money(values.amount)],
      ["Full name", values.name],
      ["Email", values.email],
    ];
    if (values.phone) rows.push(["Phone", values.phone]);
    if (values.message) rows.push(["Message", values.message]);
    summaryEl.replaceChildren(
      ...rows.map(([label, value]) => {
        const row = document.createElement("div");
        row.className = "paystack-summary-row";
        const dt = document.createElement("dt");
        dt.textContent = label;
        const dd = document.createElement("dd");
        dd.textContent = value;
        row.append(dt, dd);
        return row;
      })
    );
    formStep.hidden = true;
    reviewStep.hidden = false;
    setStatus("Please review your gift, then confirm to continue to Paystack.", "");
    confirmBtn.focus();
  }

  pickBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      amountEl.value = btn.dataset.amount;
      pickBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      setStatus("", "");
    });
  });
  amountEl.addEventListener("input", () => {
    pickBtns.forEach((b) =>
      b.setAttribute("aria-pressed", String(Number(b.dataset.amount) === Number(amountEl.value)))
    );
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (busy) return;
    if (configured === false) {
      setStatus("Paystack giving is not available right now. Please use M-PESA or PayPal above.", "error");
      return;
    }
    const values = readForm();
    const problem = validate(values);
    if (problem) {
      setStatus(problem.msg, "error");
      problem.el.focus();
      return;
    }
    showReview(values);
  });

  editBtn.addEventListener("click", () => {
    reviewStep.hidden = true;
    formStep.hidden = false;
    setStatus("", "");
    categoryEl.focus();
  });

  confirmBtn.addEventListener("click", async () => {
    if (busy) return;
    const values = readForm();
    const problem = validate(values);
    if (problem) {
      reviewStep.hidden = true;
      formStep.hidden = false;
      setStatus(problem.msg, "error");
      problem.el.focus();
      return;
    }
    setBusy(true, "Connecting to Paystack…");
    setStatus("Connecting to Paystack securely. Please wait — do not refresh this page.", "");
    try {
      const res = await fetch(`${API_BASE}/api/payments/initialize`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          category: values.category,
          amount: values.amount,
          currency,
          name: values.name,
          fullName: values.name,
          email: values.email,
          phone: values.phone || undefined,
          message: values.message || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      const payload = data.data || data;
      const url = payload.authorization_url || payload.authorizationUrl || payload.url;
      if (!res.ok || !url) {
        throw new Error(
          data.message ||
            payload.message ||
            "We could not start your Paystack payment. No money has been taken — please try again."
        );
      }
      let parsed;
      try {
        parsed = new URL(url);
      } catch {
        throw new Error("Paystack returned an invalid checkout link. No money has been taken — please try again.");
      }
      if (parsed.protocol !== "https:") {
        throw new Error("Paystack returned an insecure checkout link, so we stopped. No money has been taken.");
      }
      setStatus("Taking you to Paystack to complete your gift…", "success");
      window.location.assign(parsed.href);
    } catch (err) {
      setBusy(false);
      setStatus(
        err && err.message
          ? err.message
          : "Something went wrong while connecting to Paystack. No money has been taken — please check your connection and try again.",
        "error"
      );
    }
  });

  checkHealth();
})();
