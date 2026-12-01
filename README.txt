# EBN TV UG — real email verification starter

## What this project includes
- Sign-up by email with a six-digit verification code sent through SMTP.
- Login by email with a fresh one-time verification code.
- Accounts and verification data saved on the server in `data/`.
- Channel pages with sample video players.

## Important
This is a starter project, not a hosted public website yet. Real email delivery only works after you configure a real SMTP email account in `.env` and run the Node.js server. Never put email passwords in `index.html` or share them in chat.

The videos are sample demonstration footage (Big Buck Bunny, Elephants Dream and Sintel), not EBN-produced shows, live TV or football coverage. Replace them with videos you own or are licensed to stream. Video playback needs an internet connection.

## Run on Windows
1. Install Node.js LTS from https://nodejs.org/ (one-time download).
2. Extract this ZIP.
3. Open the extracted folder. Rename `.env.example` to `.env`.
4. Configure the SMTP values in `.env`. For Gmail, use a Google App Password, not your normal Gmail password. Google account 2-Step Verification must be enabled before creating an App Password.
5. Open Command Prompt in this folder.
6. Run `npm install`
7. Run `npm start`
8. Open `http://localhost:3000` in Chrome.

## Email provider
The example `.env` uses Gmail SMTP as a template. You must create/use an email mailbox you control and configure its SMTP/app-password settings. Do not send credentials to anyone.

## Before publishing publicly
- Deploy the Node server to a hosting provider that supports persistent storage.
- Use HTTPS.
- Set strong unique SMTP credentials and keep `.env` private.
- Add production rate limiting, monitoring, backups, and a database suitable for multiple users.
- Check all video licences and usage rights.
- Do not advertise live broadcasts until a real stream is connected.

## Data
The app creates `data/users.json`, `data/codes.json`, and `data/sessions.json` automatically. Keep the `data` folder private and backed up. This lightweight JSON storage is for a small prototype; move to a managed database before a public launch.
