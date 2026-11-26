const path = require('path');
const express = require('express');
const db = require('./src/db');
const auth = require('./src/auth');

db.load();
auth.ensureAdmin();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  next();
});

app.use(express.json({ limit: '8mb' }));
// CSS/JS links carry a ?v= token that changes on restart, so production can cache;
// in development everything revalidates so edits show on a normal reload.
app.use(express.static(path.join(__dirname, 'public'), { maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));

app.use(require('./src/routes/public'));
app.use('/api/admin', require('./src/routes/admin'));

app.use((req, res) => res.status(404).send(require('./src/views/layout').notFound(db.get())));

app.use((err, req, res, _next) => {
  console.error(err);
  if (req.path.startsWith('/api/')) return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  res.status(500).send('Something went wrong.');
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`AV Auto Services running at http://localhost:${port}`));
