// Admin: schedule, site content (text, images, FAQ, reviews) and account.
(function (AV) {
  const { $, $$, esc, DAY_NAMES, fmtDate, fmtTime, api, toast, clone, setDirty, saveButton } = AV;

  // ---------- Schedule ----------
  AV.views.schedule = {
    title: 'Schedule',
    render(root) {
      const sch = clone(AV.state.data.schedule);
      saveButton(async () => { await api('/schedule', { method: 'PUT', body: sch }); await AV.refresh(); });
      const draw = () => {
        root.innerHTML = `
          <section class="panel pad">
            <h2>Days you work</h2>
            <div class="day-picks">${DAY_NAMES.map((d, i) => `<label class="day"><input type="checkbox" value="${i}" data-day ${sch.days.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
          </section>
          <section class="panel pad">
            <h2>Start times</h2>
            <p class="sub">Customers pick one of these. Space them by how long a typical job takes.</p>
            <div class="tags">${sch.startTimes.map((t) => `<span class="tag">${fmtTime(t)}<button type="button" data-del-time="${t}" aria-label="Remove ${fmtTime(t)}"><i class="ph ph-x"></i></button></span>`).join('')}</div>
            <div class="inline-add"><input type="time" data-new-time aria-label="New start time"><button class="b" type="button" data-add-time><i class="ph ph-plus"></i>Add time</button></div>
          </section>
          <section class="panel pad">
            <h2>Booking rules</h2>
            <div class="grid-3">
              <label class="f"><span>Cars per time slot</span><input type="number" min="1" max="20" data-rule="capacity" value="${sch.capacity}"><small>Raise this when you add a second detailer.</small></label>
              <label class="f"><span>Minimum notice (hours)</span><input type="number" min="0" max="168" data-rule="leadHours" value="${sch.leadHours}"></label>
              <label class="f"><span>Book up to (days ahead)</span><input type="number" min="1" max="180" data-rule="windowDays" value="${sch.windowDays}"></label>
            </div>
          </section>
          <section class="panel pad">
            <h2>Days off</h2>
            <p class="sub">Holidays, vacations or rain days. Nobody can book these dates.</p>
            <div class="tags">${sch.blockedDates.length ? sch.blockedDates.map((d) => `<span class="tag">${fmtDate(d, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}<button type="button" data-del-date="${d}" aria-label="Unblock"><i class="ph ph-x"></i></button></span>`).join('') : '<span class="muted">No days blocked.</span>'}</div>
            <div class="inline-add"><input type="date" data-new-date aria-label="Date to block"><button class="b" type="button" data-add-date><i class="ph ph-plus"></i>Block date</button></div>
          </section>`;
      };
      draw();
      root.addEventListener('change', (e) => {
        if (e.target.matches('[data-day]')) {
          sch.days = $$('[data-day]:checked', root).map((c) => Number(c.value));
          setDirty(true);
        }
      });
      root.addEventListener('input', (e) => {
        if (e.target.dataset.rule) { sch[e.target.dataset.rule] = Number(e.target.value); setDirty(true); }
      });
      root.addEventListener('click', (e) => {
        const t = e.target.closest('button');
        if (!t) return;
        if (t.dataset.delTime) sch.startTimes = sch.startTimes.filter((x) => x !== t.dataset.delTime);
        else if (t.dataset.delDate) sch.blockedDates = sch.blockedDates.filter((x) => x !== t.dataset.delDate);
        else if (t.matches('[data-add-time]')) {
          const v = $('[data-new-time]', root).value;
          if (!v) return toast('Pick a time first.', 'error');
          if (!sch.startTimes.includes(v)) sch.startTimes = [...sch.startTimes, v].sort();
        } else if (t.matches('[data-add-date]')) {
          const v = $('[data-new-date]', root).value;
          if (!v) return toast('Pick a date first.', 'error');
          if (!sch.blockedDates.includes(v)) sch.blockedDates = [...sch.blockedDates, v].sort();
        } else return;
        setDirty(true); draw();
      });
    }
  };

  // ---------- Site content ----------
  AV.views.content = {
    title: 'Site content',
    render(root) {
      const d = AV.state.data;
      const s = clone(d.settings);
      const faqs = clone(d.faqs);
      const reviews = clone(d.reviews);
      let images = [];

      saveButton(async () => {
        if (pairs.some((p) => !p.before || !p.after)) throw new Error('Each before and after pair needs both photos picked.');
        await api('/settings', { method: 'PUT', body: { ...s, highlights: s.highlights.filter((h) => h.trim()) } });
        await api('/faqs', { method: 'PUT', body: faqs });
        await api('/reviews', { method: 'PUT', body: reviews });
        await AV.refresh();
      });

      const field = (k, label, opts = {}) => opts.area
        ? `<label class="f ${opts.cls || ''}"><span>${label}</span><textarea data-s="${k}" rows="${opts.rows || 2}" maxlength="${opts.max || 300}">${esc(s[k])}</textarea>${opts.help ? `<small>${opts.help}</small>` : ''}</label>`
        : `<label class="f ${opts.cls || ''}"><span>${label}</span><input data-s="${k}" value="${esc(s[k])}" maxlength="${opts.max || 120}">${opts.help ? `<small>${opts.help}</small>` : ''}</label>`;

      // target is "ctaImage" or "pair:<index>:before|after"
      const imagePicker = (target, current, label) => `
        <div class="f img-field"><span>${label}</span>
          <div class="img-current">${current ? `<img src="${esc(current)}" alt="">` : '<div class="img-empty">Pick a photo below</div>'}</div>
          <div class="img-lib">${images.map((src) => `<button type="button" class="${src === current ? 'on' : ''}" data-pick="${target}" data-src="${esc(src)}" aria-label="Use ${esc(src)}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join('')}</div>
        </div>`;
      const pairs = s.beforeAfter || (s.beforeAfter = []);

      const draw = () => {
        root.innerHTML = `
          <section class="panel pad">
            <h2>Business details</h2>
            <div class="grid-2">
              ${field('businessName', 'Business name', { max: 80 })}
              ${field('tagline', 'Tagline')}
              ${field('phone', 'Phone', { max: 30 })}
              ${field('email', 'Email')}
              ${field('instagram', 'Instagram handle', { max: 60, help: 'Without the @' })}
              ${field('serviceArea', 'Service area')}
              ${field('hours', 'Hours', { cls: 'span-2' })}
            </div>
          </section>
          <section class="panel pad">
            <h2>Home page</h2>
            <div class="stack">
              ${field('announcement', 'Announcement bar', { max: 200, help: 'Shows in a strip above the menu. Leave empty to hide it.' })}
              ${field('heroHeadline', 'Main headline', { max: 120 })}
              ${field('heroSub', 'Text under the headline', { area: true, max: 300, help: 'Keep it to one or two sentences.' })}
              <label class="f"><span>Quick facts under the hero (one per line, up to 6)</span><textarea data-s="highlights" rows="4">${esc(s.highlights.join('\n'))}</textarea></label>
              ${field('paymentNote', 'How payment works', { area: true, max: 300 })}
            </div>
          </section>
          <section class="panel pad">
            <header class="panel-head"><h2>Before and after photos</h2>
              <div class="head-actions">
                <label class="b"><i class="ph ph-upload-simple"></i>Upload photo<input type="file" accept="image/png,image/jpeg,image/webp" data-upload hidden></label>
                <button class="b" type="button" data-add-pair><i class="ph ph-plus"></i>Add pair</button>
              </div></header>
            <p class="sub">The first pair is the slider at the top of the home page; the rest show under "Before and after". Shoot both photos from the same spot and angle. Landscape photos look best.</p>
            <div class="stack">${pairs.map((p, i) => `
              <div class="qa" data-pair="${i}">
                <div class="grid-2">${imagePicker(`pair:${i}:before`, p.before, 'Before')}${imagePicker(`pair:${i}:after`, p.after, 'After')}</div>
                <label class="f"><span>Caption</span><input data-p="caption" value="${esc(p.caption)}" maxlength="100" placeholder="Interior detail, Honda Odyssey"></label>
                <button class="icon-btn danger" type="button" data-del-pair aria-label="Remove pair"><i class="ph ph-trash"></i></button>
              </div>`).join('') || '<p class="muted">No pairs yet. Upload two photos, then add a pair.</p>'}</div>
          </section>
          <section class="panel pad">
            <h2>Van photo</h2>
            <p class="sub">Shown in the "We come to you" section at the bottom of the home page.</p>
            <div class="grid-2">${imagePicker('ctaImage', s.ctaImage, 'Photo')}</div>
          </section>
          <section class="panel pad">
            <header class="panel-head"><h2>FAQ</h2><button class="b" type="button" data-add-faq><i class="ph ph-plus"></i>Add question</button></header>
            <div class="stack">${faqs.map((f, i) => `
              <div class="qa" data-faq="${i}">
                <label class="f"><span>Question</span><input data-f="q" value="${esc(f.q)}" maxlength="200"></label>
                <label class="f"><span>Answer</span><textarea data-f="a" rows="2" maxlength="1200">${esc(f.a)}</textarea></label>
                <button class="icon-btn danger" type="button" data-del-faq aria-label="Remove question"><i class="ph ph-trash"></i></button>
              </div>`).join('')}</div>
          </section>
          <section class="panel pad">
            <header class="panel-head"><h2>Reviews</h2><button class="b" type="button" data-add-review><i class="ph ph-plus"></i>Add review</button></header>
            <p class="sub">Paste real reviews from Google, Yelp or Instagram. The section stays hidden until you add one.</p>
            <div class="stack">${reviews.map((r, i) => `
              <div class="qa" data-review="${i}">
                <div class="grid-2">
                  <label class="f"><span>Customer name</span><input data-r="name" value="${esc(r.name)}" maxlength="60"></label>
                  <label class="f"><span>Detail</span><input data-r="detail" value="${esc(r.detail)}" maxlength="80" placeholder="Full Detail, Tesla Model Y"></label>
                </div>
                <label class="f"><span>Review</span><textarea data-r="text" rows="2" maxlength="400">${esc(r.text)}</textarea></label>
                <button class="icon-btn danger" type="button" data-del-review aria-label="Remove review"><i class="ph ph-trash"></i></button>
              </div>`).join('')}</div>
          </section>`;
      };

      api('/images').then((out) => { images = out.images; draw(); }).catch(() => draw());
      draw();

      root.addEventListener('input', (e) => {
        const t = e.target;
        if (t.dataset.s) s[t.dataset.s] = t.dataset.s === 'highlights' ? t.value.split('\n').slice(0, 6) : t.value;
        else if (t.dataset.f) faqs[Number(t.closest('[data-faq]').dataset.faq)][t.dataset.f] = t.value;
        else if (t.dataset.r) reviews[Number(t.closest('[data-review]').dataset.review)][t.dataset.r] = t.value;
        else if (t.dataset.p) pairs[Number(t.closest('[data-pair]').dataset.pair)][t.dataset.p] = t.value;
        else return;
        setDirty(true);
      });
      root.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.pick) {
          const [kind, i, side] = b.dataset.pick.split(':');
          if (kind === 'pair') pairs[Number(i)][side] = b.dataset.src;
          else s[kind] = b.dataset.src;
        }
        else if (b.matches('[data-add-pair]')) pairs.push({ before: '', after: '', caption: '' });
        else if (b.matches('[data-del-pair]')) pairs.splice(Number(b.closest('[data-pair]').dataset.pair), 1);
        else if (b.matches('[data-add-faq]')) faqs.push({ q: '', a: '' });
        else if (b.matches('[data-del-faq]')) faqs.splice(Number(b.closest('[data-faq]').dataset.faq), 1);
        else if (b.matches('[data-add-review]')) reviews.push({ name: '', detail: '', text: '' });
        else if (b.matches('[data-del-review]')) reviews.splice(Number(b.closest('[data-review]').dataset.review), 1);
        else return;
        setDirty(true); draw();
      });
      root.addEventListener('change', async (e) => {
        if (!e.target.matches('[data-upload]')) return;
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 6 * 1024 * 1024) return toast('That photo is over 6 MB. Try a smaller one.', 'error');
        const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
        try {
          const out = await api('/upload', { method: 'POST', body: { data } });
          images.unshift(out.url);
          draw();
          toast('Photo uploaded. Pick where it goes, then save.');
        } catch (err) { toast(err.message, 'error'); }
      });
    }
  };

  // ---------- Account ----------
  AV.views.account = {
    title: 'Account',
    render(root) {
      $('[data-actions]').innerHTML = '';
      root.innerHTML = `
        <section class="panel pad narrow">
          <h2>Sign-in details</h2>
          <p class="sub">Changing the password signs you out everywhere else.</p>
          <form class="stack" data-pw>
            <label class="f"><span>Username</span><input name="username" value="${esc(AV.state.data.username)}" autocomplete="username" maxlength="40"></label>
            <label class="f"><span>Current password</span><input name="current" type="password" autocomplete="current-password" required></label>
            <label class="f"><span>New password</span><input name="next" type="password" autocomplete="new-password" minlength="10" required><small>At least 10 characters.</small></label>
            <div><button class="b b-primary" type="submit">Update sign-in</button></div>
          </form>
        </section>`;
      $('[data-pw]', root).addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = e.target;
        try {
          await api('/password', { method: 'POST', body: { username: f.username.value, current: f.current.value, next: f.next.value } });
          toast('Updated. Sign in again with your new password.');
          setTimeout(() => location.assign('/admin/login'), 1400);
        } catch (err) { toast(err.message, 'error'); }
      });
    }
  };
})(window.AV);
