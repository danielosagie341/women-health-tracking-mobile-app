import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, SafeAreaView, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Picker } from '@react-native-picker/picker';
import BackButton from '@/components/BackButton';

export default function PeriodStartsPage() {
  const [isNotificationEnabled, setIsNotificationEnabled] = useState(false);
  const [selectedDays, setSelectedDays] = useState('2 days before');
  const toggleSwitch = () => setIsNotificationEnabled(previousState => !previousState);
  return (
    <SafeAreaView style={styles.container}>      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>Period Starts</Text>
        <View style={{width: 26}} />
      </View>

      <View style={styles.content}>
        {/* Notification Toggle */}     
           <View style={styles.settingItem}>
          <View style={styles.iconContainer}>
            <Ionicons name="notifications" size={22} color="#E1699D" />
          </View>
          <Text style={styles.settingText}>Notification</Text>
          <Switch
            trackColor={{ false: '#e0e0e0', true: '#E1699D' }}
            thumbColor={isNotificationEnabled ? '#fff' : '#fff'}
            ios_backgroundColor="#e0e0e0"
            onValueChange={toggleSwitch}
            value={isNotificationEnabled}
          />
        </View>

        {/* Schedule Dropdown */}
        <View style={styles.settingItem}>
          <View style={styles.iconContainer}>
          <Ionicons name="calendar" size={22} color="#E1699D" />
          </View>
          <Text style={styles.settingText}>Schedule</Text>         
           <View style={styles.pickerContainer}>
            <Picker
              selectedValue={selectedDays}
              onValueChange={(itemValue) => setSelectedDays(itemValue)}
              style={styles.picker}
              dropdownIconColor="#E1699D"
              itemStyle={styles.pickerItem}
            >
              <Picker.Item label="1 day before" value="1 day before" />
              <Picker.Item label="2 days before" value="2 days before" />
              <Picker.Item label="1 week before" value="1 week before" />
            </Picker>
          </View>
        </View>

        {/* Time Display (non-editable) */}
        <View style={styles.settingItem}>
          <View style={styles.iconContainer}>
            <Ionicons name="time" size={22} color="#E1699D" />
          </View>
          <Text style={styles.settingText}>Time</Text>
          <Text style={styles.timeText}>6:00am</Text>
        </View>
      </View>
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
    paddingVertical: 16,
    marginTop: 10,
    marginBottom: 10,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#E1699D',
    textAlign: 'center',
  },
  content: {
    paddingTop: 8,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  iconContainer: {
    marginRight: 12,
    width: 24,
    alignItems: 'center',
  },
  settingText: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  pickerContainer: {
    width: 160,
    alignItems: 'flex-end',
    justifyContent: 'center',
    height: 44,
    overflow: 'hidden',
  },
  picker: {
    width: 180,
    backgroundColor: 'transparent',
    color: '#333',
    marginRight: -20,
  },
  pickerItem: {
    fontSize: 16,
    height: 120,
    color: '#333',
  },
  timeText: {
    fontSize: 16,
    color: '#333',
  },
});