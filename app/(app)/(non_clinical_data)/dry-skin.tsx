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
import DrySkinPic from "@/assets/images/dry-skin";
import { useNonClinicalData } from "@/context/non_clinical_context";

export default function DrySkin() {
  const { nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading } = useNonClinicalData();
  
  // Local state for drySkin (boolean)
  const [drySkin, setDrySkin] = useState<boolean>(nonClinicalData.skinType ?? false);

  // Fetch the latest non-clinical data from backend on mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Sync local state when the context's drySkin changes
  useEffect(() => {
    if (nonClinicalData.skinType !== undefined) {
      setDrySkin(nonClinicalData.skinType);
    }
  }, [nonClinicalData.skinType]);

  // Handler for the Yes button
  const handleYes = async () => {
    setDrySkin(true);
    await updateNonClinicalData({ skinType: true });
    setTimeout(() => {
      router.push("/(app)/(non_clinical_data)/tampon-cycle");
    }, 1500);
  };

  // Handler for the No button
  const handleNo = async () => {
    setDrySkin(false);
    await updateNonClinicalData({ skinType: false });
    setTimeout(() => {
      router.push("/(app)/(non_clinical_data)/tampon-cycle");
    }, 1500);
  };

  // If the data is loading, display an ActivityIndicator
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
          <View className="w-full h-full pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-interRegular text-pink-500 text-xl">Non-Clinical Data</Text>
            </View>

            <View className="flex flex-row justify-start items-center my-10">
              <Progress_Dots 
                background="#000" 
                height={7} 
                width={24} 
                totalSteps={12} 
                currentStep={4} 
              />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Dry/Flaky Skin?
              </Text>
            </View>

            <View className="items-center my-20">
              <DrySkinPic />
            </View>

            <View className="w-full my-auto flex-row justify-between">
              <View className="w-[40%]">
                <Button title="No" onPress={handleNo} type="secondary" />
              </View>
              <View className="w-[40%]">
                <Button title="Yes" onPress={handleYes} type="primary" />
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
