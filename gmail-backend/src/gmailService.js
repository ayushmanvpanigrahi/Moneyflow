// src/gmailService.js
// Uses direct HTTPS calls instead of the googleapis library to avoid
// gzip/ERR_STREAM_PREMATURE_CLOSE errors in gaxios/node-fetch on Windows.
const https = require('https');

/**
 * Makes an authenticated GET request to the Gmail REST API over IPv4.
 */
function gmailGet(accessToken, path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'gmail.googleapis.com',
      path: `/gmail/v1/users/me/${path}`,
      method: 'GET',
      family: 4, // Force IPv4
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
        // Do NOT send Accept-Encoding: gzip — avoids Gunzip premature close bug
      },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) {
            return reject(new Error(`Gmail API error: ${parsed.error.message || JSON.stringify(parsed.error)}`));
          }
          resolve(parsed);
        } catch (e) {
          reject(new Error('Failed to parse Gmail API response: ' + data));
        }
      });
    });

    req.on('error', reject);
    req.setTimeout(15000, () => req.destroy(new Error('Gmail API request timed out')));
    req.end();
  });
}

/**
 * Makes an authenticated POST request to the Gmail REST API over IPv4.
 */
function gmailPost(accessToken, path, body) {
  return new Promise((resolve, reject) => {
    const bodyStr = JSON.stringify(body);

    const options = {
      hostname: 'gmail.googleapis.com',
      path: `/gmail/v1/users/me/${path}`,
      method: 'POST',
      family: 4,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(bodyStr),
        Accept: 'application/json',
      },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) {
            return reject(new Error(`Gmail API error: ${parsed.error.message || JSON.stringify(parsed.error)}`));
          }
          resolve(parsed);
        } catch (e) {
          reject(new Error('Failed to parse Gmail API response: ' + data));
        }
      });
    });

    req.on('error', reject);
    req.setTimeout(15000, () => req.destroy(new Error('Gmail API request timed out')));
    req.write(bodyStr);
    req.end();
  });
}

/**
 * Fetches unread emails from the allowed sender only.
 * Returns an array of parsed email objects.
 */
async function fetchUnreadEmailsFromSender(auth, senderEmail) {
  const accessToken = auth.credentials.access_token;
  const query = encodeURIComponent(`from:${senderEmail} is:unread`);

  const listData = await gmailGet(accessToken, `messages?q=${query}&maxResults=10`);
  const messages = listData.messages || [];

  if (messages.length === 0) return [];

  // Fetch full details for each message
  const emailDetails = await Promise.all(
    messages.map(async (msg) => {
      const detail = await gmailGet(accessToken, `messages/${msg.id}?format=full`);
      return parseEmail(detail);
    })
  );

  return emailDetails;
}

/**
 * Parses a raw Gmail message into a clean object.
 */
function parseEmail(rawMessage) {
  const headers = rawMessage.payload.headers;
  const getHeader = (name) =>
    headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

  const fromHeader = getHeader('From');
  const nameMatch = fromHeader.match(/^([^<]+)</);
  const emailMatch = fromHeader.match(/<([^>]+)>/);

  const senderName = nameMatch ? nameMatch[1].trim() : fromHeader;
  const senderEmail = emailMatch ? emailMatch[1].trim() : fromHeader;

  return {
    id: rawMessage.id,
    threadId: rawMessage.threadId,
    subject: getHeader('Subject'),
    from: fromHeader,
    senderName,
    senderEmail,
    to: getHeader('To'),
    date: getHeader('Date'),
    messageId: getHeader('Message-ID'),
    snippet: rawMessage.snippet,
  };
}

/**
 * Sends a reply email to the given message.
 */
async function sendReply(auth, originalEmail, replyBody) {
  const accessToken = auth.credentials.access_token;

  const replySubject = originalEmail.subject.startsWith('Re:')
    ? originalEmail.subject
    : `Re: ${originalEmail.subject}`;

  const rawEmail = [
    `From: ${process.env.MY_EMAIL}`,
    `To: ${originalEmail.senderEmail}`,
    `Subject: ${replySubject}`,
    `In-Reply-To: ${originalEmail.messageId}`,
    `References: ${originalEmail.messageId}`,
    `Content-Type: text/plain; charset=utf-8`,
    ``,
    replyBody,
  ].join('\r\n');

  const encodedMessage = Buffer.from(rawEmail)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  await gmailPost(accessToken, 'messages/send', {
    raw: encodedMessage,
    threadId: originalEmail.threadId,
  });

  console.log(`✅ Reply sent to: ${originalEmail.senderEmail}`);
}

/**
 * Marks an email as READ so we don't reply to it again.
 */
async function markAsRead(auth, messageId) {
  const accessToken = auth.credentials.access_token;

  await gmailPost(accessToken, `messages/${messageId}/modify`, {
    removeLabelIds: ['UNREAD'],
  });

  console.log(`📖 Marked message ${messageId} as read.`);
}

module.exports = { fetchUnreadEmailsFromSender, sendReply, markAsRead };
