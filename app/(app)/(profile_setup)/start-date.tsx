import React, { useState, useEffect, useCallback } from "react";
import { View, Text, Alert, Platform, ActivityIndicator, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useUserProfile } from "@/context/profile_context";
import BackButton from "@/components/BackButton";
import CalendarPicker from "@/components/Calendar";
import Button from "@/components/Button";
import {
  addDays as calendarAddDays,
  formatDateToLocalYMD,
  parseDateStringToUTCDate,
} from "@/utils/calendar-utils";

const StartDateScreen = () => {
  const { userProfile, updateUserProfile } = useUserProfile();

  const [selectedStartDate, setSelectedStartDate] = useState<string | undefined>(undefined);
  const [derivedEndDate, setDerivedEndDate] = useState<string | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [today, setToday] = useState("");

  useEffect(() => {
    // Set today's date once on mount
    setToday(formatDateToLocalYMD(new Date()));
  }, []);

  // Initialize selectedStartDate from profile or default to today
  useEffect(() => {
    if (today) { // Ensure today is set
      if (userProfile?.startDate) {
        // Ensure userProfile.startDate is parsed correctly and formatted to YYYY-MM-DD
        // parseDateStringToUTCDate handles various formats including ISO and YYYY-MM-DD
        setSelectedStartDate(formatDateToLocalYMD(parseDateStringToUTCDate(userProfile.startDate)));
      } else {
        setSelectedStartDate(today);
      }
    }
  }, [userProfile?.startDate, today]);

  // Calculate derivedEndDate whenever selectedStartDate or periodLength changes
  useEffect(() => {
    if (selectedStartDate && userProfile?.periodLength && userProfile.periodLength > 0) {
      const startDateObj = parseDateStringToUTCDate(selectedStartDate);
      const endDateObj = calendarAddDays(startDateObj, userProfile.periodLength - 1);
      const newDerivedEndDate = formatDateToLocalYMD(endDateObj);
      setDerivedEndDate(newDerivedEndDate);
    } else {
      // If no periodLength, or startDate is not set, endDate is same as startDate for single day highlight
      setDerivedEndDate(selectedStartDate);
    }
  }, [selectedStartDate, userProfile?.periodLength]);

  const handleDateSelect = useCallback((startDateString?: string, endDateString?: string) => {
    if (startDateString && today) { // Ensure today is set for comparison
      const newStartDate = formatDateToLocalYMD(parseDateStringToUTCDate(startDateString));
      // Client-side validation to prevent selecting a future date.
      if (parseDateStringToUTCDate(newStartDate) > parseDateStringToUTCDate(today)) {
        Alert.alert("Invalid Date", "You cannot select a future date for your last period start.");
        return;
      }
      setSelectedStartDate(newStartDate);
    }
    // We ignore endDateString as the end date is derived from periodLength for this screen
  }, [today]);

  const handleNext = async () => {
    setError(null);
    if (!selectedStartDate) {
      setError("Please select the start date of your last period.");
      Alert.alert("Missing Date", "Please select the start date of your last period.");
      return;
    }

    if (!userProfile?.cycleLength || userProfile.cycleLength <= 0) {
      setError("Cycle length is not set. Please go back and set your cycle length.");
      Alert.alert("Missing Information", "Your cycle length is not set. Please go back to the 'Cycle Length' screen to set it.");
      return;
    }

    if (!userProfile?.periodLength || userProfile.periodLength <= 0) {
      setError("Period length is not set. Please go back and set your period length.");
      Alert.alert("Missing Information", "Your period length is not set. Please go back to the 'Period Length' screen to set it.");
      return;
    }
    
    if (parseDateStringToUTCDate(selectedStartDate) > parseDateStringToUTCDate(today)) {
        Alert.alert("Invalid Date", "The selected start date cannot be in the future. Please choose a valid date.");
        return;
    }

    setIsSaving(true);
    try {
      await updateUserProfile({ startDate: selectedStartDate });
      
      const finalProfile = { ...userProfile, startDate: selectedStartDate };
      if (finalProfile.startDate && finalProfile.cycleLength && finalProfile.periodLength) {
        router.replace("/(app)/(home)"); // Corrected path to home
      } else {
        Alert.alert("Onboarding Incomplete", "Some information is still missing. Please review your settings or restart the setup.");
      }
    } catch (e: any) {
      console.error("Failed to save start date:", e);
      setError(`Failed to save your start date. ${e.message ? e.message : 'Please try again.'}`);
      Alert.alert("Save Error", `Failed to save your start date: ${e.message || "Please try again."}`);
    } finally {
      setIsSaving(false);
    }
  };

  if (!today || !selectedStartDate) { 
    return (
      <SafeAreaView style={styles.centeredLoader}>
        <ActivityIndicator size="large" color="#E1699D" />
      </SafeAreaView>
    );
  }
  
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <BackButton />
          <Text style={styles.headerTitle}>
            When did your last period start?
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.titleContainer}>
          <Text style={styles.title}>
            Select the start date of your last period.
          </Text>
        </View>

        <View style={styles.infoContainer}>
          <Text style={styles.infoText}>
            Your typical period is {userProfile?.periodLength || "N/A"} days long. 
            We'll mark this on the calendar based on your selection.
          </Text>
        </View>

        <View style={styles.calendarContainer}>
          {selectedStartDate && (
            <CalendarPicker
              startDate={selectedStartDate}
              endDate={derivedEndDate || selectedStartDate}
              onSelectDate={handleDateSelect}
              // maxDate prop removed as it might not be supported
              // Validation is handled in handleDateSelect
            />
          )}
        </View>
        
        {error && (
          <Text style={styles.errorText}>{error}</Text>
        )}

        <View style={styles.buttonContainer}>
          <Button
            title="Finish"
            onPress={handleNext}
            isLoading={isSaving}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "white",
  },
  centeredLoader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'white'
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 0 : 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#E1699D', // Pink color
  },
  headerSpacer: {
    width: 24, // Approximate width of BackButton for balance
  },
  titleContainer: {
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 26, // Large title
    fontWeight: 'bold', // Or use fontFamily: 'itimRegular' if configured
    textAlign: 'center',
  },
  infoContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  infoText: {
    fontSize: 16,
    color: "gray",
    textAlign: "center",
  },
  calendarContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  errorText: {
    color: "red",
    textAlign: 'center',
    marginBottom: 10,
  },
  buttonContainer: {
    paddingBottom: Platform.OS === "ios" ? 20 : 30,
    paddingTop: 10,
  }
});

export default StartDateScreen;
