import React, { useState, useEffect, useRef } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert
} from 'react-native';
import { TextInput } from 'react-native';
import { router } from "expo-router";
import { useUserProfile } from '@/context/profile_context';
import { useAuth } from '@/context/auth_context';
import { DailyCycleData } from '@/sevices/monthly-period.service';
import { useLocalSearchParams } from 'expo-router';

// Create an extended version of DailyCycleData that includes numberOfPads
interface ExtendedDailyCycleData extends DailyCycleData {
  numberOfPads?: number;
}

const DailyLogScreen = () => {
  const { saveDailyCycleData, memoizedGetDailyCycleData } = useUserProfile();
  const { user } = useAuth();
  const params = useLocalSearchParams();
  
  // Get the selected date from params or default to today
  const getSelectedDate = () => {
    if (params.selectedDate && typeof params.selectedDate === 'string') {
      return new Date(params.selectedDate);
    }
    return new Date();
  };
  
  const selectedDate = getSelectedDate();
  const selectedDateStr = selectedDate.toISOString().split('T')[0];
  const isToday = selectedDate.toDateString() === new Date().toDateString();
  
  // Track if initial load was performed for the current date
  const initialLoadDone = useRef(false);
  // Ref to store the previous date string to detect changes
  const prevDateStrRef = useRef<string>();
  
  // Use ExtendedDailyCycleData instead of DailyCycleData
  const [currentData, setCurrentData] = useState<ExtendedDailyCycleData>(() => ({
    date: selectedDateStr, // Initialize with the current selectedDateStr
    numberOfPads: 0,
    mood: 'neutral',
    symptoms: [],
    notes: '',
    isPeriodDay: false,
    isManualEntry: false
  }));

  // Track if data was manually changed by the user
  const [dataModified, setDataModified] = useState(false);

  const moodOptions = ['happy', 'neutral', 'sad', 'anxious', 'energetic', 'tired'];
  const symptomOptions = ['cramps', 'bloating', 'headache', 'breast_tenderness', 'nausea', 'fatigue'];

  // Load existing data for the selected date
  useEffect(() => {
    let isMounted = true;

    // If the date has changed, reset flags to allow a fresh load for the new date.
    if (prevDateStrRef.current !== selectedDateStr) {
      console.log(`📅 DailyLogScreen: Date changed from ${prevDateStrRef.current} to ${selectedDateStr}. Resetting flags.`);
      initialLoadDone.current = false;
      setDataModified(false); // Reset modification status for the new date
    }
    prevDateStrRef.current = selectedDateStr;

    // If an initial load for *this specific date* has already been completed 
    // AND the user has modified the data, do not proceed to load/overwrite.
    if (initialLoadDone.current && dataModified) {
      console.log("📊 DEBUG DailyLogScreen - Skipping data load: initial load done for this date and data has been modified by user.");
      // Ensure date in currentData is up-to-date if component re-renders for same date without date change event
      // This can happen if other dependencies of useEffect change, though unlikely here.
      if (currentData.date !== selectedDateStr) {
        setCurrentData(prev => ({ ...prev, date: selectedDateStr }));
      }
      return;
    }

    console.log(`🔄 DEBUG DailyLogScreen useEffect - Preparing to load data for: ${selectedDateStr}. initialLoadDone: ${initialLoadDone.current}, dataModified: ${dataModified}`);
    
    async function loadExistingData() {
      const wasInitialLoadAttempt = !initialLoadDone.current;

      try {
        const existingData = await memoizedGetDailyCycleData(selectedDate);
        
        if (!isMounted) return;

        // CRITICAL CHECK: If this was an initial load attempt for the current date,
        // and the user modified data *during* the await operation, preserve user's input.
        if (wasInitialLoadAttempt && dataModified) {
            console.log("📊 DEBUG DailyLogScreen - User modified data during initial fetch. Preserving user's input.");
            // currentData already holds the user's modifications on top of the default state.
            // Ensure its 'date' field is correct and mark load as "done".
            setCurrentData(prev => ({ ...prev, date: selectedDateStr })); 
            if (isMounted) initialLoadDone.current = true;
            return; 
        }

        // If not the above specific scenario, proceed to set data.
        if (existingData) {
          console.log("📊 DEBUG DailyLogScreen - Fetched existing data. Setting currentData:", JSON.stringify(existingData));
          setCurrentData({
            date: selectedDateStr, // Ensure date is always the current selected date
            numberOfPads: typeof existingData.numberOfPads === 'number' ? existingData.numberOfPads : 0,
            mood: existingData.mood || 'neutral',
            symptoms: Array.isArray(existingData.symptoms) ? existingData.symptoms : [],
            notes: existingData.notes || '',
            isPeriodDay: existingData.isPeriodDay === true,
            isManualEntry: existingData.isManualEntry !== undefined ? existingData.isManualEntry : true, // Default to true if data exists
          });
        } else {
          console.log("📊 DEBUG DailyLogScreen - No existing data found. Setting to defaults for the date.");
          setCurrentData({ // Reset to default state for the new date
            date: selectedDateStr,
            numberOfPads: 0,
            mood: 'neutral',
            symptoms: [],
            notes: '',
            isPeriodDay: false,
            isManualEntry: false, // Default for a new, unlogged day
          });
        }
        
        if (isMounted) initialLoadDone.current = true; // Mark initial load for this date as complete
      } catch (error) {
        console.error("Failed to load daily data for " + selectedDateStr + ":", error);
        if (!isMounted) return;
        // On error, reset to defaults for the current date
        setCurrentData({
          date: selectedDateStr,
          numberOfPads: 0,
          mood: 'neutral',
          symptoms: [],
          notes: '',
          isPeriodDay: false,
          isManualEntry: false,
        });
        if (isMounted) initialLoadDone.current = true; // Mark as "done" to avoid re-fetching in a loop on error for this date.
      }
    }
    
    loadExistingData();

    return () => {
      isMounted = false;
    };
  }, [selectedDateStr, memoizedGetDailyCycleData]); // dataModified is intentionally not in the dependency array
  
  // Create wrapper functions to update state with proper type annotations
  const updateField = <K extends keyof ExtendedDailyCycleData>(
    field: K, 
    value: ExtendedDailyCycleData[K]
  ) => {
    setCurrentData(prev => ({ ...prev, [field]: value }));
    setDataModified(true);
  };

  const handleSave = async () => {
    if (!user?._id) return;
    
    try {
      const dailyLogData: ExtendedDailyCycleData = {
        date: selectedDateStr,
        isPeriodDay: currentData.isPeriodDay === true,
        numberOfPads: typeof currentData.numberOfPads === 'number' ? currentData.numberOfPads : 0,
        mood: currentData.mood || 'neutral',
        symptoms: Array.isArray(currentData.symptoms) ? currentData.symptoms : [],
        notes: currentData.notes || '',
        isManualEntry: true
      };

      console.log("🩸 PERIOD DEBUG: DailyLogScreen - Saving data:", {
        isPeriodDay: dailyLogData.isPeriodDay,
        isPeriodDayType: typeof dailyLogData.isPeriodDay
      });

      // Save to the selected date
      await saveDailyCycleData(selectedDate, dailyLogData);
      
      // Reset the modified flag after successful save
      setDataModified(false);
      
      const dateText = isToday ? 'today' : selectedDate.toDateString();
      Alert.alert('Success', `Daily log saved successfully for ${dateText}!`);
      
      router.push("/(app)/(settings)/cycle-calendar-screen");
    } catch (error) {
      Alert.alert('Error', 'Failed to save daily log');
      console.error('Error saving daily log:', error);
    }
  };

  const toggleSymptom = (symptom: string) => {
    const currentSymptoms = Array.isArray(currentData.symptoms) ? currentData.symptoms : [];
    const hasSymptom = currentSymptoms.includes(symptom);
    
    updateField('symptoms', hasSymptom
      ? currentSymptoms.filter(s => s !== symptom)
      : [...currentSymptoms, symptom]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView}>
        <Text style={styles.title}>Daily Log</Text>
        <Text style={styles.subtitle}>{isToday ? "Track your daily period" : `Logging for ${selectedDate.toLocaleDateString()}`}</Text>

        {/* Period Status */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Period Status</Text>
          <TouchableOpacity
            style={[
              styles.periodToggle,
              currentData.isPeriodDay && styles.periodToggleActive
            ]}
            onPress={() => updateField('isPeriodDay', !currentData.isPeriodDay)}
          >
            <Text style={[
              styles.periodToggleText,
              currentData.isPeriodDay && styles.periodToggleTextActive
            ]}>
              {currentData.isPeriodDay ? 'Period Day' : 'No Period'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Flow Tracking */}
        {currentData.isPeriodDay && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Flow Intensity (Pads Used)</Text>
            <View style={styles.padCounter}>
              <TouchableOpacity
                style={styles.padButton}
                onPress={() => updateField(
                  'numberOfPads', 
                  Math.max(0, (currentData.numberOfPads || 0) - 1)
                )}
              >
                <Text style={styles.padButtonText}>-</Text>
              </TouchableOpacity>
              
              <Text style={styles.padCount}>{currentData.numberOfPads || 0}</Text>
              
              <TouchableOpacity
                style={styles.padButton}
                onPress={() => updateField(
                  'numberOfPads', 
                  (currentData.numberOfPads || 0) + 1
                )}
              >
                <Text style={styles.padButtonText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Mood Tracking - Update this to use the updateField function */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>How are you feeling?</Text>
          <View style={styles.optionsGrid}>
            {moodOptions.map(mood => (
              <TouchableOpacity
                key={mood}
                style={[
                  styles.optionButton,
                  currentData.mood === mood && styles.optionButtonActive
                ]}
                onPress={() => updateField('mood', mood)}
              >
                <Text style={[
                  styles.optionText,
                  currentData.mood === mood && styles.optionTextActive
                ]}>
                  {mood.charAt(0).toUpperCase() + mood.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Symptoms */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Symptoms</Text>
          <View style={styles.optionsGrid}>
            {symptomOptions.map(symptom => {
              const isSelected = (currentData.symptoms || []).includes(symptom);
              return (
                <TouchableOpacity
                  key={symptom}
                  style={[
                    styles.optionButton,
                    isSelected && styles.optionButtonActive
                  ]}
                  onPress={() => toggleSymptom(symptom)}
                >
                  <Text style={[
                    styles.optionText,
                    isSelected && styles.optionTextActive
                  ]}>
                    {symptom.replace('_', ' ').charAt(0).toUpperCase() + 
                     symptom.replace('_', ' ').slice(1)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Notes */}
       <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notes</Text>
          <TextInput
            style={styles.notesInput}
            placeholder="How was your day? Any observations..."
            multiline
            numberOfLines={4}
            value={currentData.notes}
            onChangeText={(notes) => updateField('notes', notes)}
          />
        </View>

        <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
          <Text style={styles.saveButtonText}>Save Daily Log</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  scrollView: {
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
    color: '#E1699D',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    marginBottom: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  periodToggle: {
    backgroundColor: '#f0f0f0',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  periodToggleActive: {
    backgroundColor: '#E1699D',
  },
  periodToggleText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  periodToggleTextActive: {
    color: 'white',
  },
  padCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  padButton: {
    backgroundColor: '#E1699D',
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  padButtonText: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
  padCount: {
    fontSize: 24,
    fontWeight: 'bold',
    marginHorizontal: 24,
    color: '#E1699D',
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionButton: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 8,
  },
  optionButtonActive: {
    backgroundColor: '#E1699D',
  },
  optionText: {
    color: '#666',
    fontSize: 14,
  },
  optionTextActive: {
    color: 'white',
  },
  notesInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    textAlignVertical: 'top',
    fontSize: 16,
  },
  saveButton: {
    backgroundColor: '#E1699D',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 40,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
});

export default DailyLogScreen;
