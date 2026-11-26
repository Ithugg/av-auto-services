// Shared page shell: <head>, navigation and footer.

// Cache-busting token for CSS/JS, new on every server start.
const V = Date.now().toString(36);

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const money = (n) => {
  const v = Number(n) || 0;
  return '$' + (Number.isInteger(v) ? v.toLocaleString('en-US') : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
};

const telHref = (phone) => 'tel:+1' + String(phone).replace(/\D/g, '').slice(-10);

// JSON safe to drop inside a <script type="application/json"> tag.
const json = (data) => JSON.stringify(data).replace(/</g, '\\u003c');

function head({ title, description, s, styles = [] }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#ffffff">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(((s.beforeAfter || [])[0] || {}).after || s.ctaImage)}">
<link rel="icon" href="/img/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400..900&display=swap">
<link rel="stylesheet" href="https://unpkg.com/@phosphor-icons/web@2.1.1/src/regular/style.css">
<link rel="stylesheet" href="https://unpkg.com/@phosphor-icons/web@2.1.1/src/fill/style.css">
<link rel="stylesheet" href="https://unpkg.com/@phosphor-icons/web@2.1.1/src/bold/style.css">
<link rel="stylesheet" href="/css/site.css?v=${V}">
${styles.map((h) => `<link rel="stylesheet" href="${h}?v=${V}">`).join('')}
</head>`;
}

function nav(s) {
  const links = [
    ['/#pricing', 'Pricing'], ['/#plans', 'Memberships'], ['/#how', 'How it works'], ['/#faq', 'FAQ']
  ].map(([href, label]) => `<a href="${href}">${label}</a>`).join('');
  return `
${s.announcement ? `<div class="announce">${esc(s.announcement)}</div>` : ''}
<header class="nav" data-nav>
  <div class="wrap nav-inner">
    <a href="/" class="brand" aria-label="${esc(s.businessName)} home">
      <img src="/img/logo-light.png" alt="${esc(s.businessName)}" width="119" height="46">
    </a>
    <nav class="nav-links" aria-label="Main">${links}</nav>
    <div class="nav-cta">
      <a class="nav-phone" href="${telHref(s.phone)}"><i class="ph ph-phone"></i>${esc(s.phone)}</a>
      <a class="btn btn-primary btn-sm" href="/book">Book now</a>
    </div>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu">
      <i class="ph ph-list"></i>
    </button>
  </div>
  <div id="mobile-menu" class="mobile-menu" hidden>
    <div class="wrap">
      ${links}
      <a href="${telHref(s.phone)}">Call or text ${esc(s.phone)}</a>
      <a class="btn btn-primary" href="/book">Book now</a>
    </div>
  </div>
</header>`;
}

function footer(s) {
  const year = new Date().getFullYear();
  return `
<footer class="footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <img src="/img/logo-light.png" alt="${esc(s.businessName)}" width="150" height="58" loading="lazy">
      <p>${esc(s.tagline)}</p>
    </div>
    <div>
      <h3>Visit hours</h3>
      <p>${esc(s.hours)}</p>
      <p>${esc(s.serviceArea)}</p>
    </div>
    <div>
      <h3>Contact</h3>
      <p><a href="${telHref(s.phone)}">${esc(s.phone)}</a></p>
      ${s.email ? `<p><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></p>` : ''}
      ${s.instagram ? `<p><a href="https://instagram.com/${esc(s.instagram)}" rel="noopener" target="_blank"><i class="ph ph-instagram-logo"></i> @${esc(s.instagram)}</a></p>` : ''}
    </div>
    <div>
      <h3>Explore</h3>
      <p><a href="/#plans">Memberships</a></p>
      <p><a href="/#pricing">Pricing</a></p>
      <p><a href="/book">Book online</a></p>
    </div>
  </div>
  <div class="wrap footer-base">
    <span>&copy; ${year} ${esc(s.businessName)}</span>
    <a href="/admin/login">Staff login</a>
  </div>
</footer>`;
}

function page({ s, title, description, body, scripts = [], styles = [] }) {
  return `${head({ title, description, s, styles })}
<body>
<script>document.documentElement.classList.add('js')</script>
<a class="skip" href="#main">Skip to content</a>
${nav(s)}
<main id="main">${body}</main>
${footer(s)}
<script src="/js/site.js?v=${V}" defer></script>
${scripts.map((src) => `<script src="${src}?v=${V}" defer></script>`).join('\n')}
</body>
</html>`;
}

function notFound(state) {
  const s = state.settings;
  return page({
    s, title: `Page not found | ${s.businessName}`, description: '',
    body: `<section class="wrap notfound"><h1>That page drove off.</h1><p>The link may be old. Head back home or book a detail.</p>
      <div class="hero-actions"><a class="btn btn-primary" href="/book">Book now</a><a class="btn btn-ghost" href="/">Back home</a></div></section>`
  });
}

module.exports = { V, esc, money, telHref, json, page, notFound };
