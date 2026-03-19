
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import fs from 'fs';

dotenv.config();
const app = express();
app.use(cors({ origin: '*'}));
app.use(express.json());

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

// Open (and create) SQLite DB
let db;
async function initDb() {
  db = await open({
    filename: './cityease.db',
    driver: sqlite3.Database
  });
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT UNIQUE,
      password_hash TEXT,
      phone TEXT
    );
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      service TEXT,
      sub_service TEXT,
      professional TEXT,
      address TEXT,
      datetime TEXT,
      notes TEXT,
      status TEXT DEFAULT 'pending',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Seed services and professionals as simple in-memory JSON endpoints (no tables needed for now)
}

function signToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (e) {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// Auth routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    const hash = await bcrypt.hash(password, 10);
    await db.run('INSERT INTO users (name, email, password_hash, phone) VALUES (?, ?, ?, ?)', [name || '', email, hash, phone || '']);
    const user = await db.get('SELECT id, name, email, phone FROM users WHERE email = ?', [email]);
    const token = signToken(user);
    res.json({ user, token });
  } catch (e) {
    if (String(e).includes('UNIQUE constraint failed')) return res.status(409).json({ error: 'Email already exists' });
    res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await db.get('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    const token = signToken(user);
    res.json({ user: { id: user.id, name: user.name, email: user.email, phone: user.phone }, token });
  } catch (e) {
    res.status(500).json({ error: 'Login failed' });
  }
});

// Services & professionals (read from seed files)
const services = JSON.parse(fs.readFileSync('./services.seed.json', 'utf-8'));
const professionals = JSON.parse(fs.readFileSync('./professionals.seed.json', 'utf-8'));

app.get('/api/services', (req, res) => {
  res.json(services);
});

app.get('/api/professionals', (req, res) => {
  const service = req.query.service;
  if (!service) return res.json(professionals);
  const svc = services.find(s => s.name === service);
  if (!svc) return res.json([]);
  res.json(professionals.filter(p => p.service_id === svc.id));
});

// Bookings
app.post('/api/bookings', auth, async (req, res) => {
  const { service, subService, professional, address, datetime, notes } = req.body;
  if (!service || !address || !datetime) return res.status(400).json({ error: 'Missing required fields' });
  const result = await db.run(
    'INSERT INTO bookings (user_id, service, sub_service, professional, address, datetime, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [req.user.id, service, subService || '', professional || '', address, datetime, notes || '']
  );
  const booking = await db.get('SELECT * FROM bookings WHERE id = ?', [result.lastID]);
  res.json(booking);
});

app.get('/api/bookings', auth, async (req, res) => {
  const rows = await db.all('SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
  res.json(rows);
});

// Payment placeholder
app.post('/api/payment/confirm', auth, async (req, res) => {
  const { bookingId, method } = req.body;
  // In real life, verify payment here.
  res.json({ ok: true, bookingId, method: method || 'Cash' });
});

// Healthcheck
app.get('/api/health', (req, res) => res.json({ ok: true }));

initDb().then(() => {
  app.listen(PORT, () => console.log(`CityEase backend running on http://localhost:${PORT}`));
});
