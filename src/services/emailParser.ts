// src/services/emailParser.ts
// Parses bank/transaction emails to extract amount, type (debit/credit), date, time.
// Works with common Indian bank email formats (SBI, HDFC, ICICI, Kotak, etc.)

import {Transaction, TransactionType} from '../store/transactionStore';

/**
 * Generates a unique ID for a transaction
 */
function generateId(): string {
  return `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Extracts the transaction amount from email text.
 * Handles formats like: ₹1,200.00 | Rs.500 | INR 2500 | 1200.50
 */
function extractAmount(text: string): {amount: string; currency: string} {
  const patterns = [
    /(?:₹|Rs\.?|INR)\s?([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s?(?:₹|Rs\.?|INR)/i,
    /(?:amount|amt)[:\s]+(?:₹|Rs\.?|INR)?\s?([\d,]+(?:\.\d{1,2})?)/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return {
        amount: match[1].replace(/,/g, ''),
        currency: '₹',
      };
    }
  }

  return {amount: '0.00', currency: '₹'};
}

/**
 * Determines if transaction is debit or credit
 */
function extractType(text: string): TransactionType {
  const lower = text.toLowerCase();

  const debitWords = ['debited', 'debit', 'withdrawn', 'paid', 'sent', 'spent', 'purchase', 'payment'];
  const creditWords = ['credited', 'credit', 'received', 'deposited', 'refund', 'cashback', 'added'];

  for (const word of debitWords) {
    if (lower.includes(word)) return 'debited';
  }
  for (const word of creditWords) {
    if (lower.includes(word)) return 'credited';
  }

  return 'unknown';
}

/**
 * Formats a date string nicely
 */
function formatDate(dateStr: string): {date: string; time: string} {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) throw new Error('Invalid date');

    const date = d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const time = d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    return {date, time};
  } catch {
    const now = new Date();
    return {
      date: now.toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'}),
      time: now.toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit', hour12: true}),
    };
  }
}

/**
 * Main parser — converts a raw email object into a Transaction
 */
export function parseEmailToTransaction(email: {
  id: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  snippet: string;
  date: string;
}): Transaction {
  // Combine subject + snippet for better parsing
  const fullText = `${email.subject} ${email.snippet}`;

  const {amount, currency} = extractAmount(fullText);
  const type = extractType(fullText);
  const {date, time} = formatDate(email.date);

  return {
    id: email.id || generateId(),
    senderEmail: email.senderEmail,
    senderName: email.senderName,
    subject: email.subject,
    amount,
    currency,
    type,
    date,
    time,
    rawSnippet: email.snippet,
    category: null,
    acknowledged: false,
    receivedAt: Date.now(),
  };
}
