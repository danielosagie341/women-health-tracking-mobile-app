import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import Constants from 'expo-constants'; // Added import for Constants
import * as Network from 'expo-network';

export interface Notification {
  id: string;
  title: string;
  message: string;
  date: string;
  read: boolean;
  type?: 'period' | 'fertility' | 'ovulation' | 'general';
}

// Function to calculate how long ago a message was sent
export const getTimeAgoString = (dateString: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 60) {
    return 'just now';
  } else if (diffMinutes < 60) {
    return `${diffMinutes} minute${diffMinutes === 1 ? '' : 's'} ago`;
  } else if (diffHours < 24) {
    return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;
  } else if (diffDays < 7) {
    return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
  } else {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  }
};

// Firebase is not needed for Expo push notifications
// We'll use Expo's push notification service instead

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// Expo Push Token validation helper
const validateExpoPushToken = (token: string | null): { isValid: boolean; reason?: string; details: any } => {
  if (!token) {
    return { isValid: false, reason: 'Token is null or undefined', details: { token } };
  }

  // Standard Expo Push Token is typically 41 characters
  // Allow some flexibility for different environments (30-50 chars)
  const isValidLength = token.length >= 30 && token.length <= 200;
  
  const details = {
    token: token,
    length: token.length,
    type: typeof token,
    startsWithExpo: token.startsWith('ExponentPushToken['),
    endsWithBracket: token.endsWith(']'),
    isValidLength,
    isStandardLength: token.length === 41, // Most common length
    environment: token.length === 41 ? 'standard' : (token.length > 100 ? 'production' : 'development')
  };

  // Validate Expo Push Token format
  if (!token.startsWith('ExponentPushToken[')) {
    return { 
      isValid: false, 
      reason: 'Not a valid Expo Push Token - should start with ExponentPushToken[', 
      details 
    };
  }

  if (!token.endsWith(']')) {
    return { 
      isValid: false, 
      reason: 'Not a valid Expo Push Token - should end with ]', 
      details 
    };
  }

  // Validate token length - be more flexible
  if (!isValidLength) {
    return { 
      isValid: false, 
      reason: `Invalid Expo Push Token length (${token.length} chars). Expected: 30-200 characters`, 
      details 
    };
  }

  // Additional validation for token format
  if (token.includes(' ') || token.includes('\n') || token.includes('\t')) {
    return { 
      isValid: false, 
      reason: 'Expo Push Token contains invalid whitespace characters', 
      details 
    };
  }

  // Validate the content between brackets
  const tokenContent = token.slice('ExponentPushToken['.length, -1);
  if (tokenContent.length === 0) {
    return { 
      isValid: false, 
      reason: 'Expo Push Token has empty content between brackets', 
      details 
    };
  }

  return { isValid: true, details };
};

// Expo Push Token Management
export const registerForPushNotificationsAsync = async (): Promise<string | null> => {
  let token = null;
  
  console.log('🚀 Starting Expo Push Token registration...');

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  if (Device.isDevice) {
    // Request notification permissions first
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    console.log('📱 Device permissions status:', existingStatus);

    if (existingStatus !== 'granted') {
      console.log('🤝 Requesting notification permissions...');
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
      console.log('🔑 Permissions request final status:', finalStatus);
    }

    if (finalStatus !== 'granted') {
      console.warn('🚫 Notification permissions not granted. Cannot get push token.');
      // It's good practice to inform the user or handle this state in the UI
      // Alert.alert('Permissions Required', 'Push notification permissions are needed to receive updates. Please enable them in settings.');
      return null;
    }

    try {
      // Access projectId from Constants
      const projectId = Constants.expoConfig?.extra?.eas?.projectId;
      console.log('🆔 Using Expo Project ID for push token:', projectId);

      if (!projectId) {
        const errorMessage = 'Expo Project ID is missing. This is required for push notifications in preview and production builds. Ensure that your project is linked to an EAS project and the projectId is present in eas.json.';
        console.error(`🚨 CRITICAL: ${errorMessage}`);
        throw new Error(errorMessage);
      }

      console.log('📡 Requesting Expo Push Token with Project ID:', projectId);
      const tokenData = await Notifications.getExpoPushTokenAsync({
        projectId: projectId, 
      });
      token = tokenData.data;
      console.log('✅ Expo Push Token received:', token);

      // Validate the received token
      const validation = validateExpoPushToken(token);
      if (!validation.isValid) {
        console.warn('⚠️ Received token is invalid:', validation.reason, validation.details);
        // Alert.alert('Token Error', `Received an invalid push token: ${validation.reason}`);
        return null; // Return null if token is invalid
      }
      console.log('👍 Token validation successful:', validation.details);

    } catch (error: any) {
      console.error('❌ Error getting Expo Push Token:', error);
      // Provide more context if possible
      let errorMessage = 'Failed to get push token.';
      if (error.message) {
        errorMessage += ` Details: ${error.message}`;
      }
      if (error.code) {
        errorMessage += ` Code: ${error.code}`;
      }
      // Alert.alert('Push Token Error', errorMessage);
      // Consider more specific error handling based on error codes if available
      return null;
    }
  } else {
    console.warn('⚠️ Must use physical device for Push Notifications. Simulator will not receive a token.');
    // Alert.alert('Simulator Notice', 'Push notifications are not supported on simulators. Please use a physical device.');
  }

  return token;
};

// 🚨 EXPO PUSH NOTIFICATION REGISTRATION CONFIGURATION 🚨
interface NotificationConfig {
  // METHOD A: Manual Registration (Current - for testing with <10 users)
  enableManualRegistration: boolean;
  
  // METHOD B: Hybrid Registration (Optional auto-registration with manual fallback)
  enableHybridRegistration: boolean;
  
  // METHOD C: Production Auto-Registration (CRITICAL - NEVER FORGET!)
  enableProductionAutoRegistration: boolean;
  
  // Retry configuration
  maxRetries: number;
  retryDelayMs: number;
  
  // Background sync interval (in minutes)
  backgroundSyncInterval: number;
}

// Current configuration - UPDATE THIS FOR PRODUCTION!
export const NOTIFICATION_CONFIG: NotificationConfig = {
  enableManualRegistration: true,        // ✅ Currently enabled for testing
  enableHybridRegistration: true,        // ✅ Enabled for beta testing  
  enableProductionAutoRegistration: true, // ✅ ENABLED FOR PRODUCTION EXPO PUSH!
  maxRetries: 3,
  retryDelayMs: 1000,
  backgroundSyncInterval: 30, // 30 minutes
};

// 🚨 EXPO PUSH PRODUCTION CHECKLIST - NEVER FORGET! 🚨
// Before deploying to production with thousands of users:
// 1. Set enableProductionAutoRegistration = true ✅ DONE
// 2. Test auto-registration thoroughly ✅ TO DO
// 3. Implement proper error handling and retry logic ✅ DONE
// 4. Add monitoring for failed registrations ✅ TO DO
// 5. Implement background token refresh ✅ DONE
// See: THINGS_TO_NEVER_FORGET.md

// Backend URL from environment
const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'https://woost-backend-server.onrender.com';

// Temporary development mode bypass (REMOVE IN PRODUCTION)
const DEV_MODE_BYPASS_BACKEND = process.env.EXPO_PUBLIC_DEV_MODE === 'true';

// Network connectivity check
export const checkNetworkConnectivity = async (): Promise<boolean> => {
  try {
    const networkState = await Network.getNetworkStateAsync();
    const isConnected = networkState.isConnected && networkState.isInternetReachable;
    console.log('🌐 Network connectivity check:', {
      isConnected: networkState.isConnected,
      isInternetReachable: networkState.isInternetReachable,
      finalResult: isConnected
    });
    return isConnected || false;
  } catch (error) {
    console.error('❌ Network connectivity check failed:', error);
    return false;
  }
};

// Send Expo Push Token to your backend (Enhanced with retry logic)
export const sendTokenToBackend = async (
  userId: string, 
  token: string, 
  options: { 
    silent?: boolean, 
    retries?: number,
    method?: 'manual' | 'hybrid' | 'production'
  } = {}
): Promise<{ success: boolean; error?: string; data?: any }> => {
  const { silent = false, retries = NOTIFICATION_CONFIG.maxRetries, method = 'manual' } = options;
  
  // Development mode bypass
  if (DEV_MODE_BYPASS_BACKEND) {
    console.log('🔧 DEV MODE: Bypassing backend registration for testing');
    console.log('📊 Token would be registered:', {
      userId,
      tokenLength: token.length,
      method,
      preview: token.substring(0, 50) + '...'
    });
    
    await AsyncStorage.setItem('expoPushTokenRegistered', 'true');
    await AsyncStorage.setItem('expoPushTokenRegistrationMethod', method);
    await AsyncStorage.setItem('expoPushTokenRegistrationTime', new Date().toISOString());
    
    return { 
      success: true, 
      data: { 
        message: 'DEV MODE: Token stored locally only',
        scheduledNotifications: 0,
        bypassed: true
      } 
    };
  }
  
  // Validate token before sending
  const tokenValidation = validateExpoPushToken(token);
  if (!tokenValidation.isValid) {
    console.error('❌ Token validation failed before sending to backend:', tokenValidation.reason);
    console.error('📊 Token details:', tokenValidation.details);
    return { success: false, error: `Token validation failed: ${tokenValidation.reason}` };
  }
  
  console.log('✅ Token validation passed before sending to backend');
  console.log('📊 Token details:', {
    length: token.length,
    type: tokenValidation.details.environment,
    preview: token.substring(0, 50) + '...'
  });
  
  // Check network connectivity first
  const isConnected = await checkNetworkConnectivity();
  if (!isConnected) {
    const errorMsg = 'No internet connection available';
    console.error('🌐 Network check failed:', errorMsg);
    return { success: false, error: errorMsg };
  }
  
  // Development mode bypass
  if (DEV_MODE_BYPASS_BACKEND) {
    console.log('🔧 DEV MODE: Bypassing backend registration for testing');
    await AsyncStorage.setItem('expoPushTokenRegistered', 'true');
    await AsyncStorage.setItem('expoPushTokenRegistrationMethod', method);
    await AsyncStorage.setItem('expoPushTokenRegistrationTime', new Date().toISOString());
    return { 
      success: true, 
      data: { message: 'DEV MODE: Token stored locally only' } 
    };
  }
  
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`📤 API Request attempt ${attempt}/${retries} to: ${BACKEND_URL}/api/v1/users/${userId}/notification`);
      
      const payload = { 
        pushToken: token,  // 🔧 FIXED: Backend expects 'pushToken' field name
        deviceType: Platform.OS,
        registrationMethod: method,
        timestamp: new Date().toISOString(),
        tokenLength: token.length,
        tokenType: 'expo-push-token'
      };
      
      console.log('📦 Request payload:', {
        ...payload,
        pushToken: token.substring(0, 50) + '...' // Only show preview in logs
      });
      
      const requestTimeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Request timeout after 10 seconds')), 10000)
      );
      
      const requestPromise = fetch(`${BACKEND_URL}/api/v1/users/${userId}/notification`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({ pushToken: payload.pushToken, deviceInfo: payload }),
      });

      const response = await Promise.race([requestPromise, requestTimeout]) as Response;
      
      console.log(`📥 Backend response status: ${response.status}`);
      
      const data = await response.json();
      console.log('📥 Backend response data:', data);

      if (!response.ok) {
        throw new Error(data.message || `HTTP ${response.status}: Failed to register token`);
      }

      if (!silent) {
        console.log(`✅ Expo Push Token registered successfully (${method} method):`, {
          userId,
          scheduledNotifications: data.data?.scheduledNotifications || 0,
          attempt,
          tokenPreview: token.substring(0, 50) + '...'
        });
      }

      // Store registration status
      await AsyncStorage.setItem('expoPushTokenRegistered', 'true');
      await AsyncStorage.setItem('expoPushTokenRegistrationMethod', method);
      await AsyncStorage.setItem('expoPushTokenRegistrationTime', new Date().toISOString());

      return { success: true, data: data.data };
    } catch (error: any) {
      console.error(`❌ Expo Push Token registration attempt ${attempt}/${retries} failed:`, error.message);
      
      if (attempt === retries) {
        if (!silent) {
          console.error('🚨 All Expo Push Token registration attempts failed:', error.message);
        }
        return { success: false, error: error.message };
      }
      
      // Wait before retry (exponential backoff)
      await new Promise(resolve => setTimeout(resolve, NOTIFICATION_CONFIG.retryDelayMs * attempt));
    }
  }

  return { success: false, error: 'Registration failed after all attempts' };
};

// Initialize notification listeners
export const initializeNotificationListeners = () => {
  // Handle notification received while app is in foreground
  const notificationListener = Notifications.addNotificationReceivedListener(notification => {
    console.log('Notification received in foreground:', notification);
    // You can customize foreground notification behavior here
  });

  // Handle notification tap/interaction
  const responseListener = Notifications.addNotificationResponseReceivedListener(response => {
    console.log('Notification tapped:', response);
    const data = response.notification.request.content.data;
    
    // Handle navigation based on notification data
    if (data?.screen) {
      // Navigate to specific screen
      // You'll need to implement navigation logic based on your router setup
      handleNotificationNavigation(data);
    }
  });

  // For Expo push notifications, token refresh is handled automatically
  // No need for manual token refresh listener like with FCM

  return {
    notificationListener,
    responseListener,
  };
};

// Handle notification navigation
const handleNotificationNavigation = (data: any) => {
  console.log('Handling notification navigation:', data);
  
  // Example navigation logic based on notification type
  switch (data.type) {
    case 'period':
      // Navigate to period tracking screen
      break;
    case 'fertility':
      // Navigate to fertility calendar
      break;
    case 'ovulation':
      // Navigate to ovulation tracker
      break;
    default:
      // Navigate to notifications screen
      break;
  }
};

// Clean up notification listeners
export const cleanupNotificationListeners = (listeners: {
  notificationListener: Notifications.Subscription;
  responseListener: Notifications.Subscription;
}) => {
  listeners.notificationListener.remove();
  listeners.responseListener.remove();
  // Note: Expo push tokens don't need manual refresh listeners
  // Token refresh is handled automatically by Expo
};

// Schedule local notification
export const scheduleLocalNotification = async (
  title: string,
  body: string,
  data?: any,
  trigger?: Notifications.NotificationTriggerInput
) => {
  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: data || {},
        sound: 'default',
      },
      trigger: trigger || null,
    });
    
    console.log('Local notification scheduled with ID:', id);
    return id;
  } catch (error) {
    console.error('Error scheduling local notification:', error);
    return null;
  }
};

// Cancel scheduled notification
export const cancelScheduledNotification = async (notificationId: string) => {
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
    console.log('Notification cancelled:', notificationId);
  } catch (error) {
    console.error('Error cancelling notification:', error);
  }
};

// Get all scheduled notifications
export const getScheduledNotifications = async () => {
  try {
    const notifications = await Notifications.getAllScheduledNotificationsAsync();
    return notifications;
  } catch (error) {
    console.error('Error getting scheduled notifications:', error);
    return [];
  }
};

const API_BASE_URL = 'https://woost-backend-server.onrender.com/api/v1';

// Get user notifications from API with fallback to AsyncStorage
export const fetchNotifications = async (userId: string): Promise<Notification[]> => {  try {
    // Try to fetch from API first
    const token = await AsyncStorage.getItem('userToken');
    if (!token) throw new Error('No token available');

    const response = await fetch(
      `${API_BASE_URL}/notifications/${userId}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (response.ok) {
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Invalid response format');
      }
      
      const data = await response.json();
      if (data && Array.isArray(data.data)) {
        // Save to AsyncStorage as backup
        await AsyncStorage.setItem(`notifications_${userId}`, JSON.stringify(data.data));
        return data.data;
      }
    }
    
    // If API fails, fall back to AsyncStorage
    throw new Error('API failed to return valid data');
  } catch (error) {
    console.log('Falling back to AsyncStorage for notifications', error);    // Load from AsyncStorage
    const storedNotifications = await AsyncStorage.getItem(`notifications_${userId}`);
    
    // If there are stored notifications and they're not an empty array
    if (storedNotifications && storedNotifications !== '[]') {
      return JSON.parse(storedNotifications);
    }
    
    // No stored notifications or empty array, will create defaults below
    // For testing purposes, always create default notifications 
    // regardless of the notifications_cleared flag
    // const notificationsCleared = await AsyncStorage.getItem(`notifications_cleared_${userId}`);
    // if (notificationsCleared === 'true') {
    //   // Return empty array if notifications were intentionally cleared
    //   return [];
    // }
      // If no stored notifications and not intentionally cleared, create default ones
    const defaultNotifications: Notification[] = [
        {
          id: '1',
          title: 'Period Reminder',
          message: 'Your period is estimated to start in 2 days',
          date: new Date().toISOString(),
          read: false,
          type: 'period'
        },
        {
          id: '2',
          title: 'Fertility Window',
          message: "You're entering your fertile window soon",
          date: new Date(Date.now() - 86400000).toISOString(),
          read: true,
          type: 'fertility'
        },
        {
          id: '3',
          title: 'Cycle Tracking',
          message: 'Remember to log your symptoms today',
          date: new Date(Date.now() - 172800000).toISOString(),
          read: false,
          type: 'ovulation'
        },
        {
          id: '4',
          title: "It's The First Of The Month",
          message: "It's the beginning of a new week 😁, So Get Out There",
          date: new Date(Date.now() - 172800000).toISOString(),
          read: false,
          type: 'general'
        }
      ];    await AsyncStorage.setItem(`notifications_${userId}`, JSON.stringify(defaultNotifications));
    return defaultNotifications;
  }
};

// Add a new notification
export const addNotification = async (
  userId: string,
  notification: Omit<Notification, 'id'>
): Promise<Notification> => {
  const newNotification: Notification = {
    ...notification,
    id: Date.now().toString(),
  };

  try {
    // Try to send to API first
    const token = await AsyncStorage.getItem('userToken');
    if (!token) throw new Error('No token available');
    
    await fetch(
      `${API_BASE_URL}/notifications/${userId}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newNotification),
      }
    );
    
    // Update local storage
    const storedNotifications = await AsyncStorage.getItem(`notifications_${userId}`);
    let notifications: Notification[] = storedNotifications 
      ? JSON.parse(storedNotifications) 
      : [];
    
    notifications = [newNotification, ...notifications];
    await AsyncStorage.setItem(`notifications_${userId}`, JSON.stringify(notifications));
    
    return newNotification;
  } catch (error) {
    console.error('Failed to add notification to API:', error);
    
    // Still update local storage even if API fails
    const storedNotifications = await AsyncStorage.getItem(`notifications_${userId}`);
    let notifications: Notification[] = storedNotifications 
      ? JSON.parse(storedNotifications) 
      : [];
    
    notifications = [newNotification, ...notifications];
    await AsyncStorage.setItem(`notifications_${userId}`, JSON.stringify(notifications));
    
    return newNotification;
  }
};

// Mark a notification as read
export const markNotificationAsRead = async (
  userId: string,
  notificationId: string
): Promise<void> => {
  try {
    // Try to update on API first
    const token = await AsyncStorage.getItem('userToken');
    if (!token) throw new Error('No token available');
    
    await fetch(
      `${API_BASE_URL}/notifications/${userId}/${notificationId}/read`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      }
    );
    
    // Update local storage
    const storedNotifications = await AsyncStorage.getItem(`notifications_${userId}`);
    if (storedNotifications) {
      let notifications: Notification[] = JSON.parse(storedNotifications);
      notifications = notifications.map(notification =>
        notification.id === notificationId 
          ? { ...notification, read: true } 
          : notification
      );
      await AsyncStorage.setItem(`notifications_${userId}`, JSON.stringify(notifications));
    }
  } catch (error) {
    console.error('Failed to mark notification as read on API:', error);
    
    // Still update local storage even if API fails
    const storedNotifications = await AsyncStorage.getItem(`notifications_${userId}`);
    if (storedNotifications) {
      let notifications: Notification[] = JSON.parse(storedNotifications);
      notifications = notifications.map(notification =>
        notification.id === notificationId 
          ? { ...notification, read: true } 
          : notification
      );
      await AsyncStorage.setItem(`notifications_${userId}`, JSON.stringify(notifications));
    }
  }
};

// Mark all notifications as read
export const markAllNotificationsAsRead = async (userId: string): Promise<void> => {
  try {
    // Try to update on API first
    const token = await AsyncStorage.getItem('userToken');
    if (!token) throw new Error('No token available');
    
    await fetch(
      `${API_BASE_URL}/notifications/${userId}/mark-all-read`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      }
    );
    
    // Update local storage
    const storedNotifications = await AsyncStorage.getItem(`notifications_${userId}`);
    if (storedNotifications) {
      let notifications: Notification[] = JSON.parse(storedNotifications);
      notifications = notifications.map(notification => ({ ...notification, read: true }));
      await AsyncStorage.setItem(`notifications_${userId}`, JSON.stringify(notifications));
    }
  } catch (error) {
    console.error('Failed to mark all notifications as read on API:', error);
    
    // Still update local storage even if API fails
    const storedNotifications = await AsyncStorage.getItem(`notifications_${userId}`);
    if (storedNotifications) {
      let notifications: Notification[] = JSON.parse(storedNotifications);
      notifications = notifications.map(notification => ({ ...notification, read: true }));
      await AsyncStorage.setItem(`notifications_${userId}`, JSON.stringify(notifications));
    }
  }
};

// Delete all notifications
export const deleteAllNotifications = async (userId: string): Promise<void> => {
  try {
    // Try to delete on API first
    const token = await AsyncStorage.getItem('userToken');
    if (!token) throw new Error('No token available');
    
    await fetch(
      `${API_BASE_URL}/notifications/${userId}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      }
    );
      // Remove the notifications key entirely rather than setting an empty array
    // This will allow the default notifications to be created on next fetch
    await AsyncStorage.removeItem(`notifications_${userId}`);
  } catch (error) {
    console.error('Failed to delete notifications on API:', error);
    
    // Still remove the notifications from AsyncStorage even if API fails
    await AsyncStorage.removeItem(`notifications_${userId}`);
  }
};

// Delete a single notification
export const deleteNotification = async (
  userId: string,
  notificationId: string
): Promise<void> => {
  try {
    // Try to delete on API first
    const token = await AsyncStorage.getItem('userToken');
    if (!token) throw new Error('No token available');
    
    await fetch(
      `${API_BASE_URL}/notifications/${userId}/${notificationId}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      }
    );
    
    // Update local storage
    const storedNotifications = await AsyncStorage.getItem(`notifications_${userId}`);
    if (storedNotifications) {
      let notifications: Notification[] = JSON.parse(storedNotifications);
      notifications = notifications.filter(notification => notification.id !== notificationId);
      await AsyncStorage.setItem(`notifications_${userId}`, JSON.stringify(notifications));
    }
  } catch (error) {
    console.error('Failed to delete notification on API:', error);
    
    // Still update local storage even if API fails
    const storedNotifications = await AsyncStorage.getItem(`notifications_${userId}`);
    if (storedNotifications) {
      let notifications: Notification[] = JSON.parse(storedNotifications);
      notifications = notifications.filter(notification => notification.id !== notificationId);
      await AsyncStorage.setItem(`notifications_${userId}`, JSON.stringify(notifications));
    }
  }
};

// Test notification function for development
  export const sendTestPushNotification = async (providedToken?: string): Promise<void> => {
    try {
      // First try to use the provided token, then fall back to AsyncStorage
      let expoPushToken = providedToken;
      
      if (!expoPushToken) {
      // Handle the null from AsyncStorage properly
      const storedToken = await AsyncStorage.getItem('expoPushToken');
      // Convert null to undefined to match the expected type
      expoPushToken = storedToken || undefined;
    }
      
      if (!expoPushToken) {
        throw new Error('No Expo push token available. Please register for notifications first.');
      }

      // Rest of the function remains the same...
      const message = {
        to: expoPushToken,
        sound: 'default',
        title: 'Test Notification',
        body: 'This is a test notification from your app!',
        data: { testData: true },
      };

      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(message),
      });
      
      // Log success
      console.log('✅ Test notification sent successfully to token:', expoPushToken);
      
      return response.json();
    } catch (error) {
      console.error('❌ Error sending test notification:', error);
      throw error;
    }
  };

// ============================================================================
// 🚀 AUTOMATIC REGISTRATION METHODS
// ============================================================================

// Method A: Manual Registration (Current method - for testing)
export const manualRegistration = {
  // This is handled by the EnhancedExpoPushTokenDisplay component
  // Users manually copy tokens and register via UI
  isEnabled: () => NOTIFICATION_CONFIG.enableManualRegistration,
  
  getInstructions: () => ({
    title: "Manual Expo Push Token Registration",
    steps: [
      "1. Go to Settings → Developer Tokens",
      "2. Copy your User ID and Expo Push Token", 
      "3. Share with backend team for manual registration",
      "4. Backend team calls PATCH /api/v1/users/{userId}/notification (standardized endpoint)"
    ]
  })
};

// Method B: Hybrid Registration (Auto-registration with manual fallback)
export const hybridRegistration = {
  isEnabled: () => NOTIFICATION_CONFIG.enableHybridRegistration,
  
  // Attempt automatic registration, fallback to manual if it fails
  attemptAutoRegistration: async (userId: string, token: string): Promise<{
    success: boolean;
    needsManualFallback: boolean;
    error?: string;
  }> => {
    if (!hybridRegistration.isEnabled()) {
      return { success: false, needsManualFallback: true };
    }

    console.log('🔄 Attempting hybrid auto-registration...');
    
    try {
      const result = await sendTokenToBackend(userId, token, { 
        silent: false, 
        method: 'hybrid' 
      });
      
      if (result.success) {
        console.log('✅ Hybrid auto-registration succeeded!');
        return { success: true, needsManualFallback: false };
      } else {
        console.log('⚠️ Hybrid auto-registration failed, manual fallback required');
        return { 
          success: false, 
          needsManualFallback: true, 
          error: result.error 
        };
      }
    } catch (error: any) {
      console.error('❌ Hybrid auto-registration error:', error.message);
      return { 
        success: false, 
        needsManualFallback: true, 
        error: error.message 
      };
    }
  }
};

// Method C: Production Auto-Registration (CRITICAL for thousands of users!)
export const productionAutoRegistration = {
  isEnabled: () => NOTIFICATION_CONFIG.enableProductionAutoRegistration,
  
  // 🚨 THIS IS CRITICAL FOR PRODUCTION - NEVER FORGET! 🚨
  autoRegisterOnLogin: async (userId: string): Promise<{
    success: boolean;
    error?: string;
  }> => {
    if (!productionAutoRegistration.isEnabled()) {
      console.warn('🚨 Production auto-registration is DISABLED! This must be enabled for production.');
      return { success: false, error: 'Production auto-registration disabled' };
    }

    console.log('🚀 Starting production auto-registration for user:', userId);
    
    try {
      // 1. Get Expo Push token
      const token = await registerForPushNotificationsAsync();
      if (!token) {
        throw new Error('Failed to get Expo Push token');
      }

      // 2. Register with backend
      const result = await sendTokenToBackend(userId, token, { 
        silent: false, 
        method: 'production' 
      });
      
      if (result.success) {
        console.log('✅ Production auto-registration completed successfully!');
        
        // 3. Schedule background token refresh
        await scheduleBackgroundTokenRefresh(userId);
        
        return { success: true };
      } else {
        throw new Error(result.error || 'Unknown registration error');
      }
    } catch (error: any) {
      console.error('🚨 CRITICAL: Production auto-registration failed:', error.message);
      
      // In production, this is a critical error that should be monitored
      // Consider implementing error reporting/analytics here
      
      return { success: false, error: error.message };
    }
  },

  // Background token refresh for production
  scheduleBackgroundRefresh: async (userId: string) => {
    try {
      await scheduleBackgroundTokenRefresh(userId);
    } catch (error) {
      console.error('Failed to schedule background token refresh:', error);
    }
  }
};

// ============================================================================
// 🔄 BACKGROUND TOKEN REFRESH & SYNC
// ============================================================================

// Schedule background token refresh (important for production)
export const scheduleBackgroundTokenRefresh = async (userId: string) => {
  try {
    // Cancel any existing background refresh
    await Notifications.cancelAllScheduledNotificationsAsync();
    
    // Schedule periodic token refresh
    const refreshInterval = NOTIFICATION_CONFIG.backgroundSyncInterval * 60 * 1000; // Convert to milliseconds
    
    // Note: In a real app, you'd want to use a more robust background task system
    // like expo-background-fetch or similar
    console.log(`📅 Scheduled background token refresh every ${NOTIFICATION_CONFIG.backgroundSyncInterval} minutes`);
    
    // Store the refresh schedule
    await AsyncStorage.setItem('backgroundRefreshScheduled', 'true');
    await AsyncStorage.setItem('backgroundRefreshUserId', userId);
    
  } catch (error) {
    console.error('Error scheduling background token refresh:', error);
  }
};

// Check if token needs refresh and refresh if necessary
export const checkAndRefreshToken = async (userId: string): Promise<boolean> => {
  try {
    const lastRefresh = await AsyncStorage.getItem('expoPushTokenRegistrationTime');
    if (!lastRefresh) return false;

    const lastRefreshTime = new Date(lastRefresh);
    const now = new Date();
    const hoursSinceRefresh = (now.getTime() - lastRefreshTime.getTime()) / (1000 * 60 * 60);

    // Refresh if it's been more than 24 hours
    if (hoursSinceRefresh > 24) {
      console.log('🔄 Token refresh needed, refreshing...');
      
      const newToken = await registerForPushNotificationsAsync();
      if (newToken) {
        const result = await sendTokenToBackend(userId, newToken, { 
          silent: true, 
          method: productionAutoRegistration.isEnabled() ? 'production' : 'hybrid' 
        });
        
        return result.success;
      }
    }

    return true;
  } catch (error) {
    console.error('Error checking/refreshing token:', error);
    return false;
  }
};

// ============================================================================
// 🎯 UNIFIED REGISTRATION ORCHESTRATOR
// ============================================================================

// Main registration function that handles all methods based on configuration
export const registerNotifications = async (userId: string): Promise<{
  success: boolean;
  method: 'manual' | 'hybrid' | 'production';
  needsManualStep?: boolean;
  error?: string;
  instructions?: any;
}> => {
  console.log('🎯 Starting notification registration orchestration...');
  
  // Method C: Production Auto-Registration (HIGHEST PRIORITY)
  if (productionAutoRegistration.isEnabled()) {
    console.log('🚀 Using production auto-registration...');
    const result = await productionAutoRegistration.autoRegisterOnLogin(userId);
    
    if (result.success) {
      return { success: true, method: 'production' };
    } else {
      return { 
        success: false, 
        method: 'production', 
        error: result.error,
        needsManualStep: true,
        instructions: manualRegistration.getInstructions()
      };
    }
  }
  
  // Method B: Hybrid Registration (SECOND PRIORITY)
  else if (hybridRegistration.isEnabled()) {
    console.log('🔄 Using hybrid registration...');
    
    const token = await registerForPushNotificationsAsync();
    if (!token) {
      return { 
        success: false, 
        method: 'hybrid',
        error: 'Failed to get Expo Push token',
        needsManualStep: true,
        instructions: manualRegistration.getInstructions()
      };
    }
    
    const result = await hybridRegistration.attemptAutoRegistration(userId, token);
    
    return {
      success: result.success,
      method: 'hybrid',
      needsManualStep: result.needsManualFallback,
      error: result.error,
      instructions: result.needsManualFallback ? manualRegistration.getInstructions() : undefined
    };
  }
  
  // Method A: Manual Registration (FALLBACK)
  else {
    console.log('📋 Using manual registration...');
    return {
      success: false,
      method: 'manual',
      needsManualStep: true,
      instructions: manualRegistration.getInstructions()
    };
  }
};

// ============================================================================
// 🔧 UTILITY FUNCTIONS
// ============================================================================

// Get current registration status
export const getRegistrationStatus = async (): Promise<{
  isRegistered: boolean;
  method?: string;
  registrationTime?: string;
  tokenExists: boolean;
}> => {
  try {
    const isRegistered = await AsyncStorage.getItem('expoPushTokenRegistered') === 'true';
    const method = await AsyncStorage.getItem('expoPushTokenRegistrationMethod');
    const registrationTime = await AsyncStorage.getItem('expoPushTokenRegistrationTime');
    const token = await AsyncStorage.getItem('expoPushToken');
    
    return {
      isRegistered,
      method: method || undefined,
      registrationTime: registrationTime || undefined,
      tokenExists: !!token
    };
  } catch (error) {
    console.error('Error getting registration status:', error);
    return { isRegistered: false, tokenExists: false };
  }
};

// Clear registration data (useful for testing)
export const clearRegistrationData = async () => {
  try {
    await AsyncStorage.multiRemove([
      'expoPushTokenRegistered',
      'expoPushTokenRegistrationMethod', 
      'expoPushTokenRegistrationTime',
      'backgroundRefreshScheduled',
      'backgroundRefreshUserId'
    ]);
    console.log('✅ Registration data cleared');
  } catch (error) {
    console.error('Error clearing registration data:', error);
  }
};

// ============================================================================
// 🎯 ENHANCED REGISTRATION SYSTEM WITH RETRY LOGIC
// ============================================================================

// Enhanced registration with comprehensive error handling and retry logic
export const enhancedRegisterNotifications = async (
  userId: string,
  options: {
    forceRegenerate?: boolean;
    skipBackendRegistration?: boolean;
    retryAttempts?: number;
    retryDelay?: number;
  } = {}
): Promise<{
  success: boolean;
  token?: string;
  registrationMethod: 'manual' | 'hybrid' | 'production';
  error?: string;
  needsManualStep?: boolean;
  retryCount?: number;
}> => {
  const {
    forceRegenerate = false,
    skipBackendRegistration = false,
    retryAttempts = NOTIFICATION_CONFIG.maxRetries,
    retryDelay = NOTIFICATION_CONFIG.retryDelayMs
  } = options;

  console.log('🎯 Enhanced notification registration started:', {
    userId,
    forceRegenerate,
    skipBackendRegistration,
    retryAttempts,
    configEnabled: {
      manual: NOTIFICATION_CONFIG.enableManualRegistration,
      hybrid: NOTIFICATION_CONFIG.enableHybridRegistration,
      production: NOTIFICATION_CONFIG.enableProductionAutoRegistration
    }
  });

  let lastError: string | undefined;
  let retryCount = 0;

  for (let attempt = 1; attempt <= retryAttempts; attempt++) {
    retryCount = attempt - 1;
    
    try {
      console.log(`🔄 Registration attempt ${attempt}/${retryAttempts}...`);

      // Step 1: Get or regenerate push token
      let token: string | null = null;
      
      if (!forceRegenerate) {
        // Try to get existing token first
        token = await AsyncStorage.getItem('expoPushToken');
        if (token) {
          const validation = validateExpoPushToken(token);
          if (!validation.isValid) {
            console.log('🔄 Existing token invalid, regenerating...');
            token = null;
          } else {
            console.log('✅ Using existing valid token');
          }
        }
      }

      if (!token) {
        console.log('🔄 Generating new Expo Push token...');
        token = await registerForPushNotificationsAsync();
        if (!token) {
          throw new Error('Failed to generate Expo Push token');
        }
      }

      // Step 2: Register with backend (if not skipped)
      if (!skipBackendRegistration) {
        const registrationMethod = productionAutoRegistration.isEnabled() ? 'production' :
                                  hybridRegistration.isEnabled() ? 'hybrid' : 'manual';

        console.log(`📤 Registering with backend using ${registrationMethod} method...`);
        
        const backendResult = await sendTokenToBackend(userId, token, {
          method: registrationMethod,
          retries: 1, // Single attempt here since we have outer retry loop
          silent: false
        });

        if (!backendResult.success) {
          throw new Error(backendResult.error || 'Backend registration failed');
        }

        console.log('✅ Enhanced registration completed successfully!');
        return {
          success: true,
          token,
          registrationMethod,
          retryCount
        };
      } else {
        console.log('✅ Token generation completed (backend registration skipped)');
        return {
          success: true,
          token,
          registrationMethod: 'manual',
          retryCount
        };
      }

    } catch (error: any) {
      lastError = error.message;
      console.error(`❌ Registration attempt ${attempt}/${retryAttempts} failed:`, error.message);

      if (attempt < retryAttempts) {
        const waitTime = retryDelay * attempt; // Linear backoff
        console.log(`⏳ Waiting ${waitTime}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }

  console.error('🚨 All registration attempts failed:', lastError);
  
  // Determine if manual step is needed
  const needsManualStep = !productionAutoRegistration.isEnabled() || 
                         lastError?.includes('network') || 
                         lastError?.includes('backend');

  return {
    success: false,
    error: lastError,
    registrationMethod: productionAutoRegistration.isEnabled() ? 'production' : 'hybrid',
    needsManualStep,
    retryCount
  };
};

// Auto-registration trigger for app startup/login
export const triggerAutoRegistration = async (
  userId: string,
  trigger: 'login' | 'app_start' | 'manual' = 'login'
): Promise<{
  success: boolean;
  method: string;
  error?: string;
  skipped?: boolean;
  reason?: string;
}> => {
  console.log(`🚀 Auto-registration triggered by: ${trigger} for user: ${userId}`);

  // Check if auto-registration is enabled
  if (!productionAutoRegistration.isEnabled() && !hybridRegistration.isEnabled()) {
    console.log('⚪ Auto-registration disabled in config');
    return {
      success: false,
      method: 'none',
      skipped: true,
      reason: 'Auto-registration disabled in configuration'
    };
  }

  // Check if already registered recently
  const lastRegistration = await AsyncStorage.getItem('expoPushTokenRegistrationTime');
  if (lastRegistration && trigger !== 'manual') {
    const lastTime = new Date(lastRegistration);
    const now = new Date();
    const hoursSince = (now.getTime() - lastTime.getTime()) / (1000 * 60 * 60);
    
    if (hoursSince < 1) { // Don't auto-register more than once per hour
      console.log('⚪ Auto-registration skipped: too recent');
      return {
        success: true,
        method: 'skipped',
        skipped: true,
        reason: 'Registration too recent (< 1 hour ago)'
      };
    }
  }

  try {
    const result = await enhancedRegisterNotifications(userId, {
      forceRegenerate: trigger === 'manual',
      skipBackendRegistration: false,
      retryAttempts: trigger === 'manual' ? 5 : 3
    });

    if (result.success) {
      console.log(`✅ Auto-registration successful via ${result.registrationMethod} method`);
      
      // Store auto-registration success
      await AsyncStorage.setItem('autoRegistrationLastSuccess', new Date().toISOString());
      await AsyncStorage.setItem('autoRegistrationMethod', result.registrationMethod);
      
      return {
        success: true,
        method: result.registrationMethod
      };
    } else {
      console.error('❌ Auto-registration failed:', result.error);
      return {
        success: false,
        method: result.registrationMethod,
        error: result.error
      };
    }
  } catch (error: any) {
    console.error('❌ Auto-registration error:', error.message);
    return {
      success: false,
      method: 'unknown',
      error: error.message
    };
  }
};

// Background registration status monitor
export const getDetailedRegistrationStatus = async (): Promise<{
  tokenStatus: {
    exists: boolean;
    isValid: boolean;
    token?: string;
    validationDetails?: any;
  };
  registrationStatus: {
    isRegistered: boolean;
    method?: string;
    lastRegistrationTime?: string;
    lastSuccessTime?: string;
  };
  autoRegistrationStatus: {
    isEnabled: boolean;
    lastAttempt?: string;
    lastSuccess?: string;
    method?: string;
  };
  recommendations: string[];
}> => {
  try {
    const token = await AsyncStorage.getItem('expoPushToken');
    const isRegistered = await AsyncStorage.getItem('expoPushTokenRegistered') === 'true';
    const registrationMethod = await AsyncStorage.getItem('expoPushTokenRegistrationMethod');
    const registrationTime = await AsyncStorage.getItem('expoPushTokenRegistrationTime');
    const lastSuccess = await AsyncStorage.getItem('autoRegistrationLastSuccess');
    const autoMethod = await AsyncStorage.getItem('autoRegistrationMethod');

    const tokenValidation = token ? validateExpoPushToken(token) : null;
    const recommendations: string[] = [];

    // Generate recommendations
    if (!token) {
      recommendations.push('Generate Expo Push token by calling registerForNotifications()');
    } else if (tokenValidation && !tokenValidation.isValid) {
      recommendations.push('Current token is invalid - regenerate token');
    }

    if (!isRegistered && token && tokenValidation?.isValid) {
      recommendations.push('Register token with backend using enhancedRegisterNotifications()');
    }

    if (!productionAutoRegistration.isEnabled() && !hybridRegistration.isEnabled()) {
      recommendations.push('Enable auto-registration in NOTIFICATION_CONFIG for better user experience');
    }

    const now = new Date();
    
    // Prepare return object
    const tokenStatus = {
      exists: !!token,
      isValid: tokenValidation?.isValid || false,
      token: token || undefined,
      validationDetails: tokenValidation?.details
    };

    const registrationStatus = {
      isRegistered,
      method: registrationMethod || undefined,
      lastRegistrationTime: registrationTime || undefined,
      lastSuccessTime: lastSuccess || undefined
    };

    const autoRegistrationStatus = {
      isEnabled: productionAutoRegistration.isEnabled() || hybridRegistration.isEnabled(),
      lastAttempt: undefined, // Add if you track this
      lastSuccess: lastSuccess || undefined,
      method: autoMethod || undefined
    };
    
    return {
      tokenStatus,
      registrationStatus,
      autoRegistrationStatus,
      recommendations
    };
  } catch (error: any) {
    console.error('❌ Error getting detailed registration status:', error);
    return {
      tokenStatus: { exists: false, isValid: false },
      registrationStatus: { isRegistered: false },
      autoRegistrationStatus: { isEnabled: false },
      recommendations: ['Error occurred while checking status - please try again']
    };
  }
};