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
import HairPullImage from "@/assets/images/hair-pulling-disorder";
import { useNonClinicalData } from "@/context/non_clinical_context";
import { DropdownBar } from "@/components/DropDownBar";

export default function HairLoss() {
  const { nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading } = useNonClinicalData();
  
  // Initialize the local state as a string (converted from the number in context if available)
  const [hairLossDegree, setHairLossDegree] = useState<string>(
    nonClinicalData.degreeOfHairLoss !== undefined
      ? String(nonClinicalData.degreeOfHairLoss)
      : ""
  );
  
  // Fetch from backend on screen mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Update local state when nonClinicalData.degreeOfHairLoss changes
  useEffect(() => {
    if (nonClinicalData.degreeOfHairLoss !== undefined) {
      setHairLossDegree(String(nonClinicalData.degreeOfHairLoss));
    }
  }, [nonClinicalData.degreeOfHairLoss]);

  // Handler to update nonClinicalData and navigate forward
  const handleNext = (value: string) => { 
    // Convert the dropdown string value to a number
    const numericValue = Number(value);
    // Update local state as string for the DropdownBar's selectedValue prop
    setHairLossDegree(String(numericValue));
    // Update context by sending the number (as expected by the backend and context)
    updateNonClinicalData({ degreeOfHairLoss: numericValue });
    setTimeout(() => {
      router.push("/(app)/(non_clinical_data)/acne-treatment");
    }, 1500);
  };

  // Map display labels to numeric values
  const hairLossTypes = [
    { display: "Type 1", value: "1" },
    { display: "Type 2", value: "2" }
  ];
  
  // Create array of display options for dropdown
  const displayOptions = hairLossTypes.map(option => option.display);
  
  // Get the current display value based on the numeric value stored in state
  const selectedDisplay = () => {
    const selectedOption = hairLossTypes.find(option => option.value === hairLossDegree);
    return selectedOption ? selectedOption.display : "";
  };
  
  // Handle selection change and map display value back to numeric value
  const handleValueChange = (displayValue: string) => {
    const selectedOption = hairLossTypes.find(option => option.display === displayValue);
    if (selectedOption) {
      handleNext(selectedOption.value);
    }
  };

  // If loading, show ActivityIndicator
  // if (isLoading) {
  //   return (
  //     <SafeAreaView className="flex-1 bg-white justify-center items-center">
  //       <ActivityIndicator size="large" color="#000" />
  //       <Text className="mt-4">Loading...</Text>
  //     </SafeAreaView>
  //   );
  // }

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
          <View className="w-full h-full pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-interRegular text-pink-500 text-xl">
                Non-Clinical Data
              </Text>
            </View>

            <View className="flex flex-row justify-start items-center my-10">
              <Progress_Dots 
                background="#000" 
                height={7} 
                width={24} 
                totalSteps={12} 
                currentStep={2} 
              />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Degree of Hair Loss
              </Text>
            </View>

            <View className="items-center my-20">
              <HairPullImage />
            </View>

            <View className="mb-8">
              <DropdownBar 
                options={displayOptions} 
                onValueChange={handleValueChange} 
                selectedValue={selectedDisplay()} 
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}