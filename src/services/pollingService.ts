// src/services/pollingService.ts
// Polls the backend every minute for new emails.
// When found: parses them → adds to store → fires notifications.

import {fetchNewEmails} from '../api/backend';
import {parseEmailToTransaction} from './emailParser';
import {addTransaction, getPendingCount} from '../store/transactionStore';
import {showPendingNotifications} from './notificationService';

let pollingInterval: ReturnType<typeof setInterval> | null = null;
let isPolling = false;

/**
 * Run one polling cycle:
 * 1. Fetch new emails from backend
 * 2. Parse each into a Transaction
 * 3. Add to store
 * 4. Fire notifications
 */
export async function runPollingCycle() {
  try {
    console.log('🔄 Polling for new emails...');
    const result = await fetchNewEmails();

    if (result.found > 0) {
      console.log(`📬 Found ${result.found} new email(s)`);

      for (const email of result.emails) {
        const transaction = parseEmailToTransaction(email);
        addTransaction(transaction);
      }

      // Fire notifications for all pending transactions
      await showPendingNotifications();
    } else {
      console.log('📭 No new emails');
    }
  } catch (err: any) {
    console.error('Polling error:', err?.message || err);
  }
}

/**
 * Start polling every intervalMs milliseconds
 */
export function startPolling(intervalMs = 60000) {
  if (isPolling) return;
  isPolling = true;

  console.log(`🚀 Starting email polling every ${intervalMs / 1000}s`);

  // Run immediately on start
  runPollingCycle();

  // Then on schedule
  pollingInterval = setInterval(runPollingCycle, intervalMs);
}

/**
 * Stop polling
 */
export function stopPolling() {
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }
  isPolling = false;
  console.log('⏹ Polling stopped');
}

export function isCurrentlyPolling() {
  return isPolling;
}
