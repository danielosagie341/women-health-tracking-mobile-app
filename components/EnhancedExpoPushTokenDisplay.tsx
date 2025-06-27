import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Platform, ActivityIndicator, StyleSheet } from 'react-native';
import { useNotificationContext } from '@/context/notification_context';
import { 
  sendTestPushNotification,
  sendTokenToBackend // Import the service function
} from '@/sevices/notifications.service';
import { useAuth } from '@/context/auth_context';
import * as Clipboard from 'expo-clipboard';
import * as Network from 'expo-network';
import BackButton from './BackButton';

// Helper function to get user ID - handles both MongoDB (_id) and other database formats (id)
const getUserId = (user: any): string | undefined => {
  return user?._id || user?.id;
};

// Helper function to get the appropriate backend URL based on platform and network
const getBackendUrl = (): string => {
  const envUrl = process.env.EXPO_PUBLIC_BACKEND_URL;
  if (envUrl) {
    return envUrl;
  }
  return 'https://woost-backend-server.onrender.com';
};

// Helper function to make API request with retry logic
const makeApiRequest = async (url: string, options: RequestInit, maxRetries: number = 3): Promise<Response> => {
  let lastError: Error;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeoutId);
      return response;
    } catch (error: any) {
      lastError = error;
      if (attempt < maxRetries) {
        const waitTime = Math.pow(2, attempt) * 1000;
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }
  throw lastError!;
};

const EnhancedExpoPushTokenDisplay: React.FC = () => {
  const { 
    expoPushToken, 
    registerForNotifications,
    isRegistering: isGettingToken // Use context loading state
  } = useNotificationContext();
  const { user } = useAuth();
  const [isRegisteringBackend, setIsRegisteringBackend] = useState(false);
  const [isTestingBackend, setIsTestingBackend] = useState(false);


  const handleRegisterWithBackend = async () => {
    const userId = getUserId(user);
    if (!userId) {
      Alert.alert('Error', 'User not logged in.');
      return;
    }
    if (!expoPushToken) {
      Alert.alert('Error', 'No push token available. Please get a token first.');
      return;
    }

    setIsRegisteringBackend(true);
    Alert.alert('Registering...', 'Sending token to backend...');

    try {
      const backendUrl = getBackendUrl();
      const cleanUserId = userId.trim().replace(/\s+/g, '');

      // STEP 1: Perform the required device setup call first.
      const setupUrl = `${backendUrl}/api/v1/notification/${cleanUserId}/setup`;
      console.log('🚀 Step 1: Setting up device with backend...', setupUrl);
      
      const setupResponse = await makeApiRequest(setupUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ pushToken: expoPushToken, platform: Platform.OS }),
      });

      const setupData = await setupResponse.json();
      if (!setupResponse.ok) {
        throw new Error(`Device setup failed: ${setupData.message || 'Unknown error'}`);
      }
      console.log('✅ Step 1: Device setup successful.');

      // STEP 2: Now, call the generic service to update the user profile.
      console.log('🚀 Step 2: Linking token to user profile...');
      const result = await sendTokenToBackend(userId, expoPushToken, { method: 'manual' });

      if (result.success) {
        Alert.alert('Success!', 'Token successfully registered with the backend.');
      } else {
        throw new Error(result.error || 'Backend registration failed');
      }
    } catch (error: any) {
      Alert.alert('Registration Failed', error.message);
    } finally {
      setIsRegisteringBackend(false);
    }
  };
  
  const testNotification = async () => {
    try {
      if (!expoPushToken) {
        throw new Error('No Expo push token available. Please register for notifications first.');
      }
      Alert.alert('Sending...', 'Sending test notification via Expo...');
      await sendTestPushNotification(expoPushToken);
      Alert.alert('Success!', 'Test notification sent successfully! You should receive it shortly.');
    } catch (error: any) {
      Alert.alert('Error', `Failed to send test notification: ${error.message}`);
    }
  };
  
  const sendBackendTestNotification = async () => {
    const userId = getUserId(user);
    if (!userId) {
      Alert.alert('Error', 'User ID not found');
      return;
    }
    if (!expoPushToken) {
      Alert.alert('Error', 'Push token not available');
      return;
    }

    setIsTestingBackend(true);
    Alert.alert('Sending...', 'Testing backend notification endpoint...');
    
    try {
      const backendUrl = getBackendUrl();
      const cleanUserId = userId.trim().replace(/\s+/g, '');
      const apiUrl = `${backendUrl}/api/v1/notification/${cleanUserId}/test`;
      
      const response = await makeApiRequest(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ pushToken: expoPushToken, platform: Platform.OS }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        Alert.alert('Success!', 'Backend test notification sent successfully! Check your device.');
      } else {
        throw new Error(data.message || data.error || `HTTP ${response.status}`);
      }
    } catch (error: any) {
      let errorMessage = 'Network error occurred';
      if (error.name === 'AbortError') {
        errorMessage = 'Request timed out';
      } else if (error.message.includes('Network request failed')) {
        errorMessage = 'Cannot connect to server';
      } else {
        errorMessage = error.message || 'Unknown error occurred';
      }
      Alert.alert('Test Failed', `Error: ${errorMessage}`);
    } finally {
      setIsTestingBackend(false);
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await Clipboard.setStringAsync(text);
      Alert.alert('Copied!', `${label} copied to clipboard`);
    } catch (error) {
      Alert.alert('Error', 'Failed to copy to clipboard');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <BackButton />
          <Text style={styles.headerText}>🚀 Test Notifications</Text>
        </View>

        {/* Button 1: Get/Refresh Token */}
        <TouchableOpacity
          onPress={registerForNotifications}
          disabled={isGettingToken}
          style={[styles.button, styles.buttonPrimary, isGettingToken && styles.buttonDisabled]}
        >
          {isGettingToken ? <ActivityIndicator color="white" /> : (
            <Text style={styles.buttonText}>1. Get/Refresh Push Token</Text>
          )}
        </TouchableOpacity>

        {/* Button 2: Register with Backend */}
        <TouchableOpacity
          onPress={handleRegisterWithBackend}
          disabled={!expoPushToken || isRegisteringBackend}
          style={[styles.button, styles.buttonWarning, (!expoPushToken || isRegisteringBackend) && styles.buttonDisabled]}
        >
          {isRegisteringBackend ? <ActivityIndicator color="white" /> : (
            <Text style={styles.buttonText}>2. Register Token with Backend</Text>
          )}
        </TouchableOpacity>

        {/* Button 3: Send Local Test */}
        <TouchableOpacity
          onPress={testNotification}
          disabled={!expoPushToken}
          style={[styles.button, styles.buttonSuccess, !expoPushToken && styles.buttonDisabled]}
        >
          <Text style={styles.buttonText}>3. Send Test (via Expo)</Text>
        </TouchableOpacity>
        
        {/* Button 4: Send Backend Test */}
        <TouchableOpacity
          onPress={sendBackendTestNotification}
          disabled={!expoPushToken || isTestingBackend}
          style={[styles.button, styles.buttonPurple, (!expoPushToken || isTestingBackend) && styles.buttonDisabled]}
        >
          {isTestingBackend ? <ActivityIndicator color="white" /> : (
            <Text style={styles.buttonText}>4. Send Test (via Your Backend)</Text>
          )}
        </TouchableOpacity>

        <TokenValidationDisplay token={expoPushToken} />
        <TokenRow label="Expo Push Token" token={expoPushToken} bgColor="#e3f2fd" />
        <TokenRow label="User ID" token={getUserId(user)} bgColor="#f3e5f5" />
      </View>
    </ScrollView>
  );
};

const TokenRow = ({ label, token, bgColor }: { label: string; token?: string | null; bgColor: string }) => (
  <View style={[styles.tokenRow, { backgroundColor: bgColor }]}>
    <Text style={styles.tokenLabel}>{label}</Text>
    {token ? (
      <TouchableOpacity onPress={() => Clipboard.setStringAsync(token).then(() => Alert.alert('Copied!'))} style={styles.tokenTouchable}>
        <Text style={styles.tokenText}>{token}</Text>
        <Text style={styles.copyText}>Tap to copy</Text>
      </TouchableOpacity>
    ) : (
      <Text style={styles.noTokenText}>No token available</Text>
    )}
  </View>
);

const TokenValidationDisplay: React.FC<{ token: string | null }> = ({ token }) => {
  const validation = useMemo(() => {
    if (!token) {
      return { isValid: false, issues: ['Token is null or undefined'], details: { length: 0, type: 'null', startsWithExpo: false, endsWithBracket: false } };
    }
    const issues: string[] = [];
    if (!token.startsWith('ExponentPushToken[')) issues.push('Does not start with "ExponentPushToken["');
    if (!token.endsWith(']')) issues.push('Does not end with "]"');
    if (token.length < 20) issues.push(`Token too short: ${token.length} chars`);
    return { isValid: issues.length === 0, issues, details: { length: token.length, type: typeof token, startsWithExpo: token.startsWith('ExponentPushToken['), endsWithBracket: token.endsWith(']') } };
  }, [token]);

  return (
    <View style={[styles.validationContainer, { backgroundColor: validation.isValid ? '#e8f5e8' : '#ffe8e8', borderColor: validation.isValid ? '#4CAF50' : '#f44336' }]}>
      <View style={styles.validationHeader}>
        <Text style={[styles.validationTitle, { color: validation.isValid ? '#2E7D32' : '#C62828' }]}>
          {validation.isValid ? '✅ Token Valid' : '❌ Token Invalid'}
        </Text>
      </View>
      <Text style={styles.detailText}>Length: {validation.details.length}</Text>
      <Text style={styles.detailText}>Format: {validation.details.startsWithExpo ? '✅' : '❌'}...{validation.details.endsWithBracket ? ']' : '❌'}</Text>
      {validation.issues.length > 0 && (
        <View style={{ marginTop: 5 }}>
          {validation.issues.map((issue, index) => (
            <Text key={index} style={styles.issueText}>• {issue}</Text>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: 20 },
  headerText: { fontSize: 24, fontWeight: 'bold', marginLeft: 10 },
  button: { padding: 16, borderRadius: 8, marginBottom: 12, alignItems: 'center' },
  buttonText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  buttonPrimary: { backgroundColor: '#007AFF' },
  buttonWarning: { backgroundColor: '#F5A623' },
  buttonSuccess: { backgroundColor: '#34C759' },
  buttonPurple: { backgroundColor: '#8E44AD' },
  buttonDisabled: { opacity: 0.6 },
  tokenRow: { padding: 16, borderRadius: 8, marginBottom: 12 },
  tokenLabel: { fontSize: 16, fontWeight: 'bold', color: '#333', marginBottom: 8 },
  tokenTouchable: { backgroundColor: 'rgba(0,0,0,0.1)', padding: 12, borderRadius: 6 },
  tokenText: { fontSize: 12, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', color: '#333', lineHeight: 16 },
  copyText: { fontSize: 12, color: '#666', fontStyle: 'italic', marginTop: 8 },
  noTokenText: { fontSize: 14, color: '#666', fontStyle: 'italic' },
  validationContainer: { padding: 15, borderRadius: 8, marginVertical: 10, borderWidth: 1 },
  validationHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  validationTitle: { fontSize: 16, fontWeight: 'bold' },
  detailText: { fontSize: 12, color: '#666' },
  issueText: { fontSize: 12, color: '#C62828', marginLeft: 10 },
});

export default EnhancedExpoPushTokenDisplay;