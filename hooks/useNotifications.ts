import { useEffect, useRef, useState } from 'react';
import * as Notifications from 'expo-notifications';
import { AppState, Platform, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  registerForPushNotificationsAsync,
  sendTokenToBackend,
  initializeNotificationListeners,
  cleanupNotificationListeners,
} from '../sevices/notifications.service';

interface UseNotificationsOptions {
  userId?: string;
  onNotificationReceived?: (notification: Notifications.Notification) => void;
  onNotificationTapped?: (response: Notifications.NotificationResponse) => void;
}

export const useNotifications = (options: UseNotificationsOptions = {}) => {
  const { userId, onNotificationReceived, onNotificationTapped } = options;
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [notification, setNotification] = useState<Notifications.Notification | null>(null);
  const notificationListener = useRef<Notifications.Subscription>();
  const responseListener = useRef<Notifications.Subscription>();
  const appState = useRef(AppState.currentState);
  // Register for push notifications and get token
  const registerForNotifications = async () => {
    if (isRegistering) return;
    
    setIsRegistering(true);
    try {
      const token = await registerForPushNotificationsAsync();
      
      if (token) {
        setExpoPushToken(token);
        
        // Send token to backend if userId is provided
        if (userId) {
          await sendTokenToBackend(userId, token);
        }
      } else {
        console.warn('⚠️ useNotifications: No token received');
      }
    } catch (error: any) {
      console.error('❌ useNotifications: Error registering for notifications:', error);
      console.error('📊 Registration error details:', {
        message: error?.message,
        stack: error?.stack
      });
    } finally {
      setIsRegistering(false);
    }
  };

  // Set up notification listeners
  useEffect(() => {
    // Register for notifications on mount
    registerForNotifications();

    // Set up listeners
    notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
      setNotification(notification);
      onNotificationReceived?.(notification);
    });

    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      onNotificationTapped?.(response);
    });    // Handle app state changes
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        // App came to foreground, you might want to refresh notifications
      }
      appState.current = nextAppState;
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      notificationListener.current && notificationListener.current.remove();
      responseListener.current && responseListener.current.remove();
      subscription.remove();
    };
  }, [userId]);

  // Clear notification badge when app becomes active
  useEffect(() => {
    const clearBadge = async () => {
      if (Platform.OS === 'ios') {
        await Notifications.setBadgeCountAsync(0);
      }
    };

    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        clearBadge();
      }
    });

    return () => subscription.remove();
  }, []);  // Send a test notification (for development/testing)
  const sendTestNotification = async () => {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Test Notification 📬",
        body: 'This is a test notification from your app!',
        data: { screen: 'test', type: 'test' },
      },
      trigger: null, // Immediate notification
    });
  };

  // Request permissions again if they were denied
  const requestPermissions = async () => {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      const { status: newStatus } = await Notifications.requestPermissionsAsync();
      return newStatus === 'granted';
    }
    return true;
  };

  // Get current notification settings
  const getNotificationSettings = async () => {
    const settings = await Notifications.getPermissionsAsync();
    return settings;
  };

  return {
    expoPushToken,
    notification,
    isRegistering,
    registerForNotifications,
    sendTestNotification,
    requestPermissions,
    getNotificationSettings,
  };
};

// Notification navigation helper
export const useNotificationNavigation = () => {
  const handleNotificationPress = (notificationData: any) => {

    
    // Add your navigation logic here based on your app's router
    // For example, using Expo Router:
    /*
    import { router } from 'expo-router';
    
    switch (notificationData.type) {
      case 'period':
        router.push('/period-tracker');
        break;
      case 'fertility':
        router.push('/fertility-calendar');
        break;
      case 'ovulation':
        router.push('/ovulation-tracker');
        break;
      case 'general':
        router.push('/notifications');
        break;
      default:
        router.push('/home');
        break;
    }
    */
  };

  return { handleNotificationPress };
};
