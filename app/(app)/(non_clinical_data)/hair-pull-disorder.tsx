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
import Depilation from "@/assets/images/depilation";
import { useNonClinicalData } from "@/context/non_clinical_context";

export default function HairPull() {
  const { nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading } = useNonClinicalData();
  
  // Local state for the hair loss frequency (boolean)
  const [hairLoss, setHairLoss] = useState<boolean>(nonClinicalData.frequentlyRemovesHair ?? false);

  // Fetch data from backend on mount
  useEffect(() => {
    fetchNonClinicalData();
    console.log("nonClinicalData:", nonClinicalData);
  }, []);

  // Update local state when nonClinicalData changes
  useEffect(() => {
    if (nonClinicalData.frequentlyRemovesHair !== undefined) {
      setHairLoss(nonClinicalData.frequentlyRemovesHair);
    }
  }, [nonClinicalData.frequentlyRemovesHair]);

  // Handlers to update the context and navigate
  const handleYes = async () => {
    setHairLoss(true);
    await updateNonClinicalData({ frequentlyRemovesHair: true });
    router.push("/(app)/(non_clinical_data)/hair-loss");
  };

  const handleNo = async () => {
    setHairLoss(false);
    await updateNonClinicalData({ frequentlyRemovesHair: false });
    router.push("/(app)/(non_clinical_data)/hair-loss");
  };

  // If loading, show an ActivityIndicator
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
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView 
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 15 }} 
          keyboardShouldPersistTaps="handled"
        >
          <View className="w-full h-full pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-interRegular text-pink-500 text-xl">Non-Clinical Data</Text>
            </View>

            <View className="flex flex-row justify-start items-center my-10">
              <Progress_Dots background="#000" height={7} width={24} totalSteps={12} currentStep={1} />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Do you experience hair loss?
              </Text>
            </View>

            <View className="items-center my-auto">
              <Depilation />
            </View>

            <View className="w-full my-auto flex-row justify-between">
              <View className="w-[40%]">
                <Button title="No" onPress={handleNo} type="secondary" />
              </View>
              <View className="w-[40%]">
                <Button title="Yes" type="primary" onPress={handleYes} />
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
