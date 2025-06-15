import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  SafeAreaView,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  TextInput,
  ActivityIndicator,
  Alert
} from "react-native";
import BackButton from "@/components/BackButton";
import Button from "@/components/Button";
import { useUserProfile } from "@/context/profile_context";
import { upsertCycleData } from "@/sevices/cycle-data.service";
import { useFocusEffect } from "@react-navigation/native";
import { router } from "expo-router";

// Custom input component that shows "days" suffix when not focused
const DaysInput: React.FC<{
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
}> = ({ value, onChangeText, placeholder }) => {
  const [isFocused, setIsFocused] = useState(false);
  const [inputValue, setInputValue] = useState(value);

  useEffect(() => {
    // Strip any existing " days" when parent value changes
    const numericValue = value.replace(" days", "");
    setInputValue(numericValue);
  }, [value]);

  const handleFocus = () => {
    setIsFocused(true);
    setInputValue(inputValue.replace(" days", ""));
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (inputValue) {
      onChangeText(inputValue + " days");
    }
  };

  const handleTextChange = (text: string) => {
    // Allow only digits
    const numericText = text.replace(/[^0-9]/g, "");
    setInputValue(numericText);
    if (isFocused) {
      onChangeText(numericText);
    }
  };

  return (
    <View style={styles.inputContainer}>
      <Text style={styles.inputLabel}>{placeholder}</Text>
      <TextInput
        style={styles.input}
        value={isFocused ? inputValue : value}
        onChangeText={handleTextChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        keyboardType="numeric"
        placeholderTextColor="#aaa"
      />
    </View>
  );
};

const CycleSettings: React.FC = () => {
  const {
    userProfile,
    updateUserProfile,
    loadCycleData,
    isLoadingCycleData
  } = useUserProfile();

  const [cycleLength, setCycleLength] = useState<string>(() => {
    const val = userProfile.cycleLength || "";
    return val.includes(" days") ? val : val + " days";
  });
  const [periodLength, setPeriodLength] = useState<string>(() => {
    const val = userProfile.periodLength || "";
    return val.includes(" days") ? val : val + " days";
  });
  const [isSaving, setIsSaving] = useState(false);

  // Reload from backend on every screen focus
  useFocusEffect(
    useCallback(() => {
      loadCycleData();
    }, [])
  );

  // Sync our local inputs when context updates
  useEffect(() => {
    if (userProfile.cycleLength) setCycleLength(userProfile.cycleLength);
    if (userProfile.periodLength) setPeriodLength(userProfile.periodLength);
  }, [userProfile.cycleLength, userProfile.periodLength]);

  const handleSave = async () => {
    try {
      setIsSaving(true);

      // Strip " days"
      const cleanCycle = cycleLength.replace(" days", "");
      const cleanPeriod = periodLength.replace(" days", "");

      if (!cleanCycle || !cleanPeriod) {
        Alert.alert("Invalid Input", "Please enter valid cycle and period lengths.");
        return;
      }

      // 1) Build up the payload with fresh values
      const payload = {
        cycleLength: Number(cleanCycle),
        periodLength: Number(cleanPeriod),
        cycleStartDate: new Date(userProfile.startDate + "T00:00:00.000Z").toISOString(),
        cycleEndDate: new Date(
          new Date(userProfile.startDate)
            .setDate(new Date(userProfile.startDate).getDate() + Number(cleanCycle))
        ).toISOString(),
      };

      // 2) Upsert directly with the fresh payload
      await upsertCycleData(userProfile._id, payload);

      // 3) Reload so our Context & cache match the server
      await loadCycleData();

      // 4) Finally mirror those values back into Context & AsyncStorage
      await updateUserProfile({
        cycleLength: `${cleanCycle} days`,
        periodLength: `${cleanPeriod} days`,
        startDate: payload.cycleStartDate.split("T")[0],
        endDate: payload.cycleEndDate.split("T")[0],
      });

      Alert.alert("Success", "Your cycle settings have been updated successfully.");
      router.push("/(app)/(me)/profile-page");

    } catch (error: any) {
      console.error("Failed to save cycle settings:", error);
      Alert.alert("Error", "Failed to save your cycle settings. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoadingCycleData) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#E1699D" />
        <Text style={{ marginTop: 16 }}>Loading your cycle data...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View className="flex-row justify-between">
            <BackButton />
            <Text className="font-semibold text-pink-500 text-3xl">Cycle Settings</Text>
            <View />
          </View>

          <View className="mt-5">
            <DaysInput
              placeholder="Cycle Length"
              value={cycleLength}
              onChangeText={setCycleLength}
            />
            <DaysInput
              placeholder="Period Length"
              value={periodLength}
              onChangeText={setPeriodLength}
            />
          </View>

          <Button
            title={isSaving ? "Saving..." : "Save Changes"}
            type="primary"
            onPress={handleSave}
            disabled={isSaving}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: "white",
    flexGrow: 1,
  },
  inputContainer: {
    flexDirection: "column",
    alignItems: "flex-start",
    borderWidth: 1,
    borderColor: "#D9D9D9",
    borderRadius: 10,
    paddingHorizontal: 15,
    backgroundColor: "#F7F2FA",
    height: 60,
    marginVertical: 20,
  },
  inputLabel: {
    fontSize: 14,
    color: "#E1699D",
    marginTop: 5,
    fontWeight: "400",
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "black",
    paddingVertical: 10,
  },
});

export default CycleSettings;
