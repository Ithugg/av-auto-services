const { esc, V } = require('./layout');

function shell(title, body, scripts = []) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(title)}</title>
<link rel="icon" href="/img/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400..900&display=swap">
<link rel="stylesheet" href="https://unpkg.com/@phosphor-icons/web@2.1.1/src/regular/style.css">
<link rel="stylesheet" href="/css/admin.css?v=${V}">
</head>
<body class="admin">
${body}
${scripts.map((s) => `<script src="${s}?v=${V}" defer></script>`).join('')}
</body>
</html>`;
}

function login(state) {
  const s = state.settings;
  return shell(`Sign in | ${s.businessName}`, `
<main class="login">
  <form class="login-card" data-login novalidate>
    <img src="/img/logo-light.png" alt="${esc(s.businessName)}" width="150" height="58">
    <h1>Staff sign in</h1>
    <label class="f"><span>Username</span><input name="username" autocomplete="username" required></label>
    <label class="f"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
    <p class="f-error" data-error role="alert"></p>
    <button class="b b-primary b-block" type="submit">Sign in</button>
    <a class="back" href="/"><i class="ph ph-arrow-left"></i> Back to site</a>
  </form>
</main>
<script>
document.querySelector('[data-login]').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, err = f.querySelector('[data-error]'), btn = f.querySelector('button');
  err.textContent = ''; btn.disabled = true;
  try {
    const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: f.username.value.trim(), password: f.password.value }) });
    if (res.ok) return location.assign('/admin');
    err.textContent = (await res.json()).error || 'Could not sign in.';
  } catch { err.textContent = 'Network error. Try again.'; }
  btn.disabled = false;
});
</script>`);
}

function app(state) {
  const s = state.settings;
  const nav = [
    ['overview', 'ph-squares-four', 'Overview'],
    ['bookings', 'ph-calendar-check', 'Bookings'],
    ['members', 'ph-users-three', 'Members'],
    ['services', 'ph-tag', 'Services & prices'],
    ['plans', 'ph-star', 'Membership plans'],
    ['schedule', 'ph-clock', 'Schedule'],
    ['content', 'ph-note-pencil', 'Site content'],
    ['account', 'ph-user-circle', 'Account']
  ];
  return shell(`Admin | ${s.businessName}`, `
<div class="layout">
  <aside class="side" data-side>
    <a class="side-brand" href="/admin"><img src="/img/logo-light.png" alt="${esc(s.businessName)}" width="120" height="46"></a>
    <nav class="side-nav">
      ${nav.map(([id, icon, label]) => `<a href="#${id}" data-nav="${id}"><i class="ph ${icon}"></i>${label}<span class="count" data-count="${id}"></span></a>`).join('')}
    </nav>
    <div class="side-foot">
      <a href="/" target="_blank" rel="noopener"><i class="ph ph-arrow-square-out"></i>View site</a>
      <button type="button" data-logout><i class="ph ph-sign-out"></i>Sign out</button>
    </div>
  </aside>
  <div class="main">
    <header class="topbar">
      <button class="menu-btn" type="button" data-menu aria-label="Menu"><i class="ph ph-list"></i></button>
      <h1 data-title>Overview</h1>
      <div class="topbar-actions" data-actions></div>
    </header>
    <div class="view" data-view><div class="skeleton"></div></div>
  </div>
</div>
<div class="drawer-wrap" data-drawer hidden>
  <div class="drawer-backdrop" data-close></div>
  <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
    <header class="drawer-head"><h2 id="drawer-title" data-drawer-title></h2><button class="icon-btn" type="button" data-close aria-label="Close"><i class="ph ph-x"></i></button></header>
    <div class="drawer-body" data-drawer-body></div>
  </aside>
</div>
<div class="toast" data-toast role="status" aria-live="polite"></div>`,
  ['/js/admin/core.js', '/js/admin/ops.js', '/js/admin/catalog.js', '/js/admin/content.js', '/js/admin/boot.js']);
}

module.exports = { login, app };
