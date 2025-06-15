import { router } from "expo-router";
import React, { useState, useEffect } from "react";
import { View, Text, Platform } from "react-native";
import { useUserProfile } from "../../../context/profile_context";
import CustomNumberInput from "../../../components/CustomNumberInput";
import Button from "../../../components/Button";
import { SafeAreaView } from "react-native-safe-area-context";
import BackButton from "../../../components/BackButton";

// Define RatioValue here if it's not exported from CustomNumberInput
// This is to match the expected signature of onValueChange from CustomNumberInputProps
interface RatioValue {
  left: string;
  right: string;
}

const CycleLengthScreen = () => {
  const { userProfile, updateUserProfile } = useUserProfile();
  const [localCycleLength, setLocalCycleLength] = useState<number>(
    userProfile?.cycleLength || 28
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile?.cycleLength) {
      setLocalCycleLength(userProfile.cycleLength);
    }
  }, [userProfile?.cycleLength]);

  const handleNext = async () => {
    if (localCycleLength < 10 || localCycleLength > 100) {
      setError("Cycle length must be between 10 and 100 days.");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await updateUserProfile({ cycleLength: localCycleLength });
      router.push("/(app)/(profile_setup)/period-cycle");
    } catch (e) {
      console.error("Failed to update cycle length:", e);
      setError("Failed to save cycle length. Please try again.");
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
            What's your usual cycle length?
          </Text>
          <Text style={{ fontSize: 16, color: "gray", textAlign: "center" }}>
            This is the time from the first day of your period to the day
            before your next period starts.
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
            value={localCycleLength}
            onValueChange={(inputValue: string | RatioValue) => {
              // Since type="number", CustomNumberInput will pass inputValue as a string.
              // We check its type for type safety and to satisfy the prop's type signature.
              if (typeof inputValue === 'string') {
                const num = parseInt(inputValue, 10);
                if (!isNaN(num)) {
                  setLocalCycleLength(num);
                } else if (inputValue.trim() === "") {
                  // Handle empty input: set to 0 or a default like userProfile?.cycleLength
                  setLocalCycleLength(0); 
                }
                // If inputValue is a non-empty, non-numeric string, parseInt results in NaN,
                // and localCycleLength might not change or become 0 based on above logic.
              } 
              // No need to handle the RatioValue case here as type is "number".
            }}
            // placeholder="28" // CustomNumberInput has its own placeholder logic
            // minValue and maxValue are not props of CustomNumberInput as per its definition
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
            // className="bg-pink-500 text-white font-bold py-3 px-4 rounded-lg w-full"
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

export default CycleLengthScreen;
