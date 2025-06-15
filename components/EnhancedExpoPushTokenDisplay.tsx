import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Platform } from 'react-native';
import { useNotificationContext } from '@/context/notification_context';
import { sendTestPushNotification } from '@/sevices/notifications.service';
import { useAuth } from '@/context/auth_context';
import * as Clipboard from 'expo-clipboard';
import * as Network from 'expo-network';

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
  
  // Production fallback - should always use the deployed backend
  return 'https://woost-backend-server.onrender.com';
};

// Helper function to check network connectivity
const checkNetworkConnectivity = async (): Promise<boolean> => {
  try {
    const networkState = await Network.getNetworkStateAsync();
    return networkState.isConnected === true && networkState.isInternetReachable !== false;
  } catch (error) {
    return true; // Assume connected if check fails
  }
};

// Helper function to make API request with retry logic
const makeApiRequest = async (url: string, options: RequestInit, maxRetries: number = 3): Promise<Response> => {
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
      
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      return response;
      
    } catch (error: any) {
      lastError = error;
      console.error(`API Request failed (attempt ${attempt}/${maxRetries}):`, error.message);
      
      if (attempt < maxRetries) {
        // Wait before retrying (exponential backoff)
        const waitTime = Math.pow(2, attempt) * 1000; // 2s, 4s, 8s...
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }
  
  throw lastError!;
};

const EnhancedExpoPushTokenDisplay: React.FC = () => {
  const { 
    expoPushToken, 
    registerForNotifications
  } = useNotificationContext();
  const { user } = useAuth();
  const [autoRegistrationAttempted, setAutoRegistrationAttempted] = useState(false);
  const [autoRegistrationStatus, setAutoRegistrationStatus] = useState<{
    isLoading: boolean;
    isSuccess: boolean;
    error: string | null;
  }>({
    isLoading: false,
    isSuccess: false,
    error: null
  });

  // Manual retry function
  const retryRegistration = () => {
    setAutoRegistrationAttempted(false);
    setAutoRegistrationStatus({ isLoading: false, isSuccess: false, error: null });
  };
  // Auto-registration effect
  useEffect(() => {
    const performAutoRegistration = async () => {
      const userId = getUserId(user);
      
      // Only attempt auto-registration if we have both user ID and push token
      if (userId && expoPushToken && !autoRegistrationAttempted) {
        setAutoRegistrationAttempted(true);
        setAutoRegistrationStatus({ isLoading: true, isSuccess: false, error: null });
        
        console.log('Starting auto-registration process...', { 
          userId, 
          hasToken: !!expoPushToken,
          platform: Platform.OS 
        });
        
        try {
          // Check network connectivity first
          const isConnected = await checkNetworkConnectivity();
          if (!isConnected) {
            throw new Error('No internet connection available');
          }
          
          const backendUrl = getBackendUrl();
          const apiUrl = `${backendUrl}/api/v1/users/${userId}/notification`;
          
          console.log('Attempting Expo Push token registration to:', apiUrl);
          
          const response = await makeApiRequest(apiUrl, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
            body: JSON.stringify({
              expoPushToken: expoPushToken, // Updated to use expoPushToken
              platform: Platform.OS,
              deviceInfo: {
                platform: Platform.OS,
                version: Platform.Version,
              }
            }),
          });

          const data = await response.json();
          console.log('Backend response:', data);

          if (response.ok && data.success) {
            console.log('✅ Auto-registration successful:', data);
            setAutoRegistrationStatus({ isLoading: false, isSuccess: true, error: null });
          } else {
            const errorMessage = data.message || data.error || `HTTP ${response.status}: ${response.statusText}`;
            console.error('❌ Auto-registration failed:', errorMessage);
            setAutoRegistrationStatus({ 
              isLoading: false, 
              isSuccess: false, 
              error: errorMessage
            });
          }
        } catch (error: any) {
          console.error('❌ Auto-registration error:', error.message);
          
          let errorMessage = 'Network error occurred';
          if (error.name === 'AbortError') {
            errorMessage = 'Request timed out - please check your connection';
          } else if (error.message.includes('Network request failed')) {
            errorMessage = 'Cannot connect to server - please check backend URL';
          } else if (error.message.includes('No internet connection')) {
            errorMessage = 'No internet connection available';
          } else {
            errorMessage = error.message || 'Unknown error occurred';
          }
          
          setAutoRegistrationStatus({ 
            isLoading: false, 
            isSuccess: false, 
            error: errorMessage
          });
        }
      }
    };

    performAutoRegistration();
  }, [user, expoPushToken, autoRegistrationAttempted]);

  // Reset auto-registration attempt when user changes
  useEffect(() => {
    setAutoRegistrationAttempted(false);
    setAutoRegistrationStatus({ isLoading: false, isSuccess: false, error: null });
  }, [getUserId(user)]);  const testNotification = async () => {
    try {
      Alert.alert('Sending...', 'Sending test notification...');
      await sendTestPushNotification();
      Alert.alert('Success!', 'Test notification sent successfully! You should receive it shortly.');
    } catch (error: any) {
      Alert.alert('Error', `Failed to send test notification: ${error.message}`);
    }
  };  const sendBackendTestNotification = async () => {
    const userId = getUserId(user);
    if (!userId) {
      Alert.alert('Error', 'User ID not found');
      return;
    }

    if (!expoPushToken) {
      Alert.alert('Error', 'Push token not available');
      return;
    }

    try {
      Alert.alert('Sending...', 'Testing backend notification endpoint...');
      
      const backendUrl = getBackendUrl();
      const apiUrl = `${backendUrl}/api/v1/notification/${userId}/test`;
        console.log('🧪 Testing notification endpoint:', apiUrl);
      console.log('🧪 User ID:', userId);
      console.log('🧪 Push Token (full):', expoPushToken);
      console.log('🧪 Push Token length:', expoPushToken?.length);
      
      const response = await makeApiRequest(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          expoPushToken: expoPushToken, // Updated to use expoPushToken
          platform: Platform.OS,
        }),
      });

      const data = await response.json();
      console.log('🧪 Test notification response:', response.status, data);

      if (response.ok && data.success) {
        Alert.alert('Success!', 'Backend test notification sent successfully! Check your device for the notification.');
      } else {
        const errorMessage = data.message || data.error || `HTTP ${response.status}`;
        console.error('🧪 Test notification failed:', errorMessage);
        
        if (response.status === 404 && errorMessage.includes('Prediction data not found')) {
          Alert.alert(
            'Test Failed - Same Issue', 
            'The test endpoint also requires prediction data. This confirms the backend dependency issue.\n\nTry creating prediction data first using the Postman collection.'
          );
        } else {
          Alert.alert('Test Failed', `Error: ${errorMessage}`);
        }
      }
    } catch (error: any) {
      console.error('🧪 Test notification error:', error);
      
      let errorMessage = 'Network error occurred';
      if (error.name === 'AbortError') {
        errorMessage = 'Request timed out';
      } else if (error.message.includes('Network request failed')) {
        errorMessage = 'Cannot connect to server';
      } else {
        errorMessage = error.message || 'Unknown error occurred';
      }
      
      Alert.alert('Test Failed', `Error: ${errorMessage}`);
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

  const TokenRow = ({ label, token, bgColor }: { label: string; token?: string | null; bgColor: string }) => (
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

  // Enhanced FCM Token Validation Component
  interface TokenValidationDisplayProps {
    token: string | null;
  }

  const TokenValidationDisplay: React.FC<TokenValidationDisplayProps> = ({ token }) => {      const validation = React.useMemo(() => {
        if (!token) {
          return { 
            isValid: false, 
            issues: ['Token is null or undefined'],
            details: { 
              token: null, 
              length: 0,
              type: 'null',
              startsWithExpo: false,
              endsWithBracket: false,
              preview: 'No token'
            }
          };
        }

        const issues: string[] = [];
        const details = {
          token: token,
          length: token.length,
          type: typeof token,
          startsWithExpo: token.startsWith('ExponentPushToken['),
          endsWithBracket: token.endsWith(']'),
          preview: token.length > 50 ? token.substring(0, 50) + '...' : token
        };

        if (!token.startsWith('ExponentPushToken[')) {
          issues.push('Token does not start with "ExponentPushToken["');
        }

        if (!token.endsWith(']')) {
          issues.push('Token does not end with "]"');
        }

        if (token.length < 100) {
          issues.push(`Token too short: ${token.length} characters (expected 140+)`);
        }

        if (token.length > 1000) {
          issues.push(`Token suspiciously long: ${token.length} characters`);
        }

        return {
          isValid: issues.length === 0,
          issues,
          details
        };
      }, [token]);

    return (
      <View style={{ 
        backgroundColor: validation.isValid ? '#e8f5e8' : '#ffe8e8', 
        padding: 15, 
        borderRadius: 8, 
        marginVertical: 10,
        borderWidth: 1,
        borderColor: validation.isValid ? '#4CAF50' : '#f44336'
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
          <Text style={{ 
            fontSize: 16, 
            fontWeight: 'bold', 
            color: validation.isValid ? '#2E7D32' : '#C62828'
          }}>
            {validation.isValid ? '✅ Token Valid' : '❌ Token Invalid'}
          </Text>
        </View>

        <View style={{ marginBottom: 10 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', marginBottom: 5 }}>Token Details:</Text>
          <Text style={{ fontSize: 12, color: '#666' }}>Length: {validation.details.length}</Text>
          <Text style={{ fontSize: 12, color: '#666' }}>Type: {validation.details.type}</Text>
          <Text style={{ fontSize: 12, color: '#666' }}>
            Format: {validation.details.startsWithExpo ? '✅' : '❌'} ExponentPushToken[...{validation.details.endsWithBracket ? ']' : '❌'}
          </Text>
        </View>

        {validation.issues.length > 0 && (
          <View>
            <Text style={{ fontSize: 14, fontWeight: '600', color: '#C62828', marginBottom: 5 }}>Issues Found:</Text>
            {validation.issues.map((issue, index) => (
              <Text key={index} style={{ fontSize: 12, color: '#C62828', marginLeft: 10 }}>
                • {issue}
              </Text>
            ))}
          </View>
        )}

        {token && (
          <TouchableOpacity
            onPress={() => {
              Clipboard.setString(token);
              Alert.alert('Copied!', 'Full token copied to clipboard');
            }}
            style={{
              backgroundColor: '#2196F3',
              padding: 10,
              borderRadius: 5,
              marginTop: 10,
              alignItems: 'center'
            }}
          >
            <Text style={{ color: 'white', fontSize: 12 }}>📋 Copy Full Token</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f5f5f5' }}>
      <View style={{ padding: 20 }}>
        <Text style={{ 
          fontSize: 24, 
          fontWeight: 'bold', 
          color: '#333', 
          marginBottom: 8 
        }}>
          🚀 Expo Push Auto-Registration
        </Text>
        
        <Text style={{ 
          fontSize: 14, 
          color: '#666', 
          marginBottom: 20,
          lineHeight: 20
        }}>
          Automatic push notification registration system. Users are automatically registered when they generate push tokens.
        </Text>        {/* Auto-Registration Status Section */}
        <View style={{ 
          backgroundColor: autoRegistrationStatus.isSuccess ? '#E8F5E8' : 
                          autoRegistrationStatus.error ? '#FFEBEE' : 
                          autoRegistrationStatus.isLoading ? '#FFF3E0' : '#F5F5F5', 
          padding: 16, 
          borderRadius: 8, 
          marginBottom: 20,
          borderWidth: 1,
          borderColor: autoRegistrationStatus.isSuccess ? '#4CAF50' : 
                      autoRegistrationStatus.error ? '#F44336' : 
                      autoRegistrationStatus.isLoading ? '#FF9800' : '#DDD'
        }}>
          <Text style={{ 
            fontSize: 16, 
            fontWeight: 'bold', 
            color: autoRegistrationStatus.isSuccess ? '#2E7D32' : 
                   autoRegistrationStatus.error ? '#C62828' : 
                   autoRegistrationStatus.isLoading ? '#F57C00' : '#666', 
            marginBottom: 8 
          }}>
            {autoRegistrationStatus.isLoading ? '⏳ Auto-Registration: In Progress' :
             autoRegistrationStatus.isSuccess ? '✅ Auto-Registration: Successful' :
             autoRegistrationStatus.error ? '❌ Auto-Registration: Failed' :
             '⚪ Auto-Registration: Waiting'}
          </Text>

          {/* Backend URL Info */}
          <Text style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
            Backend: {getBackendUrl()}
          </Text>

          {/* Error Display */}
          {autoRegistrationStatus.error && (
            <Text style={{ fontSize: 14, color: '#C62828', marginBottom: 8 }}>
              Error: {autoRegistrationStatus.error}
            </Text>
          )}

          {/* Status Messages */}
          {!getUserId(user) && (
            <Text style={{ fontSize: 14, color: '#F57C00', marginBottom: 4 }}>
              ⚠️ Waiting for user authentication
            </Text>
          )}

          {!expoPushToken && (
            <Text style={{ fontSize: 14, color: '#F57C00', marginBottom: 4 }}>
              ⚠️ Waiting for push token generation
            </Text>
          )}

          {getUserId(user) && expoPushToken && !autoRegistrationStatus.isLoading && !autoRegistrationStatus.isSuccess && !autoRegistrationStatus.error && (
            <Text style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>
              Ready for auto-registration...
            </Text>
          )}

          {/* Retry Button */}
          {autoRegistrationStatus.error && getUserId(user) && expoPushToken && (
            <TouchableOpacity
              onPress={retryRegistration}
              style={{
                backgroundColor: '#FF5722',
                padding: 12,
                borderRadius: 6,
                marginTop: 8,
                alignSelf: 'flex-start'
              }}
            >
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>
                🔄 Retry Registration
              </Text>
            </TouchableOpacity>
          )}
        </View>        {/* Token Display */}
        <Text style={{ 
          fontSize: 18, 
          fontWeight: 'bold', 
          color: '#333', 
          marginBottom: 12 
        }}>
          🔑 Push Token
        </Text>

        <TokenRow 
          label="📱 Expo Push Token" 
          token={expoPushToken} 
          bgColor="#E3F2FD" 
        />

        {/* Token Validation Display */}
        <TokenValidationDisplay token={expoPushToken} />

        {/* User Info */}
        {user && (
          <View style={{ 
            backgroundColor: '#F3E5F5', 
            padding: 16, 
            borderRadius: 8, 
            marginBottom: 20 
          }}>
            <Text style={{ 
              fontSize: 16, 
              fontWeight: 'bold', 
              color: '#333', 
              marginBottom: 8 
            }}>
              👤 User Info
            </Text>
            <Text style={{ fontSize: 14, color: '#555', marginBottom: 4 }}>
              User ID: {getUserId(user)}
            </Text>
            <Text style={{ fontSize: 14, color: '#555' }}>
              Email: {user.email}
            </Text>
          </View>
        )}

        {/* Testing Section */}
        <Text style={{ 
          fontSize: 18, 
          fontWeight: 'bold', 
          color: '#333', 
          marginBottom: 12 
        }}>
          🧪 Testing Tools
        </Text>

        <TouchableOpacity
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
            🔄 Refresh Push Token
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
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
        </TouchableOpacity>        <TouchableOpacity
          onPress={sendBackendTestNotification}
          disabled={!getUserId(user) || !expoPushToken}
          style={{
            backgroundColor: (!getUserId(user) || !expoPushToken) ? '#ccc' : '#8E44AD',
            padding: 16,
            borderRadius: 8,
            marginBottom: 12,
            alignItems: 'center'
          }}
        >
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>
            🌐 Send Backend Test Notification
          </Text>
        </TouchableOpacity>

        {/* Test notification warning */}
        {(!autoRegistrationStatus.isSuccess && getUserId(user) && expoPushToken) && (
          <View style={{ 
            backgroundColor: '#FFF3E0', 
            padding: 12, 
            borderRadius: 6, 
            marginBottom: 12,
            borderLeftWidth: 4,
            borderLeftColor: '#FF9800'
          }}>
            <Text style={{ fontSize: 13, color: '#E65100', fontWeight: 'bold' }}>
              ⚠️ Testing without registration
            </Text>
            <Text style={{ fontSize: 12, color: '#E65100' }}>
              Auto-registration failed, but you can still test if the /test endpoint works without prediction data.
            </Text>
          </View>
        )}

        {/* Backend Integration Info */}
        <View style={{ 
          backgroundColor: '#F1F8E9', 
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
            📋 How Auto-Registration Works:
          </Text>
          <Text style={{ fontSize: 14, color: '#333', marginBottom: 4 }}>
            1. When you sign in and a push token is generated, the app automatically registers your device with the backend.
          </Text>
          <Text style={{ fontSize: 14, color: '#333', marginBottom: 4 }}>
            2. The backend endpoint is:
            <Text style={{ fontWeight: 'bold' }}> PATCH /api/v1/users/:userId/notification</Text>
          </Text>
          <Text style={{ fontSize: 14, color: '#333', marginBottom: 4 }}>
            3. The payload sent is: <Text style={{ fontFamily: 'monospace' }}>{'{ expoPushToken: "..." }'}</Text>
          </Text>
          <Text style={{ fontSize: 14, color: '#333', marginBottom: 4 }}>
            4. If registration fails, you can retry using the button above.
          </Text>
        </View>

        <View style={{ 
          backgroundColor: '#E8F5E8', 
          padding: 16, 
          borderRadius: 8, 
          marginBottom: 12 
        }}>
          <Text style={{ fontSize: 14, color: '#333', marginBottom: 4 }}>
            <Text style={{ fontWeight: 'bold' }}>Debugging tips:</Text>
          </Text>
          <Text style={{ fontSize: 13, color: '#333', marginBottom: 2 }}>
            • Check the backend URL above. If you are on a real device, ensure it can reach your computer's IP.
          </Text>
          <Text style={{ fontSize: 13, color: '#333', marginBottom: 2 }}>
            • Watch the console logs for detailed network and registration info.
          </Text>
          <Text style={{ fontSize: 13, color: '#333', marginBottom: 2 }}>
            • If you change WiFi or network, refresh the push token and try again.
          </Text>
        </View>

        <View style={{ 
          backgroundColor: '#FFEBEE', 
          padding: 16, 
          borderRadius: 8, 
          marginBottom: 20 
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

export default EnhancedExpoPushTokenDisplay;
