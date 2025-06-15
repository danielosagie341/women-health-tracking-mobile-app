import { Text, View, KeyboardAvoidingView, ScrollView, Platform, SafeAreaView } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import React, { useState, useEffect } from "react";
import { router } from "expo-router";
import PersistingAcne from "@/assets/images/acne-treatment";
import { useNonClinicalData } from "@/context/non_clinical_context";
import { DropdownBar } from "@/components/DropDownBar";

export default function AcneTreatment() {
  const { nonClinicalData, updateNonClinicalData } = useNonClinicalData();
  
  const [frequency, setFrequency] = useState<string>(String(nonClinicalData.persistingAcne));

  // Update local state when context data changes
  useEffect(() => {
    if (nonClinicalData.persistingAcne !== undefined) {
      setFrequency(String(nonClinicalData.persistingAcne));
    }
  }, [nonClinicalData.persistingAcne]);
   
  const handleNext = (value: string) => {
    setFrequency(value);
    const numericValue = Number(value); // convert string to number
    updateNonClinicalData({ persistingAcne: numericValue });
    setTimeout(() => {
      router.push("/(app)/(non_clinical_data)/dry-skin");
    }, 1500);
  };

  // Map of display text to numeric values
  const yearOptions = [
    { display: "0 - 1 year", value: "1" },
    { display: "1 - 2 years", value: "2" },
    { display: "2 - 3 years", value: "3" },
    { display: "3 - 4 years", value: "4" },
    { display: "4 - 5 years", value: "5" },
    { display: "5 - 6 years", value: "6" },
    { display: "6 - 7 years", value: "7" },
    { display: "7 - 8 years", value: "8" },
    { display: "8 - 9 years", value: "9" },
    { display: "9 - 10 years", value: "10" }
  ];
  
  // Create an array of display options for the dropdown
  const displayOptions = yearOptions.map(option => option.display);
  
  // Find the display value that corresponds to the current frequency
  const selectedDisplay = () => {
    const selectedOption = yearOptions.find(option => option.value === frequency);
    return selectedOption ? selectedOption.display : "";
  };
  
  // Handle value changes and map display value back to numeric value
  const handleValueChange = (displayValue: string) => {
    const selectedOption = yearOptions.find(option => option.display === displayValue);
    if (selectedOption) {
      handleNext(selectedOption.value);
    }
  };
  
  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 15 }} keyboardShouldPersistTaps="handled">
          <SafeAreaView className="w-full h-full bg-white pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-interRegular text-pink-500 text-xl">Non-Clinical Data</Text>
            </View>

            <View className="flex flex-row justify-start items-center my-10">
              <Progress_Dots background="#000" height={7} width={24} totalSteps={12} currentStep={2} />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Persisting Acne?
              </Text>
            </View>

            <View className="items-center my-20">
              <PersistingAcne />
            </View>

            <View className="my-8">
              <DropdownBar 
                options={displayOptions} 
                selectedValue={selectedDisplay()}
                onValueChange={handleValueChange}
              />
            </View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}