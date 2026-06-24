// App.tsx
import React, {useState, useEffect} from 'react';
import {View, ActivityIndicator, StyleSheet} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, {EventType} from '@notifee/react-native';
import LoginScreen from './src/screens/LoginScreen';
import AppNavigator from './src/navigation/AppNavigator';
import {
  setupNotificationChannel,
  requestNotificationPermission,
  handleNotificationAction,
} from './src/services/notificationService';

// ─── Background notification handler ─────────────
// This runs even when the app is closed
notifee.onBackgroundEvent(async ({type, detail}) => {
  const {notification, pressAction} = detail;

  if (
    type === EventType.ACTION_PRESS &&
    notification?.data &&
    pressAction?.id
  ) {
    const transactionId = notification.data.transactionId as string;
    const currentIndex = parseInt(notification.data.currentIndex as string, 10);

    await handleNotificationAction(pressAction.id, transactionId, currentIndex);
  }
});

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    initApp();
  }, []);

  // ─── Foreground notification handler ─────────────
  useEffect(() => {
    const unsubscribe = notifee.onForegroundEvent(({type, detail}) => {
      const {notification, pressAction} = detail;

      if (
        type === EventType.ACTION_PRESS &&
        notification?.data &&
        pressAction?.id
      ) {
        const transactionId = notification.data.transactionId as string;
        const currentIndex = parseInt(
          notification.data.currentIndex as string,
          10,
        );
        handleNotificationAction(pressAction.id, transactionId, currentIndex);
      }
    });

    return unsubscribe;
  }, []);

  const initApp = async () => {
    try {
      // 1. Set up notification channel
      await setupNotificationChannel();

      // 2. Request permission
      await requestNotificationPermission();

      // 3. Check login state
      const stored = await AsyncStorage.getItem('userInfo');
      if (stored) {
        setIsLoggedIn(true);
      }
    } catch (err) {
      console.error('App init error:', err);
    } finally {
      setChecking(false);
    }
  };

  if (checking) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  if (!isLoggedIn) {
    return <LoginScreen onLoginSuccess={() => setIsLoggedIn(true)} />;
  }

  return <AppNavigator onLogout={() => setIsLoggedIn(false)} />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
});
