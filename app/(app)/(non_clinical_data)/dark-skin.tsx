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
import SkinCare from "@/assets/images/skincare2";
import { useNonClinicalData } from "@/context/non_clinical_context";

export default function DarkSkin() {
  const { nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading } = useNonClinicalData();

  // Local state for skin darkening (boolean)
  const [skinDarkening, setSkinDarkening] = useState<boolean>(nonClinicalData.skinDarkening ?? false);

  // Fetch backend data on screen mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Sync local state when nonClinicalData.skinDarkening changes
  useEffect(() => {
    if (nonClinicalData.skinDarkening !== undefined) {
      setSkinDarkening(nonClinicalData.skinDarkening);
    }
  }, [nonClinicalData.skinDarkening]);

  // Handler for Yes button
  const handleYes = async () => {
    setSkinDarkening(true);
    await updateNonClinicalData({ skinDarkening: true });
    setTimeout(() => {
      router.push("/(app)/(non_clinical_data)/bmi");
    }, 1500);
  };

  // Handler for No button
  const handleNo = async () => {
    setSkinDarkening(false);
    await updateNonClinicalData({ skinDarkening: false });
    setTimeout(() => {
      router.push("/(app)/(non_clinical_data)/bmi");
    }, 1500);
  };

  // If data is loading, show an ActivityIndicator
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
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 15 }} keyboardShouldPersistTaps="handled">
          <SafeAreaView className="w-full h-full bg-white pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-interRegular text-pink-500 text-xl">Non-Clinical Data</Text>
            </View>

            <View className="flex flex-row justify-start items-center my-10">
              <Progress_Dots background="#000" height={7} width={24} totalSteps={12} currentStep={8} />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Do you experience Skin Darkening?
              </Text>
            </View>

            <View className="items-center my-auto">
              <SkinCare />
            </View>

            <View className="w-full my-auto flex-row justify-between">
              <View className="w-[40%]">
                <Button title="No" onPress={handleNo} type="secondary" />
              </View>
              <View className="w-[40%]">
                <Button title="Yes" onPress={handleYes} type="primary" />
              </View>
            </View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
