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
import SkinCare from "@/assets/images/irregular-period";
import { useNonClinicalData } from "@/context/non_clinical_context";

export default function IrregularPeriods() {
  const { nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading } = useNonClinicalData();

  // Local state for irregular periods (boolean)
  const [irregularPeriods, setIrregularPeriods] = useState<boolean>(nonClinicalData.irregularPeriod ?? false);

  // Fetch backend data on screen mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Sync local state when nonClinicalData.irregularPeriod changes
  useEffect(() => {
    if (nonClinicalData.irregularPeriod !== undefined) {
      setIrregularPeriods(nonClinicalData.irregularPeriod);
    }
  }, [nonClinicalData.irregularPeriod]);

  // Handler for Yes button
  const handleYes = async () => {
    setIrregularPeriods(true);
    await updateNonClinicalData({ irregularPeriod: true });
    setTimeout(() => {
      router.push("/(app)/(pcos)/data-selection-screen");
    }, 1500);
  };

  // Handler for No button
  const handleNo = async () => {
    setIrregularPeriods(false);
    await updateNonClinicalData({ irregularPeriod: false });
    setTimeout(() => {
      router.push("/(app)/(pcos)/data-selection-screen");
    }, 1500);
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 15 }} keyboardShouldPersistTaps="handled">
          <SafeAreaView className="w-full h-full bg-white pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-arial text-pink-500 text-xl">Non-Clinical Data</Text>
            </View>

            <View className="flex flex-row justify-start items-center my-10">
              <Progress_Dots background="#000" height={7} width={24} totalSteps={12} currentStep={11} />
            </View>

            <View className="mb-8">
              <Text className="font-arial text-2xl text-black text-center">
                Do you experience irregular period?
              </Text>
            </View>

            <View className="items-center my-auto">
              <SkinCare />
            </View>

            <View className="w-full my-auto flex-row justify-between">
              <View className="w-[40%]">
                <Button title="No" onPress={handleNo} type={irregularPeriods === false ? "primary" : "secondary"} />
              </View>
              <View className="w-[40%]">
                <Button title="Yes" onPress={handleYes} type={irregularPeriods === true ? "primary" : "secondary"} />
              </View>
            </View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}