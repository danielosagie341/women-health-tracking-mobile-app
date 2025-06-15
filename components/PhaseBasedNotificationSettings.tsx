import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

/**
 * ARCHITECTURAL CONSOLIDATION NOTES:
 * 
 * [STRIPPED] Phase-based notification logic removed to eliminate competing calculation systems.
 * This component now serves as a placeholder for future notification consolidation.
 * 
 * TODO: Phase-specific settings will be integrated into the main notification 
 * preferences structure to eliminate this competing notification system.
 * 
 * This is part of the broader effort to consolidate the 6+ competing period 
 * calculation systems and multiple conflicting API endpoints across the app.
 */

interface PhaseNotificationSettings {
  follicular: {
    enabled: boolean;
    reminders: string[];
    timeOfDay: string;
  };
  ovulatory: {
    enabled: boolean;
    reminders: string[];
    timeOfDay: string;
  };
  luteal: {
    enabled: boolean;
    reminders: string[];
    timeOfDay: string;
  };
  menstrual: {
    enabled: boolean;
    reminders: string[];
    timeOfDay: string;
  };
}

interface Props {
  onSettingsChange?: (settings: PhaseNotificationSettings) => void;
}

const PhaseBasedNotificationSettings: React.FC<Props> = ({ onSettingsChange }) => {
  // [STRIPPED] All phase-based calculation logic and backend interactions removed

  return (
    <View style={styles.container}>
      <View style={styles.messageContainer}>
        <Text style={styles.messageTitle}>Phase-Based Notifications</Text>
        <Text style={styles.messageText}>
          Phase-based notifications have been temporarily disabled.
          {'\n\n'}All period calculation logic has been removed to eliminate competing calculation systems.
          {'\n\n'}This feature will be redesigned as part of the unified notification system.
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
  messageContainer: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  messageText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default PhaseBasedNotificationSettings;
