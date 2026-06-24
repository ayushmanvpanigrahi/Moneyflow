// src/store/transactionStore.ts
// Manages all pending/acknowledged transactions in memory.
// In future this can be replaced with SQLite or AsyncStorage for persistence.

export type Category =
  | 'Food'
  | 'Transport'
  | 'Shopping'
  | 'Rent'
  | 'Health'
  | 'Education'
  | 'Investment'
  | 'Entertainment'
  | 'Other'
  | null;

export type TransactionType = 'debited' | 'credited' | 'unknown';

export type Transaction = {
  id: string;
  senderEmail: string;
  senderName: string;
  subject: string;
  amount: string;        // e.g. "1,200.00"
  currency: string;      // e.g. "₹"
  type: TransactionType; // debited or credited
  date: string;          // formatted date string
  time: string;          // formatted time string
  rawSnippet: string;    // original email snippet
  category: Category;
  acknowledged: boolean;
  receivedAt: number;    // timestamp
};

// In-memory store
let transactions: Transaction[] = [];
let listeners: (() => void)[] = [];

/** Subscribe to store changes */
export function subscribe(listener: () => void) {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter(l => l !== listener);
  };
}

function notify() {
  listeners.forEach(l => l());
}

/** Add a new transaction to the store */
export function addTransaction(tx: Transaction) {
  // Avoid duplicates by id
  if (transactions.find(t => t.id === tx.id)) return;
  transactions = [tx, ...transactions];
  notify();
}

/** Get all pending (unacknowledged) transactions */
export function getPendingTransactions(): Transaction[] {
  return transactions.filter(t => !t.acknowledged);
}

/** Get all transactions */
export function getAllTransactions(): Transaction[] {
  return [...transactions];
}

/** Acknowledge a transaction (mark as done) */
export function acknowledgeTransaction(id: string) {
  transactions = transactions.map(t =>
    t.id === id ? {...t, acknowledged: true} : t,
  );
  notify();
}

/** Set category for a transaction */
export function categorizeTransaction(id: string, category: Category) {
  transactions = transactions.map(t =>
    t.id === id ? {...t, category, acknowledged: true} : t,
  );
  notify();
}

/** Get count of pending transactions */
export function getPendingCount(): number {
  return transactions.filter(t => !t.acknowledged).length;
}

/** Clear all transactions (for testing) */
export function clearAll() {
  transactions = [];
  notify();
}
