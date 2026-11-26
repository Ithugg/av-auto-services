// Booking rules: availability, price quotes and input validation.
// Prices are always recomputed here, never taken from the browser.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const round = (n) => Math.round(n * 100) / 100;

function toLocalDate(date, time = '00:00') {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

function isoDate(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function activeBookingsAt(state, date, time) {
  return state.bookings.filter((b) => b.date === date && b.time === time && b.status !== 'cancelled').length;
}

// Open start times for one date.
function slotsFor(state, date, now = new Date()) {
  const sch = state.schedule;
  if (!DATE_RE.test(date)) return [];
  const day = toLocalDate(date);
  if (Number.isNaN(day.getTime())) return [];
  if (!sch.days.includes(day.getDay())) return [];
  if (sch.blockedDates.includes(date)) return [];
  const lastDay = new Date(now);
  lastDay.setDate(lastDay.getDate() + sch.windowDays);
  if (day > lastDay) return [];
  const earliest = now.getTime() + sch.leadHours * 3600e3;
  return sch.startTimes
    .filter((t) => toLocalDate(date, t).getTime() >= earliest)
    .map((t) => ({ time: t, open: activeBookingsAt(state, date, t) < sch.capacity }));
}

// Next N days with at least one open slot, for the date picker.
function openDays(state, now = new Date()) {
  const out = [];
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 0; i <= state.schedule.windowDays; i++) {
    const date = isoDate(cursor);
    const slots = slotsFor(state, date, now);
    out.push({ date, available: slots.some((s) => s.open) });
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

function quote(state, { serviceId, addonIds = [], size, member }) {
  const tier = member ? 'member' : 'standard';
  const svc = state.services.find((s) => s.id === serviceId && s.kind === 'package' && s.active);
  if (!svc) return null;
  const lines = [{ id: svc.id, name: svc.name, price: svc[tier][size] }];
  for (const id of addonIds) {
    const a = state.services.find((s) => s.id === id && s.kind === 'addon' && s.active);
    if (a) lines.push({ id: a.id, name: a.name, price: a[tier][size] });
  }
  return { tier, lines, total: round(lines.reduce((sum, l) => sum + l.price, 0)) };
}

function clean(v, max = 200) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

// Validate a public booking request. Returns { errors } or { booking }.
function validateBooking(state, body, now = new Date()) {
  const errors = {};
  const size = clean(body.size, 10);
  if (!state.vehicleSizes.some((v) => v.id === size)) errors.size = 'Pick a vehicle size.';

  const serviceId = clean(body.serviceId, 60);
  const addonIds = Array.isArray(body.addonIds) ? body.addonIds.map((a) => clean(a, 60)).slice(0, 10) : [];

  const membership = ['member', 'join', 'none'].includes(body.membership) ? body.membership : 'none';
  const planId = clean(body.planId, 60);
  const plan = state.plans.find((p) => p.id === planId && p.active);
  if (membership === 'join' && !plan) errors.planId = 'Choose a plan to join.';

  const q = errors.size ? null : quote(state, { serviceId, addonIds, size, member: membership !== 'none' });
  if (!q) errors.serviceId = errors.serviceId || 'Choose a service.';

  const date = clean(body.date, 10);
  const time = clean(body.time, 5);
  if (!DATE_RE.test(date) || !TIME_RE.test(time)) {
    errors.date = 'Pick a day and time.';
  } else {
    const slot = slotsFor(state, date, now).find((s) => s.time === time);
    if (!slot || !slot.open) errors.date = 'That time was just taken. Please pick another.';
  }

  const contact = {
    name: clean(body.name, 80),
    phone: clean(body.phone, 30),
    email: clean(body.email, 120).toLowerCase(),
    address: clean(body.address, 200),
    zip: clean(body.zip, 10)
  };
  if (contact.name.length < 2) errors.name = 'Enter your name.';
  if (contact.phone.replace(/\D/g, '').length < 10) errors.phone = 'Enter a phone number we can text.';
  if (!EMAIL_RE.test(contact.email)) errors.email = 'Enter a valid email.';
  if (contact.address.length < 5) errors.address = 'Enter the service address.';
  if (!/^\d{5}$/.test(contact.zip)) errors.zip = 'Enter a 5-digit ZIP.';

  const vehicle = clean(body.vehicle, 80);
  if (vehicle.length < 2) errors.vehicle = 'Tell us the year, make and model.';

  if (Object.keys(errors).length) return { errors };

  return {
    booking: {
      size, vehicle, serviceId, addonIds: q.lines.slice(1).map((l) => l.id),
      membership, planId: membership === 'join' ? plan.id : null,
      date, time, ...contact,
      notes: clean(body.notes, 1000),
      lines: q.lines, tier: q.tier, total: q.total
    }
  };
}

module.exports = { slotsFor, openDays, quote, validateBooking, isoDate, DATE_RE, TIME_RE, EMAIL_RE, clean, round };
