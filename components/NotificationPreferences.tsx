import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useAuth } from '@/context/auth_context';

/**
 * ARCHITECTURAL CONSOLIDATION NOTES:
 * 
 * This component has been updated to use the new standardized API endpoints:
 * - GET/PATCH /api/v1/users/{userid}/notification - for notification preferences
 * 
 * This eliminates another competing API pattern and aligns with the unified
 * notification system architecture.
 */

interface NotificationPreferences {
  enablePeriodReminders: boolean;
  enablePhaseReminders: boolean;
  enableMissedPeriodChecks: boolean;
  reminderDaysBefore: number;
}

interface Props {
  onPreferencesChange?: (preferences: NotificationPreferences) => void;
}

const NotificationPreferences: React.FC<Props> = ({ onPreferencesChange }) => {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    enablePeriodReminders: true,
    enablePhaseReminders: true,
    enableMissedPeriodChecks: true,
    reminderDaysBefore: 2,
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const baseUrl = 'https://woost-backend-server.onrender.com';
  // Load preferences from backend
  useEffect(() => {
    loadNotificationPreferences();
  }, []);
  const loadNotificationPreferences = async () => {
    if (!user?._id) return;

    setIsLoading(true);
    try {
      console.log('📋 Loading notification preferences from standardized endpoint for user:', user._id);
      
      const response = await fetch(
        `${baseUrl}/api/v1/users/${user._id}/notification`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
        }
      );

      const data = await response.json();
      console.log('📋 Loaded notification preferences:', data);

      if (response.ok && data.success && data.notificationPreferences) {
        // Map backend response to local state, with defaults for missing fields
        setPreferences({
          enablePeriodReminders: data.notificationPreferences.enablePeriodReminders ?? true,
          enablePhaseReminders: data.notificationPreferences.enablePhaseReminders ?? true,
          enableMissedPeriodChecks: data.notificationPreferences.enableMissedPeriodChecks ?? true,
          reminderDaysBefore: data.notificationPreferences.reminderDaysBefore ?? 2,
        });
      } else {
        console.log('📋 No preferences found, using defaults');
        // Keep defaults if no preferences exist
      }
    } catch (error) {
      console.error('Error loading notification preferences:', error);
      // Keep defaults on error
    } finally {
      setIsLoading(false);
    }
  };  const saveNotificationPreferences = async () => {
    if (!user?._id) return;

    setIsSaving(true);
    try {
      // Ensure reminderDaysBefore is within valid range (0-7)
      const validPreferences = {
        ...preferences,
        reminderDaysBefore: Math.max(0, Math.min(7, preferences.reminderDaysBefore)),
      };

      console.log('💾 Saving notification preferences to standardized endpoint:', validPreferences);

      const response = await fetch(
        `${baseUrl}/api/v1/users/${user._id}/notification`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify(validPreferences),
        }
      );

      const data = await response.json();
      console.log('💾 Saved notification preferences:', data);

      if (response.ok && data.success) {
        Alert.alert('Success', 'Notification preferences saved successfully!');
        onPreferencesChange?.(validPreferences);
      } else {
        Alert.alert('Save Failed', `Failed to save preferences: ${data.message || 'Unknown error'}`);
      }
    } catch (error: any) {
      console.error('Error saving notification preferences:', error);
      Alert.alert('Error', `Failed to save preferences: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const togglePreference = (key: keyof NotificationPreferences) => {
    if (key === 'reminderDaysBefore') return; // This is handled by the day selector

    setPreferences(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const updateReminderDays = (days: number) => {
    // Ensure the value is within valid range (0-7)
    const validDays = Math.max(0, Math.min(7, days));
    setPreferences(prev => ({
      ...prev,
      reminderDaysBefore: validDays,
    }));
  };

  const getPreferenceIcon = (key: keyof NotificationPreferences) => {
    const icons = {
      enablePeriodReminders: 'calendar-alt',
      enablePhaseReminders: 'moon',
      enableMissedPeriodChecks: 'exclamation-triangle',
      reminderDaysBefore: 'clock',
    };
    return icons[key];
  };

  const getPreferenceTitle = (key: keyof NotificationPreferences) => {
    const titles = {
      enablePeriodReminders: 'Period Reminders',
      enablePhaseReminders: 'Cycle Phase Reminders',
      enableMissedPeriodChecks: 'Missed Period Alerts',
      reminderDaysBefore: 'Reminder Timing',
    };
    return titles[key];
  };

  const getPreferenceDescription = (key: keyof NotificationPreferences) => {
    const descriptions = {
      enablePeriodReminders: 'Get notified before your period starts',
      enablePhaseReminders: 'Receive cycle phase-specific reminders',
      enableMissedPeriodChecks: 'Alert when your period is overdue',
      reminderDaysBefore: 'How many days before to send reminders',
    };
    return descriptions[key];
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#E1699D" />
        <Text style={styles.loadingText}>Loading preferences...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🔔 Notification Preferences</Text>
        <TouchableOpacity 
          style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
          onPress={saveNotificationPreferences}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <FontAwesome5 name="save" size={14} color="#fff" />
          )}
          <Text style={styles.saveButtonText}>
            {isSaving ? 'Saving...' : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.preferencesContainer}>
        {/* Toggle preferences */}
        {(['enablePeriodReminders', 'enablePhaseReminders', 'enableMissedPeriodChecks'] as const).map((key) => (
          <View key={key} style={styles.preferenceCard}>
            <View style={styles.preferenceHeader}>
              <View style={styles.preferenceInfo}>
                <FontAwesome5 
                  name={getPreferenceIcon(key)} 
                  size={20} 
                  color="#E1699D" 
                />
                <View style={styles.preferenceTextContainer}>
                  <Text style={styles.preferenceTitle}>{getPreferenceTitle(key)}</Text>
                  <Text style={styles.preferenceDescription}>{getPreferenceDescription(key)}</Text>
                </View>
              </View>
              <Switch
                value={preferences[key]}
                onValueChange={() => togglePreference(key)}
                trackColor={{ false: '#767577', true: '#E1699D' }}
                thumbColor={preferences[key] ? '#fff' : '#f4f3f4'}
              />
            </View>
          </View>
        ))}

        {/* Reminder days selector */}
        <View style={styles.preferenceCard}>
          <View style={styles.preferenceHeader}>
            <View style={styles.preferenceInfo}>
              <FontAwesome5 
                name={getPreferenceIcon('reminderDaysBefore')} 
                size={20} 
                color="#E1699D" 
              />
              <View style={styles.preferenceTextContainer}>
                <Text style={styles.preferenceTitle}>{getPreferenceTitle('reminderDaysBefore')}</Text>
                <Text style={styles.preferenceDescription}>{getPreferenceDescription('reminderDaysBefore')}</Text>
              </View>
            </View>
          </View>

          <View style={styles.daySelector}>
            <Text style={styles.daySelectorLabel}>Days before: {preferences.reminderDaysBefore}</Text>
            <View style={styles.dayButtons}>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((days) => (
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
      </ScrollView>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          📱 These settings control all notification types across the app
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    overflow: 'hidden',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f8f9fa',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E1699D',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 6,
  },
  saveButtonDisabled: {
    backgroundColor: '#6c757d',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  preferencesContainer: {
    maxHeight: 400,
  },
  preferenceCard: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  preferenceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  preferenceInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
    gap: 12,
  },
  preferenceTextContainer: {
    flex: 1,
  },
  preferenceTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  preferenceDescription: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
  daySelector: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  daySelectorLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 12,
  },
  dayButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dayButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayButtonActive: {
    backgroundColor: '#E1699D',
    borderColor: '#E1699D',
  },
  dayButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  dayButtonTextActive: {
    color: '#fff',
  },
  footer: {
    padding: 16,
    backgroundColor: '#f8f9fa',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  footerText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});

export default NotificationPreferences;
