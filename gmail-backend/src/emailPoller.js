// src/emailPoller.js
const { fetchUnreadEmailsFromSender, sendReply, markAsRead } = require('./gmailService');
const { generateReplyMessage } = require('./replyGenerator');
const { ensureFreshToken } = require('./auth');
const { getAllowedSender } = require('./settingsStore');

// Track already-replied message IDs in memory (prevents double-reply in same session)
const repliedMessageIds = new Set();

/**
 * Core function: checks for new emails from the allowed sender
 * and sends auto-replies to each unread one.
 * Reads the sender email dynamically from settingsStore — so changes
 * made via the app Settings tab take effect immediately.
 */
async function checkAndReply(auth) {
  // Always read from settingsStore — NOT from process.env directly
  const allowedSender = getAllowedSender();

  if (!allowedSender) {
    console.log('⚠️  No sender email configured. Set one in the app Settings tab.');
    return { checked: false, repliedCount: 0, reason: 'No sender email set' };
  }

  console.log(`\n🔍 [${new Date().toLocaleTimeString()}] Checking emails from: ${allowedSender}`);

  try {
    // Refresh access token via IPv4 before any Gmail API call
    await ensureFreshToken(auth);

    const emails = await fetchUnreadEmailsFromSender(auth, allowedSender);

    if (emails.length === 0) {
      console.log('📭 No new unread emails from the allowed sender.');
      return { checked: true, repliedCount: 0 };
    }

    console.log(`📬 Found ${emails.length} unread email(s) from ${allowedSender}`);

    let repliedCount = 0;

    for (const email of emails) {
      // Skip if we already replied in this session
      if (repliedMessageIds.has(email.id)) {
        console.log(`⏭️  Already replied to message ${email.id} — skipping.`);
        continue;
      }

      // Safety check: make sure the email is truly from the allowed sender
      if (!email.senderEmail.toLowerCase().includes(allowedSender.toLowerCase())) {
        console.log(`🚫 Skipping email from unauthorized sender: ${email.senderEmail}`);
        continue;
      }

      console.log(`📧 Processing: "${email.subject}" from ${email.senderName}`);

      // Generate personalized reply
      const replyBody = generateReplyMessage(email.senderName, email.subject);

      // Send the reply
      await sendReply(auth, email, replyBody);

      // Mark original as read so it won't be picked up again
      await markAsRead(auth, email.id);

      // Remember this ID for this session
      repliedMessageIds.add(email.id);

      repliedCount++;

      console.log(`✅ Successfully replied to: "${email.subject}"`);
    }

    return { checked: true, repliedCount };

  } catch (error) {
    console.error('❌ Error during email check:', error.message);
    throw error;
  }
}

module.exports = { checkAndReply };