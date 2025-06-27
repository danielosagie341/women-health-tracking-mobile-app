import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, SafeAreaView, ScrollView, Linking, Switch } from 'react-native';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import DeleteDataModal from '@/components/DeleteDataModal';
import BackButton from '@/components/BackButton';
import { useUserProfile } from '@/context/profile_context';

export default function SettingsPage() {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const { userProfile, togglePredictions } = useUserProfile();

  const handleNavigation = (route: string) => {
    if (route) {
      router.push(route as any);
    }
  };

  const openExternalLink = (url: string) => {
    Linking.openURL(url);
  };

  const handleTogglePredictions = async (value: boolean) => {
    try {
      await togglePredictions(value);
    } catch (error) {
      console.error('Failed to toggle predictions:', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View className="flex-row my-5 justify-between">
        <BackButton />
        <Text className="font-semibold text-pink-500 text-3xl">Settings</Text>
        <View />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Reminders */}
        <Pressable
          style={styles.settingItem}
          onPress={() => handleNavigation('/(app)/(settings)/reminders-page')}
        >
          <View style={styles.settingIconContainer}>
            <Ionicons name="notifications" size={22} color="#E1699D" />
          </View>
          <Text style={styles.settingText}>Reminders</Text>
          <Ionicons name="chevron-forward" size={20} color="#ccc" />
        </Pressable>

        {/* Mode Options */}
        {/* <Pressable
          style={styles.settingItem}
          onPress={() => {}}
        >
          <View style={styles.settingIconContainer}>
            <MaterialIcons name="color-lens" size={22} color="#E1699D" />
          </View>
          <Text style={styles.settingText}>Mode Options</Text>
          <Ionicons name="chevron-forward" size={20} color="#ccc" />
        </Pressable> */}

        {/* Privacy Settings */}
        <Pressable
          style={styles.settingItem}
          onPress={() => handleNavigation('/(auth)/privacy')}
        >
          <View style={styles.settingIconContainer}>
            <Ionicons name="lock-closed" size={22} color="#E1699D" />
          </View>
          <Text style={styles.settingText}>Privacy Settings</Text>
          <Ionicons name="chevron-forward" size={20} color="#ccc" />
        </Pressable>

        {/* Update Software */}
        <Pressable
          style={styles.settingItem}
          onPress={() => {/* Handle update software */}}
        >
          <View style={styles.settingIconContainer}>
            <Ionicons name="refresh" size={22} color="#000" />
          </View>
          <Text style={styles.settingText}>Update Software</Text>
          <Ionicons name="chevron-forward" size={20} color="#ccc" />
        </Pressable>

        {/* Turn Off Predictions Toggle */}
        <View style={styles.settingItem}>
          <View style={styles.settingIconContainer}>
            <Ionicons name="eye-off" size={22} color="#E1699D" />
          </View>
          <Text style={styles.settingText}>Get Period Predictions</Text>
          <Switch
            trackColor={{ false: '#e0e0e0', true: '#E1699D' }}
            thumbColor={userProfile.isPredictionsEnabled ? '#fff' : '#fff'}
            ios_backgroundColor="#e0e0e0"
            onValueChange={handleTogglePredictions}
            value={userProfile.isPredictionsEnabled ?? true}
          />
        </View>

        {/* Developer Tokens */}
        {/* <Pressable
          style={styles.settingItem}
          onPress={() => handleNavigation('/(app)/(settings)/dev-tokens')}
        >
          <View style={styles.settingIconContainer}>
            <Ionicons name="notifications-circle" size={22} color="#E1699D" />
          </View>
          <Text style={styles.settingText}>Test Notifications</Text>
          <Ionicons name="chevron-forward" size={20} color="#ccc" />
        </Pressable> */}

        {/* Delete all data */}
        <Pressable
          style={styles.deleteItem}
          onPress={() => setIsModalVisible(true)}
        >
          <View style={styles.settingIconContainer}>
            <MaterialIcons name="delete" size={22} color="red" />
          </View>
          <Text style={styles.deleteText}>Delete Account</Text>
        </Pressable>

        {/* Footer */}
        <View style={styles.footer}>
          <Pressable onPress={() => openExternalLink('https://www.woost.me/our-story')}>
            <Text style={styles.footerLink}>About</Text>
          </Pressable>
          <Text className='text-[#E1699D]'>.</Text>
          <Pressable onPress={() => openExternalLink('https://www.woost.me/contact-4')}>
            <Text style={styles.footerLink}>Contact Us</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Delete Data Modal */}
      <DeleteDataModal
        visible={isModalVisible}
        onClose={() => setIsModalVisible(false)}
      />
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 16,
  },
  content: {
    paddingTop: 8,
    height: "100%"
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  settingIconContainer: {
    width: 28,
    marginRight: 12,
    alignItems: 'center',
  },
  settingText: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },
  deleteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 12,
  },
  deleteText: {
    flex: 1,
    fontSize: 15,
    color: 'red',
  },
  footer: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: "center",
    alignItems: 'center',
    marginTop: 'auto',
    paddingVertical: 40,
  },
  footerText: {
    fontSize: 14,
    color: '#666',
    marginVertical: 4,
  },
  footerLink: {
    fontSize: 14,
    color: '#E1699D',
    textDecorationLine: 'underline',
  },
});