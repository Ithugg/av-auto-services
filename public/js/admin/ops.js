// Admin: overview, bookings and members.
(function (AV) {
  const { $, $$, esc, money, fmtDate, fmtTime, todayIso, ago, sizeLabel, api, toast, openDrawer, closeDrawer, statusPill } = AV;
  const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];
  const MEMBER_STATUSES = ['pending', 'active', 'paused', 'cancelled'];

  const svcName = (id) => (AV.state.data.services.find((s) => s.id === id) || { name: id }).name;
  const planName = (id) => (AV.state.data.plans.find((p) => p.id === id) || { name: id || 'None' }).name;
  const byWhen = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
  const digits = (p) => String(p || '').replace(/\D/g, '');
  const membershipLabel = (b) => ({ member: 'Existing member', join: `Joining ${planName(b.planId)}`, none: 'Standard rate' }[b.membership] || '');

  function empty(icon, title, text) {
    return `<div class="empty"><i class="ph ${icon}"></i><h3>${title}</h3><p>${text}</p></div>`;
  }

  function bookingRow(b) {
    return `<tr data-booking="${esc(b.id)}" tabindex="0">
      <td><strong>${esc(fmtDate(b.date))}</strong><span class="sub">${esc(fmtTime(b.time))}</span></td>
      <td><strong>${esc(b.name)}</strong><span class="sub">${esc(b.phone)}</span></td>
      <td>${esc(svcName(b.serviceId))}${b.addonIds.length ? `<span class="sub">+ ${b.addonIds.length} add-on${b.addonIds.length > 1 ? 's' : ''}</span>` : ''}</td>
      <td>${esc(b.vehicle)}<span class="sub">${esc(sizeLabel(b.size))}</span></td>
      <td class="num">${money(b.total)}<span class="sub">${b.tier === 'member' ? 'Member' : 'Standard'}</span></td>
      <td>${statusPill(b.status)}</td>
    </tr>`;
  }

  function table(rows) {
    return `<div class="table-wrap"><table class="t">
      <thead><tr><th>When</th><th>Customer</th><th>Service</th><th>Vehicle</th><th class="num">Total</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
  }

  // ---------- Overview ----------
  AV.views.overview = {
    title: 'Overview',
    render(root) {
      const d = AV.state.data;
      const today = todayIso();
      const upcoming = d.bookings.filter((b) => b.date >= today && ['pending', 'confirmed'].includes(b.status)).sort(byWhen);
      const pending = d.bookings.filter((b) => b.status === 'pending').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const weekEnd = new Date(); weekEnd.setDate(weekEnd.getDate() + 7);
      const weekIso = weekEnd.toISOString().slice(0, 10);
      const thisWeek = upcoming.filter((b) => b.date <= weekIso);
      const month = today.slice(0, 7);
      const completedMonth = d.bookings.filter((b) => b.status === 'completed' && b.date.startsWith(month));
      const activeMembers = d.members.filter((m) => m.status === 'active');
      const mrr = activeMembers.reduce((t, m) => {
        const p = d.plans.find((x) => x.id === m.planId);
        return t + (p ? p.price[m.size] || 0 : 0);
      }, 0);

      root.innerHTML = `
        <div class="kpis">
          <div class="kpi"><span>Waiting for a reply</span><strong>${pending.length}</strong><small>${pending.length ? 'Text them to confirm' : 'All caught up'}</small></div>
          <div class="kpi"><span>Jobs in the next 7 days</span><strong>${thisWeek.length}</strong><small>${money(thisWeek.reduce((t, b) => t + b.total, 0))} booked</small></div>
          <div class="kpi"><span>Completed this month</span><strong>${money(completedMonth.reduce((t, b) => t + b.total, 0))}</strong><small>${completedMonth.length} job${completedMonth.length === 1 ? '' : 's'}</small></div>
          <div class="kpi"><span>Active members</span><strong>${activeMembers.length}</strong><small>${money(Math.round(mrr * 100) / 100)} per month</small></div>
        </div>
        <section class="panel">
          <header class="panel-head"><h2>Needs a reply</h2>${pending.length ? `<a class="link" href="#bookings">All bookings</a>` : ''}</header>
          ${pending.length ? `<ul class="feed">${pending.slice(0, 6).map((b) => `
            <li data-booking="${esc(b.id)}" tabindex="0">
              <div><strong>${esc(b.name)}</strong> requested ${esc(svcName(b.serviceId))}
                <span class="sub">${esc(fmtDate(b.date))} at ${esc(fmtTime(b.time))} &middot; ${esc(b.zip)} &middot; ${ago(b.createdAt)}</span></div>
              <div class="feed-actions">
                <a class="b b-sm" href="sms:+1${digits(b.phone).slice(-10)}"><i class="ph ph-chat-text"></i>Text</a>
                <button class="b b-sm b-primary" type="button" data-quick-confirm="${esc(b.id)}">Confirm</button>
              </div>
            </li>`).join('')}</ul>` : empty('ph-check-circle', 'Nothing waiting', 'New booking requests show up here.')}
        </section>
        <section class="panel">
          <header class="panel-head"><h2>Coming up</h2></header>
          ${upcoming.length ? table(upcoming.slice(0, 8).map(bookingRow).join('')) : empty('ph-calendar-blank', 'No upcoming jobs', 'Share your booking link: it is the "Book a detail" button on the site.')}
        </section>`;
    }
  };

  // ---------- Bookings ----------
  let filter = 'upcoming';
  let query = '';
  AV.views.bookings = {
    title: 'Bookings',
    render(root) {
      const d = AV.state.data;
      const today = todayIso();
      const filters = { upcoming: 'Upcoming', pending: 'Pending', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', all: 'All' };
      let list = d.bookings.slice();
      if (filter === 'upcoming') list = list.filter((b) => b.date >= today && b.status !== 'cancelled' && b.status !== 'completed').sort(byWhen);
      else if (filter !== 'all') list = list.filter((b) => b.status === filter).sort(byWhen);
      else list.sort((a, b) => byWhen(b, a));
      if (query) {
        const q = query.toLowerCase();
        list = list.filter((b) => [b.name, b.phone, b.email, b.ref, b.vehicle, b.address, b.zip].join(' ').toLowerCase().includes(q));
      }
      root.innerHTML = `
        <div class="filters">
          <div class="chips">${Object.entries(filters).map(([k, v]) => `<button type="button" class="chip ${k === filter ? 'on' : ''}" data-filter="${k}">${v}</button>`).join('')}</div>
          <label class="search"><i class="ph ph-magnifying-glass"></i><input type="search" placeholder="Search name, phone, ref, ZIP" value="${esc(query)}" data-search aria-label="Search bookings"></label>
        </div>
        <section class="panel flush">
          ${list.length ? table(list.map(bookingRow).join('')) : empty('ph-calendar-blank', 'No bookings here', query ? 'Try a different search.' : 'Bookings made on the site appear here.')}
        </section>`;
      $$('[data-filter]', root).forEach((b) => b.addEventListener('click', () => { filter = b.dataset.filter; this.render(root); }));
      const search = $('[data-search]', root);
      search.addEventListener('input', () => {
        query = search.value;
        const pos = search.selectionStart;
        this.render(root);
        const again = $('[data-search]', root); again.focus(); again.setSelectionRange(pos, pos);
      });
    }
  };

  async function patchBooking(id, body, msg) {
    const out = await api('/bookings/' + id, { method: 'PATCH', body });
    await AV.refresh();
    AV.rerender();
    toast(msg);
    return out.booking;
  }

  function openBooking(id) {
    const b = AV.state.data.bookings.find((x) => x.id === id);
    if (!b) return;
    const tel = digits(b.phone).slice(-10);
    const maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${b.address} ${b.zip}`);
    openDrawer(`${b.name}`, `
      <p class="drawer-meta">${statusPill(b.status)} <span>${esc(b.ref)} &middot; requested ${ago(b.createdAt)}</span></p>
      <div class="quick">
        <a class="b" href="tel:+1${tel}"><i class="ph ph-phone"></i>Call</a>
        <a class="b" href="sms:+1${tel}"><i class="ph ph-chat-text"></i>Text</a>
        <a class="b" href="mailto:${esc(b.email)}"><i class="ph ph-envelope-simple"></i>Email</a>
        <a class="b" href="${maps}" target="_blank" rel="noopener"><i class="ph ph-map-pin"></i>Map</a>
      </div>
      <dl class="facts">
        <div><dt>When</dt><dd>${esc(fmtDate(b.date, { weekday: 'long', month: 'long', day: 'numeric' }))} at ${esc(fmtTime(b.time))}</dd></div>
        <div><dt>Address</dt><dd>${esc(b.address)}, ${esc(b.zip)}</dd></div>
        <div><dt>Vehicle</dt><dd>${esc(b.vehicle)} (${esc(sizeLabel(b.size))})</dd></div>
        <div><dt>Contact</dt><dd>${esc(b.phone)}<br>${esc(b.email)}</dd></div>
        <div><dt>Pricing</dt><dd>${esc(membershipLabel(b))}</dd></div>
        ${b.notes ? `<div><dt>Customer notes</dt><dd>${esc(b.notes)}</dd></div>` : ''}
      </dl>
      <div class="lines">
        ${b.lines.map((l) => `<div><span>${esc(l.name)}</span><span>${money(l.price)}</span></div>`).join('')}
        <div class="lines-total"><span>Total</span><span>${money(b.total)}</span></div>
      </div>
      <form class="stack" data-booking-form>
        <label class="f"><span>Status</span><select name="status">${STATUSES.map((s) => `<option value="${s}" ${s === b.status ? 'selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}</select></label>
        <div class="row-2">
          <label class="f"><span>Date</span><input type="date" name="date" value="${esc(b.date)}"></label>
          <label class="f"><span>Time</span><input type="time" name="time" value="${esc(b.time)}"></label>
        </div>
        <label class="f"><span>Final price</span><input type="number" step="0.01" min="0" name="total" value="${b.total}"></label>
        <label class="f"><span>Private notes</span><textarea name="adminNotes" rows="3" placeholder="Only you see this">${esc(b.adminNotes || '')}</textarea></label>
        <div class="drawer-actions">
          <button class="b b-primary" type="submit">Save booking</button>
          <button class="b b-danger-ghost" type="button" data-delete>Delete</button>
        </div>
      </form>`, (body) => {
      const form = $('[data-booking-form]', body);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await patchBooking(b.id, {
            status: form.status.value, date: form.date.value, time: form.time.value,
            total: form.total.value, adminNotes: form.adminNotes.value
          }, 'Booking updated.');
          closeDrawer();
        } catch (err) { toast(err.message, 'error'); }
      });
      $('[data-delete]', body).addEventListener('click', async () => {
        if (!confirm(`Delete the booking for ${b.name}? This cannot be undone. Tip: set it to Cancelled to keep a record.`)) return;
        try {
          await api('/bookings/' + b.id, { method: 'DELETE' });
          await AV.refresh(); AV.rerender(); closeDrawer(); toast('Booking deleted.');
        } catch (err) { toast(err.message, 'error'); }
      });
    });
  }

  document.addEventListener('click', async (e) => {
    const quick = e.target.closest('[data-quick-confirm]');
    if (quick) {
      e.stopPropagation();
      try { await patchBooking(quick.dataset.quickConfirm, { status: 'confirmed' }, 'Booking confirmed.'); } catch (err) { toast(err.message, 'error'); }
      return;
    }
    if (e.target.closest('a, button')) return;
    const row = e.target.closest('[data-booking]');
    if (row) openBooking(row.dataset.booking);
    const mem = e.target.closest('[data-member]');
    if (mem) openMember(mem.dataset.member);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const row = e.target.closest('[data-booking], [data-member]');
    if (!row || e.target !== row) return;
    if (row.dataset.booking) openBooking(row.dataset.booking); else openMember(row.dataset.member);
  });

  // ---------- Members ----------
  AV.views.members = {
    title: 'Members',
    render(root) {
      const d = AV.state.data;
      const order = { pending: 0, active: 1, paused: 2, cancelled: 3 };
      const list = d.members.slice().sort((a, b) => order[a.status] - order[b.status] || b.createdAt.localeCompare(a.createdAt));
      $('[data-actions]').innerHTML = '<button class="b b-primary" type="button" data-add-member><i class="ph ph-plus"></i>Add member</button>';
      $('[data-add-member]').addEventListener('click', () => openMember(null));
      root.innerHTML = `
        <p class="hint">People who choose "Join" while booking land here as Pending. Set them to Active once billing is set up.</p>
        <section class="panel flush">
        ${list.length ? `<div class="table-wrap"><table class="t">
          <thead><tr><th>Member</th><th>Plan</th><th>Vehicle</th><th class="num">Monthly</th><th>Since</th><th>Status</th></tr></thead>
          <tbody>${list.map((m) => {
            const p = d.plans.find((x) => x.id === m.planId);
            return `<tr data-member="${esc(m.id)}" tabindex="0">
              <td><strong>${esc(m.name)}</strong><span class="sub">${esc(m.phone)}</span></td>
              <td>${esc(planName(m.planId))}</td>
              <td>${esc(m.vehicle || '')}<span class="sub">${esc(sizeLabel(m.size))}</span></td>
              <td class="num">${p ? money(p.price[m.size]) : '-'}</td>
              <td>${esc(fmtDate(m.createdAt.slice(0, 10), { month: 'short', day: 'numeric', year: 'numeric' }))}</td>
              <td>${statusPill(m.status)}</td>
            </tr>`;
          }).join('')}</tbody></table></div>` : empty('ph-users-three', 'No members yet', 'When someone joins a plan while booking, they show up here. You can also add one by hand.')}
        </section>`;
    }
  };

  function openMember(id) {
    const d = AV.state.data;
    const m = id ? d.members.find((x) => x.id === id) : { status: 'active', planId: (d.plans[0] || {}).id, size: 'sedan' };
    if (!m) return;
    const isNew = !id;
    openDrawer(isNew ? 'Add member' : m.name, `
      ${isNew ? '' : `<p class="drawer-meta">${statusPill(m.status)} <span>${m.bookingRef ? `Joined with booking ${esc(m.bookingRef)}` : 'Added by hand'}</span></p>`}
      <form class="stack" data-member-form>
        ${isNew ? `
        <label class="f"><span>Full name</span><input name="name" required></label>
        <div class="row-2"><label class="f"><span>Phone</span><input name="phone" type="tel"></label><label class="f"><span>Email</span><input name="email" type="email"></label></div>
        <label class="f"><span>Vehicle</span><input name="vehicle" placeholder="2022 Honda Accord"></label>
        <div class="row-2"><label class="f"><span>Address</span><input name="address"></label><label class="f"><span>ZIP</span><input name="zip" inputmode="numeric" maxlength="5"></label></div>
        <label class="f"><span>Vehicle size</span><select name="size">${AV.SIZES.map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>` : `
        <dl class="facts">
          <div><dt>Contact</dt><dd><a href="tel:+1${digits(m.phone).slice(-10)}">${esc(m.phone)}</a><br><a href="mailto:${esc(m.email)}">${esc(m.email)}</a></dd></div>
          <div><dt>Address</dt><dd>${esc(m.address)} ${esc(m.zip)}</dd></div>
          <div><dt>Vehicle</dt><dd>${esc(m.vehicle)} (${esc(sizeLabel(m.size))})</dd></div>
        </dl>`}
        <div class="row-2">
          <label class="f"><span>Plan</span><select name="planId">${d.plans.map((p) => `<option value="${esc(p.id)}" ${p.id === m.planId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
          ${isNew ? '' : `<label class="f"><span>Status</span><select name="status">${MEMBER_STATUSES.map((s) => `<option value="${s}" ${s === m.status ? 'selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}</select></label>`}
        </div>
        <label class="f"><span>Private notes</span><textarea name="notes" rows="3" placeholder="Billing day, gate code, preferences">${esc(m.notes || '')}</textarea></label>
        <div class="drawer-actions">
          <button class="b b-primary" type="submit">${isNew ? 'Add member' : 'Save member'}</button>
          ${isNew ? '' : '<button class="b b-danger-ghost" type="button" data-delete>Delete</button>'}
        </div>
      </form>`, (body) => {
      const form = $('[data-member-form]', body);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(form));
        try {
          if (isNew) await api('/members', { method: 'POST', body: fd });
          else await api('/members/' + m.id, { method: 'PATCH', body: { status: fd.status, planId: fd.planId, notes: fd.notes } });
          await AV.refresh(); AV.rerender(); closeDrawer();
          toast(isNew ? 'Member added.' : 'Member updated.');
        } catch (err) { toast(err.message, 'error'); }
      });
      const del = $('[data-delete]', body);
      if (del) del.addEventListener('click', async () => {
        if (!confirm(`Delete ${m.name} from members? This cannot be undone. Tip: set them to Cancelled to keep a record.`)) return;
        try { await api('/members/' + m.id, { method: 'DELETE' }); await AV.refresh(); AV.rerender(); closeDrawer(); toast('Member deleted.'); }
        catch (err) { toast(err.message, 'error'); }
      });
    });
  }
})(window.AV);
