const { esc, money, telHref, json, page } = require('./layout');

const FACT_ICONS = ['ph-drop', 'ph-buildings', 'ph-steering-wheel', 'ph-hand-coins', 'ph-clock', 'ph-shield-check'];

// Price span that site.js re-renders when the vehicle size toggle changes.
const priced = (prices, size = 'sedan') =>
  `<span data-prices='${esc(JSON.stringify(prices))}'>${money(prices[size])}</span>`;

// Underline the last word of the headline in brand pink.
function headline(text) {
  const t = String(text).trim();
  const i = t.lastIndexOf(' ');
  return i === -1 ? `<em>${esc(t)}</em>` : `${esc(t.slice(0, i))} <em>${esc(t.slice(i + 1))}</em>`;
}

function slider(pair, { eager = false, hint = false } = {}) {
  return `
  <figure class="ba-wrap">
    <div class="ba" data-ba>
      <img src="${esc(pair.after)}" alt="After: ${esc(pair.caption)}" width="1600" height="1067" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>
      <img class="ba-before" src="${esc(pair.before)}" alt="Before: ${esc(pair.caption)}" width="1600" height="1067" ${eager ? '' : 'loading="lazy"'}>
      <span class="ba-line"></span>
      <span class="ba-handle" aria-hidden="true"><i class="ph-bold ph-arrows-horizontal"></i></span>
      <span class="ba-tag before">Before</span>
      <span class="ba-tag after">After</span>
      <input type="range" min="0" max="100" value="50" aria-label="Drag to compare before and after: ${esc(pair.caption)}">
    </div>
    <figcaption class="ba-caption"><span>${esc(pair.caption)}</span>${hint ? '<span><i class="ph ph-arrow-right"></i>Drag to compare</span>' : ''}</figcaption>
  </figure>`;
}

function hero(state) {
  const s = state.settings;
  const pair = (s.beforeAfter || [])[0];
  return `
<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-copy reveal">
      <p class="label">Mobile detailing in ${esc(s.serviceArea)}</p>
      <h1>${headline(s.heroHeadline)}</h1>
      ${s.tagline ? `<p class="tagline">${esc(s.tagline)}</p>` : ''}
      <p class="lede">${esc(s.heroSub)}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="/book">Book now</a>
        <a class="btn btn-ghost" href="#pricing">See pricing</a>
      </div>
    </div>
    <div class="reveal">${pair ? slider(pair, { eager: true, hint: true }) : `<img src="${esc(s.ctaImage)}" alt="" width="1304" height="610">`}</div>
  </div>
</section>
<section class="strip" aria-label="Why it is easy">
  <ul class="wrap">
    ${s.highlights.map((h, i) => `<li><i class="ph ${FACT_ICONS[i % FACT_ICONS.length]}"></i>${esc(h)}</li>`).join('')}
  </ul>
</section>`;
}

function how() {
  const steps = [
    ['ph-calendar-check', '1. Book online', 'Pick a package, your vehicle size and a time. Prices are shown up front.'],
    ['ph-van', '2. We come to you', 'We text when we are on the way. The van brings its own water and power.'],
    ['ph-hand-coins', '3. Pay when it is done', 'Look the car over first. Card, Apple Pay, Cash App or cash.']
  ];
  return `
<section class="section section-tint" id="how">
  <div class="wrap">
    <div class="section-head"><h2>How mobile detailing works</h2></div>
    <ol class="steps">
      ${steps.map(([icon, t, d]) => `<li class="reveal"><span class="step-icon"><i class="ph ${icon}"></i></span><div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}
    </ol>
  </div>
</section>`;
}

function sizeToggle(sizes) {
  return `<div class="seg" role="radiogroup" aria-label="Vehicle size" data-size-toggle>
    ${sizes.map((v, i) => `<label><input type="radio" name="size" value="${v.id}" ${i === 0 ? 'checked' : ''}><span>${esc(v.label)}</span></label>`).join('')}
  </div>`;
}

function pricing(state) {
  const packages = state.services.filter((x) => x.kind === 'package' && x.active);
  const addons = state.services.filter((x) => x.kind === 'addon' && x.active);
  const cards = packages.map((x) => `
    <article class="pkg ${x.featured ? 'pkg-pick' : ''} reveal">
      ${x.featured ? '<span class="pkg-badge">Our pick</span>' : ''}
      <h3>${esc(x.name)}</h3>
      <p class="pkg-desc">${esc(x.description)}</p>
      <p class="pkg-from">Starting at</p>
      <p class="pkg-price">${priced(x.standard)}</p>
      <p class="pkg-meta">${x.duration ? `About ${esc(x.duration)}` : ''}</p>
      <p class="pkg-member">Members pay ${priced(x.member)}</p>
      ${(x.includes || []).length ? `<ul class="checks">${x.includes.map((k) => `<li><i class="ph-bold ph-check"></i>${esc(k)}</li>`).join('')}</ul>` : '<div class="checks"></div>'}
      <a class="btn ${x.featured ? 'btn-primary' : 'btn-dark'} btn-block" href="/book?service=${esc(x.id)}" aria-label="Book ${esc(x.name)}">Book now</a>
    </article>`).join('');

  return `
<section class="section" id="pricing">
  <div class="wrap">
    <div class="section-head">
      <p class="label">Upfront pricing</p>
      <h2>Pick your vehicle. See your price.</h2>
    </div>
    <div class="toolbar">${sizeToggle(state.vehicleSizes)}<p class="fine">Not sure which size? Pick the closest one and we will confirm before the visit.</p></div>
    <div class="packages">${cards}</div>
    ${addons.length ? `
    <div class="addons">
      <span class="addons-label">Add-ons</span>
      ${addons.map((x) => `<span class="chip">${esc(x.name)} <strong>${priced(x.standard)}</strong></span>`).join('')}
    </div>` : ''}
  </div>
</section>`;
}

function plans(state) {
  const active = state.plans.filter((p) => p.active);
  if (!active.length) return '';
  return `
<section class="section section-tint" id="plans">
  <div class="wrap">
    <div class="section-head">
      <h2>Memberships</h2>
      <p class="sub">Keep the car clean every month and pay member prices on everything else. Month to month, cancel any time.</p>
    </div>
    <div class="plans plans-${active.length}">
      ${active.map((p) => `
      <article class="plan ${p.featured ? 'plan-featured' : ''} reveal">
        <h3>${esc(p.name)}</h3>
        <p class="plan-price">${priced(p.price)}<small>/month</small></p>
        ${p.regularPrice && p.regularPrice.sedan > 0 ? `<p class="plan-reg">Regularly ${priced(p.regularPrice)}</p>` : ''}
        <p class="plan-blurb">${esc(p.blurb)}</p>
        <ul class="checks">${p.perks.map((k) => `<li><i class="ph-bold ph-check"></i>${esc(k)}</li>`).join('')}</ul>
        <a class="btn ${p.featured ? 'btn-primary' : 'btn-dark'} btn-block" href="/book?plan=${esc(p.id)}">Join ${esc(p.name)}</a>
      </article>`).join('')}
    </div>
    <p class="plans-note"><strong>No membership needed to book.</strong> Prices above change with the vehicle size you picked in pricing.</p>
  </div>
</section>`;
}

function results(state) {
  const pairs = (state.settings.beforeAfter || []).slice(1);
  if (!pairs.length) return '';
  return `
<section class="section" id="results">
  <div class="wrap">
    <div class="section-head"><p class="label">Recent work</p><h2>Before and after</h2></div>
    <div class="results results-${Math.min(pairs.length, 2)}">${pairs.map((p) => `<div class="reveal">${slider(p)}</div>`).join('')}</div>
  </div>
</section>`;
}

function reviews(state) {
  if (!state.reviews.length) return '';
  return `
<section class="section section-tint" id="reviews">
  <div class="wrap">
    <div class="section-head"><h2>What customers say</h2></div>
    <ul class="reviews">
      ${state.reviews.map((r) => `
      <li class="review">
        <div class="stars" aria-label="5 stars">${'<i class="ph-fill ph-star"></i>'.repeat(5)}</div>
        <blockquote>&ldquo;${esc(r.text)}&rdquo;</blockquote>
        <p class="who"><strong>${esc(r.name)}</strong>${r.detail ? `<span>${esc(r.detail)}</span>` : ''}</p>
      </li>`).join('')}
    </ul>
  </div>
</section>`;
}

function faq(state) {
  const s = state.settings;
  return `
<section class="section" id="faq">
  <div class="wrap faq-grid">
    <div class="faq-side">
      <h2>Good questions</h2>
      <p class="sub">Still wondering about something? Call or text us. ${esc(s.hours)}.</p>
      <div class="contact-card">
        <a href="${telHref(s.phone)}"><i class="ph ph-phone"></i>${esc(s.phone)}</a>
        ${s.email ? `<a href="mailto:${esc(s.email)}"><i class="ph ph-envelope-simple"></i>${esc(s.email)}</a>` : ''}
        ${s.instagram ? `<a href="https://instagram.com/${esc(s.instagram)}" rel="noopener" target="_blank"><i class="ph ph-instagram-logo"></i>@${esc(s.instagram)}</a>` : ''}
      </div>
    </div>
    <div class="faq-list">
      ${state.faqs.map((f, i) => `
      <details class="faq" ${i === 0 ? 'open' : ''}>
        <summary>${esc(f.q)}<i class="ph-bold ph-plus"></i></summary>
        <p>${esc(f.a)}</p>
      </details>`).join('')}
    </div>
  </div>
</section>`;
}

function closing(s) {
  return `
<section class="closing">
  <div class="wrap closing-grid">
    <div class="reveal">
      <h2>We come to you</h2>
      <p>Serving ${esc(s.serviceArea)}, at your home, office or apartment lot. ${esc(s.hours)}.</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="/book">Book now</a>
        <a class="btn btn-ghost" href="${telHref(s.phone)}">Call ${esc(s.phone)}</a>
      </div>
    </div>
    <img class="reveal" src="${esc(s.ctaImage)}" alt="The ${esc(s.businessName)} van" width="1304" height="610" loading="lazy">
  </div>
</section>`;
}

module.exports = function home(state) {
  const s = state.settings;
  return page({
    s,
    title: `${s.businessName} | Mobile Car Detailing in ${s.serviceArea}`,
    description: s.heroSub,
    body: `${hero(state)}${how()}${pricing(state)}${plans(state)}${results(state)}${reviews(state)}${faq(state)}${closing(s)}
<script id="site-data" type="application/json">${json({})}</script>`
  });
};
