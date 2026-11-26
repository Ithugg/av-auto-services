// Admin: services & prices, membership plans.
(function (AV) {
  const { $, $$, esc, SIZES, api, clone, setDirty, saveButton } = AV;

  // Two-way binding helper: inputs carry data-k="path.to.field" relative to an item.
  function setPath(obj, path, value) {
    const keys = path.split('.');
    let o = obj;
    while (keys.length > 1) o = o[keys.shift()];
    o[keys[0]] = value;
  }
  function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }

  function bindItems(root, items, onChange) {
    root.addEventListener('input', (e) => {
      const card = e.target.closest('[data-i]');
      const k = e.target.dataset.k;
      if (!card || !k) return;
      const item = items[Number(card.dataset.i)];
      let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (e.target.dataset.type === 'num') v = v === '' ? 0 : Number(v);
      if (e.target.dataset.type === 'lines') v = v.split('\n');
      setPath(item, k, v);
      setDirty(true);
      if (onChange) onChange(item, k, card);
    });
    root.addEventListener('change', (e) => { if (e.target.type === 'checkbox') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
  }

  const input = (item, k, label, attrs = '') =>
    `<label class="f"><span>${label}</span><input data-k="${k}" value="${esc(getPath(item, k))}" ${attrs}></label>`;
  const num = (item, k, label) =>
    `<label class="f f-money"><span>${label}</span><div class="money-in"><i>$</i><input data-k="${k}" data-type="num" type="number" min="0" step="0.01" value="${getPath(item, k)}"></div></label>`;
  const check = (item, k, label) =>
    `<label class="switch"><input type="checkbox" data-k="${k}" ${getPath(item, k) ? 'checked' : ''}><span></span>${label}</label>`;
  const area = (item, k, label, rows = 2, lines = false) =>
    `<label class="f"><span>${label}</span><textarea data-k="${k}" rows="${rows}" ${lines ? 'data-type="lines"' : ''}>${esc(lines ? (getPath(item, k) || []).join('\n') : getPath(item, k))}</textarea></label>`;

  function moveControls(i, len) {
    return `<div class="card-tools">
      <button class="icon-btn" type="button" data-move="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up"><i class="ph ph-arrow-up"></i></button>
      <button class="icon-btn" type="button" data-move="1" ${i === len - 1 ? 'disabled' : ''} aria-label="Move down"><i class="ph ph-arrow-down"></i></button>
      <button class="icon-btn danger" type="button" data-remove aria-label="Remove"><i class="ph ph-trash"></i></button>
    </div>`;
  }

  function listControls(root, items, rerender, label) {
    root.addEventListener('click', (e) => {
      const card = e.target.closest('[data-i]');
      if (!card) return;
      const i = Number(card.dataset.i);
      const move = e.target.closest('[data-move]');
      if (move) {
        const j = i + Number(move.dataset.move);
        [items[i], items[j]] = [items[j], items[i]];
        setDirty(true); rerender();
      }
      if (e.target.closest('[data-remove]')) {
        if (!confirm(`Remove "${items[i].name || label}"? It disappears from the site after you save.`)) return;
        items.splice(i, 1);
        setDirty(true); rerender();
      }
    });
  }

  // ---------- Services ----------
  AV.views.services = {
    title: 'Services & prices',
    render(root) {
      const items = clone(AV.state.data.services);
      saveButton(async () => {
        await api('/services', { method: 'PUT', body: items });
        await AV.refresh();
      });

      const card = (s, i, len) => `
        <article class="edit-card ${s.active ? '' : 'is-off'}" data-i="${i}">
          <header class="edit-head">
            <div class="edit-title"><strong data-name>${esc(s.name) || 'New service'}</strong>
              <span class="sub">${s.kind === 'addon' ? 'Add-on' : 'Package'}${s.featured ? ' &middot; Featured' : ''}${s.active ? '' : ' &middot; Hidden'}</span></div>
            ${moveControls(i, len)}
          </header>
          <div class="grid-2">
            ${input(s, 'name', 'Name', 'maxlength="80"')}
            ${input(s, 'duration', 'Time on site', 'maxlength="40" placeholder="2 hrs"')}
          </div>
          ${area(s, 'description', 'Short description', 2)}
          ${s.kind === 'package' ? area(s, 'includes', 'What is included (one per line, shows as a checklist)', 4, true) : ''}
          <div class="price-grid">
            <span></span>${SIZES.map(([, l]) => `<span class="pg-head">${l}</span>`).join('')}
            <span class="pg-label">Standard</span>${SIZES.map(([k]) => num(s, `standard.${k}`, '')).join('')}
            <span class="pg-label member">Member</span>${SIZES.map(([k]) => num(s, `member.${k}`, '')).join('')}
          </div>
          <div class="switches">
            ${check(s, 'active', 'Show on site')}
            ${s.kind === 'package' ? check(s, 'featured', 'Mark as "Our pick"') : ''}
          </div>
        </article>`;

      const draw = () => {
        const groups = [['package', 'Packages', 'The main services customers pick one of.'], ['addon', 'Add-ons', 'Extras that can be added to any package.']];
        root.innerHTML = `<p class="hint">Prices update on the live site as soon as you save. Member prices are what members (and people joining) pay.</p>` +
          groups.map(([kind, title, hint]) => `
          <section class="group">
            <header class="group-head"><div><h2>${title}</h2><p class="sub">${hint}</p></div>
              <button class="b" type="button" data-add="${kind}"><i class="ph ph-plus"></i>Add ${kind === 'addon' ? 'add-on' : 'package'}</button></header>
            <div class="cards">${items.map((s, i) => (s.kind === kind ? card(s, i, items.length) : '')).join('')}</div>
          </section>`).join('');
      };
      draw();

      root.addEventListener('click', (e) => {
        const add = e.target.closest('[data-add]');
        if (!add) return;
        const zero = { sedan: 0, suv: 0, xl: 0 };
        items.push({ id: '', kind: add.dataset.add, active: true, featured: false, name: '', description: '', duration: '', includes: [], standard: { ...zero }, member: { ...zero } });
        setDirty(true); draw();
        const cards = $$('[data-i]', root);
        const last = cards.find((c) => Number(c.dataset.i) === items.length - 1);
        if (last) { last.scrollIntoView({ behavior: 'smooth', block: 'center' }); $('input', last).focus(); }
      });
      bindItems(root, items, (item, k, cardEl) => {
        if (k === 'name') $('[data-name]', cardEl).textContent = item.name || 'New service';
        if (k === 'featured' && item.featured) {
          items.forEach((x) => { if (x !== item) x.featured = false; });
          draw();
        }
        if (k === 'active') cardEl.classList.toggle('is-off', !item.active);
      });
      listControls(root, items, draw, 'this service');
    }
  };

  // ---------- Plans ----------
  AV.views.plans = {
    title: 'Membership plans',
    render(root) {
      const items = clone(AV.state.data.plans);
      const packages = AV.state.data.services.filter((s) => s.kind === 'package');
      saveButton(async () => {
        await api('/plans', { method: 'PUT', body: items.map((p) => ({ ...p, perks: p.perks.filter((x) => x.trim()) })) });
        await AV.refresh();
      });

      const draw = () => {
        root.innerHTML = `
          <p class="hint">Plans show on the home page in this order. Leave "Regular price" at 0 unless you are running an intro rate.</p>
          <div class="cards">${items.map((p, i) => `
          <article class="edit-card ${p.active ? '' : 'is-off'}" data-i="${i}">
            <header class="edit-head">
              <div class="edit-title"><strong data-name>${esc(p.name) || 'New plan'}</strong><span class="sub">${p.featured ? 'Highlighted' : 'Plan'}${p.active ? '' : ' &middot; Hidden'}</span></div>
              ${moveControls(i, items.length)}
            </header>
            <div class="grid-2">
              ${input(p, 'name', 'Plan name', 'maxlength="60"')}
              <label class="f"><span>Included wash</span><select data-k="includes">
                <option value="">None</option>
                ${packages.map((s) => `<option value="${esc(s.id)}" ${s.id === p.includes ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
              </select></label>
            </div>
            ${input(p, 'blurb', 'One-line description', 'maxlength="200"')}
            <div class="price-grid">
              <span></span>${SIZES.map(([, l]) => `<span class="pg-head">${l}</span>`).join('')}
              <span class="pg-label member">Monthly</span>${SIZES.map(([k]) => num(p, `price.${k}`, '')).join('')}
              <span class="pg-label">Regular price</span>${SIZES.map(([k]) => num(p, `regularPrice.${k}`, '')).join('')}
            </div>
            <div class="grid-2">
              ${area(p, 'perks', 'What is included (one per line)', 5, true)}
              <label class="f"><span>Washes per month</span><input data-k="washesPerMonth" data-type="num" type="number" min="0" max="8" value="${p.washesPerMonth}"></label>
            </div>
            <div class="switches">${check(p, 'active', 'Show on site')}${check(p, 'featured', 'Highlight this plan')}</div>
          </article>`).join('')}</div>
          <button class="b add-wide" type="button" data-add-plan><i class="ph ph-plus"></i>Add plan</button>`;
      };
      draw();
      root.addEventListener('click', (e) => {
        if (!e.target.closest('[data-add-plan]')) return;
        const zero = { sedan: 0, suv: 0, xl: 0 };
        items.push({ id: '', active: true, featured: false, name: '', price: { ...zero }, regularPrice: { ...zero }, includes: '', washesPerMonth: 1, blurb: '', perks: [] });
        setDirty(true); draw();
      });
      root.addEventListener('change', (e) => {
        if (e.target.tagName !== 'SELECT') return;
        const card = e.target.closest('[data-i]');
        items[Number(card.dataset.i)].includes = e.target.value;
        setDirty(true);
      });
      bindItems(root, items, (item, k, cardEl) => {
        if (k === 'name') $('[data-name]', cardEl).textContent = item.name || 'New plan';
        if (k === 'active') cardEl.classList.toggle('is-off', !item.active);
      });
      listControls(root, items, draw, 'this plan');
    }
  };
})(window.AV);
