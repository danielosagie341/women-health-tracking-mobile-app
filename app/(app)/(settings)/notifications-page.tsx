import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { FontAwesome5 } from "@expo/vector-icons";
import { router } from "expo-router";
import BackButton from "@/components/BackButton";
import { useUserProfile, Notification, NotificationType } from "@/context/profile_context"; // Import Notification and NotificationType
import { getTimeAgoString } from "@/sevices/notifications.service"; // Only import getTimeAgoString
import Notifications from "@/assets/images/notifications";
import { useAuth } from "@/context/auth_context";
import BackendNotificationStatus from "@/components/BackendNotificationStatus";
import NotificationPreferences from "@/components/NotificationPreferences";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid'; // For generating unique IDs for client-side notifications


interface BackendNotificationPreferences {
  enablePeriodReminders: boolean;
  enablePhaseReminders: boolean;
  enableMissedPeriodChecks: boolean;
  reminderDaysBefore: number;
}

const NotificationsPage = () => {
  const { user } = useAuth();
  const { 
    notifications, 
    hasUnreadNotifications, 
    markNotificationAsRead, 
    markAllNotificationsAsRead,
    deleteAllNotifications,
    deleteNotification,
    loadNotifications,
    isLoadingNotifications
  } = useUserProfile();

  const [activeFilter, setActiveFilter] = useState<NotificationType>('general');
  const [filteredNotifications, setFilteredNotifications] = useState<Notification[]>([]);
  const [isTestingBackend, setIsTestingBackend] = useState(false);
  const [isSyncingBackend, setIsSyncingBackend] = useState(false);
  const [showBackendStatus, setShowBackendStatus] = useState(false);
  const [notificationPreferences, setNotificationPreferences] = useState<BackendNotificationPreferences | null>(null);
  const [isLoadingPreferences, setIsLoadingPreferences] = useState(false);
  const [showPhaseSettings, setShowPhaseSettings] = useState(false);

  // Apply filter when notifications or active filter changes
  useEffect(() => {
    if (activeFilter === null) {
      setFilteredNotifications(notifications);
    } else {
      setFilteredNotifications(
        notifications.filter(notification => 
          // Show all notifications under 'general' regardless of type
          activeFilter === 'general' ||
          // Show notifications under their specific type filter
          notification.type === activeFilter
        )
      );
    }
  }, [notifications, activeFilter]);

  // Load notifications when component mounts
  useEffect(() => {
    loadNotifications();
  }, []);

  // Sync notifications from backend
  const syncFromBackend = async () => {
    if (!user?._id) {
      Alert.alert('Error', 'User not found. Please sign in again.');
      return;
    }

    setIsSyncingBackend(true);
    try {
      const response = await fetch(
        `https://woost-backend-server.onrender.com/api/v1/notification/${user._id}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
        }
      );

      const data = await response.json();
      console.log('🔄 Backend sync response:', response.status, data);

      if (response.ok && data.success && Array.isArray(data.data)) {
        // Backend returned notifications - refresh local state
        loadNotifications();
        Alert.alert(
          'Sync Complete! ✅', 
          `Successfully synced ${data.data.length} notifications from backend.`,
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert(
          'Sync Info', 
          `Backend sync response: ${data.message || 'No new notifications'}\n\nStatus: ${response.status}`
        );
      }
    } catch (error: any) {
      console.error('Backend sync error:', error);
      Alert.alert(
        'Sync Failed', 
        `Failed to sync from backend:\n\n${error.message}\n\nUsing local notifications instead.`
      );
    } finally {
      setIsSyncingBackend(false);
    }
  };

  // Test backend notification endpoint
  const testBackendNotification = async () => {
    if (!user?._id) {
      Alert.alert('Error', 'User not found. Please sign in again.');
      return;
    }
    // Clean the user ID by removing any spaces
      const cleanUserId = user._id.trim().replace(/\s+/g, '');
      
      setIsTestingBackend(true);
      try {
        console.log('🔍 Testing notification endpoint:', 
          `https://woost-backend-server.onrender.com/api/v1/notification/${cleanUserId}/test`);
        console.log('📦 User ID:', user._id);
        console.log('🔢 Clean User ID:', cleanUserId);
        
        const response = await fetch(
          `https://woost-backend-server.onrender.com/api/v1/notification/${cleanUserId}/test`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
          }
        );

      const data = await response.json();
      console.log('🧪 Backend test response:', response.status, data);

      if (response.ok && data.success) {
        Alert.alert(
          'Success! 🎉', 
          'Backend test notification sent successfully! You should receive it shortly on your device.',
          [{ text: 'OK', onPress: () => loadNotifications() }]
        );
      } else {
        Alert.alert(
          'Test Failed', 
          `Backend test failed: ${data.message || 'Unknown error'}\n\nThis might be because:\n• Push token not registered\n• Backend connection issue\n• Prediction data missing`
        );
      }
    } catch (error: any) {
      console.error('Backend test error:', error);
      Alert.alert(
        'Connection Error', 
        `Failed to test backend notifications:\n\n${error.message}\n\nCheck your internet connection and try again.`
      );
    } finally {
      setIsTestingBackend(false);
    }
  };

  // Fetch notification preferences from backend
  const fetchNotificationPreferences = async () => {
    if (!user?._id) return;

    setIsLoadingPreferences(true);
    try {
      console.log('📋 Loading notification preferences from standardized endpoint for user:', user._id);
      
      const response = await fetch(
        `https://woost-backend-server.onrender.com/api/v1/users/${user._id}/notification`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
        }
      );

      const data = await response.json();
      console.log('📋 Fetched notification preferences:', data);

      if (response.ok && data.success) {
        // Map backend response to the correct schema with defaults
        const preferences: BackendNotificationPreferences = {
          enablePeriodReminders: data.notificationPreferences?.enablePeriodReminders ?? true,
          enablePhaseReminders: data.notificationPreferences?.enablePhaseReminders ?? true,
          enableMissedPeriodChecks: data.notificationPreferences?.enableMissedPeriodChecks ?? true,
          reminderDaysBefore: data.notificationPreferences?.reminderDaysBefore ?? 2,
        };
        setNotificationPreferences(preferences);
      } else {
        console.warn('Failed to fetch preferences:', data.message);
        // Keep defaults if no preferences exist
      }
    } catch (error: any) {
      console.error('Error fetching preferences:', error);
      // Keep defaults on error
    } finally {
      setIsLoadingPreferences(false);
    }
  };

  // Update notification preferences on backend
  const updateNotificationPreferences = async (preferences: {
    enablePeriodReminders: boolean;
    enablePhaseReminders: boolean;
    enableMissedPeriodChecks: boolean;
    reminderDaysBefore: number;
  }) => {
    if (!user?._id) return;

    try {
      // Ensure reminderDaysBefore is within valid range (0-7)
      const validPreferences = {
        ...preferences,
        reminderDaysBefore: Math.max(0, Math.min(7, preferences.reminderDaysBefore)),
      };

      const response = await fetch(
        `https://woost-backend-server.onrender.com/api/v1/users/${user._id}/notification`,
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
      console.log('💾 Updated notification preferences:', data);

      if (response.ok && data.success) {
        setNotificationPreferences(data.preferences || validPreferences);
        Alert.alert('Success', 'Notification preferences updated successfully!');
      } else {
        Alert.alert('Update Failed', `Failed to update preferences: ${data.message}`);
      }
    } catch (error: any) {
      console.error('Error updating preferences:', error);
      Alert.alert('Error', `Failed to update preferences: ${error.message}`);
    }
  };

  // Load preferences when component mounts
  useEffect(() => {
    if (user?._id) {
      fetchNotificationPreferences();
    }
  }, [user?._id]);
  
  // Handle clear all notifications with confirmation
  const handleClearAll = () => {
    Alert.alert(
      "Clear All Notifications",
      "Are you sure you want to clear all notifications? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Clear All", 
          onPress: () => deleteAllNotifications(),
          style: "destructive"
        }
      ]
    );
  };
  
  // Handle delete single notification
  const handleDelete = (id: string) => {
    Alert.alert(
      "Delete Notification",
      "Are you sure you want to delete this notification?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Delete", 
          onPress: () => deleteNotification(id),
          style: "destructive"
        }
      ]
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <BackButton />
        <Text style={[styles.headerTitle, {marginLeft: -30}]}>Notifications</Text>
        <View style={styles.headerActions}>
          
            <TouchableOpacity onPress={() => markAllNotificationsAsRead()}>
              <Text style={styles.readAllText}>Mark all as read</Text>
            </TouchableOpacity>
         
            <TouchableOpacity onPress={handleClearAll} style={styles.clearButton}>
              <Text style={styles.clearText}>Clear All</Text>
            </TouchableOpacity>
        </View>
      </View>

      {/* Main scrollable content */}
      <ScrollView 
        style={styles.mainScrollView}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
      >
        {/* Compact Backend Status */}
        {/* <BackendNotificationStatus compact={true} /> */}

      {/* Backend Testing Section */}
      {/* <View style={styles.testingSection}>
        <Text style={styles.testingSectionTitle}>🧪 Backend Integration Testing</Text>
        
        <View style={styles.testButtonsRow}>
          <TouchableOpacity 
            style={[styles.testButton, styles.testButtonHalf, isTestingBackend && styles.testButtonDisabled]} 
            onPress={testBackendNotification}
            disabled={isTestingBackend}
          >
            {isTestingBackend ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <FontAwesome5 name="flask" size={14} color="#fff" />
            )}
            <Text style={styles.testButtonText}>
              {isTestingBackend ? "Sending..." : "Test Push"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.testButton, styles.testButtonHalf, styles.syncButton, isSyncingBackend && styles.testButtonDisabled]} 
            onPress={syncFromBackend}
            disabled={isSyncingBackend}
          >
            {isSyncingBackend ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <FontAwesome5 name="sync-alt" size={14} color="#fff" />
            )}
            <Text style={styles.testButtonText}>
              {isSyncingBackend ? "Syncing..." : "Sync Data"}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.testingHint}>
          Test push notifications and sync with backend servers
        </Text>
      </View> */}

      {/* Backend Status Section */}
      {/* <View style={styles.statusSection}>
        <TouchableOpacity 
          style={styles.statusToggle}
          onPress={() => setShowBackendStatus(!showBackendStatus)}
        >
          <Text style={styles.statusToggleTitle}>📊 Backend Status Monitor</Text>
          <FontAwesome5 
            name={showBackendStatus ? "chevron-up" : "chevron-down"} 
            size={12} 
            color="#666" 
          />
        </TouchableOpacity>
        
        {showBackendStatus && (
          <BackendNotificationStatus />
        )}
      </View> */}

      {/* Notification Preferences Section */}
      {/* {notificationPreferences && (
        <View style={styles.preferencesSection}>
          <Text style={styles.preferencesSectionTitle}>⚙️ Backend Notification Preferences</Text>
          
          <View style={styles.preferencesContent}>
            {Object.entries(notificationPreferences).map(([key, value]) => (
              <View key={key} style={styles.preferenceItem}>
                <Text style={styles.preferenceLabel}>
                  {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:
                </Text>
                <Text style={styles.preferenceValue}>
                  {typeof value === 'boolean' ? (value ? '✅ Enabled' : '❌ Disabled') : String(value)}
                </Text>
              </View>
            ))}
          </View>
          
          <TouchableOpacity 
            style={[styles.refreshButton, isLoadingPreferences && styles.refreshButtonDisabled]} 
            onPress={fetchNotificationPreferences}
            disabled={isLoadingPreferences}
          >
            {isLoadingPreferences ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <FontAwesome5 name="sync-alt" size={12} color="#fff" />
            )}
            <Text style={styles.refreshButtonText}>
              {isLoadingPreferences ? "Loading..." : "Refresh Preferences"}
            </Text>
          </TouchableOpacity>
        </View>
      )} */}

      {/* Notification Preferences Section */}
      {/* <View style={styles.phaseSettingsSection}>
        <TouchableOpacity 
          style={styles.phaseToggle}
          onPress={() => setShowPhaseSettings(!showPhaseSettings)}
        >
          <Text style={styles.phaseToggleTitle}>🔔 Notification Preferences</Text>
          <FontAwesome5 
            name={showPhaseSettings ? "chevron-up" : "chevron-down"} 
            size={12} 
            color="#666" 
          />
        </TouchableOpacity>
        
        {showPhaseSettings && (
          <NotificationPreferences 
            onPreferencesChange={(preferences) => {
              console.log('Notification preferences updated:', preferences);
              // Optionally reload notifications or refresh data
              loadNotifications();
            }}
          />
        )}
      </View> */}

      {/* Filter Categories */}
      <ScrollView 
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterContainer}
        contentContainerStyle={styles.filterContent}
      >
        <TouchableOpacity 
          style={[
            styles.filterPill, 
            activeFilter === 'general' && styles.activeFilterPill
          ]}
          onPress={() => setActiveFilter('general')}
        >
          <Text 
            style={[
              styles.filterText, 
              activeFilter === 'general' && styles.activeFilterText
            ]}
          >
            General
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[
            styles.filterPill, 
            activeFilter === 'period' && styles.activeFilterPill
          ]}
          onPress={() => setActiveFilter('period')}
        >
          <Text 
            style={[
              styles.filterText, 
              activeFilter === 'period' && styles.activeFilterText
            ]}
          >
            Period
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[
            styles.filterPill, 
            activeFilter === 'fertility' && styles.activeFilterPill
          ]}
          onPress={() => setActiveFilter('fertility')}
        >
          <Text 
            style={[
              styles.filterText, 
              activeFilter === 'fertility' && styles.activeFilterText
            ]}
          >
            Fertility
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[
            styles.filterPill, 
            activeFilter === 'ovulation' && styles.activeFilterPill
          ]}
          onPress={() => setActiveFilter('ovulation')}
        >
          <Text 
            style={[
              styles.filterText, 
              activeFilter === 'ovulation' && styles.activeFilterText
            ]}
          >
            Ovulation
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Loading State */}
      {isLoadingNotifications ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E1699D" />
          <Text style={styles.loadingText}>Loading notifications...</Text>
        </View>
      ) : filteredNotifications.length > 0 ? (
        <View style={styles.notificationsList}>
          {filteredNotifications.map(notification => (
            <View key={notification.id} style={styles.notificationItemWrapper}>
              <TouchableOpacity 
                style={[
                  styles.notificationItem,
                  !notification.read && styles.unreadNotification
                ]}
                onPress={() => markNotificationAsRead(notification.id)}
              >
                {!notification.read && <View style={styles.unreadDot} />}
                <View style={styles.notificationContent}>
                  <Text style={styles.notificationTitle}>{notification.title}</Text>
                  <Text style={styles.notificationMessage}>{notification.message}</Text>
                  <Text style={styles.timeAgo}>{getTimeAgoString(notification.date)}</Text>
                </View>
                <TouchableOpacity 
                  style={styles.deleteButton}
                  onPress={() => handleDelete(notification.id)}
                >
                  <FontAwesome5 name="trash-alt" size={16} color="#f44336" />
                </TouchableOpacity>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.emptyContainer}>
          <FontAwesome5 
            name="bell-slash" 
            size={64} 
            color="#ccc" 
            style={styles.emptyImage}
          />
              
          <View className="my-10">
              <Notifications />
          </View>

          <Text style={styles.emptyTitle}>No {activeFilter} notifications</Text>
          <Text style={styles.emptyMessage}>
            Come back later for reminders and notifications
          </Text>
        </View>
      )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: "#666",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
    backgroundColor: "#fff",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    justifyContent: "flex-start",
    alignItems: "center",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  mainScrollView: {
    flex: 1,
  },
  readAllText: {
    color: "#E1699D",
    fontWeight: "500",
    fontSize: 14,
    marginRight: 10,
  },
  clearButton: {
    marginLeft: 5,
  },
  clearText: {
    color: "#f44336",
    fontWeight: "500",
    fontSize: 14,
  },
  testingSection: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
    backgroundColor: "#fafafa",
    marginBottom: 10,
  },
  testingSectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 10,
    color: "#333",
  },
  testButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    backgroundColor: "#E1699D",
    marginBottom: 8,
  },
  testButtonsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 8,
  },
  testButtonHalf: {
    flex: 1,
    marginBottom: 0,
  },
  syncButton: {
    backgroundColor: "#28a745",
  },
  testButtonDisabled: {
    backgroundColor: "#ccc",
  },
  testButtonText: {
    color: "#fff",
    fontWeight: "500",
    fontSize: 14,
    marginLeft: 8,
  },
  testingHint: {
    fontSize: 12,
    color: "#666",
    textAlign: "center",
  },
  filterContainer: {
    maxHeight: 56,
    // borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  filterContent: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#fff',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 2,
  },
  activeFilterPill: {
    backgroundColor: '#E1699D',
    borderColor: '#E1699D',
  },
  filterText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  activeFilterText: {
    color: '#fff',
    fontWeight: '600',
  },
  notificationsList: {
    flex: 1,
  },
  notificationItemWrapper: {
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  notificationItem: {
    flexDirection: "row",
    padding: 15,
    position: "relative",
    alignItems: "center",
  },
  unreadNotification: {
    backgroundColor: "#fafafa",
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E1699D",
    position: "absolute",
    left: 15,
    top: 22,
  },
  notificationContent: {
    flex: 1,
    paddingLeft: 15,
  },
  notificationTitle: {
    fontWeight: "600", 
    fontSize: 16,
    marginBottom: 4,
  },
  notificationMessage: {
    fontSize: 14,
    color: "#666",
    marginBottom: 8,
  },
  timeAgo: {
    fontSize: 12,
    color: "#999",
  },
  deleteButton: {
    padding: 10,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 30,
  },
  emptyImage: {
    marginBottom: 15,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
  },
  statusSection: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    overflow: 'hidden',
  },
  statusToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#f8f9fa',
  },
  statusToggleTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  preferencesSection: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  preferencesSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  preferencesContent: {
    marginBottom: 16,
  },
  preferenceItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  preferenceLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    flex: 1,
  },
  preferenceValue: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#28a745',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 6,
    justifyContent: 'center',
    gap: 8,
  },
  refreshButtonDisabled: {
    backgroundColor: '#6c757d',
  },
  refreshButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  phaseSettingsSection: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    overflow: 'hidden',
  },
  phaseToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#f8f9fa',
  },
  phaseToggleTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
});

export default NotificationsPage;