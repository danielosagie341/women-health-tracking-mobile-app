import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useAuth } from '@/context/auth_context';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface BackendStatus {
  serverHealth: 'unknown' | 'healthy' | 'error';
  userExists: 'unknown' | 'exists' | 'missing';
  pushTokenRegistered: 'unknown' | 'registered' | 'not_registered';
  notificationGetEndpoint: 'unknown' | 'working' | 'error';
  notificationSetupEndpoint: 'unknown' | 'working' | 'error';
  notificationUpdateEndpoint: 'unknown' | 'working' | 'error';
}

interface Props {
  compact?: boolean;
}

const BackendNotificationStatus: React.FC<Props> = ({ compact = false }) => {
  const { user } = useAuth();
  const [status, setStatus] = useState<BackendStatus>({
    serverHealth: 'unknown',
    userExists: 'unknown',
    pushTokenRegistered: 'unknown',
    notificationGetEndpoint: 'unknown',
    notificationSetupEndpoint: 'unknown',
    notificationUpdateEndpoint: 'unknown',
  });
  const [isChecking, setIsChecking] = useState(false);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);

  const baseUrl = 'https://woost-backend-server.onrender.com';

  // Load token on mount
  useEffect(() => {
    loadExpoPushToken();
  }, []);

  const loadExpoPushToken = async () => {
    try {
      const token = await AsyncStorage.getItem('expoPushToken');
      setExpoPushToken(token);
    } catch (error) {
      // Failed to load expo push token
    }
  };

  const checkBackendStatus = async () => {
    if (!user?._id) {
      Alert.alert('Error', 'User not found. Please sign in again.');
      return;
    }

    setIsChecking(true);
    const newStatus: BackendStatus = {
      serverHealth: 'unknown',
      userExists: 'unknown',
      pushTokenRegistered: 'unknown',
      notificationGetEndpoint: 'unknown',
      notificationSetupEndpoint: 'unknown',
      notificationUpdateEndpoint: 'unknown',
    };

    try {
      // 1. Check server health
      try {
        const healthResponse = await fetch(`${baseUrl}/health`, {
          method: 'GET',
          timeout: 5000,
        } as any);
        newStatus.serverHealth = healthResponse.ok ? 'healthy' : 'error';
      } catch (error) {
        newStatus.serverHealth = 'error';
      }

      // 2. Check if user exists
      try {
        const userResponse = await fetch(`${baseUrl}/api/v1/users/${user._id}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        });
        newStatus.userExists = userResponse.ok ? 'exists' : 'missing';
      } catch (error) {
        newStatus.userExists = 'error' as any;
      }

      // 3. Check push token registration status
      try {
        const isRegistered = await AsyncStorage.getItem('expoPushTokenRegistered');
        newStatus.pushTokenRegistered = (isRegistered === 'true') ? 'registered' : 'not_registered';
      } catch (error) {
        newStatus.pushTokenRegistered = 'error' as any;
      }

      // 4. Test notification GET endpoint (only if basic checks pass)
      if (newStatus.serverHealth === 'healthy' && newStatus.userExists === 'exists') {        try {
          const getResponse = await fetch(`${baseUrl}/api/v1/users/${user._id}/notification`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' },
          });
          newStatus.notificationGetEndpoint = getResponse.ok ? 'working' : 'error';
        } catch (error) {
          newStatus.notificationGetEndpoint = 'error';
        }
      }

      // 5. Test notification setup endpoint (only if basic checks pass)
      if (newStatus.serverHealth === 'healthy' && newStatus.userExists === 'exists') {        try {
          // This is a light test - we won't actually setup, just check if endpoint responds
          const setupResponse = await fetch(`${baseUrl}/api/v1/users/${user._id}/notification`, {
            method: 'HEAD', // Use HEAD to check endpoint without side effects
            headers: { 'Content-Type': 'application/json' },
          });
          newStatus.notificationSetupEndpoint = setupResponse.status !== 404 ? 'working' : 'error';
        } catch (error) {
          newStatus.notificationSetupEndpoint = 'error';
        }
      }

      // 6. Test notification update endpoint (only if basic checks pass)
      if (newStatus.serverHealth === 'healthy' && newStatus.userExists === 'exists') {
        try {
          // This is a light test - we won't actually update, just check if endpoint responds
          const updateResponse = await fetch(`${baseUrl}/api/v1/user/${user._id}/notification`, {
            method: 'HEAD', // Use HEAD to check endpoint without side effects
            headers: { 'Content-Type': 'application/json' },
          });
          newStatus.notificationUpdateEndpoint = updateResponse.status !== 404 ? 'working' : 'error';
        } catch (error) {
          newStatus.notificationUpdateEndpoint = 'error';
        }
      }

    } catch (error) {
      console.error('Backend status check failed:', error);
    }

    setStatus(newStatus);
    setLastChecked(new Date());
    setIsChecking(false);
  };

  const getStatusIcon = (statusValue: string) => {
    switch (statusValue) {
      case 'healthy':
      case 'exists':
      case 'registered':
      case 'working':
        return <FontAwesome5 name="check-circle" size={16} color="#28a745" />;
      case 'error':
      case 'missing':
      case 'not_registered':
        return <FontAwesome5 name="times-circle" size={16} color="#dc3545" />;
      default:
        return <FontAwesome5 name="question-circle" size={16} color="#6c757d" />;
    }
  };

  const getStatusText = (key: keyof BackendStatus, value: string) => {
    const statusTexts = {
      serverHealth: {
        unknown: 'Unknown',
        healthy: 'Server Online',
        error: 'Server Error',
      },
      userExists: {
        unknown: 'Unknown',
        exists: 'User Found',
        missing: 'User Missing',
        error: 'Check Failed',
      },
      pushTokenRegistered: {
        unknown: 'Unknown',
        registered: 'Token Registered',
        not_registered: 'Not Registered',
        error: 'Check Failed',
      },
      notificationGetEndpoint: {
        unknown: 'Not Tested',
        working: 'GET Working',
        error: 'GET Error',
      },
      notificationSetupEndpoint: {
        unknown: 'Not Tested',
        working: 'Setup Working',
        error: 'Setup Error',
      },
      notificationUpdateEndpoint: {
        unknown: 'Not Tested',
        working: 'Update Working',
        error: 'Update Error',
      },
    };

    return statusTexts[key][value as keyof typeof statusTexts[typeof key]] || 'Unknown';
  };

  const getOverallStatus = () => {
    const values = Object.values(status);
    if (values.some(v => v === 'error')) return 'error';
    if (values.some(v => v === 'missing' || v === 'not_registered')) return 'warning';
    if (values.every(v => ['healthy', 'exists', 'registered', 'working'].includes(v))) return 'success';
    return 'unknown';
  };

  const getRecommendations = () => {
    const recommendations: string[] = [];
    
    if (status.serverHealth === 'error') {
      recommendations.push('• Backend server is unreachable - check internet connection');
    }
    if (status.userExists === 'missing') {
      recommendations.push('• User account not found - verify authentication');
    }
    if (status.pushTokenRegistered === 'not_registered') {
      recommendations.push('• Push token not registered - visit Settings → Developer Tokens');
    }
    if (status.notificationGetEndpoint === 'error') {
      recommendations.push('• GET notifications endpoint failing - check backend');
    }
    if (status.notificationSetupEndpoint === 'error') {
      recommendations.push('• Setup notifications endpoint failing - check backend');
    }
    if (status.notificationUpdateEndpoint === 'error') {
      recommendations.push('• Update notifications endpoint failing - check backend');
    }

    return recommendations;
  };

  if (compact) {
    const overallStatus = getOverallStatus();
    return (
      <View style={[styles.compactContainer, 
        overallStatus === 'success' && styles.compactSuccess,
        overallStatus === 'warning' && styles.compactWarning,
        overallStatus === 'error' && styles.compactError
      ]}>
        <TouchableOpacity style={styles.compactContent} onPress={checkBackendStatus} disabled={isChecking}>
          {isChecking ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            getStatusIcon(overallStatus)
          )}
          <Text style={styles.compactText}>Backend Integration</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🔧 Backend Integration Status</Text>
        <TouchableOpacity 
          style={[styles.checkButton, isChecking && styles.checkButtonDisabled]}
          onPress={checkBackendStatus}
          disabled={isChecking}
        >
          {isChecking ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <FontAwesome5 name="sync-alt" size={14} color="#fff" />
          )}
          <Text style={styles.checkButtonText}>
            {isChecking ? 'Checking...' : 'Check Status'}
          </Text>
        </TouchableOpacity>
      </View>

      {lastChecked && (
        <Text style={styles.lastChecked}>
          Last checked: {lastChecked.toLocaleTimeString()}
        </Text>
      )}

      <ScrollView style={styles.statusList}>
        <View style={styles.statusItem}>
          {getStatusIcon(status.serverHealth)}
          <Text style={styles.statusLabel}>Server Health</Text>
          <Text style={styles.statusValue}>{getStatusText('serverHealth', status.serverHealth)}</Text>
        </View>

        <View style={styles.statusItem}>
          {getStatusIcon(status.userExists)}
          <Text style={styles.statusLabel}>User Account</Text>
          <Text style={styles.statusValue}>{getStatusText('userExists', status.userExists)}</Text>
        </View>

        <View style={styles.statusItem}>
          {getStatusIcon(status.pushTokenRegistered)}
          <Text style={styles.statusLabel}>Push Token</Text>
          <Text style={styles.statusValue}>{getStatusText('pushTokenRegistered', status.pushTokenRegistered)}</Text>
        </View>

        <View style={styles.statusItem}>
          {getStatusIcon(status.notificationGetEndpoint)}
          <Text style={styles.statusLabel}>GET Notifications</Text>
          <Text style={styles.statusValue}>{getStatusText('notificationGetEndpoint', status.notificationGetEndpoint)}</Text>
        </View>

        <View style={styles.statusItem}>
          {getStatusIcon(status.notificationSetupEndpoint)}
          <Text style={styles.statusLabel}>Setup Notifications</Text>
          <Text style={styles.statusValue}>{getStatusText('notificationSetupEndpoint', status.notificationSetupEndpoint)}</Text>
        </View>

        <View style={styles.statusItem}>
          {getStatusIcon(status.notificationUpdateEndpoint)}
          <Text style={styles.statusLabel}>Update Notifications</Text>
          <Text style={styles.statusValue}>{getStatusText('notificationUpdateEndpoint', status.notificationUpdateEndpoint)}</Text>
        </View>
      </ScrollView>

      {expoPushToken && (
        <View style={styles.tokenInfo}>
          <Text style={styles.tokenLabel}>Push Token:</Text>
          <Text style={styles.tokenValue} numberOfLines={1} ellipsizeMode="middle">
            {expoPushToken}
          </Text>
        </View>
      )}

      {getRecommendations().length > 0 && (
        <View style={styles.recommendations}>
          <Text style={styles.recommendationsTitle}>🔍 Recommendations:</Text>
          {getRecommendations().map((rec, index) => (
            <Text key={index} style={styles.recommendationItem}>
              {rec}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#f8f9fa',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  compactContainer: {
    margin: 8,
    borderRadius: 8,
    overflow: 'hidden',
  },
  compactSuccess: {
    backgroundColor: '#28a745',
  },
  compactWarning: {
    backgroundColor: '#ffc107',
  },
  compactError: {
    backgroundColor: '#dc3545',
  },
  compactContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    gap: 8,
  },
  compactText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  checkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007bff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 6,
  },
  checkButtonDisabled: {
    backgroundColor: '#6c757d',
  },
  checkButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  lastChecked: {
    fontSize: 11,
    color: '#6c757d',
    marginBottom: 12,
    textAlign: 'center',
  },
  statusList: {
    maxHeight: 200,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    gap: 12,
  },
  statusLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  statusValue: {
    fontSize: 12,
    color: '#6c757d',
  },
  tokenInfo: {
    marginTop: 12,
    padding: 8,
    backgroundColor: '#e9ecef',
    borderRadius: 6,
  },
  tokenLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  tokenValue: {
    fontSize: 10,
    fontFamily: 'monospace',
    color: '#6c757d',
  },
  recommendations: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#fff3cd',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ffeaa7',
  },
  recommendationsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#856404',
    marginBottom: 8,
  },
  recommendationItem: {
    fontSize: 12,
    color: '#856404',
    marginBottom: 4,
    lineHeight: 16,
  },
});

export default BackendNotificationStatus;
