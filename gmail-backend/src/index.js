// src/index.js
// Force IPv4 globally — fixes "Premature close" on Google APIs
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

// Patch the global HTTPS agent to force IPv4 at socket level.
// This fixes googleapis / google-auth-library which bypass dns.setDefaultResultOrder().
const https = require('https');
const http = require('http');
https.globalAgent = new https.Agent({ family: 4 });
http.globalAgent = new http.Agent({ family: 4 });

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const { createOAuth2Client, getAuthUrl, getTokensFromCode } = require('./auth');
const { checkAndReply } = require('./emailPoller');
const { getSettings, getAllowedSender, setAllowedSender } = require('./settingsStore');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Create a single shared OAuth2 client for the whole app
const oauth2Client = createOAuth2Client();

// Track whether the poller is running
let pollerActive = false;
let cronJob = null;

// ─────────────────────────────────────────────
// AUTH ROUTES
// ─────────────────────────────────────────────

/**
 * GET /auth/start
 * Returns the Google OAuth2 URL for the app to open in a browser.
 */
app.get('/auth/start', (req, res) => {
  const authUrl = getAuthUrl(oauth2Client);
  console.log('\n🔐 Auth URL generated.');
  res.json({
    message: 'Open this URL in your browser to authorize Gmail access',
    authUrl,
  });
});

/**
 * GET /auth/callback?code=...
 * Google redirects here after the user approves access.
 */
app.get('/auth/callback', async (req, res) => {
  const { code } = req.query;

  if (!code) {
    return res.status(400).json({ error: 'No authorization code received' });
  }

  try {
    const tokens = await getTokensFromCode(oauth2Client, code);

    console.log('\n✅ Authentication successful!');
    console.log('📋 Refresh token:', tokens.refresh_token || '(existing token still valid)');

    res.json({
      message: 'Authentication successful! Copy the refresh_token into your .env file.',
      refresh_token: tokens.refresh_token,
      access_token: tokens.access_token,
      note: 'Save the refresh_token in .env as GOOGLE_REFRESH_TOKEN and restart the server.',
    });
  } catch (error) {
    console.error('Auth callback error:', error);
    res.status(500).json({ error: 'Failed to exchange code for tokens', details: error.message });
  }
});

/**
 * GET /auth/status
 * The app calls this to check if the backend is authenticated.
 * Used on app startup to decide whether to show the login screen.
 */
app.get('/auth/status', (req, res) => {
  const authenticated = !!process.env.GOOGLE_REFRESH_TOKEN;
  res.json({
    authenticated,
    myEmail: authenticated ? process.env.MY_EMAIL : null,
  });
});

// ─────────────────────────────────────────────
// SETTINGS ROUTES  ← NEW
// ─────────────────────────────────────────────

/**
 * GET /settings
 * Returns all current settings — the app uses this to populate the Settings screen.
 */
app.get('/settings', (req, res) => {
  res.json(getSettings());
});

/**
 * GET /settings/sender
 * Returns just the currently watched sender email.
 */
app.get('/settings/sender', (req, res) => {
  const allowedSender = getAllowedSender();
  res.json({
    allowedSender: allowedSender || null,
    isSet: !!allowedSender,
  });
});

/**
 * POST /settings/sender
 * App sends { "senderEmail": "someone@gmail.com" } to update the watched sender.
 * If the poller is running, it restarts automatically with the new email.
 *
 * Body: { senderEmail: string }
 */
app.post('/settings/sender', (req, res) => {
  const { senderEmail } = req.body;

  if (!senderEmail) {
    return res.status(400).json({ error: 'senderEmail is required in request body' });
  }

  try {
    setAllowedSender(senderEmail);

    // If poller is running, restart it so it picks up the new sender immediately
    if (pollerActive && cronJob) {
      cronJob.stop();
      cronJob = null;
      pollerActive = false;

      console.log('🔄 Restarting poller with new sender email...');

      const intervalMinutes = parseInt(process.env.POLL_INTERVAL_MINUTES || '1', 10);
      const cronExpression = `*/${intervalMinutes} * * * *`;

      checkAndReply(oauth2Client).catch(console.error);
      cronJob = cron.schedule(cronExpression, () => {
        checkAndReply(oauth2Client).catch(console.error);
      });
      pollerActive = true;

      console.log(`✅ Poller restarted — now watching: ${senderEmail}`);
    }

    res.json({
      message: `Sender email updated successfully`,
      allowedSender: senderEmail,
      pollerRestarted: pollerActive,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────
// EMAIL POLLER ROUTES
// ─────────────────────────────────────────────

/**
 * POST /poller/start
 * Starts the auto-reply poller.
 */
app.post('/poller/start', (req, res) => {
  if (pollerActive) {
    return res.json({ message: 'Poller is already running', active: true });
  }

  if (!process.env.GOOGLE_REFRESH_TOKEN) {
    return res.status(401).json({
      error: 'Not authenticated. Visit /auth/start first to authorize Gmail access.',
    });
  }

  const allowedSender = getAllowedSender();
  if (!allowedSender) {
    return res.status(400).json({
      error: 'No sender email set. POST to /settings/sender first.',
    });
  }

  const intervalMinutes = parseInt(process.env.POLL_INTERVAL_MINUTES || '1', 10);
  const cronExpression = `*/${intervalMinutes} * * * *`;

  console.log(`\n🚀 Starting poller (every ${intervalMinutes} min) watching: ${allowedSender}`);

  // Run once immediately
  checkAndReply(oauth2Client).catch(console.error);

  // Then run on schedule
  cronJob = cron.schedule(cronExpression, () => {
    checkAndReply(oauth2Client).catch(console.error);
  });

  pollerActive = true;

  res.json({
    message: `Poller started. Checking every ${intervalMinutes} minute(s).`,
    active: true,
    allowedSender,
    myEmail: process.env.MY_EMAIL,
    intervalMinutes,
  });
});

/**
 * POST /poller/stop
 * Stops the auto-reply poller.
 */
app.post('/poller/stop', (req, res) => {
  if (!pollerActive) {
    return res.json({ message: 'Poller is not running', active: false });
  }

  if (cronJob) {
    cronJob.stop();
    cronJob = null;
  }

  pollerActive = false;
  console.log('⏹️  Email poller stopped.');

  res.json({ message: 'Email poller stopped.', active: false });
});

/**
 * GET /poller/status
 * Returns current poller state — the Home screen polls this every few seconds.
 */
app.get('/poller/status', (req, res) => {
  res.json({
    active: pollerActive,
    allowedSender: getAllowedSender(),
    myEmail: process.env.MY_EMAIL,
    intervalMinutes: process.env.POLL_INTERVAL_MINUTES || '1',
    authenticated: !!process.env.GOOGLE_REFRESH_TOKEN,
  });
});

/**
 * POST /poller/check-now
 * Manually triggers one email check immediately.
 */
app.post('/poller/check-now', async (req, res) => {
  if (!process.env.GOOGLE_REFRESH_TOKEN) {
    return res.status(401).json({
      error: 'Not authenticated. Visit /auth/start first.',
    });
  }

  const allowedSender = getAllowedSender();
  if (!allowedSender) {
    return res.status(400).json({
      error: 'No sender email set. POST to /settings/sender first.',
    });
  }

  try {
    const result = await checkAndReply(oauth2Client);
    res.json({ message: 'Email check complete', ...result });
  } catch (error) {
    res.status(500).json({ error: 'Email check failed', details: error.message });
  }
});

/**
 * POST /poller/debug-reply
 * Preview the auto-reply message without sending anything.
 * Body: { senderName, subject }
 */
app.post('/poller/debug-reply', (req, res) => {
  const { generateReplyMessage } = require('./replyGenerator');
  const senderName = req.body.senderName || 'Test User';
  const subject = req.body.subject || 'Test Subject';
  const preview = generateReplyMessage(senderName, subject);
  res.json({ preview, senderName, subject });
});

// ─────────────────────────────────────────────
// HEALTH CHECK
// ─────────────────────────────────────────────

app.get('/', (req, res) => {
  res.json({
    service: 'Gmail Auto-Reply Backend',
    status: 'running',
    endpoints: {
      'GET  /': 'Health check',
      'GET  /auth/start': 'Get Google OAuth2 login URL',
      'GET  /auth/callback': 'OAuth2 callback (called by Google)',
      'GET  /auth/status': 'Check if backend is authenticated',
      'GET  /settings': 'Get all settings',
      'GET  /settings/sender': 'Get watched sender email',
      'POST /settings/sender': 'Set watched sender email  { senderEmail }',
      'GET  /poller/status': 'Get poller status',
      'POST /poller/start': 'Start auto-reply poller',
      'POST /poller/stop': 'Stop auto-reply poller',
      'POST /poller/check-now': 'Trigger one manual email check',
      'POST /poller/debug-reply': 'Preview reply without sending',
    },
  });
});

/**
 * POST /poller/fetch-emails
 * Add this route to your existing gmail-backend/src/index.js
 * Place it after the /poller/check-now route
 */
app.post('/poller/fetch-emails', async (req, res) => {
  if (!process.env.GOOGLE_REFRESH_TOKEN) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }

  const allowedSender = getAllowedSender();
  if (!allowedSender) {
    return res.status(400).json({ error: 'No sender email set.' });
  }

  try {
    const { ensureFreshToken } = require('./auth');
    const { fetchUnreadEmailsFromSender, markAsRead } = require('./gmailService');

    await ensureFreshToken(oauth2Client);
    const emails = await fetchUnreadEmailsFromSender(oauth2Client, allowedSender);

    // Mark as read so we don't fetch them again next time
    for (const email of emails) {
      await markAsRead(oauth2Client, email.id);
    }

    res.json({
      found: emails.length,
      emails: emails.map(e => ({
        id: e.id,
        senderName: e.senderName,
        senderEmail: e.senderEmail,
        subject: e.subject,
        snippet: e.snippet,
        date: e.date,
      })),
    });
  } catch (error) {
    console.error('fetch-emails error:', error.message);
    res.status(500).json({ error: 'Failed to fetch emails', details: error.message });
  }
});

// ─────────────────────────────────────────────
// START SERVER
// ─────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n🌐 Gmail Auto-Reply Backend running at http://localhost:${PORT}`);
  console.log(`\n📋 Status:`);
  console.log(`   Authenticated : ${!!process.env.GOOGLE_REFRESH_TOKEN ? '✅ Yes' : '❌ No — visit /auth/start'}`);
  console.log(`   My email      : ${process.env.MY_EMAIL || '(not set)'}`);
  console.log(`   Watching      : ${getAllowedSender() || '(not set — use app Settings tab)'}`);
  console.log(`\n👉 App endpoints ready at http://localhost:${PORT}\n`);
});