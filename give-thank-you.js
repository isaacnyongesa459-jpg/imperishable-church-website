/* Paystack return page. Paystack redirects here with ?reference= (and trxref).
   A thank-you / receipt is shown ONLY when the church backend verifies the
   payment as successful; pending, failed and abandoned states stay honest. */
(() => {
  "use strict";

  const API_BASE = "https://imperishable-church-backend.onrender.com";
  const $ = (id) => document.getElementById(id);
  const headingEl = $("paystackReceiptHeading");
  const statusEl = $("paystackReceiptStatus");
  const summaryEl = $("paystackReceiptSummary");
  const printBtn = $("paystackPrintBtn");
  const retryBtn = $("paystackRetryBtn");
  if (!headingEl || !statusEl) return;

  const params = new URLSearchParams(window.location.search);
  const reference = (params.get("reference") || params.get("trxref") || "").trim();

  function show(heading, message, state, { retry = false } = {}) {
    headingEl.textContent = heading;
    statusEl.textContent = message;
    statusEl.dataset.state = state || "";
    statusEl.classList.remove("paystack-spinner");
    retryBtn.hidden = !retry;
  }

  function money(amount, currency) {
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: currency || "USD",
        maximumFractionDigits: 2,
      }).format(amount);
    } catch {
      return `${currency || "USD"} ${Number(amount).toFixed(2)}`;
    }
  }

  function renderSummary(rows) {
    summaryEl.replaceChildren(
      ...rows
        .filter(([, value]) => value !== undefined && value !== null && value !== "")
        .map(([label, value]) => {
          const row = document.createElement("div");
          row.className = "paystack-summary-row";
          const dt = document.createElement("dt");
          dt.textContent = label;
          const dd = document.createElement("dd");
          dd.textContent = String(value);
          row.append(dt, dd);
          return row;
        })
    );
    summaryEl.hidden = summaryEl.children.length === 0;
  }

  async function verify() {
    if (!reference) {
      show(
        "No payment reference found",
        "This page confirms a Paystack gift, but no payment reference was included in the link. If you just gave, please check your email for a receipt, or contact the church office. No confirmation can be shown without a reference.",
        "error"
      );
      return;
    }
    headingEl.textContent = "Confirming your gift…";
    statusEl.textContent =
      "Checking with Paystack. Please wait a moment — do not refresh or pay again.";
    statusEl.dataset.state = "";
    statusEl.classList.add("paystack-spinner");
    retryBtn.hidden = true;
    printBtn.hidden = true;
    summaryEl.hidden = true;

    let data;
    try {
      const res = await fetch(
        `${API_BASE}/api/payments/verify/${encodeURIComponent(reference)}`,
        { headers: { Accept: "application/json" } }
      );
      data = await res.json().catch(() => ({}));
      if (res.status === 404) {
        show(
          "We could not find that payment",
          `No Paystack gift was found for reference ${reference}. If money left your account, please contact the church office quoting this reference.`,
          "error",
          { retry: true }
        );
        return;
      }
      if (!res.ok && !data.status && !data.receipt && !data.data && !data.transaction) {
        show(
          "We could not confirm your gift yet",
          (data.message ||
            "Our payment system could not confirm this gift right now.") +
            " Please do not pay a second time; quote your reference if you contact the church office.",
          "error",
          { retry: true }
        );
        return;
      }
    } catch {
      show(
        "We could not confirm your gift yet",
        "Our payment system could not be reached, so we cannot confirm this gift right now. Please wait a minute and check again — do not pay a second time.",
        "error",
        { retry: true }
      );
      return;
    }

    const tx = data.receipt || data.transaction || data.donation || data.payment || data.data || data;
    const rawStatus = String(tx.status || data.status || "").toLowerCase();
    const verified = tx.verified === true || data.verified === true;
    const explicitlyUnverified = tx.verified === false || data.verified === false;
    const successStatus = ["success", "successful", "completed", "paid"].includes(rawStatus);

    const currency = tx.currency || data.currency || "USD";
    let amount = null;
    if (tx.amountMinor != null) amount = Number(tx.amountMinor) / 100;
    else if (tx.amount_minor != null) amount = Number(tx.amount_minor) / 100;
    else if (tx.amountKobo != null) amount = Number(tx.amountKobo) / 100;
    else if (tx.amount != null) amount = Number(tx.amount);
    const CATEGORY_LABELS = {
      tithes: "Tithes", offerings: "Offerings", general: "General donations",
      development: "Church development projects", campaigns: "Special fundraising campaigns",
    };
    const rawCategory = tx.category || (tx.metadata && tx.metadata.category) || "";
    const category = CATEGORY_LABELS[rawCategory] || rawCategory;
    const paidAt = tx.paidAt || tx.paid_at || tx.createdAt || tx.created_at || "";
    const donorName = tx.donor_name || tx.name || tx.fullName || tx.donorName || "";
    const donorEmail = tx.email || "";

    const baseRows = [
      ["Payment reference", tx.reference || reference],
      ["Giving towards", category],
      ["Amount", amount != null && Number.isFinite(amount) ? money(amount, currency) : ""],
      ["Name", donorName],
      ["Email", donorEmail],
      [
        "Date",
        paidAt && !Number.isNaN(Date.parse(paidAt))
          ? new Date(paidAt).toLocaleString()
          : "",
      ],
      ["Method", "Paystack"],
    ];

    if (successStatus && !explicitlyUnverified) {
      show(
        "Thank you for your gift!",
        "Your Paystack gift has been verified and received. May God bless you for standing with Imperishable Crown Outreach Baptist Church.",
        "success"
      );
      renderSummary([...baseRows, ["Status", "Verified — received"]]);
      printBtn.hidden = false;
    } else if (["pending", "processing", "ongoing", "queued"].includes(rawStatus) || (successStatus && explicitlyUnverified)) {
      show(
        "Your gift is still being confirmed",
        "Paystack has not finished confirming this payment yet, so we cannot call it received. Please wait a few minutes and check again — do not pay a second time.",
        "pending",
        { retry: true }
      );
      renderSummary([...baseRows, ["Status", "Pending confirmation"]]);
    } else if (rawStatus === "abandoned") {
      show(
        "This payment was not completed",
        "It looks like the Paystack checkout was closed before payment finished, so no gift was received. You are welcome to try again whenever you are ready.",
        "error"
      );
      renderSummary([...baseRows, ["Status", "Abandoned — not paid"]]);
    } else if (["failed", "failure", "declined", "reversed", "cancelled", "canceled"].includes(rawStatus)) {
      show(
        "This payment did not go through",
        "Paystack reports that this payment failed, so no gift was received. Please check with your bank or card provider, or try another giving method.",
        "error"
      );
      renderSummary([...baseRows, ["Status", "Failed — not paid"]]);
    } else {
      show(
        "We could not confirm your gift yet",
        `Our system returned an unclear status${rawStatus ? ` ("${rawStatus}")` : ""} for this payment, so we cannot confirm it as received. Please wait a few minutes and check again, or contact the church office quoting your reference.`,
        "pending",
        { retry: true }
      );
      renderSummary(baseRows);
    }
    void verified;
  }

  printBtn.addEventListener("click", () => window.print());
  retryBtn.addEventListener("click", verify);
  verify();
})();
