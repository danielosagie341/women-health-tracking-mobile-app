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
import Button from "@/components/Button";
import { router } from "expo-router";
import WeightGained from "@/assets/images/weight-gained";
import { useNonClinicalData } from "@/context/non_clinical_context";

export default function WeightGain() {
  const { nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading } = useNonClinicalData();
  const [weightGain, setWeightGain] = useState<boolean>(nonClinicalData.weightGain ?? false);

  // Fetch backend data on screen mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Update local state when context's weightGain value changes
  useEffect(() => {
    if (nonClinicalData.weightGain !== undefined) {
      setWeightGain(nonClinicalData.weightGain);
    }
  }, [nonClinicalData.weightGain]);

  const handleNext = async () => { 
    setWeightGain(true);
    await updateNonClinicalData({ weightGain: true });
    setTimeout(() => {
      router.push("/(app)/(pcos)/data-selection-screen");
    }, 1500);
  };

  const handleNo = async () => { 
    setWeightGain(false);
    await updateNonClinicalData({ weightGain: false });
    setTimeout(() => {
      router.push("/(app)/(pcos)/data-selection-screen");
    }, 1500);
  };

  // Show loading indicator if data is being fetched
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
          <SafeAreaView className="w-full h-full bg-white pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-interRegular text-pink-500 text-xl">Life-Style Data</Text>
            </View>

            <View className="flex flex-row justify-center items-center my-10">
              <Progress_Dots background="#000" height={7} width={90} totalSteps={3} currentStep={2} />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Weight Gain?
              </Text>
            </View>

            <View className="items-center my-auto">
              <WeightGained />
            </View>

            <View className="w-full my-auto flex-row justify-between">
              <View className="w-[40%]">
                <Button title="No" onPress={handleNo} type="secondary" />
              </View>
              <View className="w-[40%]">
                <Button title="Yes" onPress={handleNext} type="primary" />
              </View>
            </View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
