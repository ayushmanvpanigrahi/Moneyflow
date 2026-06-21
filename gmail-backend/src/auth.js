// src/auth.js
// Force IPv4 — fixes "Premature close" on localhost OAuth token exchange
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const { google } = require('googleapis');
const https = require('https');
const querystring = require('querystring');
require('dotenv').config();

/**
 * Creates and returns a configured OAuth2 client.
 */
function createOAuth2Client() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );

  if (process.env.GOOGLE_REFRESH_TOKEN) {
    oauth2Client.setCredentials({
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
    });
  }

  return oauth2Client;
}

/**
 * Generates the Google OAuth2 authorization URL.
 */
function getAuthUrl(oauth2Client) {
  const SCOPES = [
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/gmail.modify',
  ];

  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });
}

/**
 * Exchanges an authorization code for tokens using a direct HTTPS POST.
 * Bypasses the googleapis library entirely to avoid IPv6 / premature-close issues.
 * The code is single-use — this function must only be called ONCE per code.
 */
async function getTokensFromCode(oauth2Client, code) {
  console.log('🔄 Exchanging authorization code for tokens (direct HTTPS)...');

  const postData = querystring.stringify({
    code,
    client_id: process.env.GOOGLE_CLIENT_ID,
    client_secret: process.env.GOOGLE_CLIENT_SECRET,
    redirect_uri: process.env.GOOGLE_REDIRECT_URI,
    grant_type: 'authorization_code',
  });

  const tokens = await new Promise((resolve, reject) => {
    const options = {
      hostname: 'oauth2.googleapis.com',
      path: '/token',
      method: 'POST',
      family: 4, // Force IPv4 to avoid premature close on dual-stack systems
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(postData),
        'Connection': 'close',
      },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        console.log(`📡 Token endpoint responded with HTTP ${res.statusCode}`);
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) {
            console.error('❌ Google token error:', parsed.error, '-', parsed.error_description);
            console.error('   Raw response:', data);
            return reject(new Error(`Google error: ${parsed.error_description || parsed.error}`));
          }
          resolve(parsed);
        } catch (e) {
          reject(new Error('Failed to parse token response: ' + data));
        }
      });
    });

    req.on('error', (err) => {
      console.error('❌ HTTPS request error during token exchange:', err.message);
      reject(err);
    });

    req.setTimeout(15000, () => {
      req.destroy(new Error('Token exchange request timed out after 15s'));
    });

    req.write(postData);
    req.end();
  });

  // Apply tokens to the shared googleapis client so it can make authenticated calls
  oauth2Client.setCredentials(tokens);
  return tokens;
}

module.exports = { createOAuth2Client, getAuthUrl, getTokensFromCode };