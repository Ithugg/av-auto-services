const { esc, money, telHref, json, page } = require('./layout');

module.exports = function book(state, query) {
  const s = state.settings;
  const packages = state.services.filter((x) => x.kind === 'package' && x.active);
  const addons = state.services.filter((x) => x.kind === 'addon' && x.active);
  const plans = state.plans.filter((p) => p.active);
  const size = state.vehicleSizes.some((v) => v.id === query.size) ? query.size : 'sedan';
  const service = packages.some((p) => p.id === query.service) ? query.service : (packages[0] && packages[0].id);
  const plan = plans.some((p) => p.id === query.plan) ? query.plan : '';

  const data = {
    sizes: state.vehicleSizes,
    services: [...packages, ...addons].map(({ id, kind, name, standard, member, duration }) => ({ id, kind, name, standard, member, duration })),
    plans: plans.map(({ id, name, price }) => ({ id, name, price })),
    initial: { size, service, plan, membership: plan ? 'join' : 'none' }
  };

  const body = `
<section class="book">
  <div class="wrap">
    <header class="book-head">
      <h1>Book a detail</h1>
      <p class="sub">About two minutes. Nothing is charged online, and we confirm every booking by text.</p>
    </header>

    <form class="book-grid" data-book-form novalidate>
      <div class="book-steps">

        <fieldset class="step">
          <legend>Your vehicle</legend>
          <div class="choice-row" role="radiogroup" aria-label="Vehicle size">
            ${state.vehicleSizes.map((v) => `
            <label class="choice">
              <input type="radio" name="size" value="${v.id}" ${v.id === size ? 'checked' : ''}>
              <span class="choice-body"><i class="ph ${v.id === 'sedan' ? 'ph-car-profile' : v.id === 'suv' ? 'ph-jeep' : 'ph-van'}"></i>${esc(v.label)}</span>
            </label>`).join('')}
          </div>
          <label class="field">
            <span>Year, make and model</span>
            <input name="vehicle" autocomplete="off" placeholder="2021 Toyota Highlander" required>
            <small class="err" data-err="vehicle"></small>
          </label>
          <small class="err" data-err="size"></small>
        </fieldset>

        <fieldset class="step">
          <legend>Service</legend>
          <div class="svc-list">
            ${packages.map((x) => `
            <label class="svc">
              <input type="radio" name="serviceId" value="${esc(x.id)}" ${x.id === service ? 'checked' : ''}>
              <span class="svc-body">
                <span class="svc-top"><strong>${esc(x.name)}</strong><span class="svc-price" data-svc-price="${esc(x.id)}">${money(x.standard[size])}</span></span>
                <span class="svc-desc">${esc(x.description)}</span>
                <span class="svc-meta"><i class="ph ph-clock"></i>${esc(x.duration)}</span>
              </span>
            </label>`).join('')}
          </div>
          <small class="err" data-err="serviceId"></small>
          ${addons.length ? `
          <h3 class="step-sub">Add-ons</h3>
          <div class="addon-picks">
            ${addons.map((x) => `
            <label class="pick">
              <input type="checkbox" name="addonIds" value="${esc(x.id)}">
              <span><strong>${esc(x.name)}</strong><em data-svc-price="${esc(x.id)}">+${money(x.standard[size])}</em></span>
            </label>`).join('')}
          </div>` : ''}
        </fieldset>

        <fieldset class="step">
          <legend>Membership</legend>
          <div class="choice-col">
            <label class="choice wide">
              <input type="radio" name="membership" value="none" ${plan ? '' : 'checked'}>
              <span class="choice-body"><strong>Standard rate</strong><span>No membership needed.</span></span>
            </label>
            ${plans.length ? `
            <label class="choice wide">
              <input type="radio" name="membership" value="join" ${plan ? 'checked' : ''}>
              <span class="choice-body"><strong>Join and pay member prices today</strong><span>Start a plan with this visit. We set up billing when we confirm.</span></span>
            </label>
            <div class="plan-picks" data-plan-picks ${plan ? '' : 'hidden'}>
              ${plans.map((p, i) => `
              <label class="pick">
                <input type="radio" name="planId" value="${esc(p.id)}" ${p.id === plan || (!plan && i === 0) ? 'checked' : ''}>
                <span><strong>${esc(p.name)}</strong><em data-plan-price="${esc(p.id)}">${money(p.price[size])}/mo</em></span>
              </label>`).join('')}
            </div>
            <label class="choice wide">
              <input type="radio" name="membership" value="member">
              <span class="choice-body"><strong>I am already a member</strong><span>We match your booking to your plan.</span></span>
            </label>` : ''}
          </div>
          <small class="err" data-err="planId"></small>
        </fieldset>

        <fieldset class="step">
          <legend>Date and time</legend>
          <div class="cal" data-cal aria-live="polite">
            <div class="cal-skeleton"></div>
          </div>
          <div class="slots" data-slots aria-live="polite">
            <p class="muted">Pick a day to see open times.</p>
          </div>
          <small class="err" data-err="date"></small>
        </fieldset>

        <fieldset class="step">
          <legend>Where and who</legend>
          <div class="field-grid">
            <label class="field span-2">
              <span>Service address</span>
              <input name="address" autocomplete="street-address" required>
              <small class="err" data-err="address"></small>
            </label>
            <label class="field">
              <span>ZIP code</span>
              <input name="zip" inputmode="numeric" autocomplete="postal-code" maxlength="5" required>
              <small class="err" data-err="zip"></small>
            </label>
            <label class="field">
              <span>Full name</span>
              <input name="name" autocomplete="name" required>
              <small class="err" data-err="name"></small>
            </label>
            <label class="field">
              <span>Mobile number</span>
              <input name="phone" type="tel" autocomplete="tel" required>
              <small class="err" data-err="phone"></small>
            </label>
            <label class="field">
              <span>Email</span>
              <input name="email" type="email" autocomplete="email" required>
              <small class="err" data-err="email"></small>
            </label>
            <label class="field span-2">
              <span>Notes for the detailer <em class="optional">optional</em></span>
              <textarea name="notes" rows="3" placeholder="Gate code, parking spot, pet hair, stains we should know about"></textarea>
            </label>
            <label class="hp" aria-hidden="true">Company <input name="company" tabindex="-1" autocomplete="off"></label>
          </div>
        </fieldset>
      </div>

      <aside class="summary" aria-label="Booking summary">
        <div class="summary-card">
          <h2>Your booking</h2>
          <dl class="summary-lines" data-summary-lines></dl>
          <div class="summary-total"><span>Estimated total</span><strong data-summary-total>$0</strong></div>
          <p class="summary-when" data-summary-when>No time picked yet</p>
          <p class="fine" data-summary-note></p>
          <button class="btn btn-primary btn-block" type="submit" data-submit>Request booking</button>
          <p class="form-error" data-form-error role="alert"></p>
          <p class="fine">${esc(s.paymentNote)}</p>
        </div>
        <p class="summary-help">Prefer to talk? <a href="${telHref(s.phone)}">${esc(s.phone)}</a></p>
      </aside>
    </form>

    <div class="done" data-done hidden tabindex="-1">
      <i class="ph-fill ph-check-circle"></i>
      <h2>Request received</h2>
      <p>Your reference is <strong data-done-ref></strong>. We will text you to confirm <span data-done-when></span>.</p>
      <div class="hero-actions"><a class="btn btn-ghost" href="/">Back to home</a></div>
    </div>
  </div>
</section>
<script id="book-data" type="application/json">${json(data)}</script>`;

  return page({
    s,
    title: `Book a detail | ${s.businessName}`,
    description: `Book mobile car detailing in ${s.serviceArea}. Pick a service, a time and we come to you.`,
    body,
    scripts: ['/js/book.js'],
    styles: ['/css/book.css']
  });
};
