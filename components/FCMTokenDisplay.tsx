import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Platform } from 'react-native';
import { useNotificationContext } from '@/context/notification_context';
import { sendTestPushNotification, NOTIFICATION_CONFIG, clearRegistrationData } from '@/sevices/notifications.service';
import { useAuth } from '@/context/auth_context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';

const FCMTokenDisplay: React.FC = () => {
  const { 
    expoPushToken, 
    registerForNotifications, 
    registrationStatus, 
    attemptAutoRegistration,
    config 
  } = useNotificationContext();
  const { user } = useAuth();
  const [storedTokens, setStoredTokens] = useState<{
    expoPushToken?: string;
    fcmToken?: string;
  }>({});
  const [isRegistering, setIsRegistering] = useState(false);

  useEffect(() => {
    loadStoredTokens();
  }, [expoPushToken]);

  const loadStoredTokens = async () => {
    try {
      const expoToken = await AsyncStorage.getItem('expoPushToken');
      const fcmToken = await AsyncStorage.getItem('fcmToken');
      
      setStoredTokens({
        expoPushToken: expoToken || undefined,
        fcmToken: fcmToken || undefined,
      });
    } catch (error) {
      console.error('Error loading stored tokens:', error);
    }
  };

  const testNotification = async () => {
    try {
      Alert.alert('Sending...', 'Sending test notification...');
      await sendTestPushNotification();
      Alert.alert('Success!', 'Test notification sent successfully! You should receive it shortly.');
    } catch (error: any) {
      Alert.alert('Error', `Failed to send test notification: ${error.message}`);
    }
  };
  const copyToClipboard = async (text: string, label: string) => {
    try {
      await Clipboard.setStringAsync(text);
      Alert.alert('Copied!', `${label} copied to clipboard`);
    } catch (error) {
      console.error('Error copying to clipboard:', error);
      Alert.alert('Error', 'Failed to copy to clipboard');
    }
  };

  const registerWithBackend = async () => {
    if (!user?.id) {
      Alert.alert('Error', 'User not found. Please sign in again.');
      return;
    }

    if (!expoPushToken) {
      Alert.alert('Error', 'No push token available. Please refresh tokens first.');
      return;
    }

    setIsRegistering(true);    try {
      // Get backend URL from environment variable
      const backendUrl = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000';
      
      const response = await fetch(`${backendUrl}/api/v1/users/${user.id}/notification`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          pushToken: expoPushToken,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        Alert.alert(
          'Success! 🎉', 
          `Registered with backend successfully!\n\nScheduled notifications: ${data.data?.scheduledNotifications || 0}\n\nYou should now receive period tracking notifications.`
        );
      } else {
        Alert.alert('Error', data.message || 'Failed to register with backend');
      }
    } catch (error: any) {
      console.error('Backend registration error:', error);
      Alert.alert(
        'Registration Failed', 
        `Could not connect to backend. Please check:\n\n1. Backend server is running\n2. Correct backend URL is configured\n3. Your internet connection\n\nError: ${error.message}`
      );
    } finally {
      setIsRegistering(false);
    }
  };

  const sendBackendTestNotification = async () => {
    if (!user?.id) {
      Alert.alert('Error', 'User not found. Please sign in again.');
      return;
    }    try {
      // Get backend URL from environment variable
      const backendUrl = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000';
      
      const response = await fetch(`${backendUrl}/api/v1/notification/${user.id}/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: '🔔 Backend Test Notification',
          message: 'This notification was sent from your backend server!',
          type: 'period_reminder'
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        Alert.alert('Success!', 'Backend test notification sent! Check your device.');
      } else {
        Alert.alert('Error', data.message || 'Failed to send test notification');
      }
    } catch (error: any) {
      console.error('Backend test notification error:', error);
      Alert.alert('Error', `Failed to send backend test notification: ${error.message}`);
    }
  };

  const TokenRow = ({ label, token, bgColor }: { label: string; token?: string; bgColor: string }) => (
    <View style={{ 
      backgroundColor: bgColor, 
      padding: 16, 
      borderRadius: 8, 
      marginBottom: 12 
    }}>
      <Text style={{ 
        fontSize: 16, 
        fontWeight: 'bold', 
        color: '#333', 
        marginBottom: 8 
      }}>
        {label}
      </Text>
      {token ? (
        <TouchableOpacity 
          onPress={() => copyToClipboard(token, label)}
          style={{ 
            backgroundColor: 'rgba(0,0,0,0.1)', 
            padding: 12, 
            borderRadius: 6 
          }}
        >
          <Text style={{ 
            fontSize: 12, 
            fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
            color: '#333',
            lineHeight: 16
          }}>
            {token}
          </Text>
          <Text style={{ 
            fontSize: 12, 
            color: '#666', 
            fontStyle: 'italic', 
            marginTop: 8 
          }}>
            Tap to copy
          </Text>
        </TouchableOpacity>
      ) : (
        <Text style={{ 
          fontSize: 14, 
          color: '#666', 
          fontStyle: 'italic' 
        }}>
          No token available
        </Text>
      )}
    </View>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f5f5f5' }}>
      <View style={{ padding: 20 }}>
        <Text style={{ 
          fontSize: 24, 
          fontWeight: 'bold', 
          color: '#333', 
          marginBottom: 8 
        }}>
          🔧 FCM Development Tokens
        </Text>
        
        <Text style={{ 
          fontSize: 14, 
          color: '#666', 
          marginBottom: 20,
          lineHeight: 20
        }}>
          These tokens are needed for push notification testing. Share the Expo Push Token with your backend team.
        </Text>        <TouchableOpacity
          onPress={registerForNotifications}
          style={{
            backgroundColor: '#007AFF',
            padding: 16,
            borderRadius: 8,
            marginBottom: 12,
            alignItems: 'center'
          }}
        >
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>
            🔄 Refresh Tokens
          </Text>
        </TouchableOpacity>        <TouchableOpacity
          onPress={testNotification}
          style={{
            backgroundColor: '#34C759',
            padding: 16,
            borderRadius: 8,
            marginBottom: 12,
            alignItems: 'center'
          }}
        >
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>
            🧪 Send Test Notification (Local)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={registerWithBackend}
          disabled={isRegistering || !expoPushToken}
          style={{
            backgroundColor: isRegistering || !expoPushToken ? '#ccc' : '#FF6B35',
            padding: 16,
            borderRadius: 8,
            marginBottom: 12,
            alignItems: 'center'
          }}
        >
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>
            {isRegistering ? '⏳ Registering...' : '🔗 Register with Backend'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={sendBackendTestNotification}
          style={{
            backgroundColor: '#8E44AD',
            padding: 16,
            borderRadius: 8,
            marginBottom: 20,
            alignItems: 'center'
          }}
        >
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>
            🌐 Send Backend Test Notification
          </Text>
        </TouchableOpacity>

        <TokenRow 
          label="📱 Expo Push Token (Send this to backend)" 
          token={expoPushToken || storedTokens.expoPushToken} 
          bgColor="#E3F2FD" 
        />

        <TokenRow 
          label="🔥 FCM Token (Alternative)" 
          token={storedTokens.fcmToken} 
          bgColor="#FFF3E0" 
        />        <View style={{ 
          backgroundColor: '#F1F8E9', 
          padding: 16, 
          borderRadius: 8, 
          marginTop: 20 
        }}>
          <Text style={{ 
            fontSize: 16, 
            fontWeight: 'bold', 
            color: '#333', 
            marginBottom: 8 
          }}>            📋 Backend Integration Steps:
          </Text>
          <Text style={{ 
            fontSize: 14, 
            color: '#555', 
            lineHeight: 20 
          }}>
            1. Make sure your backend server is running{'\n'}
            2. Update EXPO_PUBLIC_BACKEND_URL in .env file{'\n'}
            3. Tap "Register with Backend" to setup notifications{'\n'}
            4. Backend will schedule period tracking notifications{'\n'}
            5. Test with "Send Backend Test Notification"
          </Text>
        </View>

        <View style={{ 
          backgroundColor: '#E8F5E8', 
          padding: 16, 
          borderRadius: 8, 
          marginTop: 12 
        }}>
          <Text style={{ 
            fontSize: 14, 
            fontWeight: 'bold', 
            color: '#2E7D32', 
            marginBottom: 4 
          }}>
            ✅ Available Backend Endpoints:
          </Text>
          <Text style={{ 
            fontSize: 12, 
            color: '#555',
            fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace'
          }}>
            PATCH /api/v1/users/[userId]/notification{'\n'}
            POST /api/v1/notification/[userId]/test{'\n'}
          </Text>
        </View>

        <View style={{ 
          backgroundColor: '#FFEBEE', 
          padding: 16, 
          borderRadius: 8, 
          marginTop: 12 
        }}>
          <Text style={{ 
            fontSize: 14, 
            fontWeight: 'bold', 
            color: '#D32F2F', 
            marginBottom: 4 
          }}>
            ⚠️ Development Only
          </Text>
          <Text style={{ 
            fontSize: 12, 
            color: '#666' 
          }}>
            This screen should be removed in production builds
          </Text>
        </View>
      </View>
    </ScrollView>
  );
};

export default FCMTokenDisplay;
