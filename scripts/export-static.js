// Builds a look-only copy of the site into docs/ for GitHub Pages.
// The pages are rendered from the current database (data/db.json), so admin edits carry over.
// Booking runs in preview mode there: times come from the schedule, and nothing is sent.
const fs = require('fs');
const path = require('path');
const db = require('../src/db');
const home = require('../src/views/home');
const book = require('../src/views/book');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs');

// Root-absolute links only work at a domain root; GitHub Pages serves from /<repo>/.
function relativize(html) {
  return html
    .replace(/<a href="\/admin\/login">Staff login<\/a>/g, '')
    .replace(/="\/book/g, '="book.html')
    .replace(/="\/#/g, '="./#')
    .replace(/href="\/"/g, 'href="./"')
    .replace(/="\/(css|js|img|uploads)\//g, '="$1/');
}

function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest);
    else fs.copyFileSync(src, dest);
  }
}

const state = db.load();
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const previewData = { preview: { schedule: state.schedule } };
const bookHtml = book(state, {}).replace(
  '<script id="book-data" type="application/json">',
  `<script id="book-preview" type="application/json">${JSON.stringify(previewData).replace(/</g, '\\u003c')}</script>\n<script id="book-data" type="application/json">`
);

fs.writeFileSync(path.join(OUT, 'index.html'), relativize(home(state)));
fs.writeFileSync(path.join(OUT, 'book.html'), relativize(bookHtml));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
for (const dir of ['css', 'js', 'img', 'uploads']) copyDir(path.join(ROOT, 'public', dir), path.join(OUT, dir));
fs.rmSync(path.join(OUT, 'js', 'admin'), { recursive: true, force: true });
fs.rmSync(path.join(OUT, 'css', 'admin.css'), { force: true });

console.log(`Static preview written to ${OUT}`);
