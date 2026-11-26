// Booking flow: live pricing, calendar, time slots and submission.
(function () {
  const form = document.querySelector('[data-book-form]');
  if (!form) return;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const data = JSON.parse($('#book-data').textContent);
  const fmt = (n) => '$' + (Number.isInteger(n) ? n.toLocaleString('en-US')
    : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const round = (n) => Math.round(n * 100) / 100;
  const svc = (id) => data.services.find((s) => s.id === id);

  const state = { date: '', time: '', days: [], month: null };
  const val = (name) => (form.querySelector(`[name="${name}"]:checked`) || {}).value || '';

  // Static preview (GitHub Pages): no server, so open times come from the schedule and nothing is sent.
  const previewEl = $('#book-preview');
  const preview = previewEl ? JSON.parse(previewEl.textContent).preview : null;
  const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function previewSlots(date) {
    const sch = preview.schedule;
    const day = parseDate(date);
    if (!sch.days.includes(day.getDay()) || sch.blockedDates.includes(date)) return [];
    const earliest = Date.now() + sch.leadHours * 3600e3;
    return sch.startTimes.filter((t) => {
      const [h, m] = t.split(':').map(Number);
      return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).getTime() >= earliest;
    }).map((t) => ({ time: t, open: true }));
  }
  function previewDays() {
    const out = [];
    const d = new Date(); d.setHours(0, 0, 0, 0);
    for (let i = 0; i <= preview.schedule.windowDays; i++) {
      const iso = isoOf(d);
      out.push({ date: iso, available: previewSlots(iso).length > 0 });
      d.setDate(d.getDate() + 1);
    }
    return out;
  }

  // Links like book.html?service=full-detail&size=suv&plan=premium preselect the form.
  const params = new URLSearchParams(location.search);
  const pick = (name, value) => {
    const el = value && form.querySelector(`[name="${name}"][value="${CSS.escape(value)}"]`);
    if (el) el.checked = true;
    return Boolean(el);
  };
  pick('size', params.get('size'));
  pick('serviceId', params.get('service'));
  if (pick('planId', params.get('plan'))) pick('membership', 'join');

  // ---------- Pricing + summary ----------
  function render() {
    const size = val('size') || 'sedan';
    const membership = val('membership') || 'none';
    const tier = membership === 'none' ? 'standard' : 'member';

    $$('[data-svc-price]').forEach((el) => {
      const s = svc(el.dataset.svcPrice);
      if (!s) return;
      el.textContent = (s.kind === 'addon' ? '+' : '') + fmt(s[tier][size]);
    });
    $$('[data-plan-price]').forEach((el) => {
      const p = data.plans.find((x) => x.id === el.dataset.planPrice);
      if (p) el.textContent = fmt(p.price[size]) + '/mo';
    });
    const picks = $('[data-plan-picks]');
    if (picks) picks.hidden = membership !== 'join';

    const lines = [];
    const main = svc(val('serviceId'));
    if (main) lines.push([main.name, main[tier][size]]);
    $$('[name="addonIds"]:checked').forEach((c) => {
      const a = svc(c.value);
      if (a) lines.push([a.name, a[tier][size]]);
    });
    const total = round(lines.reduce((t, l) => t + l[1], 0));
    const sizeLabel = (data.sizes.find((v) => v.id === size) || {}).label || '';

    $('[data-summary-lines]').innerHTML =
      `<div><dt>Vehicle</dt><dd>${escapeHtml(sizeLabel)}</dd></div>` +
      lines.map(([n, p]) => `<div><dt>${escapeHtml(n)}</dt><dd>${fmt(p)}</dd></div>`).join('');
    $('[data-summary-total]').textContent = fmt(total);

    let note = tier === 'member' ? 'Member pricing applied.' : 'Standard pricing.';
    if (membership === 'join') {
      const plan = data.plans.find((p) => p.id === val('planId'));
      if (plan) note = `Member pricing applied. ${plan.name} plan starts at ${fmt(plan.price[size])}/month, billed separately.`;
    } else if (membership === 'member') {
      note = 'Member pricing applied. We check your plan before confirming.';
    }
    $('[data-summary-note]').textContent = note;
    $('[data-summary-when]').innerHTML = state.date && state.time
      ? `<i class="ph ph-calendar-check"></i>${escapeHtml(prettyDate(state.date))} at ${escapeHtml(prettyTime(state.time))}`
      : 'No time picked yet';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function parseDate(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); }
  function prettyDate(iso) { return parseDate(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  function prettyTime(t) {
    const [h, m] = t.split(':').map(Number);
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }

  form.addEventListener('change', (e) => {
    if (e.target.name) clearError(e.target.name === 'planId' ? 'planId' : e.target.name);
    render();
  });

  // ---------- Calendar ----------
  const cal = $('[data-cal]');
  const slotsEl = $('[data-slots]');

  async function loadDays() {
    try {
      state.days = preview ? previewDays() : (await (await fetch('/api/days')).json()).days;
      const firstOpen = state.days.find((d) => d.available);
      const start = parseDate((firstOpen || state.days[0]).date);
      state.month = new Date(start.getFullYear(), start.getMonth(), 1);
      drawCalendar();
    } catch {
      cal.innerHTML = '<p class="err">Could not load the calendar. Refresh the page or call us to book.</p>';
    }
  }

  function drawCalendar() {
    const map = new Map(state.days.map((d) => [d.date, d.available]));
    const first = parseDate(state.days[0].date);
    const last = parseDate(state.days[state.days.length - 1].date);
    const m = state.month;
    const daysInMonth = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const label = m.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const pad = (n) => String(n).padStart(2, '0');

    let cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span class="cal-dow" aria-hidden="true">${d}</span>`).join('');
    for (let i = 0; i < m.getDay(); i++) cells += '<span class="cal-blank"></span>';
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${m.getFullYear()}-${pad(m.getMonth() + 1)}-${pad(d)}`;
      const open = map.get(iso) === true;
      const dateLabel = parseDate(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      cells += `<button type="button" class="cal-day" data-date="${iso}" ${open ? '' : 'disabled'}
        aria-pressed="${state.date === iso}" aria-label="${dateLabel}${open ? '' : ', unavailable'}">${d}</button>`;
    }
    const prevOk = new Date(m.getFullYear(), m.getMonth(), 0) >= new Date(first.getFullYear(), first.getMonth(), 1);
    const nextOk = new Date(m.getFullYear(), m.getMonth() + 1, 1) <= last;
    cal.innerHTML = `
      <div class="cal-head">
        <strong>${label}</strong>
        <div class="cal-nav">
          <button type="button" data-month="-1" aria-label="Previous month" ${prevOk ? '' : 'disabled'}><i class="ph ph-caret-left"></i></button>
          <button type="button" data-month="1" aria-label="Next month" ${nextOk ? '' : 'disabled'}><i class="ph ph-caret-right"></i></button>
        </div>
      </div>
      <div class="cal-grid">${cells}</div>`;
  }

  cal.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-month]');
    if (nav) {
      state.month = new Date(state.month.getFullYear(), state.month.getMonth() + Number(nav.dataset.month), 1);
      return drawCalendar();
    }
    const day = e.target.closest('[data-date]');
    if (!day || day.disabled) return;
    state.date = day.dataset.date;
    state.time = '';
    drawCalendar();
    loadSlots();
    render();
  });

  async function loadSlots() {
    slotsEl.innerHTML = '<p class="muted">Checking open times...</p>';
    try {
      const slots = preview ? previewSlots(state.date)
        : (await (await fetch('/api/slots?date=' + encodeURIComponent(state.date))).json()).slots;
      if (!slots.length) { slotsEl.innerHTML = '<p class="muted">No times left that day. Try another.</p>'; return; }
      slotsEl.innerHTML = slots.map((s) => `<button type="button" class="slot" data-time="${s.time}"
        ${s.open ? '' : 'disabled'} aria-pressed="false">${prettyTime(s.time)}</button>`).join('');
    } catch {
      slotsEl.innerHTML = '<p class="err">Could not load times. Please try again.</p>';
    }
  }

  slotsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-time]');
    if (!b || b.disabled) return;
    state.time = b.dataset.time;
    $$('.slot', slotsEl).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    clearError('date');
    render();
  });

  // ---------- Errors ----------
  function showErrors(errors) {
    $$('[data-err]').forEach((el) => { el.textContent = ''; });
    $$('.field.has-error').forEach((f) => f.classList.remove('has-error'));
    let first = null;
    for (const [key, msg] of Object.entries(errors)) {
      const el = $(`[data-err="${key}"]`);
      if (!el) continue;
      el.textContent = msg;
      const field = el.closest('.field');
      if (field) field.classList.add('has-error');
      first = first || el.closest('.step');
    }
    if (first) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function clearError(key) {
    const el = $(`[data-err="${key}"]`);
    if (el) { el.textContent = ''; const f = el.closest('.field'); if (f) f.classList.remove('has-error'); }
  }
  form.addEventListener('input', (e) => { if (e.target.name) clearError(e.target.name); });

  // ---------- Submit ----------
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const body = {
      size: val('size'), vehicle: fd.get('vehicle'), serviceId: val('serviceId'),
      addonIds: fd.getAll('addonIds'), membership: val('membership'), planId: val('planId'),
      date: state.date, time: state.time,
      address: fd.get('address'), zip: fd.get('zip'), name: fd.get('name'),
      phone: fd.get('phone'), email: fd.get('email'), notes: fd.get('notes'), company: fd.get('company')
    };
    const btn = $('[data-submit]');
    const errBox = $('[data-form-error]');
    errBox.textContent = '';
    if (preview) {
      if (!state.date || !state.time) { showErrors({ date: 'Pick a day and time.' }); return; }
      form.hidden = true;
      $('.book-head').hidden = true;
      const done = $('[data-done]');
      $('h2', done).textContent = 'Preview only';
      $('p', done).textContent = `This is a preview, so nothing was sent. On the live site, this request for ${prettyDate(state.date)} at ${prettyTime(state.time)} goes straight to the admin dashboard.`;
      done.hidden = false;
      done.focus();
      window.scrollTo({ top: 0 });
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Sending...';
    try {
      const res = await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const out = await res.json();
      if (res.status === 422) {
        showErrors(out.errors);
        if (out.errors.date && state.date) loadSlots();
        errBox.textContent = 'A few details need fixing above.';
        return;
      }
      if (!res.ok) { errBox.textContent = out.error || 'Something went wrong. Please call or text us.'; return; }
      form.hidden = true;
      const done = $('[data-done]');
      $('[data-done-ref]').textContent = out.ref;
      $('[data-done-when]').textContent = `${prettyDate(out.date)} at ${prettyTime(out.time)}`;
      done.hidden = false;
      $('.book-head').hidden = true;
      done.focus();
      window.scrollTo({ top: 0 });
    } catch {
      errBox.textContent = 'You seem to be offline. Please try again.';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Request booking';
    }
  });

  render();
  loadDays();
})();
