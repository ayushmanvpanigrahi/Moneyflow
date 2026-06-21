// src/index.js
// Force IPv4 globally — fixes "Premature close" on Google APIs (googleapis uses its own HTTP agent)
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
 * STEP 1: Start OAuth2 login flow
 * Visit this URL in your browser to authorize Gmail access
 * GET /auth/start
 */
app.get('/auth/start', (req, res) => {
  const authUrl = getAuthUrl(oauth2Client);
  console.log('\n🔐 Auth URL generated. Open this in your browser:\n', authUrl);
  res.json({
    message: 'Open this URL in your browser to authorize Gmail access',
    authUrl,
  });
});

/**
 * STEP 2: Google redirects here after the user approves access
 * GET /auth/callback?code=...
 */
app.get('/auth/callback', async (req, res) => {
  const { code } = req.query;

  if (!code) {
    return res.status(400).json({ error: 'No authorization code received' });
  }

  try {
    const tokens = await getTokensFromCode(oauth2Client, code);

    console.log('\n✅ Authentication successful!');
    console.log('📋 Your refresh token (save this in .env as GOOGLE_REFRESH_TOKEN):');
    console.log(tokens.refresh_token || '(no new refresh token — existing one still works)');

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

// ─────────────────────────────────────────────
// EMAIL POLLER ROUTES
// ─────────────────────────────────────────────

/**
 * Start the auto-reply poller
 * POST /poller/start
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

  const intervalMinutes = parseInt(process.env.POLL_INTERVAL_MINUTES || '1', 10);
  const cronExpression = `*/${intervalMinutes} * * * *`;

  console.log(`\n🚀 Starting email poller (every ${intervalMinutes} minute(s))...`);

  // Run once immediately
  checkAndReply(oauth2Client).catch(console.error);

  // Then run on schedule
  cronJob = cron.schedule(cronExpression, () => {
    checkAndReply(oauth2Client).catch(console.error);
  });

  pollerActive = true;

  res.json({
    message: `Email poller started. Checking every ${intervalMinutes} minute(s).`,
    active: true,
    allowedSender: process.env.ALLOWED_SENDER,
    myEmail: process.env.MY_EMAIL,
    intervalMinutes,
  });
});

/**
 * Stop the auto-reply poller
 * POST /poller/stop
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
 * Get poller status
 * GET /poller/status
 */
app.get('/poller/status', (req, res) => {
  res.json({
    active: pollerActive,
    allowedSender: process.env.ALLOWED_SENDER,
    myEmail: process.env.MY_EMAIL,
    intervalMinutes: process.env.POLL_INTERVAL_MINUTES || '1',
    authenticated: !!process.env.GOOGLE_REFRESH_TOKEN,
  });
});

/**
 * Manually trigger a single email check
 * POST /poller/check-now
 */
app.post('/poller/check-now', async (req, res) => {
  if (!process.env.GOOGLE_REFRESH_TOKEN) {
    return res.status(401).json({
      error: 'Not authenticated. Visit /auth/start first.',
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
 * Preview the auto-reply message without sending anything
 * POST /poller/debug-reply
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
      'GET  /auth/start': 'Start Gmail OAuth2 flow',
      'GET  /auth/callback': 'OAuth2 callback (handled by Google)',
      'GET  /poller/status': 'Check poller status',
      'POST /poller/start': 'Start auto-reply poller',
      'POST /poller/stop': 'Stop auto-reply poller',
      'POST /poller/check-now': 'Manually trigger an email check',
    },
  });
});

// ─────────────────────────────────────────────
// START SERVER
// ─────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n🌐 Gmail Auto-Reply Backend running at http://localhost:${PORT}`);
  console.log(`\n📋 Setup checklist:`);
  console.log(`   1. Copy .env.example to .env and fill in your Google credentials`);
  console.log(`   2. Visit http://localhost:${PORT}/auth/start to authorize Gmail`);
  console.log(`   3. Copy the refresh_token into .env`);
  console.log(`   4. POST to http://localhost:${PORT}/poller/start to begin auto-replies`);
  console.log(`\n🎯 Monitoring: ${process.env.MY_EMAIL || '(set MY_EMAIL in .env)'}`);
  console.log(`🎯 Allowed sender: ${process.env.ALLOWED_SENDER || '(set ALLOWED_SENDER in .env)'}\n`);
});