// src/auth.js
// Force IPv4 — fixes "Premature close" on all Google API calls
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

// Patch global HTTPS/HTTP agents to force IPv4 at the socket level.
// googleapis / google-auth-library bypass dns.setDefaultResultOrder(), so this is required.
const https = require('https');
const http = require('http');
https.globalAgent = new https.Agent({ family: 4 });
http.globalAgent = new http.Agent({ family: 4 });


const { google } = require('googleapis');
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
 * Makes a direct IPv4-forced HTTPS POST to Google's token endpoint.
 * Used for both initial code exchange AND token refresh.
 */
function makeTokenRequest(postData) {
  return new Promise((resolve, reject) => {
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
      req.destroy(new Error('Token request timed out after 15s'));
    });

    req.write(postData);
    req.end();
  });
}

/**
 * Exchanges an authorization code for tokens using a direct HTTPS POST.
 * Bypasses the googleapis library to avoid IPv6 / premature-close issues.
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

  const tokens = await makeTokenRequest(postData);
  oauth2Client.setCredentials(tokens);
  return tokens;
}

/**
 * Refreshes the access token using our IPv4-forced HTTPS method.
 * Bypasses the googleapis library's internal refresh which causes "Premature close".
 */
async function refreshAccessToken(oauth2Client) {
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  if (!refreshToken) {
    throw new Error('No refresh token available. Please re-authenticate via /auth/start');
  }

  console.log('🔁 Refreshing access token (direct HTTPS)...');

  const postData = querystring.stringify({
    client_id: process.env.GOOGLE_CLIENT_ID,
    client_secret: process.env.GOOGLE_CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

  const tokens = await makeTokenRequest(postData);

  // Apply fresh access token to the googleapis client
  oauth2Client.setCredentials({
    access_token: tokens.access_token,
    refresh_token: refreshToken, // refresh_token is not returned on refresh — keep the existing one
    expiry_date: Date.now() + (tokens.expires_in * 1000),
  });

  console.log('✅ Access token refreshed successfully.');
  return tokens;
}

/**
 * Ensures the oauth2Client has a valid, non-expired access token
 * before making any Gmail API calls.
 * Call this at the start of every poller cycle.
 */
async function ensureFreshToken(oauth2Client) {
  const credentials = oauth2Client.credentials;
  const isExpired = !credentials.access_token ||
    (credentials.expiry_date && credentials.expiry_date <= Date.now() + 60000); // refresh 1 min early

  if (isExpired) {
    await refreshAccessToken(oauth2Client);
  }
}

module.exports = {
  createOAuth2Client,
  getAuthUrl,
  getTokensFromCode,
  refreshAccessToken,
  ensureFreshToken,
};