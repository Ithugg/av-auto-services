const express = require('express');
const db = require('../db');
const auth = require('../auth');
const { slotsFor, openDays, validateBooking } = require('../booking');
const home = require('../views/home');
const book = require('../views/book');
const adminView = require('../views/admin');

const router = express.Router();

router.get('/', (req, res) => res.send(home(db.get())));

router.get('/book', (req, res) => {
  const q = {
    service: typeof req.query.service === 'string' ? req.query.service : '',
    plan: typeof req.query.plan === 'string' ? req.query.plan : '',
    size: typeof req.query.size === 'string' ? req.query.size : ''
  };
  res.send(book(db.get(), q));
});

router.get('/api/days', (req, res) => res.json({ days: openDays(db.get()) }));

router.get('/api/slots', (req, res) => {
  const date = typeof req.query.date === 'string' ? req.query.date : '';
  res.json({ date, slots: slotsFor(db.get(), date) });
});

// Basic per-IP throttle on booking submissions.
const recent = new Map();
function throttled(ip) {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter((t) => now - t < 10 * 60e3);
  list.push(now);
  recent.set(ip, list);
  return list.length > 8;
}

router.post('/api/bookings', (req, res) => {
  if (throttled(req.ip)) return res.status(429).json({ error: 'Too many requests. Please call or text us instead.' });
  if (req.body && req.body.company) return res.json({ ok: true, ref: 'AV-000000' }); // honeypot
  const state = db.get();
  const result = validateBooking(state, req.body || {});
  if (result.errors) return res.status(422).json({ errors: result.errors });

  const saved = db.update((d) => {
    let ref;
    do { ref = 'AV-' + String(Math.floor(100000 + Math.random() * 900000)); }
    while (d.bookings.some((b) => b.ref === ref));
    const booking = { id: db.newId('bk'), ref, status: 'pending', createdAt: new Date().toISOString(), ...result.booking };
    d.bookings.push(booking);
    if (booking.membership === 'join') {
      d.members.push({
        id: db.newId('mb'), status: 'pending', createdAt: booking.createdAt,
        planId: booking.planId, size: booking.size, name: booking.name, phone: booking.phone,
        email: booking.email, address: booking.address, zip: booking.zip, vehicle: booking.vehicle,
        bookingRef: ref, notes: ''
      });
    }
    return booking;
  });
  res.status(201).json({ ok: true, ref: saved.ref, total: saved.total, date: saved.date, time: saved.time });
});

router.get('/admin', (req, res) => {
  if (!auth.currentAdmin(req)) return res.redirect('/admin/login');
  res.send(adminView.app(db.get()));
});

router.get('/admin/login', (req, res) => {
  if (auth.currentAdmin(req)) return res.redirect('/admin');
  res.send(adminView.login(db.get()));
});

module.exports = router;
