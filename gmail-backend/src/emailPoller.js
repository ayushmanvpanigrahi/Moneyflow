// src/emailPoller.js
const { fetchUnreadEmailsFromSender, sendReply, markAsRead } = require('./gmailService');
const { generateReplyMessage } = require('./replyGenerator');
const { ensureFreshToken } = require('./auth');

// Track already-replied message IDs in memory (so we don't double-reply in same session)
const repliedMessageIds = new Set();

/**
 * Core function: checks for new emails from the allowed sender
 * and sends auto-replies to each unread one.
 */
async function checkAndReply(auth) {
  const allowedSender = process.env.ALLOWED_SENDER;
  const myEmail = process.env.MY_EMAIL;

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

      console.log(`📧 Processing email: "${email.subject}" from ${email.senderName}`);

      // Generate the personalized reply
      const replyBody = generateReplyMessage(email.senderName, email.subject);

      // Send the reply
      await sendReply(auth, email, replyBody);

      // Mark original email as read so it's not picked up again
      await markAsRead(auth, email.id);

      // Remember this message ID for this session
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
