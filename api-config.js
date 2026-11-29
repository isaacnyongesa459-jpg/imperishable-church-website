/*
 * Static-site backend configuration.
 * After the new Render Web Service has its public URL, replace this single value
 * with that HTTPS origin (no trailing slash). The old service remains untouched.
 */
(() => {
  const configuredOrigin = "https://imperishable-church-mpesa-backend-fa2a.onrender.com";
  const normalizedOrigin = configuredOrigin.replace(/\/+$/, "");
  window.CHURCH_API_BASE_URL = normalizedOrigin;

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-church-admin-link]").forEach((link) => {
      const adminUrl = new URL("/admin/login", normalizedOrigin);
      link.href = adminUrl.toString();
    });
  });
})();
