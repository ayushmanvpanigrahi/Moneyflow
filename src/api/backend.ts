// src/api/backend.ts
import axios from 'axios';

export const BASE_URL = 'http://localhost:3000';
// For physical device via adb reverse: http://localhost:3000
// For physical device on WiFi: http://YOUR_PC_IP:3000

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
});

// ─── Auth ───────────────────────────────────────

export const checkAuthStatus = async () => {
  const res = await api.get('/auth/status');
  return res.data as {authenticated: boolean; myEmail: string | null};
};

// ─── Settings ───────────────────────────────────

export const getSettings = async () => {
  const res = await api.get('/settings');
  return res.data as {
    allowedSender: string;
    myEmail: string;
    updatedAt: string | null;
  };
};

export const getSenderEmail = async () => {
  const res = await api.get('/settings/sender');
  return res.data as {allowedSender: string | null; isSet: boolean};
};

export const setSenderEmail = async (senderEmail: string) => {
  const res = await api.post('/settings/sender', {senderEmail});
  return res.data as {
    message: string;
    allowedSender: string;
    pollerRestarted: boolean;
  };
};

// ─── Poller ─────────────────────────────────────

export const getPollerStatus = async () => {
  const res = await api.get('/poller/status');
  return res.data as {
    active: boolean;
    allowedSender: string;
    myEmail: string;
    intervalMinutes: string;
    authenticated: boolean;
  };
};

export const startPoller = async () => {
  const res = await api.post('/poller/start');
  return res.data;
};

export const stopPoller = async () => {
  const res = await api.post('/poller/stop');
  return res.data;
};

/**
 * Fetch new emails from backend WITHOUT auto-replying.
 * Returns list of new emails detected since last check.
 */
export const fetchNewEmails = async () => {
  const res = await api.post('/poller/fetch-emails');
  return res.data as {
    found: number;
    emails: Array<{
      id: string;
      senderName: string;
      senderEmail: string;
      subject: string;
      snippet: string;
      date: string;
    }>;
  };
};
