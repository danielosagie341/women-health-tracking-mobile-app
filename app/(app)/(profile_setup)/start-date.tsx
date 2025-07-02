import React, { useState, useEffect } from "react";
import {
  ScrollView,
  Text,
  View,
  Alert,
  ActivityIndicator
} from "react-native";
import Button from "@/components/Button";
import { router, useNavigation } from "expo-router";
import { useUserProfile } from "@/context/profile_context";
import BackButton from "@/components/BackButton";
import CalendarPicker from "@/components/Calendar";
import { SafeAreaView } from "react-native-safe-area-context";
// Removed: import { updatePeriodDaysInMonthlyRecords } from "@/sevices/monthly-period.service";
import { useAuth } from "@/context/auth_context";

export default function StartDateScreen() {
  const {
    userProfile,
    updateUserProfile,
    loadCycleData,
    // isLoadingCycleData,
    // invalidateCacheForMonth, // No longer directly used here
    // saveDailyCycleData, // No longer directly used here
    confirmPeriodOccurred // Added
  } = useUserProfile();
  const { user } = useAuth();
  const today = new Date().toISOString().split("T")[0];
  const [selectedStartDate, setSelectedStartDate] = useState<string>(
    userProfile.startDate 
      ? userProfile.startDate.includes("T") 
        ? userProfile.startDate.split("T")[0] 
        : userProfile.startDate
      : today
  );
  const [selectedEndDate, setSelectedEndDate] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const [datesManuallySet, setDatesManuallySet] = useState(false); // Track if user manually selected dates
  // Access navigation to use for focus effect
  const navigation = useNavigation();
  
  // Reload from backend on component mount and when navigation focus changes
  useEffect(() => {
    // Load data when component mounts
    if (user && user._id) { // Ensure user is available before loading
      loadCycleData();
    }
    
    // Set up listener for when screen comes into focus
    const unsubscribe = navigation.addListener('focus', () => {
      if (user && user._id) { // Ensure user is available before loading
        loadCycleData();
      }
    });
    
    // Clean up the listener when component unmounts
    return unsubscribe;
  }, [user]); // Added user dependency

  // Initialize the end date based on the period length when component mounts or userProfile changes
  useEffect(() => {
    if (userProfile.startDate && userProfile.periodLength && !selectedEndDate && !datesManuallySet) {
      // Only auto-calculate end date if it hasn't been manually set yet
      // Handle both "YYYY-MM-DD" and "YYYY-MM-DDTHH12:00:00.000Z" formats
      const startDateString = userProfile.startDate.includes("T") 
        ? userProfile.startDate.split("T")[0] 
        : userProfile.startDate;
      
      const startDate = new Date(startDateString + "T12:00:00.000Z");
      const periodLength = userProfile.periodLength; // Already a number
      
      const endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + periodLength - 1); // -1 because the start day counts as day 1
      
      setSelectedEndDate(endDate.toISOString().split("T")[0]);
    }
  }, [userProfile.startDate, userProfile.periodLength, datesManuallySet]);

  const handleDateSelect = (dates: { start?: string; end?: string }) => {
    console.log("📅 EDIT DATES DEBUG: User manually selected dates:", dates);
    
    if (dates.start) {
      setSelectedStartDate(dates.start);
      setDatesManuallySet(true); // Mark as manually set
    }
    
    if (dates.end) {
      setSelectedEndDate(dates.end);
      setDatesManuallySet(true); // Mark as manually set
    }
  };

  // Calculate period length based on selected start and end dates
  const calculatePeriodLength = (): number => {
    if (!selectedStartDate || !selectedEndDate) {
      return userProfile.periodLength || 5; // Already a number
    }
    
    // Create dates using local time to avoid timezone issues
    const start = new Date(selectedStartDate + "T00:00:00");
    const end = new Date(selectedEndDate + "T00:00:00");
    
    // Calculate the difference in days (including both start and end dates)
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    
    console.log("📅 PERIOD LENGTH DEBUG: Start date:", selectedStartDate);
    console.log("📅 PERIOD LENGTH DEBUG: End date:", selectedEndDate);
    console.log("📅 PERIOD LENGTH DEBUG: Calculated period length:", diffDays, "days");
    
    return diffDays;
  };

  const handleNext = async () => {
    setIsSaving(true);
    
    try {
      if (!user || !user._id) {
        console.log("Authentication Error", "User is not authenticated. Please log in again.");
        setIsSaving(false);
        return;
      }
      
      if (!userProfile.cycleLength) {
        console.log(
          "Missing Data",
          "Please set your cycle length in settings before proceeding."
        );
        setIsSaving(false);
        return;
      }

      if (!selectedStartDate || !selectedEndDate) {
        console.log(
          "Missing Dates",
          "Please select both a start and end date for your period."
        );
        setIsSaving(false);
        return;
      }

      // 🚫 Block future dates
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const start = new Date(selectedStartDate + "T00:00:00");
      const end = new Date(selectedEndDate + "T00:00:00");
      if (start > today || end > today) {
        Alert.alert(
          "Invalid Date",
          "You cannot log a period start or end date in the future."
        );
        setIsSaving(false);
        return;
      }
      
      const calculatedPeriodLength = calculatePeriodLength();
      if (calculatedPeriodLength <= 0) {
        console.log(
          "Invalid Date Range",
          "The selected end date must be after the start date."
        );
        setIsSaving(false);
        return;
      }

      console.log("📅 EDIT DATES DEBUG: User selected period dates:", selectedStartDate, "to", selectedEndDate);
      console.log("📅 EDIT DATES DEBUG: Calculated period length:", calculatedPeriodLength, "days");

      // 1️⃣ Confirm the period occurred using the context function
      const periodStartDateForConfirm = new Date(selectedStartDate + "T12:00:00.000Z");
      const periodEndDateForConfirm = new Date(selectedEndDate + "T12:00:00.000Z");

      console.log("💾 EDIT DATES DEBUG: Calling confirmPeriodOccurred for range:", periodStartDateForConfirm, "to", periodEndDateForConfirm);
      await confirmPeriodOccurred(periodStartDateForConfirm, periodEndDateForConfirm);
      console.log("✅ EDIT DATES DEBUG: confirmPeriodOccurred completed successfully.");

      // 2️⃣ Update userProfile with the new periodLength.
      // userProfile.startDate will be updated by confirmPeriodOccurred if necessary.
      console.log("💾 EDIT DATES DEBUG: Updating user profile with periodLength.");
      await updateUserProfile({
        periodLength: calculatedPeriodLength, // Pass as number
      });
      console.log("✅ EDIT DATES DEBUG: User profile updated with periodLength:", calculatedPeriodLength, "days.");

      // 3️⃣ Reload data from context to ensure UI consistency
      console.log("🔄 EDIT DATES DEBUG: Reloading cycle data...");
      await loadCycleData();
      console.log("✅ EDIT DATES DEBUG: Cycle data reloaded.");
      
      Alert.alert(
        "Success",
        "Your period dates have been updated successfully.",
        [{ text: "OK", onPress: () => router.push("/(app)/(settings)/cycle-calendar-screen") }]
      );

    } catch (error: any) {
      console.error("❌ EDIT DATES DEBUG: Error during save operation:", error.message);
      console.error("❌ EDIT DATES DEBUG: Error stack:", error.stack);

      try {
        console.log("🔧 EDIT DATES DEBUG: Attempting local profile update as fallback due to error.");
        const calculatedPeriodLength = calculatePeriodLength(); 
        
        // For fallback, we only update what's safe: periodLength.
        // startDate might be tricky if confirmPeriodOccurred partially failed.
        // It's safer to rely on the existing startDate or let the next sync handle it.
        await updateUserProfile({
          periodLength: calculatedPeriodLength // Pass as number
        });
        console.log("✅ EDIT DATES DEBUG: Local profile update for periodLength successful as fallback.");
        
        console.log(
          "Partial Success",
          "Your settings were updated locally. However, there was an issue syncing with the server. Please check your connection and the data will attempt to sync later.",
          [{ text: "Continue", onPress: () => router.push("/(app)/(settings)/cycle-calendar-screen") }]
        );
      } catch (localError: any) {
        console.error("❌ EDIT DATES DEBUG: Local profile update fallback also failed:", localError.message);
        console.log(
          "Save Error",
          "Unable to save your cycle data. Please check your connection and try again.",
          [{ text: "OK" }]
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  // if (//  && !isSaving) { // Added !isSaving to prevent loader during save
  //   return (
  //     <SafeAreaView className="flex-1 bg-white justify-center items-center">
  //       <ActivityIndicator size="large" color="#E1699D" />
  //       <Text style={{ marginTop: 16 }}>Loading your cycle data...</Text>
  //     </SafeAreaView>
  //   );
  // }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View className="w-full h-full bg-white px-5 py-6">
          <View className="flex-row justify-between mb-8">
            <BackButton />
            <Text className="font-interRegular text-pink-500 text-xl">
              When did your last period start?
            </Text>
            <View />
          </View>

          {/* Title */}
          <View className="mb-4">
            <Text className="font-bold text-center text-3xl ">
              Select the start date of your last period.
            </Text>
            </View>
          
          {/* Period Length Information */}
          <View className="mb-4">
            <Text className="font-interRegular text-center text-gray-600">
              Your typical period is {userProfile?.periodLength || "N/A"} days long. 
              We'll mark this on the calendar based on your selection.
            </Text>
          </View>
          
          {/* Full Calendar */}
          <View className="my-auto">
            <CalendarPicker
              startDate={selectedStartDate}
              endDate={selectedEndDate}
              onSelectDate={(start, end) => {
                handleDateSelect({ start, end });
              }}
            />
          </View>

          {/* Next Button */}
          <View className="w-full mt-16 flex-row justify-between">
            <View className="w-full">
              <Button
                title={isSaving ? "Saving..." : "Finish"}
                type="primary"
                onPress={handleNext}
                disabled={isSaving}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}