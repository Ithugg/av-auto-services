// Admin core: API client, shared state, formatting, toast, drawer and view registry.
window.AV = (function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => {
    const v = Number(n) || 0;
    return '$' + v.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
  };
  const SIZES = [['sedan', 'Sedan'], ['suv', 'SUV'], ['xl', '3-Row']];
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const parseDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const fmtDate = (iso, opts = { weekday: 'short', month: 'short', day: 'numeric' }) => parseDate(iso).toLocaleDateString('en-US', opts);
  const fmtTime = (t) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const todayIso = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const ago = (iso) => {
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 60) return `${Math.max(mins, 1)} min ago`;
    if (mins < 1440) return `${Math.round(mins / 60)} hr ago`;
    return `${Math.round(mins / 1440)} days ago`;
  };
  const sizeLabel = (id) => (SIZES.find((s) => s[0] === id) || [, id])[1];
  const clone = (o) => JSON.parse(JSON.stringify(o));

  async function api(path, { method = 'GET', body } = {}) {
    const res = await fetch('/api/admin' + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (res.status === 401) { location.assign('/admin/login'); throw new Error('Signed out'); }
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || 'Something went wrong.');
    return out;
  }

  let toastTimer;
  function toast(msg, kind = 'ok') {
    const el = $('[data-toast]');
    el.innerHTML = `<i class="ph ${kind === 'ok' ? 'ph-check-circle' : 'ph-warning-circle'}"></i>${esc(msg)}`;
    el.className = `toast show ${kind}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = 'toast'; }, kind === 'ok' ? 2600 : 5000);
  }

  // Drawer (side panel) for booking/member details.
  let lastFocus = null;
  function openDrawer(title, html, onMount) {
    const wrap = $('[data-drawer]');
    lastFocus = document.activeElement;
    $('[data-drawer-title]').textContent = title;
    $('[data-drawer-body]').innerHTML = html;
    wrap.hidden = false;
    requestAnimationFrame(() => wrap.classList.add('open'));
    if (onMount) onMount($('[data-drawer-body]'));
    $('.drawer [data-close]').focus();
  }
  function closeDrawer() {
    const wrap = $('[data-drawer]');
    wrap.classList.remove('open');
    setTimeout(() => { wrap.hidden = true; }, 220);
    if (lastFocus) lastFocus.focus();
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeDrawer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('[data-drawer]').hidden) closeDrawer(); });

  // Unsaved-changes guard for editor views.
  let dirty = false;
  const setDirty = (v) => {
    dirty = v;
    const btn = $('[data-save]');
    if (btn) { btn.disabled = !v; btn.textContent = v ? 'Save changes' : 'Saved'; }
  };
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  function saveButton(onSave) {
    const actions = $('[data-actions]');
    actions.innerHTML = '<button class="b b-primary" type="button" data-save disabled>Saved</button>';
    $('[data-save]', actions).addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true; btn.textContent = 'Saving...';
      try {
        await onSave();
        setDirty(false);
        toast('Changes saved. The live site is updated.');
      } catch (err) {
        btn.disabled = false; btn.textContent = 'Save changes';
        toast(err.message, 'error');
      }
    });
  }

  const views = {};
  const state = { data: null };

  async function refresh() {
    state.data = await api('/state');
    const pending = state.data.bookings.filter((b) => b.status === 'pending').length;
    const newMembers = state.data.members.filter((m) => m.status === 'pending').length;
    $('[data-count="bookings"]').textContent = pending || '';
    $('[data-count="members"]').textContent = newMembers || '';
    return state.data;
  }

  const statusPill = (status) => `<span class="pill pill-${esc(status)}">${esc(status[0].toUpperCase() + status.slice(1))}</span>`;

  return {
    $, $$, esc, money, SIZES, DAY_NAMES, fmtDate, fmtTime, parseDate, todayIso, ago, sizeLabel, clone,
    api, toast, openDrawer, closeDrawer, setDirty, isDirty: () => dirty, saveButton, views, state, refresh, statusPill
  };
})();
