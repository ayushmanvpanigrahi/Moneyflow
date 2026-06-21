// src/gmailService.js
const { google } = require('googleapis');

/**
 * Fetches unread emails from the allowed sender only.
 * Returns an array of parsed email objects.
 */
async function fetchUnreadEmailsFromSender(auth, senderEmail) {
  const gmail = google.gmail({ version: 'v1', auth });

  // Search for UNREAD emails FROM the specific sender only
  const query = `from:${senderEmail} is:unread`;

  const listResponse = await gmail.users.messages.list({
    userId: 'me',
    q: query,
    maxResults: 10,
  });

  const messages = listResponse.data.messages || [];

  if (messages.length === 0) {
    return [];
  }

  // Fetch full details for each message
  const emailDetails = await Promise.all(
    messages.map(async (msg) => {
      const detail = await gmail.users.messages.get({
        userId: 'me',
        id: msg.id,
        format: 'full',
      });
      return parseEmail(detail.data);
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
  // Extract name and email from "Name <email>" format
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
  const gmail = google.gmail({ version: 'v1', auth });

  const replySubject = originalEmail.subject.startsWith('Re:')
    ? originalEmail.subject
    : `Re: ${originalEmail.subject}`;

  // Build the raw RFC 2822 email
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

  // Encode to base64url (required by Gmail API)
  const encodedMessage = Buffer.from(rawEmail)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  await gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw: encodedMessage,
      threadId: originalEmail.threadId,
    },
  });

  console.log(`✅ Reply sent to: ${originalEmail.senderEmail}`);
}

/**
 * Marks an email as READ so we don't reply to it again.
 */
async function markAsRead(auth, messageId) {
  const gmail = google.gmail({ version: 'v1', auth });

  await gmail.users.messages.modify({
    userId: 'me',
    id: messageId,
    requestBody: {
      removeLabelIds: ['UNREAD'],
    },
  });

  console.log(`📖 Marked message ${messageId} as read.`);
}

module.exports = { fetchUnreadEmailsFromSender, sendReply, markAsRead };
