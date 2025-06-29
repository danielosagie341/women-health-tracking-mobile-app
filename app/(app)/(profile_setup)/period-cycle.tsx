import { router } from "expo-router";
import React, { useState, useContext, useEffect } from "react";
import { View, Text, TouchableOpacity, Platform } from "react-native";
import { useUserProfile } from "../../../context/profile_context";
import CustomNumberInput from "../../../components/CustomNumberInput";
import Button from "../../../components/Button";
import { SafeAreaView } from "react-native-safe-area-context";
import BackButton from "../../../components/BackButton";

// Define RatioValue here if it's not exported from CustomNumberInput
interface RatioValue {
  left: string;
  right: string;
}

const PeriodCycleScreen = () => {
  const { userProfile, updateUserProfile } = useUserProfile();
  const [localPeriodLength, setLocalPeriodLength] = useState<number>(
    userProfile?.periodLength || 5
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile?.periodLength) {
      setLocalPeriodLength(userProfile.periodLength);
    }
  }, [userProfile?.periodLength]);

  const handleNext = async () => {
    if (localPeriodLength < 1 || localPeriodLength > 15) {
      setError("Period length must be between 1 and 15 days.");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await updateUserProfile({ periodLength: localPeriodLength });
      router.push("/(app)/(profile_setup)/start-date");
    } catch (e) {
      console.error("Failed to update period length:", e);
      setError("Failed to save period length. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
      <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 20 }}>
        <BackButton />
        <View style={{ marginTop: 40, alignItems: "center" }}>
          <Text
            style={{
              fontSize: 24,
              fontWeight: "bold",
              textAlign: "center",
              marginBottom: 10,
            }}
          >
            How long does your period usually last?
          </Text>
          <Text style={{ fontSize: 16, color: "gray", textAlign: "center" }}>
            This is the number of days you typically bleed during your period.
          </Text>
        </View>

        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <CustomNumberInput
            type="number"
            value={localPeriodLength.toString()} // <-- Pass as string
            onValueChange={(inputValue: string | RatioValue) => {
              if (typeof inputValue === 'string') {
                const num = parseInt(inputValue, 10);
                if (!isNaN(num)) {
                  setLocalPeriodLength(num);
                } else if (inputValue.trim() === "") {
                  setLocalPeriodLength(0); 
                }
              }
            }}
          />
          {error && (
            <Text style={{ color: "red", marginTop: 10 }}>{error}</Text>
          )}
        </View>

        <View style={{ paddingBottom: Platform.OS === "ios" ? 20 : 30 }}>
          <Button
            title="Next"
            onPress={handleNext}
            isLoading={isSaving}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

export default PeriodCycleScreen;