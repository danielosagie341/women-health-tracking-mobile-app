import { 
  Text, 
  View, 
  KeyboardAvoidingView, 
  ScrollView, 
  Platform, 
  SafeAreaView, 
  ActivityIndicator 
} from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import React, { useState, useEffect } from "react";
import { router } from "expo-router";
import MensturalCalendar from "@/assets/images/menstrual-calendar-2";
import { DropdownBar } from "@/components/DropDownBar";
import { useNonClinicalData } from "@/context/non_clinical_context";

export default function MensturalCup() {
  const {
    nonClinicalData,
    updateNonClinicalData,
    fetchNonClinicalData,
    isLoading,
  } = useNonClinicalData();

  // Define hours options and mapping between display and value
  const hoursOptions = [
    { display: "1 hours", value: 1 },
    { display: "2 hours", value: 2 },
    { display: "3 hours", value: 3 },
    { display: "4 hours", value: 4 }
  ];

  // Local state for menstrual cup frequency (stored as a display string)
  const [selectedOption, setSelectedOption] = useState<string>("");

  // Fetch data from backend on screen mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Sync local state when nonClinicalData.menstrualCup changes
  useEffect(() => {
    if (nonClinicalData.menstrualCup !== undefined) {
      // Find the matching option based on the numerical value
      const option = hoursOptions.find(opt => opt.value === nonClinicalData.menstrualCup);
      if (option) {
        setSelectedOption(option.display);
      }
    }
  }, [nonClinicalData.menstrualCup]);

  // Handler for dropdown selection
  const handleSelection = (value: string) => { 
    // Find the matching option to get the numerical value
    const option = hoursOptions.find(opt => opt.display === value);
    
    if (option) {
      // Update local state with display value
      setSelectedOption(value);
      
      // Update backend with numerical value
      updateNonClinicalData({ menstrualCup: option.value });
      
      setTimeout(() => {
        router.push("/(app)/(non_clinical_data)/dark-skin");
      }, 1500);
    }
  };

  const displayOptions = hoursOptions.map(opt => opt.display);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 15 }}
          keyboardShouldPersistTaps="handled"
        >
          <SafeAreaView className="w-full h-full bg-white pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-arial text-pink-500 text-xl">Non-Clinical Data</Text>
            </View>

            <View className="flex flex-row justify-start items-center my-10">
              <Progress_Dots
                background="#000"
                height={7}
                width={24}
                totalSteps={12}
                currentStep={7}
              />
            </View>

            <View className="mb-8">
              <Text className="font-arial text-2xl text-black text-center">
                How often do you empty your menstrual cup?
              </Text>
            </View>

            <View className="items-center mb-10">
              <MensturalCalendar />
            </View>

            <View className="my-auto">
              <DropdownBar
                options={displayOptions}
                placeholder="Select frequency"
                onValueChange={handleSelection}
                selectedValue={selectedOption}
              />
            </View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}