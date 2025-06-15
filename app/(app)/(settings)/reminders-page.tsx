import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  SafeAreaView, 
  ScrollView,
  Switch,
  Alert,
  ActivityIndicator 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import BackButton from '@/components/BackButton';
import { useAuth } from '@/context/auth_context';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * ARCHITECTURAL CONSOLIDATION NOTES:
 * 
 * This component has been updated to use the new standardized API endpoints:
 * - GET/PATCH /api/v1/users/{userid}/notification - for notification preferences
 * 
 * TODO: Future period calculation consolidation should use:
 * - PATCH /api/v1/period/{userid}/prediction - for period prediction data
 * 
 * This is part of the broader effort to consolidate the 6+ competing period 
 * calculation systems and multiple conflicting API endpoints across the app.
 */

interface NotificationPreferences {
  enablePeriodReminders: boolean;
  enablePhaseReminders: boolean;
  enableMissedPeriodChecks: boolean;
  reminderDaysBefore: number;
}

export default function RemindersPage() {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    enablePeriodReminders: true,
    enablePhaseReminders: true,
    enableMissedPeriodChecks: true,
    reminderDaysBefore: 2,
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTestingApi, setIsTestingApi] = useState(false);

  const baseUrl = 'https://woost-backend-server.onrender.com';

  useEffect(() => {
    loadNotificationPreferences();
  }, []);

  const loadNotificationPreferences = async () => {
    if (!user?._id) return;

    setIsLoading(true);
    try {
      const url = `${baseUrl}/api/v1/users/${user._id}/notification`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      });

      // Get raw response text first
      const responseText = await response.text();
      
      // Check if response is HTML (likely an error page)
      if (responseText.trim().startsWith('<')) {
        console.error('❌ Server returned HTML instead of JSON - likely an error page');
        console.error('❌ This suggests the API endpoint might not exist or there\'s a server error');
        
        if (responseText.includes('404') || responseText.includes('Not Found')) {
          console.error('❌ This appears to be a 404 error - endpoint doesn\'t exist');
          Alert.alert(
            '❌ API Error', 
            'The notification preferences endpoint was not found. Please check if the backend server is running correctly.'
          );
        } else if (responseText.includes('500') || responseText.includes('Internal Server Error')) {
          console.error('❌ This appears to be a 500 server error');
          Alert.alert(
            '❌ Server Error', 
            'The backend server encountered an internal error. Please try again later.'
          );
        } else {
          Alert.alert(
            '❌ Unexpected Response', 
            'The server returned an unexpected response format. Please check the server logs.'
          );
        }
        return;
      }

      // Try to parse JSON
      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        Alert.alert(
          '❌ Parse Error', 
          'Failed to parse the server response. The response format might be incorrect.'
        );
        return;
      }

      if (response.ok && data.success && data.notificationPreferences) {
        setPreferences({
          enablePeriodReminders: data.notificationPreferences.enablePeriodReminders ?? true,
          enablePhaseReminders: data.notificationPreferences.enablePhaseReminders ?? true,
          enableMissedPeriodChecks: data.notificationPreferences.enableMissedPeriodChecks ?? true,
          reminderDaysBefore: data.notificationPreferences.reminderDaysBefore ?? 2,
        });
      } else {
        
        // Check for specific error messages
        if (data.message && data.message.includes('push token')) {
          Alert.alert(
            '❌ Push Token Error', 
            `Push token issue: ${data.message}\n\nPlease try refreshing your push token in the notifications settings.`
          );
        } else {
          Alert.alert(
            '❌ Load Failed', 
            `Failed to load preferences: ${data.message || 'Unknown error'}`
          );
        }
      }
    } catch (error) {
      Alert.alert(
        '❌ Network Error', 
        'Failed to connect to the server. Please check your internet connection and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const saveNotificationPreferences = async () => {
    if (!user?._id) return;

    setIsSaving(true);
    try {
      const validPreferences = {
        ...preferences,
        reminderDaysBefore: Math.max(0, Math.min(7, preferences.reminderDaysBefore)),
      };

      console.log('💾 Saving notification preferences:', validPreferences);
      
      const url = `${baseUrl}/api/v1/users/${user._id}/notification`;
      console.log('💾 Making PATCH request to save preferences:', url);
      console.log('💾 Request payload:', validPreferences);
      
      const response = await fetch(url, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(validPreferences),
      });

      console.log('💾 Response status:', response.status);
      console.log('💾 Response headers:', Object.fromEntries(response.headers.entries()));
      
      // Get raw response text first
      const responseText = await response.text();
      console.log('💾 Raw response (first 500 chars):', responseText.substring(0, 500));
      
      // Check if response is HTML (likely an error page)
      if (responseText.trim().startsWith('<')) {
        console.error('❌ Server returned HTML instead of JSON - likely an error page');
        console.error('❌ This suggests the API endpoint might not exist or there\'s a server error');
        
        if (responseText.includes('404') || responseText.includes('Not Found')) {
          console.error('❌ This appears to be a 404 error - endpoint doesn\'t exist');
          Alert.alert(
            '❌ API Error', 
            'The notification preferences endpoint was not found. Please check if the backend server is running correctly.'
          );
        } else if (responseText.includes('500') || responseText.includes('Internal Server Error')) {
          console.error('❌ This appears to be a 500 server error');
          Alert.alert(
            '❌ Server Error', 
            'The backend server encountered an internal error. Please try again later.'
          );
        } else {
          Alert.alert(
            '❌ Unexpected Response', 
            'The server returned an unexpected response format. Please check the server logs.'
          );
        }
        return;
      }

      // Try to parse JSON
      let data;
      try {
        data = JSON.parse(responseText);
        console.log('💾 Parsed save response:', data);
      } catch (parseError) {
        console.error('❌ Failed to parse JSON response:', parseError);
        console.error('❌ Raw response that failed to parse:', responseText);
        Alert.alert(
          '❌ Parse Error', 
          'Failed to parse the server response. The response format might be incorrect.'
        );
        return;
      }

      if (response.ok && data.success) {
        console.log('✅ Successfully saved preferences');
        Alert.alert('✅ Success', 'Notification preferences saved successfully!');
      } else {
        console.error('❌ API response indicates failure:', data);
        
        // Check for specific error messages
        if (data.message && data.message.includes('push token')) {
          Alert.alert(
            '❌ Push Token Error', 
            `Push token issue: ${data.message}\n\nPlease try refreshing your push token in the notifications settings.`
          );
        } else {
          Alert.alert('❌ Save Failed', `Failed to save preferences: ${data.message || 'Unknown error'}`);
        }
      }
    } catch (error: any) {
      console.error('❌ Network or other error saving notification preferences:', error);
      Alert.alert(
        '❌ Network Error', 
        'Failed to connect to the server. Please check your internet connection and try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const togglePreference = (key: keyof NotificationPreferences) => {
    if (key === 'reminderDaysBefore') return;

    console.log(`🔄 Toggling preference: ${key}`);
    setPreferences(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const updateReminderDays = (days: number) => {
    const validDays = Math.max(0, Math.min(7, days));
    console.log(`📅 Updating reminder days to: ${validDays}`);
    setPreferences(prev => ({
      ...prev,
      reminderDaysBefore: validDays,
    }));
  };

  const testApiHealth = async () => {
    setIsTestingApi(true);
    try {
      console.log('🔍 Testing the notification setup endpoint specifically...');
      
      if (!user?._id) {
        Alert.alert('❌ No User ID', 'Cannot test without a valid user ID');
        return;
      }

      const url = `${baseUrl}/api/v1/users/${user._id}/notification`;
      console.log('🔍 Testing GET to:', url);
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      });

      console.log('🔍 Response status:', response.status);
      console.log('🔍 Response headers:', Object.fromEntries(response.headers.entries()));
      
      const responseText = await response.text();
      console.log('🔍 Raw response (first 500 chars):', responseText.substring(0, 500));
      
      if (responseText.trim().startsWith('<')) {
        Alert.alert(
          '❌ API Test Failed', 
          `Server returned HTML instead of JSON. Status: ${response.status}\n\nThis suggests the endpoint might not exist or there's a server error.`
        );
      } else {
        try {
          const data = JSON.parse(responseText);
          Alert.alert(
            '✅ API Test Result', 
            `Status: ${response.status}\nResponse: ${JSON.stringify(data, null, 2)}\n\nCheck console for full details.`
          );
        } catch {
          Alert.alert(
            '⚠️ API Test Result', 
            `Status: ${response.status}\nReceived non-HTML response but couldn't parse as JSON.\n\nCheck console for raw response.`
          );
        }
      }
    } catch (error) {
      console.error('❌ API test failed:', error);
      Alert.alert(
        '❌ API Test Failed', 
        'Failed to connect to the server. Please check your internet connection.'
      );
    } finally {
      setIsTestingApi(false);
    }
  };

  const getPreferenceConfig = (key: keyof NotificationPreferences) => {
    const configs = {
      enablePeriodReminders: {
        icon: 'calendar',
        title: 'Period Reminders',
        description: 'Get notified before your period starts'
      },
      enablePhaseReminders: {
        icon: 'moon',
        title: 'Cycle Phase Reminders', 
        description: 'Receive cycle phase-specific reminders'
      },
      enableMissedPeriodChecks: {
        icon: 'warning',
        title: 'Missed Period Alerts',
        description: 'Alert when your period is overdue'
      },
      reminderDaysBefore: {
        icon: 'time',
        title: 'Reminder Timing',
        description: 'How many days before to send reminders'
      }
    };
    return configs[key];
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <BackButton />
          <Text style={styles.headerTitle}>Reminders</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E1699D" />
          <Text style={styles.loadingText}>Loading preferences...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>Reminders</Text>
        <TouchableOpacity 
          style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
          onPress={saveNotificationPreferences}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons name="save" size={16} color="#fff" />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔔 Notification Preferences</Text>
          <Text style={styles.sectionSubtitle}>
            Customize how and when you receive reminders about your cycle
          </Text>
          
          {/* Toggle preferences */}
          {(['enablePeriodReminders', 'enablePhaseReminders', 'enableMissedPeriodChecks'] as const).map((key) => {
            const config = getPreferenceConfig(key);
            return (
              <View key={key} style={styles.preferenceCard}>
                <View style={styles.preferenceContent}>
                  <View style={styles.preferenceIconContainer}>
                    <Ionicons name={config.icon as any} size={24} color="#E1699D" />
                  </View>
                  <View style={styles.preferenceTextContainer}>
                    <Text style={styles.preferenceTitle}>{config.title}</Text>
                    <Text style={styles.preferenceDescription}>{config.description}</Text>
                  </View>
                  <Switch
                    value={preferences[key]}
                    onValueChange={() => togglePreference(key)}
                    trackColor={{ false: '#e0e0e0', true: '#FFB6C1' }}
                    thumbColor={preferences[key] ? '#E1699D' : '#f4f3f4'}
                    ios_backgroundColor="#e0e0e0"
                  />
                </View>
              </View>
            );
          })}

          {/* Reminder timing selector */}
          <View style={styles.preferenceCard}>
            <View style={styles.preferenceContent}>
              <View style={styles.preferenceIconContainer}>
                <Ionicons name="time" size={24} color="#E1699D" />
              </View>
              <View style={styles.preferenceTextContainer}>
                <Text style={styles.preferenceTitle}>Reminder Timing</Text>
                <Text style={styles.preferenceDescription}>
                  How many days before to send reminders
                </Text>
              </View>
            </View>

            <View style={styles.daySelector}>
              <Text style={styles.daySelectorLabel}>
                Remind me {preferences.reminderDaysBefore} day{preferences.reminderDaysBefore !== 1 ? 's' : ''} before
              </Text>
              <View style={styles.dayButtons}>
                {[1, 2, 3, 4, 5, 6, 7].map((days) => (
                  <TouchableOpacity
                    key={days}
                    style={[
                      styles.dayButton,
                      preferences.reminderDaysBefore === days && styles.dayButtonActive
                    ]}
                    onPress={() => updateReminderDays(days)}
                  >
                    <Text style={[
                      styles.dayButtonText,
                      preferences.reminderDaysBefore === days && styles.dayButtonTextActive
                    ]}>
                      {days}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </View>

        {/* Footer info */}
        <View style={styles.footer}>
          <View style={styles.infoCard}>
            <Ionicons name="information-circle" size={20} color="#E1699D" />
            <Text style={styles.footerText}>
              These settings control all notification types across the app. Changes are saved automatically when you tap the save button.
            </Text>
          </View>
    
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#E1699D',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E1699D',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  saveButtonDisabled: {
    backgroundColor: '#ccc',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  content: {
    flex: 1,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#333',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 24,
    lineHeight: 22,
  },
  preferenceCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f0f0f0',
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  preferenceContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  preferenceIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFE4E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  preferenceTextContainer: {
    flex: 1,
    marginRight: 16,
  },
  preferenceTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  preferenceDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  daySelector: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  daySelectorLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 16,
    marginTop: 16,
  },
  dayButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  dayButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f8f9fa',
    borderWidth: 2,
    borderColor: '#e0e0e0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayButtonActive: {
    backgroundColor: '#E1699D',
    borderColor: '#E1699D',
  },
  dayButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  dayButtonTextActive: {
    color: '#fff',
  },
  footer: {
    padding: 16,
    paddingTop: 0,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFF5F5',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#E1699D',
  },
  footerText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginLeft: 12,
    flex: 1,
  },
  debugButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    gap: 8,
  },
  debugButtonDisabled: {
    backgroundColor: '#f0f0f0',
    borderColor: '#d0d0d0',
  },
  debugButtonText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
});