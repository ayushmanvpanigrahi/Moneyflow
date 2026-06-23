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
import {getPollerStatus, startPoller, stopPoller, checkNow} from '../api/backend';

type PollerStatus = {
  active: boolean;
  allowedSender: string;
  myEmail: string;
  intervalMinutes: string;
  authenticated: boolean;
};

export default function HomeScreen() {
  const [status, setStatus] = useState<PollerStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const data = await getPollerStatus();
      setStatus(data);
      setLastChecked(new Date().toLocaleTimeString());
    } catch (err) {
      console.error('Failed to fetch poller status:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Fetch status on mount and every 10 seconds
  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 10000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const handleTogglePoller = async () => {
    if (!status?.allowedSender) {
      Alert.alert(
        'No Sender Set',
        'Go to Settings tab and add the sender email you want to watch first.',
      );
      return;
    }

    setActionLoading(true);
    try {
      if (status?.active) {
        await stopPoller();
        setLastResult('Auto-reply stopped.');
      } else {
        await startPoller();
        setLastResult('Auto-reply started!');
      }
      await fetchStatus();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.error || 'Something went wrong');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckNow = async () => {
    setActionLoading(true);
    try {
      const result = await checkNow();
      const msg =
        result.repliedCount > 0
          ? `✅ Sent ${result.repliedCount} auto-reply!`
          : '📭 No new emails to reply to.';
      setLastResult(msg);
      Alert.alert('Check Complete', msg);
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.error || 'Something went wrong');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.loadingText}>Connecting to backend...</Text>
      </View>
    );
  }

  if (!status) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorEmoji}>⚠️</Text>
        <Text style={styles.errorTitle}>Cannot reach backend</Text>
        <Text style={styles.errorSub}>Make sure your Node.js server is running on port 3000</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={fetchStatus}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => {
            setRefreshing(true);
            fetchStatus();
          }} tintColor="#4F46E5" />
        }>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.greeting}>Moneyflow</Text>
          <Text style={styles.subGreeting}>Gmail Auto-Reply Dashboard</Text>
        </View>

        {/* Status Card */}
        <View style={[styles.statusCard, status.active ? styles.statusCardActive : styles.statusCardInactive]}>
          <View style={styles.statusTop}>
            <View style={[styles.statusDot, status.active ? styles.dotActive : styles.dotInactive]} />
            <Text style={[styles.statusLabel, status.active ? styles.statusLabelActive : styles.statusLabelInactive]}>
              {status.active ? 'Auto-Reply is ON' : 'Auto-Reply is OFF'}
            </Text>
          </View>
          {status.active && (
            <Text style={styles.statusSub}>
              Checking every {status.intervalMinutes} minute{status.intervalMinutes !== '1' ? 's' : ''}
            </Text>
          )}
        </View>

        {/* Info Cards */}
        <View style={styles.infoGrid}>
          <InfoCard
            label="My Email"
            value={status.myEmail || 'Not set'}
            icon="👤"
          />
          <InfoCard
            label="Watching"
            value={status.allowedSender || 'Not set — go to Settings'}
            icon="👁️"
            highlight={!status.allowedSender}
          />
        </View>

        {/* Main Toggle Button */}
        <TouchableOpacity
          style={[
            styles.mainButton,
            status.active ? styles.mainButtonStop : styles.mainButtonStart,
            actionLoading && styles.mainButtonDisabled,
          ]}
          onPress={handleTogglePoller}
          disabled={actionLoading}
          activeOpacity={0.85}>
          {actionLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.mainButtonText}>
              {status.active ? '⏹  Stop Auto-Reply' : '▶  Start Auto-Reply'}
            </Text>
          )}
        </TouchableOpacity>

        {/* Check Now Button */}
        <TouchableOpacity
          style={[styles.secondaryButton, actionLoading && styles.mainButtonDisabled]}
          onPress={handleCheckNow}
          disabled={actionLoading}
          activeOpacity={0.85}>
          <Text style={styles.secondaryButtonText}>🔍  Check Now</Text>
        </TouchableOpacity>

        {/* Last result */}
        {lastResult && (
          <View style={styles.resultBanner}>
            <Text style={styles.resultText}>{lastResult}</Text>
          </View>
        )}

        {/* Last updated */}
        {lastChecked && (
          <Text style={styles.lastUpdated}>Last updated: {lastChecked}</Text>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

function InfoCard({label, value, icon, highlight}: {
  label: string;
  value: string;
  icon: string;
  highlight?: boolean;
}) {
  return (
    <View style={[styles.infoCard, highlight && styles.infoCardHighlight]}>
      <Text style={styles.infoIcon}>{icon}</Text>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, highlight && styles.infoValueHighlight]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F9FAFB'},
  scroll: {padding: 20, paddingBottom: 40},
  centered: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#F9FAFB'},
  loadingText: {marginTop: 12, color: '#6B7280', fontSize: 14},
  errorEmoji: {fontSize: 40, marginBottom: 12},
  errorTitle: {fontSize: 18, fontWeight: '600', color: '#111827', marginBottom: 6},
  errorSub: {fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20},
  retryBtn: {marginTop: 20, backgroundColor: '#4F46E5', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 8},
  retryText: {color: '#fff', fontWeight: '600'},
  header: {marginBottom: 24},
  greeting: {fontSize: 26, fontWeight: '700', color: '#111827'},
  subGreeting: {fontSize: 14, color: '#6B7280', marginTop: 2},
  statusCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1.5,
  },
  statusCardActive: {backgroundColor: '#ECFDF5', borderColor: '#6EE7B7'},
  statusCardInactive: {backgroundColor: '#F3F4F6', borderColor: '#E5E7EB'},
  statusTop: {flexDirection: 'row', alignItems: 'center', gap: 10},
  statusDot: {width: 12, height: 12, borderRadius: 6},
  dotActive: {backgroundColor: '#10B981'},
  dotInactive: {backgroundColor: '#9CA3AF'},
  statusLabel: {fontSize: 18, fontWeight: '700'},
  statusLabelActive: {color: '#065F46'},
  statusLabelInactive: {color: '#374151'},
  statusSub: {fontSize: 13, color: '#059669', marginTop: 6},
  infoGrid: {flexDirection: 'row', gap: 12, marginBottom: 20},
  infoCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  infoCardHighlight: {borderColor: '#FCA5A5', backgroundColor: '#FFF5F5'},
  infoIcon: {fontSize: 20, marginBottom: 6},
  infoLabel: {fontSize: 11, color: '#9CA3AF', fontWeight: '500', marginBottom: 4, textTransform: 'uppercase'},
  infoValue: {fontSize: 13, color: '#111827', fontWeight: '500', lineHeight: 18},
  infoValueHighlight: {color: '#DC2626'},
  mainButton: {
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  mainButtonStart: {backgroundColor: '#4F46E5'},
  mainButtonStop: {backgroundColor: '#EF4444'},
  mainButtonDisabled: {opacity: 0.6},
  mainButtonText: {color: '#fff', fontSize: 16, fontWeight: '700'},
  secondaryButton: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 20,
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#4F46E5',
  },
  secondaryButtonText: {color: '#4F46E5', fontSize: 15, fontWeight: '600'},
  resultBanner: {
    backgroundColor: '#EEF2FF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#4F46E5',
  },
  resultText: {color: '#3730A3', fontSize: 14, fontWeight: '500'},
  lastUpdated: {textAlign: 'center', fontSize: 12, color: '#9CA3AF'},
});
