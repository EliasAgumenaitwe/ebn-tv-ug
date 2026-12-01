const express = require('express');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const CODES_FILE = path.join(DATA_DIR, 'codes.json');
fs.mkdirSync(DATA_DIR, { recursive: true });
function readJson(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } }
function writeJson(file, value) { fs.writeFileSync(file, JSON.stringify(value, null, 2)); }
function cleanEmail(email) { return String(email || '').trim().toLowerCase(); }
function validEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }
function hash(value) { return crypto.createHash('sha256').update(value).digest('hex'); }
function token() { return crypto.randomBytes(32).toString('hex'); }

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: String(process.env.SMTP_SECURE || 'false') === 'true',
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
});

async function sendVerificationEmail(email, code, purpose) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('Email service is not configured. Set SMTP details in the .env file.');
  }
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to: email,
    subject: purpose === 'signup' ? 'Your EBN TV sign-up code' : 'Your EBN TV login code',
    text: `Your EBN verification code is ${code}. It expires in 10 minutes. If you did not request this, ignore this email.`
  });
}

app.post('/api/:purpose/request-code', async (req, res) => {
  const purpose = req.params.purpose;
  if (!['signup', 'login'].includes(purpose)) return res.status(404).json({ error: 'Unknown action.' });
  const email = cleanEmail(req.body.email);
  if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });

  const users = readJson(USERS_FILE);
  if (purpose === 'signup' && users[email]) return res.status(409).json({ error: 'An account already exists. Please log in.' });
  if (purpose === 'login' && !users[email]) return res.status(404).json({ error: 'No account found. Please sign up first.' });

  const codes = readJson(CODES_FILE);
  const code = String(crypto.randomInt(100000, 1000000));
  codes[email] = { purpose, codeHash: hash(code), expiresAt: Date.now() + 10 * 60 * 1000, attempts: 0 };
  writeJson(CODES_FILE, codes);
  try {
    await sendVerificationEmail(email, code, purpose);
    res.json({ message: 'A verification code has been sent to your email. It expires in 10 minutes.' });
  } catch (error) {
    delete codes[email]; writeJson(CODES_FILE, codes);
    console.error(error.message);
    res.status(503).json({ error: error.message });
  }
});

app.post('/api/:purpose/verify-code', (req, res) => {
  const purpose = req.params.purpose;
  if (!['signup', 'login'].includes(purpose)) return res.status(404).json({ error: 'Unknown action.' });
  const email = cleanEmail(req.body.email);
  const code = String(req.body.code || '').trim();
  if (!validEmail(email) || !/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter a valid email and six-digit code.' });

  const codes = readJson(CODES_FILE);
  const record = codes[email];
  if (!record || record.purpose !== purpose) return res.status(400).json({ error: 'Request a new verification code first.' });
  if (Date.now() > record.expiresAt) { delete codes[email]; writeJson(CODES_FILE, codes); return res.status(400).json({ error: 'Code expired. Request a new one.' }); }
  record.attempts += 1;
  if (record.attempts > 5) { delete codes[email]; writeJson(CODES_FILE, codes); return res.status(429).json({ error: 'Too many attempts. Request a new code.' }); }
  if (hash(code) !== record.codeHash) { writeJson(CODES_FILE, codes); return res.status(400).json({ error: 'Incorrect code. Try again.' }); }

  const users = readJson(USERS_FILE);
  if (purpose === 'signup') {
    if (users[email]) return res.status(409).json({ error: 'Account already exists. Please log in.' });
    users[email] = { email, createdAt: new Date().toISOString(), verified: true };
    writeJson(USERS_FILE, users);
  } else if (!users[email]) {
    return res.status(404).json({ error: 'Account not found. Please sign up first.' });
  }

  delete codes[email]; writeJson(CODES_FILE, codes);
  const sessionToken = token();
  const sessions = readJson(path.join(DATA_DIR, 'sessions.json'));
  sessions[hash(sessionToken)] = { email, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 };
  writeJson(path.join(DATA_DIR, 'sessions.json'), sessions);
  res.json({ message: purpose === 'signup' ? 'Your EBN account has been created and verified.' : 'You are now logged in.', email, token: sessionToken });
});

app.post('/api/logout', (req, res) => {
  const auth = String(req.headers.authorization || '');
  const rawToken = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const file = path.join(DATA_DIR, 'sessions.json');
  const sessions = readJson(file);
  if (rawToken) delete sessions[hash(rawToken)];
  writeJson(file, sessions);
  res.json({ message: 'Logged out.' });
});

app.get('/api/me', (req, res) => {
  const auth = String(req.headers.authorization || '');
  const rawToken = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const sessions = readJson(path.join(DATA_DIR, 'sessions.json'));
  const session = rawToken ? sessions[hash(rawToken)] : null;
  if (!session || session.expiresAt < Date.now()) return res.status(401).json({ error: 'Not signed in.' });
  res.json({ email: session.email });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`EBN TV is running at http://localhost:${port}`));
