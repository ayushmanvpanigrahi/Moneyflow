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
