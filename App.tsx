import { StatusBar, StyleSheet, useColorScheme, View, Text } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const isDarkMode = useColorScheme() === 'dark';
  const safeAreaInsets = useSafeAreaInsets();

  return (
    <View style={[
      styles.container,
      isDarkMode ? styles.darkContainer : styles.lightContainer,
      { paddingTop: safeAreaInsets.top, paddingBottom: safeAreaInsets.bottom }
    ]}>
      <View style={styles.card}>
        <Text style={[styles.title, isDarkMode ? styles.darkText : styles.lightText]}>
          Hello World
        </Text>
        <Text style={[styles.subtitle, isDarkMode ? styles.darkSubtitleText : styles.lightSubtitleText]}>
          Welcome to Moneyflow
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  lightContainer: {
    backgroundColor: '#F8F9FA',
  },
  darkContainer: {
    backgroundColor: '#0F172A',
  },
  card: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  lightText: {
    color: '#0F172A',
  },
  darkText: {
    color: '#F8F9FA',
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  lightSubtitleText: {
    color: '#64748B',
  },
  darkSubtitleText: {
    color: '#94A3B8',
  },
});

export default App;

