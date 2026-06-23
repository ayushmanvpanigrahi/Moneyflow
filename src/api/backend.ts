// src/api/backend.ts
// All HTTP calls to the Gmail Auto-Reply backend.
// Change BASE_URL to your computer's local IP when testing on a physical device.
// Use 10.0.2.2 for Android emulator (it maps to your PC's localhost).

import axios from 'axios';

export const BASE_URL = 'http://localhost:3000';// Android emulator → your PC
// If using a real phone on same WiFi, replace with your PC's local IP:
// export const BASE_URL = 'http://192.168.1.XXX:3000';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
});

// ─── Auth ───────────────────────────────────────

/** Check if the backend is authenticated with Gmail */
export const checkAuthStatus = async () => {
  const res = await api.get('/auth/status');
  return res.data as { authenticated: boolean; myEmail: string | null };
};

// ─── Settings ───────────────────────────────────

/** Get all settings (sender email, my email, etc.) */
export const getSettings = async () => {
  const res = await api.get('/settings');
  return res.data as {
    allowedSender: string;
    myEmail: string;
    updatedAt: string | null;
  };
};

/** Get just the watched sender email */
export const getSenderEmail = async () => {
  const res = await api.get('/settings/sender');
  return res.data as { allowedSender: string | null; isSet: boolean };
};

/** Update the watched sender email */
export const setSenderEmail = async (senderEmail: string) => {
  const res = await api.post('/settings/sender', { senderEmail });
  return res.data as {
    message: string;
    allowedSender: string;
    pollerRestarted: boolean;
  };
};

// ─── Poller ─────────────────────────────────────

/** Get current poller status */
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

/** Start the auto-reply poller */
export const startPoller = async () => {
  const res = await api.post('/poller/start');
  return res.data;
};

/** Stop the auto-reply poller */
export const stopPoller = async () => {
  const res = await api.post('/poller/stop');
  return res.data;
};

/** Manually trigger one email check right now */
export const checkNow = async () => {
  const res = await api.post('/poller/check-now');
  return res.data as { message: string; checked: boolean; repliedCount: number };
};
