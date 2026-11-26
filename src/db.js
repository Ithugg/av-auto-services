// Tiny JSON-file store. Synchronous writes are fine at this scale and keep
// every change atomic (write to a temp file, then rename over the old one).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const seed = require('./seed');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'db.json');

let state = null;

function load() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(FILE)) {
    state = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    // Fill in any keys added to the seed after this database was created.
    for (const [key, value] of Object.entries(seed)) {
      if (state[key] === undefined) state[key] = structuredClone(value);
    }
    for (const [key, value] of Object.entries(seed.settings)) {
      if (state.settings[key] === undefined) state.settings[key] = structuredClone(value);
    }
    // Services created before checklists existed get the seed's list (or an empty one).
    for (const svc of state.services) {
      if (!Array.isArray(svc.includes)) {
        const original = seed.services.find((x) => x.id === svc.id);
        svc.includes = original ? [...original.includes] : [];
      }
    }
  } else {
    state = structuredClone(seed);
  }
  save();
  return state;
}

function save() {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, FILE);
}

function get() {
  if (!state) load();
  return state;
}

function update(mutator) {
  const s = get();
  const result = mutator(s);
  save();
  return result;
}

function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

module.exports = { load, get, update, newId, DATA_DIR };
