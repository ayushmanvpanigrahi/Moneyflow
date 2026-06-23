// src/settingsStore.js
// Manages app settings (sender email, etc.) in memory,
// persisted to settings.json so they survive server restarts.

const fs = require('fs');
const path = require('path');

const SETTINGS_FILE = path.join(__dirname, '..', 'settings.json');

// Default settings — pulled from .env as fallback
let settings = {
  allowedSender: process.env.ALLOWED_SENDER || '',
  myEmail: process.env.MY_EMAIL || '',
  updatedAt: null,
};

/**
 * Load settings from disk on startup.
 * If settings.json doesn't exist yet, uses the defaults above.
 */
function loadSettings() {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const raw = fs.readFileSync(SETTINGS_FILE, 'utf8');
      const saved = JSON.parse(raw);
      settings = { ...settings, ...saved };
      console.log('📂 Settings loaded from disk:', settings);
    } else {
      console.log('📂 No settings.json found — using .env defaults');
    }
  } catch (err) {
    console.error('⚠️  Failed to load settings.json:', err.message);
  }
}

/**
 * Save current settings to disk so they survive server restarts.
 */
function saveSettings() {
  try {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8');
    console.log('💾 Settings saved to disk.');
  } catch (err) {
    console.error('⚠️  Failed to save settings.json:', err.message);
  }
}

/**
 * Get the current allowed sender email.
 */
function getAllowedSender() {
  return settings.allowedSender;
}

/**
 * Update the allowed sender email.
 * Validates it looks like an email before saving.
 */
function setAllowedSender(email) {
  if (!email || !email.includes('@')) {
    throw new Error('Invalid email address');
  }
  settings.allowedSender = email.trim().toLowerCase();
  settings.updatedAt = new Date().toISOString();
  saveSettings();
  console.log(`✅ Allowed sender updated to: ${settings.allowedSender}`);
}

/**
 * Get all current settings (safe to send to the app).
 */
function getSettings() {
  return {
    allowedSender: settings.allowedSender,
    myEmail: settings.myEmail,
    updatedAt: settings.updatedAt,
  };
}

// Load from disk immediately when this module is first imported
loadSettings();

module.exports = { getAllowedSender, setAllowedSender, getSettings };
