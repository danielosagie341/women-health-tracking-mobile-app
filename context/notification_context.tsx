import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Alert } from 'react-native';
import { useNotifications } from '@/hooks/useNotifications';
import { useAuth } from '@/context/auth_context';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { 
  registerNotifications, 
  getRegistrationStatus, 
  checkAndRefreshToken,
  NOTIFICATION_CONFIG 
} from '@/sevices/notifications.service';

// Helper function to get user ID - handles both MongoDB (_id) and other database formats (id)
const getUserId = (user: any): string | undefined => {
  return user?._id || user?.id;
};

interface NotificationContextType {
  expoPushToken: string | null;
  isRegistering: boolean;
  notification: Notifications.Notification | null;
  registerForNotifications: () => Promise<void>;
  sendTestNotification: () => Promise<void>;
  requestPermissions: () => Promise<boolean>;
  
  // Enhanced registration status
  registrationStatus: {
    isRegistered: boolean;
    method?: 'manual' | 'hybrid' | 'production';
    needsManualStep?: boolean;
    error?: string;
  };
  
  // Automatic registration (Method B & C)
  attemptAutoRegistration: () => Promise<void>;
  
  // Configuration status
  config: {
    isManualEnabled: boolean;
    isHybridEnabled: boolean;
    isProductionEnabled: boolean;
  };
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

interface NotificationProviderProps {
  children: ReactNode;
}

export const NotificationProvider: React.FC<NotificationProviderProps> = ({ children }) => {
  const { user } = useAuth();
  const [isRegistering, setIsRegistering] = useState(false);
  const [registrationStatus, setRegistrationStatus] = useState<{
    isRegistered: boolean;
    method?: 'manual' | 'hybrid' | 'production';
    needsManualStep?: boolean;
    error?: string;
  }>({
    isRegistered: false,
    needsManualStep: true
  });
  
  const handleNotificationReceived = (notification: Notifications.Notification) => {

    // You can add custom logic here for when notifications are received
  };

  const handleNotificationTapped = (response: Notifications.NotificationResponse) => {
    const data = response.notification.request.content.data;
    
    // Handle navigation based on notification data
    if (data?.screen) {
      handleNotificationNavigation(data);
    }
  };

  const handleNotificationNavigation = (data: any) => {
    
    try {
      switch (data.type) {
        case 'period':
          router.push('/(app)/(home)' as any); // Fixed navigation
          break;
        case 'fertility':
          router.push('/(app)/(home)' as any); // Fixed navigation
          break;
        case 'ovulation':
          router.push('/(app)/(home)' as any); // Fixed navigation
          break;
        case 'general':
        default:
          router.push('/(app)/(home)' as any); // Fixed navigation
          break;
      }
    } catch (error) {
      console.error('Navigation error:', error);
      // Fallback navigation
      router.push('/(app)/(home)' as any);
    }
  };

  const notificationHook = useNotifications({
    userId: getUserId(user),
    onNotificationReceived: handleNotificationReceived,
    onNotificationTapped: handleNotificationTapped,
  });

  // Enhanced automatic registration function
  const attemptAutoRegistration = async () => {
    const userId = getUserId(user);
    
    if (!userId) {
      console.error('⚠️ No user ID available for auto-registration');
      Alert.alert(
        'Authentication Required', 
        'Please sign in again to enable automatic registration.'
      );
      setRegistrationStatus({
        isRegistered: false,
        needsManualStep: true,
        error: 'User not authenticated'
      });
      return;
    }

    setIsRegistering(true);
    
    try {
      // Check if we have a valid Expo Push token first
      if (notificationHook.expoPushToken) {
        const isValidExpoToken = notificationHook.expoPushToken.startsWith('ExponentPushToken[') && 
                                notificationHook.expoPushToken.endsWith(']') && 
                                notificationHook.expoPushToken.length >= 30;
        
        if (!isValidExpoToken) {
          console.error('❌ Invalid token detected - Not a proper Expo Push Token');
          console.error('📊 Token details:', {
            length: notificationHook.expoPushToken.length,
            preview: notificationHook.expoPushToken.substring(0, 50) + '...',
            startsWithExpo: notificationHook.expoPushToken.startsWith('ExponentPushToken['),
            endsWithBracket: notificationHook.expoPushToken.endsWith(']')
          });
          
          setRegistrationStatus({
            isRegistered: false,
            needsManualStep: true,
            error: 'Invalid token format: This should be an Expo Push Token starting with ExponentPushToken[ and ending with ]. Please regenerate the token.'
          });
          Alert.alert(
            'Token Format Error',
            'The Expo Push Token format is invalid. Please regenerate the token.'
          );
          return;
        }
        
        console.log('✅ Valid Expo Push token detected:', {
          length: notificationHook.expoPushToken.length,
          preview: notificationHook.expoPushToken.substring(0, 50) + '...'
        });
      }
      
      const result = await registerNotifications(userId);
      
      setRegistrationStatus({
        isRegistered: result.success,
        method: result.method,
        needsManualStep: result.needsManualStep,
        error: result.error
      });

      if (result.success) {
        console.log(`✅ Auto-registration successful via ${result.method} method`);
        Alert.alert(
          'Success! 🎉',
          `Auto-registration completed via ${result.method} method!`
        );
      } else if (result.needsManualStep) {
        console.log(`⚠️ Auto-registration failed, manual step required:`, result.instructions);
        Alert.alert(
          'Manual Step Required',
          `Auto-registration failed. Please use manual registration method.\n\nError: ${result.error || 'Unknown error'}`
        );
      }
    } catch (error: any) {
      console.error('❌ Auto-registration error:', error);
      setRegistrationStatus({
        isRegistered: false,
        needsManualStep: true,
        error: error.message
      });
      Alert.alert(
        'Registration Failed',
        `Auto-registration encountered an error: ${error.message}`
      );
    } finally {
      setIsRegistering(false);
    }
  };

  // Load initial registration status
  useEffect(() => {
    const loadRegistrationStatus = async () => {
      try {
        const status = await getRegistrationStatus();
        setRegistrationStatus({
          isRegistered: status.isRegistered,
          method: status.method as any,
          needsManualStep: !status.isRegistered
        });
      } catch (error) {
        console.error('Failed to load registration status:', error);
      }
    };

    loadRegistrationStatus();
  }, []);

  // Attempt auto-registration when user logs in (Method C: Production)
  useEffect(() => {
    const userId = getUserId(user);
    if (userId && NOTIFICATION_CONFIG.enableProductionAutoRegistration) {
      console.log('🚀 User logged in, attempting production auto-registration...');
      attemptAutoRegistration();
    }
  }, [getUserId(user)]);

  // Check and refresh token periodically
  useEffect(() => {
    const userId = getUserId(user);
    if (!userId) return;

    const tokenRefreshInterval = setInterval(async () => {
      try {        
        await checkAndRefreshToken(userId);
      } catch (error) {
        console.error('Background token refresh failed:', error);
      }
    }, NOTIFICATION_CONFIG.backgroundSyncInterval * 60 * 1000);

    return () => clearInterval(tokenRefreshInterval);
  }, [getUserId(user)]);

  // Enhanced context value with new features
  const contextValue: NotificationContextType = {
    ...notificationHook,
    isRegistering, // Override with our local isRegistering state
    registrationStatus,
    attemptAutoRegistration,
    config: {
      isManualEnabled: NOTIFICATION_CONFIG.enableManualRegistration,
      isHybridEnabled: NOTIFICATION_CONFIG.enableHybridRegistration,
      isProductionEnabled: NOTIFICATION_CONFIG.enableProductionAutoRegistration
    }
  };

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotificationContext = (): NotificationContextType => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotificationContext must be used within a NotificationProvider');
  }
  return context;
};
