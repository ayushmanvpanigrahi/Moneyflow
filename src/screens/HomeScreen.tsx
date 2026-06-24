// src/screens/HomeScreen.tsx
import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  RefreshControl,
  SafeAreaView,
} from 'react-native';
import {getPollerStatus, startPoller, stopPoller} from '../api/backend';
import {
  getPendingTransactions,
  getAllTransactions,
  acknowledgeTransaction,
  categorizeTransaction,
  subscribe,
  Transaction,
  getPendingCount,
} from '../store/transactionStore';
import {
  startPolling,
  stopPolling,
  isCurrentlyPolling,
} from '../services/pollingService';
import {cancelTransactionNotification, showPendingNotifications} from '../services/notificationService';
import CategoryPicker, {CATEGORIES} from '../components/CategoryPicker';

export default function HomeScreen() {
  const [pollerActive, setPollerActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingTxns, setPendingTxns] = useState<Transaction[]>([]);
  const [allTxns, setAllTxns] = useState<Transaction[]>([]);
  const [backendStatus, setBackendStatus] = useState<any>(null);
  const [categoryPickerTxn, setCategoryPickerTxn] = useState<Transaction | null>(null);

  // Sync with transaction store
  useEffect(() => {
    const unsubscribe = subscribe(() => {
      setPendingTxns(getPendingTransactions());
      setAllTxns(getAllTransactions());
    });
    setPendingTxns(getPendingTransactions());
    setAllTxns(getAllTransactions());
    return unsubscribe;
  }, []);

  const fetchStatus = useCallback(async () => {
    try {
      const data = await getPollerStatus();
      setBackendStatus(data);
      setPollerActive(isCurrentlyPolling());
    } catch (err) {
      console.error('Failed to fetch status:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 10000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const handleTogglePoller = async () => {
    if (!backendStatus?.allowedSender) {
      Alert.alert('No Sender Set', 'Go to Settings and add a sender email first.');
      return;
    }

    setActionLoading(true);
    try {
      if (pollerActive) {
        stopPolling();
        await stopPoller();
        setPollerActive(false);
      } else {
        await startPoller();
        startPolling(60000);
        setPollerActive(true);
      }
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.error || 'Something went wrong');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAcknowledge = async (txn: Transaction) => {
    acknowledgeTransaction(txn.id);
    await cancelTransactionNotification(txn.id);
    await showPendingNotifications();
  };

  const handleCategorize = (txn: Transaction) => {
    setCategoryPickerTxn(txn);
  };

  const handleCategorySelected = async (category: any) => {
    if (!categoryPickerTxn) return;
    categorizeTransaction(categoryPickerTxn.id, category);
    await cancelTransactionNotification(categoryPickerTxn.id);
    await showPendingNotifications();
    setCategoryPickerTxn(null);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.loadingText}>Connecting...</Text>
      </View>
    );
  }

  const pendingCount = pendingTxns.length;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {setRefreshing(true); fetchStatus();}}
            tintColor="#4F46E5"
          />
        }>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Moneyflow</Text>
          {pendingCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{pendingCount}</Text>
            </View>
          )}
        </View>

        {/* Poller Status Card */}
        <View style={[styles.statusCard, pollerActive ? styles.cardActive : styles.cardInactive]}>
          <View style={styles.statusRow}>
            <View style={[styles.dot, pollerActive ? styles.dotOn : styles.dotOff]} />
            <Text style={[styles.statusLabel, pollerActive ? styles.labelOn : styles.labelOff]}>
              {pollerActive ? 'Monitoring Active' : 'Monitoring Paused'}
            </Text>
          </View>
          {backendStatus?.allowedSender ? (
            <Text style={styles.watchingText}>
              👁  Watching: {backendStatus.allowedSender}
            </Text>
          ) : (
            <Text style={styles.noSenderText}>⚠️  No sender set — go to Settings</Text>
          )}
        </View>

        {/* Pending Transactions Section */}
        {pendingCount > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>⚠️  Pending Actions</Text>
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingBadgeText}>{pendingCount} to review</Text>
              </View>
            </View>

            {pendingTxns.map(txn => (
              <PendingTransactionCard
                key={txn.id}
                transaction={txn}
                onAcknowledge={() => handleAcknowledge(txn)}
                onCategorize={() => handleCategorize(txn)}
              />
            ))}
          </View>
        )}

        {/* No pending state */}
        {pendingCount === 0 && allTxns.length > 0 && (
          <View style={styles.allDoneCard}>
            <Text style={styles.allDoneEmoji}>✅</Text>
            <Text style={styles.allDoneTitle}>All caught up!</Text>
            <Text style={styles.allDoneSub}>No pending transactions to review.</Text>
          </View>
        )}

        {/* Start/Stop Button */}
        <TouchableOpacity
          style={[
            styles.mainBtn,
            pollerActive ? styles.btnStop : styles.btnStart,
            actionLoading && styles.btnDisabled,
          ]}
          onPress={handleTogglePoller}
          disabled={actionLoading}
          activeOpacity={0.85}>
          {actionLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.mainBtnText}>
              {pollerActive ? '⏹  Stop Monitoring' : '▶  Start Monitoring'}
            </Text>
          )}
        </TouchableOpacity>

        {/* Transaction History */}
        {allTxns.filter(t => t.acknowledged).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📋 Recent Transactions</Text>
            {allTxns
              .filter(t => t.acknowledged)
              .slice(0, 5)
              .map(txn => (
                <HistoryCard key={txn.id} transaction={txn} />
              ))}
          </View>
        )}

      </ScrollView>

      {/* Category Picker Modal */}
      <CategoryPicker
        visible={!!categoryPickerTxn}
        onSelect={handleCategorySelected}
        onClose={() => setCategoryPickerTxn(null)}
      />
    </SafeAreaView>
  );
}

// ─── Sub-components ──────────────────────────────

function PendingTransactionCard({
  transaction,
  onAcknowledge,
  onCategorize,
}: {
  transaction: Transaction;
  onAcknowledge: () => void;
  onCategorize: () => void;
}) {
  const isDebit = transaction.type === 'debited';
  const isCredit = transaction.type === 'credited';

  return (
    <View style={styles.pendingCard}>
      <View style={styles.txnTop}>
        <Text style={[styles.txnAmount, isDebit ? styles.amountDebit : isCredit ? styles.amountCredit : styles.amountUnknown]}>
          {isDebit ? '↑' : isCredit ? '↓' : '•'} {transaction.currency}
          {parseFloat(transaction.amount).toLocaleString('en-IN')}
        </Text>
        <Text style={[styles.txnType, isDebit ? styles.typeDebit : isCredit ? styles.typeCredit : styles.typeUnknown]}>
          {transaction.type.toUpperCase()}
        </Text>
      </View>

      <Text style={styles.txnSender}>
        From: {transaction.senderName || transaction.senderEmail}
      </Text>
      <Text style={styles.txnDateTime}>
        {transaction.date}  •  {transaction.time}
      </Text>
      <Text style={styles.txnSnippet} numberOfLines={2}>
        {transaction.rawSnippet}
      </Text>

      <View style={styles.txnActions}>
        <TouchableOpacity
          style={styles.categorizeBtn}
          onPress={onCategorize}
          activeOpacity={0.8}>
          <Text style={styles.categorizeBtnText}>🏷  Categorize</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.acknowledgeBtn}
          onPress={onAcknowledge}
          activeOpacity={0.8}>
          <Text style={styles.acknowledgeBtnText}>✓  Acknowledge</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function HistoryCard({transaction}: {transaction: Transaction}) {
  const cat = CATEGORIES.find(c => c.id === transaction.category);
  const isDebit = transaction.type === 'debited';

  return (
    <View style={styles.historyCard}>
      <View style={styles.historyLeft}>
        <Text style={styles.historyEmoji}>{cat?.emoji || '📦'}</Text>
        <View>
          <Text style={styles.historyCategory}>{cat?.label || 'Uncategorized'}</Text>
          <Text style={styles.historyDate}>{transaction.date} • {transaction.time}</Text>
        </View>
      </View>
      <Text style={[styles.historyAmount, isDebit ? styles.amountDebit : styles.amountCredit]}>
        {isDebit ? '-' : '+'}{transaction.currency}{parseFloat(transaction.amount).toLocaleString('en-IN')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F9FAFB'},
  scroll: {padding: 20, paddingBottom: 48},
  centered: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  loadingText: {marginTop: 12, color: '#6B7280'},
  header: {flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 10},
  title: {fontSize: 26, fontWeight: '700', color: '#111827'},
  badge: {
    backgroundColor: '#EF4444',
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: {color: '#fff', fontSize: 13, fontWeight: '700'},
  statusCard: {borderRadius: 16, padding: 16, marginBottom: 20, borderWidth: 1.5},
  cardActive: {backgroundColor: '#ECFDF5', borderColor: '#6EE7B7'},
  cardInactive: {backgroundColor: '#F3F4F6', borderColor: '#E5E7EB'},
  statusRow: {flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8},
  dot: {width: 10, height: 10, borderRadius: 5},
  dotOn: {backgroundColor: '#10B981'},
  dotOff: {backgroundColor: '#9CA3AF'},
  statusLabel: {fontSize: 16, fontWeight: '600'},
  labelOn: {color: '#065F46'},
  labelOff: {color: '#374151'},
  watchingText: {fontSize: 13, color: '#059669'},
  noSenderText: {fontSize: 13, color: '#DC2626'},
  section: {marginBottom: 24},
  sectionHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12},
  sectionTitle: {fontSize: 16, fontWeight: '700', color: '#111827'},
  pendingBadge: {backgroundColor: '#FEF3C7', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3},
  pendingBadgeText: {fontSize: 12, fontWeight: '600', color: '#92400E'},
  pendingCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  txnTop: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6},
  txnAmount: {fontSize: 22, fontWeight: '700'},
  amountDebit: {color: '#EF4444'},
  amountCredit: {color: '#10B981'},
  amountUnknown: {color: '#6B7280'},
  txnType: {fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6},
  typeDebit: {backgroundColor: '#FEE2E2', color: '#DC2626'},
  typeCredit: {backgroundColor: '#D1FAE5', color: '#065F46'},
  typeUnknown: {backgroundColor: '#F3F4F6', color: '#6B7280'},
  txnSender: {fontSize: 13, color: '#374151', fontWeight: '500', marginBottom: 2},
  txnDateTime: {fontSize: 12, color: '#9CA3AF', marginBottom: 6},
  txnSnippet: {fontSize: 12, color: '#6B7280', lineHeight: 17, marginBottom: 12},
  txnActions: {flexDirection: 'row', gap: 10},
  categorizeBtn: {
    flex: 1,
    backgroundColor: '#EEF2FF',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  categorizeBtnText: {fontSize: 13, fontWeight: '600', color: '#4F46E5'},
  acknowledgeBtn: {
    flex: 1,
    backgroundColor: '#ECFDF5',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#6EE7B7',
  },
  acknowledgeBtnText: {fontSize: 13, fontWeight: '600', color: '#065F46'},
  allDoneCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  allDoneEmoji: {fontSize: 36, marginBottom: 8},
  allDoneTitle: {fontSize: 17, fontWeight: '700', color: '#111827'},
  allDoneSub: {fontSize: 13, color: '#6B7280', marginTop: 4},
  mainBtn: {borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginBottom: 24},
  btnStart: {backgroundColor: '#4F46E5'},
  btnStop: {backgroundColor: '#EF4444'},
  btnDisabled: {opacity: 0.6},
  mainBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},
  historyCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  historyLeft: {flexDirection: 'row', alignItems: 'center', gap: 12},
  historyEmoji: {fontSize: 24},
  historyCategory: {fontSize: 14, fontWeight: '600', color: '#111827'},
  historyDate: {fontSize: 11, color: '#9CA3AF', marginTop: 2},
  historyAmount: {fontSize: 15, fontWeight: '700'},
});
