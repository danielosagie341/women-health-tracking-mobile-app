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
import MensturalCalendar from "@/assets/images/menstrual-calendar";
import { useNonClinicalData } from "@/context/non_clinical_context";
import { DropdownBar } from "@/components/DropDownBar";

export default function TamponCycle() {
  const {
    nonClinicalData,
    updateNonClinicalData,
    fetchNonClinicalData,
    isLoading
  } = useNonClinicalData();

  // Local state for the tampon cycle (as a string for display)
  const [cycles, setCycles] = useState<string>(
    nonClinicalData.numberOfTampons !== undefined
      ? String(nonClinicalData.numberOfTampons)
      : ""
  );

  // Fetch from backend on screen mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Update local state when nonClinicalData.numberOfTampons changes
  useEffect(() => {
    if (nonClinicalData.numberOfTampons !== undefined) {
      setCycles(String(nonClinicalData.numberOfTampons));
    }
  }, [nonClinicalData.numberOfTampons]);

  // Handler: convert dropdown string to number and update context
  const handleNext = (value: string) => {
    // Example: "2 tampons" -> 2
    const numericValue = parseInt(value.split(" ")[0]);
    // Update local state as string (for dropdown display)
    setCycles(String(numericValue));
    // Update backend/context with the numeric value
    updateNonClinicalData({ numberOfTampons: numericValue });
    
    router.push("/(app)/(non_clinical_data)/pad-cycle");
  };

  const optionsArray = [
    "1 tampons",
    "2 tampons",
    "3 tampons",
    "4 tampons",
    "5 tampons",
    "6 tampons",
    "7 tampons",
    "8 tampons",
    "9 tampons",
    "10 tampons"
  ];

  // Show loading indicator if context is fetching data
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
                currentStep={5} 
              />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Number of tampons used per cycle?
              </Text>
            </View>

            <View className="items-center my-20">
              <MensturalCalendar />
            </View>

            <View className="my-8">
              <DropdownBar 
                options={optionsArray} 
                onValueChange={handleNext} 
                selectedValue={cycles} 
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
