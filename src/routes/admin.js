// Admin JSON API. Every route except login is behind requireAdmin.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const db = require('../db');
const auth = require('../auth');
const { clean, DATE_RE, TIME_RE, EMAIL_RE, round } = require('../booking');

const router = express.Router();
const SIZES = ['sedan', 'suv', 'xl'];
const BOOKING_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];
const MEMBER_STATUSES = ['pending', 'active', 'paused', 'cancelled'];

class Invalid extends Error {}
const fail = (msg) => { throw new Invalid(msg); };

const money = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 100000) fail('Prices must be numbers between 0 and 100,000.');
  return round(n);
};
const priceSet = (obj = {}) => Object.fromEntries(SIZES.map((s) => [s, money(obj[s])]));
const slug = (v, fallback) => {
  const s = clean(v || fallback, 60).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return s || crypto.randomBytes(3).toString('hex');
};
const uniqueIds = (items) => {
  const seen = new Set();
  for (const it of items) { if (seen.has(it.id)) fail(`Two items share the id "${it.id}".`); seen.add(it.id); }
  return items;
};
const list = (v, max = 50) => (Array.isArray(v) ? v.slice(0, max) : fail('Expected a list.'));

router.post('/login', (req, res) => {
  const ip = req.ip;
  if (!auth.loginAllowed(ip)) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
  const { username, password } = req.body || {};
  const admin = db.get().admin;
  const ok = admin && username === admin.username && auth.verifyPassword(password, admin);
  auth.recordLogin(ip, ok);
  if (!ok) return res.status(401).json({ error: 'Wrong username or password.' });
  auth.issueSession(res);
  res.json({ ok: true });
});

router.use(auth.requireAdmin);

router.post('/logout', (req, res) => { auth.clearSession(res); res.json({ ok: true }); });

router.get('/state', (req, res) => {
  const { admin, secret, ...rest } = db.get();
  res.json({ ...rest, username: admin.username });
});

const handle = (fn) => (req, res) => {
  try {
    const out = fn(req, res);
    if (!res.headersSent) res.json(out || { ok: true });
  } catch (err) {
    if (err instanceof Invalid) return res.status(422).json({ error: err.message });
    throw err;
  }
};

router.put('/settings', handle((req) => {
  const b = req.body || {};
  const s = {
    businessName: clean(b.businessName, 80) || fail('Business name is required.'),
    tagline: clean(b.tagline, 120),
    phone: clean(b.phone, 30),
    email: clean(b.email, 120),
    instagram: clean(b.instagram, 60).replace(/^@/, ''),
    serviceArea: clean(b.serviceArea, 120),
    hours: clean(b.hours, 120),
    announcement: clean(b.announcement, 200),
    heroHeadline: clean(b.heroHeadline, 120) || fail('Headline is required.'),
    heroSub: clean(b.heroSub, 300),
    highlights: list(b.highlights, 6).map((h) => clean(h, 60)).filter(Boolean),
    paymentNote: clean(b.paymentNote, 300),
    heroImage: clean(b.heroImage, 300),
    ctaImage: clean(b.ctaImage, 300),
    beforeAfter: list(b.beforeAfter || [], 8).map((p) => ({
      before: clean(p.before, 300), after: clean(p.after, 300), caption: clean(p.caption, 100)
    })).filter((p) => p.before && p.after)
  };
  if (s.email && !EMAIL_RE.test(s.email)) fail('That email address does not look right.');
  const isImage = (v) => /^\/(img|uploads)\/[\w.-]+$/.test(v);
  for (const key of ['heroImage', 'ctaImage']) {
    if (s[key] && !isImage(s[key])) fail('Images must be chosen from the uploads list.');
  }
  for (const p of s.beforeAfter) {
    if (!isImage(p.before) || !isImage(p.after)) fail('Before and after photos must be chosen from the uploads list.');
  }
  db.update((d) => { d.settings = s; });
}));

router.put('/services', handle((req) => {
  const items = uniqueIds(list(req.body, 60).map((x) => ({
    id: slug(x.id, x.name),
    kind: x.kind === 'addon' ? 'addon' : 'package',
    active: Boolean(x.active),
    featured: Boolean(x.featured),
    name: clean(x.name, 80) || fail('Every service needs a name.'),
    description: clean(x.description, 400),
    duration: clean(x.duration, 40),
    includes: (Array.isArray(x.includes) ? x.includes : []).slice(0, 12).map((i) => clean(i, 100)).filter(Boolean),
    standard: priceSet(x.standard),
    member: priceSet(x.member)
  })));
  if (!items.some((i) => i.kind === 'package' && i.active)) fail('Keep at least one active package.');
  db.update((d) => { d.services = items; });
}));

router.put('/plans', handle((req) => {
  const services = db.get().services;
  const items = uniqueIds(list(req.body, 6).map((x) => ({
    id: slug(x.id, x.name),
    active: Boolean(x.active),
    featured: Boolean(x.featured),
    name: clean(x.name, 60) || fail('Every plan needs a name.'),
    price: priceSet(x.price),
    regularPrice: priceSet(x.regularPrice),
    includes: services.some((s) => s.id === x.includes) ? x.includes : '',
    washesPerMonth: Math.max(0, Math.min(8, parseInt(x.washesPerMonth, 10) || 0)),
    blurb: clean(x.blurb, 200),
    perks: list(x.perks, 10).map((p) => clean(p, 100)).filter(Boolean)
  })));
  db.update((d) => { d.plans = items; });
}));

router.put('/faqs', handle((req) => {
  const items = list(req.body, 30).map((x) => ({ q: clean(x.q, 200), a: clean(x.a, 1200) })).filter((x) => x.q && x.a);
  db.update((d) => { d.faqs = items; });
}));

router.put('/reviews', handle((req) => {
  const items = list(req.body, 30).map((x) => ({
    name: clean(x.name, 60), detail: clean(x.detail, 80), text: clean(x.text, 400)
  })).filter((x) => x.name && x.text);
  db.update((d) => { d.reviews = items; });
}));

router.put('/schedule', handle((req) => {
  const b = req.body || {};
  const days = list(b.days, 7).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  const startTimes = [...new Set(list(b.startTimes, 16).map((t) => clean(t, 5)))].filter((t) => TIME_RE.test(t)).sort();
  if (!startTimes.length) fail('Add at least one start time.');
  const blockedDates = [...new Set(list(b.blockedDates, 200).map((t) => clean(t, 10)))].filter((t) => DATE_RE.test(t)).sort();
  const int = (v, min, max, label) => {
    const n = parseInt(v, 10);
    if (!Number.isInteger(n) || n < min || n > max) fail(`${label} must be between ${min} and ${max}.`);
    return n;
  };
  db.update((d) => {
    d.schedule = {
      days: [...new Set(days)].sort(),
      startTimes,
      capacity: int(b.capacity, 1, 20, 'Cars per time slot'),
      leadHours: int(b.leadHours, 0, 168, 'Minimum notice'),
      windowDays: int(b.windowDays, 1, 180, 'Booking window'),
      blockedDates
    };
  });
}));

router.patch('/bookings/:id', handle((req) => {
  const b = req.body || {};
  return db.update((d) => {
    const bk = d.bookings.find((x) => x.id === req.params.id) || fail('Booking not found.');
    if (b.status !== undefined) bk.status = BOOKING_STATUSES.includes(b.status) ? b.status : fail('Unknown status.');
    if (b.adminNotes !== undefined) bk.adminNotes = clean(b.adminNotes, 1000);
    if (b.date !== undefined || b.time !== undefined) {
      if (!DATE_RE.test(b.date) || !TIME_RE.test(b.time)) fail('Use a valid date and time.');
      bk.date = b.date; bk.time = b.time;
    }
    if (b.total !== undefined) bk.total = money(b.total);
    bk.updatedAt = new Date().toISOString();
    return { ok: true, booking: bk };
  });
}));

router.delete('/bookings/:id', handle((req) => {
  db.update((d) => { d.bookings = d.bookings.filter((x) => x.id !== req.params.id); });
}));

router.patch('/members/:id', handle((req) => {
  const b = req.body || {};
  return db.update((d) => {
    const m = d.members.find((x) => x.id === req.params.id) || fail('Member not found.');
    if (b.status !== undefined) m.status = MEMBER_STATUSES.includes(b.status) ? b.status : fail('Unknown status.');
    if (b.planId !== undefined) m.planId = d.plans.some((p) => p.id === b.planId) ? b.planId : fail('Unknown plan.');
    if (b.notes !== undefined) m.notes = clean(b.notes, 1000);
    m.updatedAt = new Date().toISOString();
    return { ok: true, member: m };
  });
}));

router.post('/members', handle((req) => {
  const b = req.body || {};
  const s = db.get();
  const m = {
    id: db.newId('mb'), status: 'active', createdAt: new Date().toISOString(),
    planId: s.plans.some((p) => p.id === b.planId) ? b.planId : fail('Choose a plan.'),
    size: SIZES.includes(b.size) ? b.size : 'sedan',
    name: clean(b.name, 80) || fail('Name is required.'),
    phone: clean(b.phone, 30), email: clean(b.email, 120).toLowerCase(),
    address: clean(b.address, 200), zip: clean(b.zip, 10), vehicle: clean(b.vehicle, 80),
    bookingRef: '', notes: clean(b.notes, 1000)
  };
  db.update((d) => { d.members.push(m); });
  return { ok: true, member: m };
}));

router.delete('/members/:id', handle((req) => {
  db.update((d) => { d.members = d.members.filter((x) => x.id !== req.params.id); });
}));

router.post('/password', handle((req) => {
  const { current, next, username } = req.body || {};
  const admin = db.get().admin;
  if (!auth.verifyPassword(current, admin)) fail('Your current password is wrong.');
  if (typeof next !== 'string' || next.length < 10) fail('Use at least 10 characters for the new password.');
  const user = clean(username, 40) || admin.username;
  db.update((d) => { d.admin = { username: user, ...auth.hashPassword(next), version: admin.version + 1 }; });
  const credFile = path.join(db.DATA_DIR, 'admin-credentials.txt');
  if (fs.existsSync(credFile)) fs.unlinkSync(credFile);
}));

// Image upload: base64 JSON body, PNG/JPEG/WebP only, stored in public/uploads.
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'public', 'uploads');
const SIGNATURES = { png: '89504e47', jpg: 'ffd8ff', webp: '52494646' };

router.post('/upload', handle((req) => {
  const { data } = req.body || {};
  if (typeof data !== 'string') fail('No image received.');
  const buf = Buffer.from(data.replace(/^data:[^,]+,/, ''), 'base64');
  if (buf.length > 6 * 1024 * 1024) fail('Images must be under 6 MB.');
  const hex = buf.subarray(0, 4).toString('hex');
  const ext = Object.keys(SIGNATURES).find((k) => hex.startsWith(SIGNATURES[k])) || fail('Use a PNG, JPG or WebP image.');
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return { ok: true, url: `/uploads/${name}` };
}));

router.get('/images', handle(() => {
  const read = (dir, prefix) => (fs.existsSync(dir) ? fs.readdirSync(dir) : [])
    .filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).map((f) => `${prefix}/${f}`);
  return {
    images: [
      ...read(UPLOAD_DIR, '/uploads').reverse(),
      ...read(path.join(__dirname, '..', '..', 'public', 'img'), '/img').filter((f) => !f.includes('logo'))
    ]
  };
}));

module.exports = router;
