// Public site behavior: mobile menu, nav border, vehicle-size pricing, before/after sliders, reveals.
(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const fmt = (n) => '$' + (Number.isInteger(n) ? n.toLocaleString('en-US')
    : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

  // Mobile menu
  const toggle = $('.nav-toggle');
  const menu = $('#mobile-menu');
  if (toggle && menu) {
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      toggle.innerHTML = open ? '<i class="ph ph-list"></i>' : '<i class="ph ph-x"></i>';
      menu.hidden = open;
    });
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) toggle.click(); });
  }

  // Nav gets a hairline once the page is scrolled (observer, not a scroll listener).
  const nav = $('[data-nav]');
  const sentinel = document.createElement('div');
  sentinel.style.cssText = 'position:absolute;top:0;height:1px;width:1px';
  document.body.prepend(sentinel);
  if (nav && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => nav.classList.toggle('is-scrolled', !e.isIntersecting)).observe(sentinel);
  }

  // Vehicle size: every [data-prices] span re-renders; all toggles stay in sync.
  let size = 'sedan';
  const setSize = (next) => {
    size = next;
    $$('[data-size-toggle] input').forEach((i) => { i.checked = i.value === size; });
    $$('[data-prices]').forEach((el) => {
      const prices = JSON.parse(el.dataset.prices);
      if (prices[size] !== undefined) el.textContent = fmt(prices[size]);
    });
    $$('a[href^="/book"], a[href^="book.html"]').forEach((a) => {
      const [path, query = ''] = a.getAttribute('href').split('?');
      const params = new URLSearchParams(query);
      params.set('size', size);
      a.setAttribute('href', `${path}?${params}`);
    });
  };
  $$('[data-size-toggle]').forEach((g) => g.addEventListener('change', (e) => setSize(e.target.value)));

  // Before / after sliders: a transparent range input drives the --pos custom property.
  $$('[data-ba]').forEach((ba) => {
    const input = $('input[type="range"]', ba);
    const set = () => ba.style.setProperty('--pos', input.value + '%');
    input.addEventListener('input', set);
    set();
  });

  // Reveal on scroll
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const siblings = $$('.reveal', e.target.parentElement);
        e.target.style.transitionDelay = Math.min(siblings.indexOf(e.target), 5) * 60 + 'ms';
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }
})();
