const test = require('node:test');
const assert = require('node:assert');
const seed = require('../src/seed');
const { quote, slotsFor, validateBooking } = require('../src/booking');

const fresh = () => structuredClone(seed);
// Wednesday 2026-12-02, 06:00 local. Monday 2026-12-07 is a working day.
const NOW = new Date(2026, 11, 2, 6, 0);

const valid = {
  size: 'suv', vehicle: '2022 Kia Telluride', serviceId: 'full-detail', addonIds: ['engine-bay'],
  membership: 'none', date: '2026-12-07', time: '10:30',
  name: 'Dana Whitfield', phone: '(404) 555-0188', email: 'dana@example.com',
  address: '1180 Peachtree St NE', zip: '30309'
};

test('quote uses standard or member prices by vehicle size', () => {
  const s = fresh();
  assert.strictEqual(quote(s, { serviceId: 'full-detail', size: 'sedan', member: false }).total, 324.99);
  assert.strictEqual(quote(s, { serviceId: 'full-detail', addonIds: ['engine-bay'], size: 'suv', member: true }).total, 338.99);
});

test('quote ignores inactive or unknown add-ons and rejects add-ons as the main service', () => {
  const s = fresh();
  s.services.find((x) => x.id === 'engine-bay').active = false;
  assert.strictEqual(quote(s, { serviceId: 'signature-wash', addonIds: ['engine-bay', 'nope'], size: 'sedan' }).lines.length, 1);
  assert.strictEqual(quote(s, { serviceId: 'engine-bay', size: 'sedan' }), null);
});

test('slots respect work days, blocked dates, lead time and capacity', () => {
  const s = fresh();
  assert.deepStrictEqual(slotsFor(s, '2026-12-06', NOW), []); // Sunday
  assert.strictEqual(slotsFor(s, '2026-12-02', NOW).length, 0); // 12h notice rules out the same day
  assert.strictEqual(slotsFor(s, '2026-12-03', new Date(2026, 11, 2, 22, 0)).length, 3); // drops 8:00 next morning
  s.schedule.blockedDates = ['2026-12-07'];
  assert.deepStrictEqual(slotsFor(s, '2026-12-07', NOW), []);
  s.schedule.blockedDates = [];
  s.bookings.push({ date: '2026-12-07', time: '10:30', status: 'confirmed' });
  assert.strictEqual(slotsFor(s, '2026-12-07', NOW).find((x) => x.time === '10:30').open, false);
});

test('validateBooking computes the price on the server', () => {
  const { booking, errors } = validateBooking(fresh(), { ...valid, total: 1 }, NOW);
  assert.strictEqual(errors, undefined);
  assert.strictEqual(booking.total, 423.99);
  assert.strictEqual(booking.tier, 'standard');
});

test('validateBooking reports each bad field', () => {
  const { errors } = validateBooking(fresh(), { ...valid, email: 'nope', zip: '123', membership: 'join', planId: 'ghost' }, NOW);
  assert.ok(errors.email && errors.zip && errors.planId);
});
