// src/screens/SettingsScreen.tsx
import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {GoogleSignin} from '@react-native-google-signin/google-signin';
import {getSettings, setSenderEmail} from '../api/backend';

type Props = {
  onLogout: () => void;
};

export default function SettingsScreen({onLogout}: Props) {
  const [senderEmail, setSenderEmailInput] = useState('');
  const [savedSender, setSavedSender] = useState('');
  const [myEmail, setMyEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const data = await getSettings();
      setSavedSender(data.allowedSender || '');
      setSenderEmailInput(data.allowedSender || '');
      setMyEmail(data.myEmail || '');
    } catch (err) {
      console.error('Failed to load settings:', err);
      Alert.alert('Error', 'Could not load settings. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    const trimmed = senderEmail.trim().toLowerCase();

    if (!trimmed) {
      Alert.alert('Required', 'Please enter a sender email address.');
      return;
    }

    if (!trimmed.includes('@') || !trimmed.includes('.')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    setSaving(true);
    try {
      await setSenderEmail(trimmed);
      setSavedSender(trimmed);
      Alert.alert(
        '✅ Saved!',
        `Auto-reply is now set up for emails from:\n${trimmed}`,
      );
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.error || 'Failed to save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await GoogleSignin.signOut();
              await AsyncStorage.removeItem('userInfo');
              onLogout();
            } catch (err) {
              console.error('Logout error:', err);
              // Force logout even if Google sign out fails
              await AsyncStorage.removeItem('userInfo');
              onLogout();
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{flex: 1}}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Settings</Text>
            <Text style={styles.subtitle}>Configure your auto-reply preferences</Text>
          </View>

          {/* Account Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ACCOUNT</Text>
            <View style={styles.card}>
              <View style={styles.accountRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {myEmail ? myEmail[0].toUpperCase() : '?'}
                  </Text>
                </View>
                <View style={styles.accountInfo}>
                  <Text style={styles.accountLabel}>Signed in as</Text>
                  <Text style={styles.accountEmail} numberOfLines={1}>
                    {myEmail || 'Unknown'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Sender Email Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>WATCHED SENDER</Text>
            <View style={styles.card}>
              <Text style={styles.inputLabel}>
                Auto-reply when this email address contacts you:
              </Text>

              {/* Show currently saved sender */}
              {savedSender ? (
                <View style={styles.currentSender}>
                  <Text style={styles.currentSenderLabel}>Currently watching:</Text>
                  <Text style={styles.currentSenderEmail}>{savedSender}</Text>
                </View>
              ) : (
                <View style={styles.noSenderBanner}>
                  <Text style={styles.noSenderText}>
                    ⚠️  No sender set yet — auto-reply won't work until you add one.
                  </Text>
                </View>
              )}

              <TextInput
                style={styles.input}
                value={senderEmail}
                onChangeText={setSenderEmailInput}
                placeholder="e.g. datasciencecourse2147@gmail.com"
                placeholderTextColor="#9CA3AF"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />

              <TouchableOpacity
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={saving}
                activeOpacity={0.85}>
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.saveButtonText}>Save Sender Email</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* How it works */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>HOW IT WORKS</Text>
            <View style={styles.card}>
              <StepRow num="1" text="Enter the sender's email above and save it" />
              <StepRow num="2" text="Go to Home tab and tap Start Auto-Reply" />
              <StepRow num="3" text="When that person emails you, we auto-reply instantly" />
            </View>
          </View>

          {/* Logout */}
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.85}>
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>

          <Text style={styles.version}>Moneyflow v1.0.0</Text>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function StepRow({num, text}: {num: string; text: string}) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepNum}>
        <Text style={styles.stepNumText}>{num}</Text>
      </View>
      <Text style={styles.stepText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F9FAFB'},
  scroll: {padding: 20, paddingBottom: 48},
  centered: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  header: {marginBottom: 28},
  title: {fontSize: 26, fontWeight: '700', color: '#111827'},
  subtitle: {fontSize: 14, color: '#6B7280', marginTop: 2},
  section: {marginBottom: 24},
  sectionTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#9CA3AF',
    letterSpacing: 1,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  accountRow: {flexDirection: 'row', alignItems: 'center', gap: 14},
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {color: '#fff', fontSize: 18, fontWeight: '700'},
  accountInfo: {flex: 1},
  accountLabel: {fontSize: 12, color: '#9CA3AF'},
  accountEmail: {fontSize: 14, fontWeight: '600', color: '#111827', marginTop: 2},
  inputLabel: {fontSize: 14, color: '#374151', marginBottom: 12, lineHeight: 20},
  currentSender: {
    backgroundColor: '#ECFDF5',
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#6EE7B7',
  },
  currentSenderLabel: {fontSize: 11, color: '#059669', fontWeight: '500'},
  currentSenderEmail: {fontSize: 14, color: '#065F46', fontWeight: '600', marginTop: 2},
  noSenderBanner: {
    backgroundColor: '#FFF7ED',
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  noSenderText: {fontSize: 13, color: '#92400E', lineHeight: 18},
  input: {
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#111827',
    marginBottom: 14,
    backgroundColor: '#F9FAFB',
  },
  saveButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveButtonDisabled: {opacity: 0.6},
  saveButtonText: {color: '#fff', fontWeight: '600', fontSize: 15},
  stepRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12},
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: {fontSize: 12, fontWeight: '700', color: '#4F46E5'},
  stepText: {fontSize: 14, color: '#374151', flex: 1, lineHeight: 20},
  logoutButton: {
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FECACA',
    marginBottom: 16,
  },
  logoutText: {color: '#DC2626', fontWeight: '600', fontSize: 15},
  version: {textAlign: 'center', fontSize: 12, color: '#D1D5DB'},
});
