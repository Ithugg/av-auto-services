// Admin authentication: scrypt password hashes and an HMAC-signed session cookie.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const db = require('./db');

const COOKIE = 'av_session';
const SESSION_HOURS = 12;
const isProd = process.env.NODE_ENV === 'production';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, record) {
  if (!record || typeof password !== 'string') return false;
  const candidate = crypto.scryptSync(password, record.salt, 64);
  const actual = Buffer.from(record.hash, 'hex');
  return candidate.length === actual.length && crypto.timingSafeEqual(candidate, actual);
}

function secret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const s = db.get();
  if (!s.secret) db.update((d) => { d.secret = crypto.randomBytes(32).toString('hex'); });
  return db.get().secret;
}

// Create the admin account on first boot. Uses ADMIN_USER / ADMIN_PASSWORD when set,
// otherwise generates a password and writes it to data/admin-credentials.txt.
function ensureAdmin() {
  const s = db.get();
  if (s.admin) return;
  const username = (process.env.ADMIN_USER || 'admin').trim();
  const generated = !process.env.ADMIN_PASSWORD;
  const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  db.update((d) => { d.admin = { username, ...hashPassword(password), version: 1 }; });
  if (generated) {
    const file = path.join(db.DATA_DIR, 'admin-credentials.txt');
    fs.writeFileSync(file, `Admin login for /admin\nusername: ${username}\npassword: ${password}\n\nChange this password from Admin > Account, then delete this file.\n`);
    console.log(`\n  Admin account created. Credentials saved to ${file}\n`);
  }
}

function sign(value) {
  return crypto.createHmac('sha256', secret()).update(value).digest('base64url');
}

function issueSession(res) {
  const admin = db.get().admin;
  const payload = Buffer.from(JSON.stringify({
    u: admin.username, v: admin.version, exp: Date.now() + SESSION_HOURS * 3600e3
  })).toString('base64url');
  const token = `${payload}.${sign(payload)}`;
  res.cookie(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: isProd, path: '/', maxAge: SESSION_HOURS * 3600e3
  });
}

function clearSession(res) {
  res.clearCookie(COOKIE, { path: '/' });
}

function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function currentAdmin(req) {
  const token = readCookie(req, COOKIE);
  if (!token || !token.includes('.')) return null;
  const [payload, mac] = token.split('.');
  const expected = sign(payload);
  if (mac.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    const admin = db.get().admin;
    if (!admin || data.u !== admin.username || data.v !== admin.version) return null;
    if (data.exp < Date.now()) return null;
    return admin.username;
  } catch {
    return null;
  }
}

// API guard. Mutating requests must also carry the X-Requested-With header,
// which a cross-site form post cannot set (CSRF protection alongside SameSite).
function requireAdmin(req, res, next) {
  if (!currentAdmin(req)) return res.status(401).json({ error: 'Please sign in again.' });
  if (req.method !== 'GET' && req.get('x-requested-with') !== 'fetch') {
    return res.status(403).json({ error: 'Request blocked.' });
  }
  next();
}

// Simple in-memory brute-force guard for the login form.
const attempts = new Map();
function loginAllowed(ip) {
  const a = attempts.get(ip);
  return !a || a.lockedUntil < Date.now();
}
function recordLogin(ip, ok) {
  if (ok) return attempts.delete(ip);
  const a = attempts.get(ip) || { count: 0, lockedUntil: 0 };
  a.count += 1;
  if (a.count >= 5) { a.lockedUntil = Date.now() + 15 * 60e3; a.count = 0; }
  attempts.set(ip, a);
}

module.exports = {
  hashPassword, verifyPassword, ensureAdmin, issueSession, clearSession,
  currentAdmin, requireAdmin, loginAllowed, recordLogin
};
