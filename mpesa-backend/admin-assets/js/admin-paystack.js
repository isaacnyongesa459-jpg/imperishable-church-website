/* Paystack donations admin section (admin-donations.html).
   Reads GET /api/payments/history (admin session, same-origin credentials),
   renders totals, campaign progress, filters, table + detail dialog, and
   exports CSV via /api/payments/history?format=csv. All donor-supplied
   values are HTML-escaped before insertion. */
(() => {
  "use strict";
  const section = document.getElementById("paystackAdmin");
  if (!section) return;

  const $ = (id) => document.getElementById(id);
  const statusEl = $("paystackAdminStatus");
  const rowsEl = $("paystackRows");
  const campaignEl = $("paystackCampaigns");
  const dialog = $("paystackDetailDialog");
  const dialogBody = $("paystackDetailBody");
  const categoryEl = $("paystackFilterCategory");
  const statusFilterEl = $("paystackFilterStatus");
  const fromEl = $("paystackFilterFrom");
  const toEl = $("paystackFilterTo");
  const searchEl = $("paystackFilterSearch");

  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));

  const SUCCESS = ["success", "successful", "completed", "paid"];
  const normStatus = (tx) => String(tx.status || "").toLowerCase();
  const isSuccess = (tx) => SUCCESS.includes(normStatus(tx)) && tx.verified !== false;

  function amountOf(tx) {
    if (tx.amountMinor != null) return Number(tx.amountMinor) / 100;
    if (tx.amount_minor != null) return Number(tx.amount_minor) / 100;
    if (tx.amountKobo != null) return Number(tx.amountKobo) / 100;
    return Number(tx.amount || 0);
  }
  const currencyOf = (tx) => tx.currency || "USD";
  const CATEGORY_LABELS = {
    tithes: "Tithes", offerings: "Offerings", general: "General donations",
    development: "Church development projects", campaigns: "Special fundraising campaigns",
  };
  const categorySlugOf = (tx) => tx.category || (tx.metadata && tx.metadata.category) || "";
  const categoryOf = (tx) => CATEGORY_LABELS[categorySlugOf(tx)] || categorySlugOf(tx) || "—";
  const nameOf = (tx) => tx.name || tx.fullName || tx.donorName || tx.donor_name || "—";
  const emailOf = (tx) => tx.email || "—";
  const dateOf = (tx) => tx.paidAt || tx.paid_at || tx.createdAt || tx.created_at || tx.date || "";

  function money(value, currency) {
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency", currency: currency || "USD", maximumFractionDigits: 2,
      }).format(Number(value) || 0);
    } catch {
      return `${currency || "USD"} ${Number(value || 0).toFixed(2)}`;
    }
  }
  const fmtDate = (value) =>
    value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleString() : "—";

  function setStatus(text, state) {
    statusEl.textContent = text || "";
    statusEl.dataset.state = state || "";
  }

  function filterParams() {
    const params = new URLSearchParams();
    if (categoryEl.value) params.set("category", categoryEl.value);
    if (statusFilterEl.value) params.set("status", statusFilterEl.value);
    if (fromEl.value) params.set("from", fromEl.value);
    if (toEl.value) params.set("to", toEl.value);
    const q = searchEl.value.trim();
    if (q) { params.set("search", q); params.set("q", q); }
    return params;
  }

  /* Client-side pass too, so filters still work if the server returns all rows. */
  function applyClientFilters(records) {
    const q = searchEl.value.trim().toLowerCase();
    return records.filter((tx) => {
      if (categoryEl.value && categorySlugOf(tx) !== categoryEl.value) return false;
      if (statusFilterEl.value) {
        const wanted = statusFilterEl.value;
        const actual = normStatus(tx);
        if (wanted === "success" ? !isSuccess(tx) : actual !== wanted) return false;
      }
      const when = dateOf(tx) ? Date.parse(dateOf(tx)) : NaN;
      if (fromEl.value && (Number.isNaN(when) || when < Date.parse(fromEl.value))) return false;
      if (toEl.value && (Number.isNaN(when) || when > Date.parse(toEl.value) + 86399999)) return false;
      if (q) {
        const haystack = [nameOf(tx), emailOf(tx), tx.reference, categoryOf(tx), tx.phone, tx.message]
          .join(" ").toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }

  function renderTotals(data, records) {
    const totals = data.totals || data.summary || {};
    const byStatus = data.totals_by_status || {};
    const successful = records.filter(isSuccess);
    const currency = data.currency || totals.currency ||
      (successful[0] && currencyOf(successful[0])) || "USD";
    const totalAmount =
      byStatus.success?.total ?? totals.totalSuccessful ?? totals.successfulTotal ??
      totals.totalAmount ?? totals.total ??
      successful.reduce((sum, tx) => sum + amountOf(tx), 0);
    const successCount =
      byStatus.success?.count ?? totals.successfulCount ?? totals.successCount ??
      totals.count ?? successful.length;
    const pendingCount =
      byStatus.pending?.count ?? totals.pendingCount ??
      records.filter((tx) => ["pending", "processing", "ongoing"].includes(normStatus(tx))).length;
    const failedCount =
      (byStatus.failed || byStatus.abandoned
        ? (byStatus.failed?.count || 0) + (byStatus.abandoned?.count || 0)
        : undefined) ?? totals.failedCount ??
      records.filter((tx) =>
        ["failed", "failure", "declined", "abandoned", "reversed"].includes(normStatus(tx))).length;
    $("paystackTotalAmount").textContent = money(totalAmount, currency);
    $("paystackTotalCount").textContent = String(successCount);
    $("paystackPendingCount").textContent = String(pendingCount);
    $("paystackFailedCount").textContent = String(failedCount);
  }

  function renderCampaigns(progress) {
    const list = Array.isArray(progress) ? progress : [];
    if (!list.length) {
      campaignEl.innerHTML = '<p class="inline-status">No campaign progress reported yet.</p>';
      return;
    }
    campaignEl.innerHTML = list.map((item) => {
      const rawLabel = item.category || item.name || item.campaign || item.title || "Campaign";
      const label = CATEGORY_LABELS[rawLabel] || rawLabel;
      const raised = Number(item.raised ?? item.current ?? item.amount ?? item.total ?? 0);
      const goal = Number(item.goal ?? item.target ?? item.goalAmount ?? 0);
      const currency = item.currency || "USD";
      let percent = Number(item.progress_percent ?? item.percent ?? item.percentage ?? item.progress);
      if (!Number.isFinite(percent)) percent = goal > 0 ? (raised / goal) * 100 : 0;
      percent = Math.max(0, Math.min(100, percent));
      const goalText = goal > 0
        ? `${esc(money(raised, currency))} of ${esc(money(goal, currency))} (${percent.toFixed(0)}%)`
        : `${esc(money(raised, currency))} raised`;
      return `<div class="paystack-campaign">
        <div class="paystack-campaign-head"><strong>${esc(label)}</strong><span>${goalText}</span></div>
        <div class="paystack-progress" role="progressbar" aria-label="${esc(label)} progress"
             aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent.toFixed(0)}">
          <span style="width:${percent.toFixed(1)}%"></span>
        </div>
      </div>`;
    }).join("");
  }

  function renderRows(records) {
    if (!records.length) {
      rowsEl.innerHTML = '<tr><td colspan="7">No Paystack donations match these filters.</td></tr>';
      return;
    }
    rowsEl.innerHTML = records.map((tx, index) => {
      const status = normStatus(tx) || "unknown";
      return `<tr>
        <td>${esc(fmtDate(dateOf(tx)))}</td>
        <td>${esc(nameOf(tx))}<br><span class="cell-secondary">${esc(emailOf(tx))}</span></td>
        <td>${esc(categoryOf(tx))}</td>
        <td>${esc(money(amountOf(tx), currencyOf(tx)))}</td>
        <td><span class="badge">${esc(status)}</span></td>
        <td>${esc(tx.reference || "—")}</td>
        <td><button class="button button-quiet" type="button" data-paystack-view="${index}">View</button></td>
      </tr>`;
    }).join("");
    rowsEl.querySelectorAll("[data-paystack-view]").forEach((btn) => {
      btn.addEventListener("click", () => showDetail(records[Number(btn.dataset.paystackView)]));
    });
  }

  function showDetail(tx) {
    if (!tx) return;
    const fields = [
      ["Reference", tx.reference],
      ["Status", normStatus(tx) || "unknown"],
      ["Verified", tx.verified === true ? "Yes" : tx.verified === false ? "No" : "—"],
      ["Category", categoryOf(tx)],
      ["Amount", money(amountOf(tx), currencyOf(tx))],
      ["Donor name", nameOf(tx)],
      ["Email", emailOf(tx)],
      ["Phone", tx.phone || "—"],
      ["Message", tx.message || "—"],
      ["Channel", tx.channel || "—"],
      ["Date", fmtDate(dateOf(tx))],
    ];
    dialogBody.innerHTML = fields.map(([label, value]) =>
      `<div class="paystack-detail-row"><dt>${esc(label)}</dt><dd>${esc(value ?? "—")}</dd></div>`
    ).join("");
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  async function load() {
    setStatus("Loading Paystack donations…", "");
    try {
      const params = filterParams();
      params.set("limit", "100");
      const res = await fetch(`/api/payments/history?${params}`, {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (res.status === 401) { window.location.replace("/admin/login"); return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Could not load Paystack donations.");
      const all =
        data.transactions || data.donations || data.payments ||
        data.history || data.records || data.data || [];
      const records = applyClientFilters(Array.isArray(all) ? all : []);
      renderTotals(data, records);
      renderCampaigns(data.campaignProgress || data.campaigns);
      renderRows(records);
      setStatus(
        records.length
          ? `Showing ${records.length} Paystack donation${records.length === 1 ? "" : "s"}.`
          : "No Paystack donations match these filters.",
        ""
      );
    } catch (err) {
      rowsEl.innerHTML = '<tr><td colspan="7">Paystack donations could not be loaded.</td></tr>';
      setStatus(err.message || "Could not load Paystack donations.", "error");
    }
  }

  async function exportCsv() {
    const btn = $("paystackExportCsv");
    btn.disabled = true;
    setStatus("Preparing CSV export…", "");
    try {
      const params = filterParams();
      params.set("format", "csv");
      const res = await fetch(`/api/payments/history?${params}`, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (res.status === 401) { window.location.replace("/admin/login"); return; }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "CSV export failed.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "paystack-donations.csv";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("CSV export downloaded.", "");
    } catch (err) {
      setStatus(err.message || "CSV export failed.", "error");
    } finally {
      btn.disabled = false;
    }
  }

  $("paystackApplyFilters").addEventListener("click", load);
  $("paystackRefresh").addEventListener("click", load);
  $("paystackExportCsv").addEventListener("click", exportCsv);
  $("paystackClearFilters").addEventListener("click", () => {
    categoryEl.value = ""; statusFilterEl.value = "";
    fromEl.value = ""; toEl.value = ""; searchEl.value = "";
    load();
  });
  searchEl.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); load(); }
  });
  $("paystackDetailClose").addEventListener("click", () => dialog.close());

  load();
})();
