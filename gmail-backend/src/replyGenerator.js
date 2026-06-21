// src/replyGenerator.js

/**
 * Generates a warm, personalized auto-reply message.
 * @param {string} senderName - The name of the person who emailed you
 * @param {string} subject - The subject of their email
 * @returns {string} - The reply message body
 */
function generateReplyMessage(senderName, subject) {
  // Use just the first name if full name is provided
  const firstName = senderName.split(' ')[0];

  const replyBody = `Hey ${firstName},

Thank you so much for reaching out and replying to me! 😊 I truly appreciate you taking the time to send me a message — it means a lot.

I've received your email regarding "${subject}" and I'm going over it carefully. I want to make sure I give you a thoughtful and complete response, so please bear with me for a short while.

Here's what you can expect from me:
  • A detailed reply addressing everything you've mentioned
  • Any resources or information that might be helpful for you
  • My honest thoughts and feedback on the topic

In the meantime, if anything urgent comes up or you have additional questions, feel free to drop another email — I'm always happy to hear from you!

Once again, thank you for connecting with me. I'm looking forward to our continued conversation. 🙌

Warm regards,
Ayushman Panigrahi
ayushmanpanigrahi2147@gmail.com

---
⚡ This is an automated acknowledgment. A personal reply is on its way soon!`;

  return replyBody;
}

module.exports = { generateReplyMessage };
