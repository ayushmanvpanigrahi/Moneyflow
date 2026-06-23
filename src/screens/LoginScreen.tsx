// src/screens/LoginScreen.tsx
import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  SafeAreaView,
  Image,
} from 'react-native';
import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Configure Google Sign-In — uses the Web Client ID from your Firebase project
// You'll find this in Firebase Console → Project Settings → General → Web API Key area
// OR in google-services.json as "client_type": 3 → "client_id"
GoogleSignin.configure({
  // Web client ID (NOT Android client ID) — required for getting idToken
  webClientId: '473281016013-18hc72d42jorduh3i5mgpto13q8mes29.apps.googleusercontent.com', // ← replace this in next step
  scopes: [
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/gmail.modify',
  ],
  offlineAccess: true, // needed to get serverAuthCode for backend
});

type Props = {
  onLoginSuccess: (userInfo: any) => void;
};

export default function LoginScreen({onLoginSuccess}: Props) {
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices();
      const userInfo = await GoogleSignin.signIn();

      // Save user info locally
      await AsyncStorage.setItem('userInfo', JSON.stringify(userInfo));

      console.log('✅ Google Sign-In success:', userInfo.data?.user?.email);
      onLoginSuccess(userInfo);
    } catch (error: any) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        // User cancelled — do nothing
      } else if (error.code === statusCodes.IN_PROGRESS) {
        Alert.alert('Sign-in already in progress');
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        Alert.alert('Google Play Services not available on this device');
      } else {
        Alert.alert('Sign-in failed', error.message || 'Unknown error');
        console.error('Google Sign-In error:', error);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Logo / Branding */}
      <View style={styles.hero}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoText}>MF</Text>
        </View>
        <Text style={styles.appName}>Moneyflow</Text>
        <Text style={styles.tagline}>Smart Gmail Auto-Reply</Text>
      </View>

      {/* Feature highlights */}
      <View style={styles.features}>
        <FeatureRow icon="📬" text="Monitors your Gmail inbox automatically" />
        <FeatureRow icon="⚡" text="Replies instantly to specific senders" />
        <FeatureRow icon="🔒" text="Secure Google login — no passwords stored" />
      </View>

      {/* Login Button */}
      <View style={styles.bottom}>
        <TouchableOpacity
          style={[styles.googleButton, loading && styles.googleButtonDisabled]}
          onPress={handleGoogleLogin}
          disabled={loading}
          activeOpacity={0.85}>
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Text style={styles.googleIcon}>G</Text>
              <Text style={styles.googleButtonText}>Sign in with Google</Text>
            </>
          )}
        </TouchableOpacity>
        <Text style={styles.disclaimer}>
          We only access your Gmail to send auto-replies on your behalf.
        </Text>
      </View>
    </SafeAreaView>
  );
}

function FeatureRow({icon, text}: {icon: string; text: string}) {
  return (
    <View style={styles.featureRow}>
      <Text style={styles.featureIcon}>{icon}</Text>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    paddingHorizontal: 28,
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 40,
  },
  logoCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  logoText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 1,
  },
  appName: {
    fontSize: 30,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: 0.5,
  },
  tagline: {
    fontSize: 15,
    color: '#6B7280',
    marginTop: 6,
  },
  features: {
    paddingVertical: 32,
    gap: 16,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 4,
  },
  featureIcon: {
    fontSize: 22,
    width: 32,
    textAlign: 'center',
  },
  featureText: {
    fontSize: 15,
    color: '#374151',
    flex: 1,
    lineHeight: 22,
  },
  bottom: {
    paddingBottom: 40,
    alignItems: 'center',
    gap: 14,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 15,
    paddingHorizontal: 32,
    width: '100%',
    gap: 10,
  },
  googleButtonDisabled: {
    opacity: 0.6,
  },
  googleIcon: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
  },
  googleButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  disclaimer: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 18,
  },
});
