// Admin router: hash-based views, each rendered into a fresh container so listeners never pile up.
(function (AV) {
  const { $, $$, api, toast } = AV;
  let current = null;

  function mount(name) {
    const view = AV.views[name] || AV.views.overview;
    current = AV.views[name] ? name : 'overview';
    $('[data-title]').textContent = view.title;
    document.title = `${view.title} | Admin`;
    $('[data-actions]').innerHTML = '';
    $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === current));
    const host = $('[data-view]');
    const root = document.createElement('div');
    root.className = 'view-inner';
    host.replaceChildren(root);
    AV.setDirty(false);
    view.render(root);
    document.body.classList.remove('menu-open');
  }

  AV.rerender = () => { if (current && !AV.isDirty()) mount(current); };

  window.addEventListener('hashchange', (e) => {
    if (AV.isDirty() && !confirm('You have unsaved changes. Leave without saving?')) {
      history.replaceState(null, '', new URL(e.oldURL).hash);
      return;
    }
    mount(location.hash.slice(1));
  });

  $('[data-logout]').addEventListener('click', async () => {
    try { await api('/logout', { method: 'POST' }); } catch (_) { /* signed out anyway */ }
    location.assign('/admin/login');
  });
  $('[data-menu]').addEventListener('click', () => document.body.classList.toggle('menu-open'));

  AV.refresh()
    .then(() => mount(location.hash.slice(1) || 'overview'))
    .catch((err) => toast(err.message, 'error'));
})(window.AV);
