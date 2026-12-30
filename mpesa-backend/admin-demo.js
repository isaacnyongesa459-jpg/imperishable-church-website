"use strict";

/**
 * Read-only DEMO admin dashboard.
 *
 * This page is intentionally static: it shows sample data only, creates no
 * administrator session, reads no database records, and offers no action
 * that can modify anything. Real administration still requires signing in
 * through /admin/login with a real administrator account.
 */

const demoDashboard = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>DEMO Dashboard · Imperishable Crown Admin</title>
  <style>
    :root{color-scheme:light;--ink:#213c33;--muted:#66736d;--gold:#b88a50;--gold-dark:#9c7138;--paper:#f7f5ee;--white:#fff;--line:#e3ded0;--serif:'Playfair Display',Georgia,serif;--sans:'DM Sans',Arial,sans-serif}
    *{box-sizing:border-box}
    body{margin:0;font-family:var(--sans);background:var(--paper);color:var(--ink)}
    .demo-banner{background:#7a4d12;color:#fff;text-align:center;padding:12px 16px;font-weight:700;letter-spacing:.02em}
    .demo-banner small{display:block;font-weight:500;margin-top:2px}
    header{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:20px clamp(16px,4vw,40px);background:#123d32;color:#fff}
    header h1{font-family:var(--serif);font-weight:500;margin:0;font-size:clamp(1.4rem,3vw,2rem)}
    header p{margin:4px 0 0;color:#d8e4dd}
    .badge{display:inline-block;background:var(--gold);color:#1d1508;font-weight:800;border-radius:999px;padding:4px 12px;font-size:.8rem;letter-spacing:.08em}
    nav{display:flex;flex-wrap:wrap;gap:8px;padding:14px clamp(16px,4vw,40px) 0}
    nav span,nav a{border:1px solid var(--line);background:var(--white);border-radius:999px;padding:8px 14px;font-size:.9rem;color:var(--muted)}
    nav a{color:var(--ink);font-weight:700;text-decoration:none}
    nav a:hover,nav a:focus-visible{border-color:var(--gold);outline:2px solid transparent}
    main{padding:20px clamp(16px,4vw,40px) 40px;max-width:1100px;margin:0 auto}
    .notice{background:#fff8ea;border:1px solid #e8d5ae;border-radius:6px;padding:14px 16px;line-height:1.55}
    .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;margin:18px 0}
    .card,.panel{background:var(--white);border:1px solid var(--line);border-radius:6px;padding:18px}
    .card span{color:var(--muted);font-size:.85rem;text-transform:uppercase;letter-spacing:.06em}
    .card strong{display:block;font-family:var(--serif);font-size:2rem;font-weight:500;margin:6px 0 2px}
    .card small{color:var(--muted)}
    .panel{margin-top:16px;overflow-x:auto}
    .panel h2{font-family:var(--serif);font-weight:500;margin:0 0 4px}
    .panel p{color:var(--muted);margin:0 0 12px}
    table{border-collapse:collapse;width:100%;min-width:520px}
    th,td{text-align:left;padding:10px 8px;border-top:1px solid var(--line);font-size:.95rem}
    th{border-top:0;color:var(--muted);font-size:.8rem;text-transform:uppercase;letter-spacing:.06em}
    .actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
    button{font:inherit;border:1px solid var(--line);background:#f0ede3;color:var(--muted);border-radius:6px;padding:10px 16px;cursor:not-allowed}
    footer{padding:0 clamp(16px,4vw,40px) 32px;color:var(--muted);max-width:1100px;margin:0 auto;line-height:1.6}
    footer a{color:var(--gold-dark);font-weight:700}
  </style>
</head>
<body>
  <div class="demo-banner" role="note">DEMO — SAMPLE DATA ONLY
    <small>Read-only preview. Nothing here is real, and nothing can be changed from this page.</small>
  </div>
  <header>
    <div>
      <h1>Church Admin Dashboard</h1>
      <p>Imperishable Crown Outreach Baptist Church · demo preview</p>
    </div>
    <span class="badge">DEMO</span>
  </header>
  <nav aria-label="Demo sections">
    <span aria-current="page">Dashboard</span><span>Donations</span><span>Events</span>
    <span>Members</span><span>Messages</span><span>Settings</span>
    <a href="/admin/login">Real administrator sign-in</a>
  </nav>
  <main>
    <p class="notice"><strong>This is a demo.</strong> Every number, name and entry below is
      sample data made up for preview purposes. It is not connected to the church database,
      so no real donations, contacts, prayer requests or member records are shown here.
      To manage the real website, sign in with a real administrator account.</p>

    <section class="grid" aria-label="Sample summary">
      <article class="card"><span>Sample members</span><strong>—</strong><small>Sample figure only</small></article>
      <article class="card"><span>Sample giving</span><strong>KES —</strong><small>Sample figure only</small></article>
      <article class="card"><span>Sample events</span><strong>—</strong><small>Sample figure only</small></article>
      <article class="card"><span>Sample messages</span><strong>—</strong><small>Sample figure only</small></article>
    </section>

    <section class="panel" aria-labelledby="demoDonations">
      <h2 id="demoDonations">Sample donations</h2>
      <p>Example rows only — these are not real gifts or real people.</p>
      <table>
        <thead><tr><th>Sample donor</th><th>Category</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td>Sample Donor A</td><td>Tithes</td><td>KES 1,000</td><td>Sample</td></tr>
          <tr><td>Sample Donor B</td><td>Offerings</td><td>KES 500</td><td>Sample</td></tr>
          <tr><td>Sample Donor C</td><td>Development</td><td>KES 2,500</td><td>Sample</td></tr>
        </tbody>
      </table>
    </section>

    <section class="panel" aria-labelledby="demoActivity">
      <h2 id="demoActivity">Sample recent activity</h2>
      <p>Example entries only — no real contact or prayer information is displayed in the demo.</p>
      <table>
        <thead><tr><th>Sample item</th><th>Type</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td>Sample event entry</td><td>Event</td><td>Sample</td></tr>
          <tr><td>Sample announcement entry</td><td>Announcement</td><td>Sample</td></tr>
          <tr><td>Sample message entry</td><td>Message</td><td>Sample</td></tr>
        </tbody>
      </table>
      <div class="actions" aria-label="Disabled demo actions">
        <button type="button" disabled>Add event (disabled in demo)</button>
        <button type="button" disabled>Edit content (disabled in demo)</button>
        <button type="button" disabled>Export data (disabled in demo)</button>
      </div>
    </section>
  </main>
  <footer>
    <p>Forgot the real administrator login? The demo cannot recover or reset it.
      Real credentials are managed by the church office / website owner.
      <a href="/admin/login">Go to the real administrator sign-in</a> ·
      <a href="https://isaacnyongesa459-jpg.github.io/imperishable-church-website/index.html">Back to church website</a></p>
  </footer>
</body>
</html>
`;

module.exports = { demoDashboard };
