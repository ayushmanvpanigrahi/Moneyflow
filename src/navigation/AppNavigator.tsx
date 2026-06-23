// src/navigation/AppNavigator.tsx
import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import HomeScreen from '../screens/HomeScreen';
import SettingsScreen from '../screens/SettingsScreen';

const Tab = createBottomTabNavigator();

type Props = {
  onLogout: () => void;
};

export default function AppNavigator({onLogout}: Props) {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarStyle: styles.tabBar,
          tabBarActiveTintColor: '#4F46E5',
          tabBarInactiveTintColor: '#9CA3AF',
          tabBarLabelStyle: styles.tabLabel,
        }}>

        <Tab.Screen
          name="Home"
          component={HomeScreen}
          options={{
            tabBarLabel: 'Home',
            tabBarIcon: ({color}) => <TabIcon emoji="🏠" color={color} />,
          }}
        />

        <Tab.Screen
          name="Settings"
          options={{
            tabBarLabel: 'Settings',
            tabBarIcon: ({color}) => <TabIcon emoji="⚙️" color={color} />,
          }}>
          {() => <SettingsScreen onLogout={onLogout} />}
        </Tab.Screen>

      </Tab.Navigator>
    </NavigationContainer>
  );
}

function TabIcon({emoji, color}: {emoji: string; color: string}) {
  return (
    <Text style={[styles.tabIcon, {opacity: color === '#4F46E5' ? 1 : 0.5}]}>
      {emoji}
    </Text>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingBottom: 6,
    paddingTop: 6,
    height: 60,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  tabIcon: {
    fontSize: 22,
  },
});
