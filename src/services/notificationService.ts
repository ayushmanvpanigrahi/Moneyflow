// src/services/notificationService.ts
// Handles all push notifications using @notifee/react-native
// Features: sound, vibration, persistent, action buttons, queue support

import notifee, {
  AndroidImportance,
  AndroidVisibility,
  EventType,
  AndroidNotificationSetting,
  AuthorizationStatus,
} from '@notifee/react-native';
import {
  Transaction,
  getPendingTransactions,
  acknowledgeTransaction,
  categorizeTransaction,
  Category,
} from '../store/transactionStore';

const CHANNEL_ID = 'moneyflow_transactions';
const CHANNEL_NAME = 'Transaction Alerts';

/**
 * Creates the Android notification channel (required for Android 8+)
 * Must be called once on app start.
 */
export async function setupNotificationChannel() {
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: CHANNEL_NAME,
    importance: AndroidImportance.HIGH,
    visibility: AndroidVisibility.PUBLIC,
    sound: 'default',
    vibration: true,
    vibrationPattern: [300, 500, 300, 500], // buzz pattern
    lights: true,
    lightColor: '#4F46E5',
  });
}

/**
 * Requests notification permission (Android 13+)
 */
export async function requestNotificationPermission(): Promise<boolean> {
  const settings = await notifee.requestPermission();
  return settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
}

/**
 * Fires a transaction notification for a single transaction.
 * Shows amount, type, sender, date/time, and action buttons.
 */
export async function showTransactionNotification(
  transaction: Transaction,
  currentIndex: number,
  totalPending: number,
) {
  const typeEmoji = transaction.type === 'credited' ? '💚' : transaction.type === 'debited' ? '🔴' : '💳';
  const typeLabel = transaction.type === 'credited' ? 'Credited' : transaction.type === 'debited' ? 'Debited' : 'Transaction';

  const title = totalPending > 1
    ? `⚠️ ${totalPending} Pending Transactions`
    : `${typeEmoji} Transaction Alert`;

  const body = `${typeEmoji} ${transaction.currency}${parseFloat(transaction.amount).toLocaleString('en-IN')} ${typeLabel}\nFrom: ${transaction.senderName || transaction.senderEmail}\n${transaction.date} • ${transaction.time}`;

  const subtitle = totalPending > 1
    ? `Transaction ${currentIndex + 1} of ${totalPending} • Awaiting acknowledgment`
    : `Awaiting your acknowledgment`;

  await notifee.displayNotification({
    id: `txn_notif_${transaction.id}`,
    title,
    subtitle,
    body,
    android: {
      channelId: CHANNEL_ID,
      importance: AndroidImportance.HIGH,
      visibility: AndroidVisibility.PUBLIC,
      sound: 'default',
      vibrationPattern: [300, 500, 300, 500],
      ongoing: true,          // persistent — won't dismiss on swipe
      onlyAlertOnce: false,   // always alert
      autoCancel: false,      // stays until user interacts
      showTimestamp: true,
      pressAction: {
        id: 'open_app',
        launchActivity: 'default',
      },
      actions: [
        {
          title: '✅ Acknowledge',
          pressAction: {
            id: 'acknowledge',
          },
        },
        ...(totalPending > 1
          ? [
              {
                title: '⏭ Next',
                pressAction: {
                  id: 'next',
                },
              },
            ]
          : []),
      ],
      // Badge count
      badgeCount: totalPending,
    },
    data: {
      transactionId: transaction.id,
      currentIndex: String(currentIndex),
      totalPending: String(totalPending),
    },
  });
}

/**
 * Shows notifications for ALL pending transactions.
 * Call this whenever a new email is detected.
 */
export async function showPendingNotifications() {
  const pending = getPendingTransactions();

  if (pending.length === 0) {
    await notifee.cancelAllNotifications();
    return;
  }

  // Show notification for the first pending transaction
  await showTransactionNotification(pending[0], 0, pending.length);
}

/**
 * Cancels the notification for a specific transaction
 */
export async function cancelTransactionNotification(transactionId: string) {
  await notifee.cancelNotification(`txn_notif_${transactionId}`);
}

/**
 * Cancels ALL transaction notifications
 */
export async function cancelAllNotifications() {
  await notifee.cancelAllNotifications();
}

/**
 * Handles notification button actions (Acknowledge / Next)
 * Call this from your background event handler.
 */
export async function handleNotificationAction(
  actionId: string,
  transactionId: string,
  currentIndex: number,
) {
  const pending = getPendingTransactions();

  if (actionId === 'acknowledge') {
    // Mark this transaction as acknowledged
    acknowledgeTransaction(transactionId);

    // Cancel this notification
    await cancelTransactionNotification(transactionId);

    // Show next pending if any
    const remaining = getPendingTransactions();
    if (remaining.length > 0) {
      await showTransactionNotification(remaining[0], 0, remaining.length);
    }
  }

  if (actionId === 'next') {
    // Move to next transaction in the queue
    const nextIndex = (currentIndex + 1) % pending.length;
    const nextTx = pending[nextIndex];
    if (nextTx) {
      await cancelTransactionNotification(transactionId);
      await showTransactionNotification(nextTx, nextIndex, pending.length);
    }
  }
}
