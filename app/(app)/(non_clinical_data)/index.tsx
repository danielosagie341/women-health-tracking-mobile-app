import {
  Text,
  View,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  SafeAreaView,
  ActivityIndicator,
} from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import React, { useEffect, useState } from "react";
import { router } from "expo-router";
import CurlyHair from "@/assets/images/curly-hair";
import { useNonClinicalData } from "@/context/non_clinical_context";
import Button from "@/components/Button";

export default function HairGrowth() {
  const { nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading } = useNonClinicalData();
  const [hairGrowth, setHairGrowth] = useState<boolean>(nonClinicalData.degreeOfHairGrowth || false);

  // Fetch from backend on screen mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Update state when nonClinicalData changes
  useEffect(() => {
    if (nonClinicalData?.degreeOfHairGrowth !== undefined) {
      setHairGrowth(nonClinicalData.degreeOfHairGrowth);
    }
  }, [nonClinicalData]);

  const handleYes = async () => {
    setHairGrowth(true);
    await updateNonClinicalData({ degreeOfHairGrowth: true });
    router.push("/(app)/(non_clinical_data)/hair-pull-disorder");
  };
  
  const handleNo = async () => {
    setHairGrowth(false);
    await updateNonClinicalData({ degreeOfHairGrowth: false });
    router.push("/(app)/(non_clinical_data)/hair-pull-disorder");
  };

  const handleOther = async () => {
    // Handle other case if needed
    setHairGrowth(true); // Defaulting to true for "Other"
    await updateNonClinicalData({ degreeOfHairGrowth: true });
    router.push("/(app)/(non_clinical_data)/hair-pull-disorder");
  };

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
          <View className="w-full h-full bg-white pt-6 py-5">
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
                currentStep={0}
              />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Do you experience facial Hair Growth
              </Text>
            </View>

            <View className="items-center my-auto">
              <CurlyHair />
            </View>

            <View className="w-full my-auto flex-row justify-center flex-wrap">
              <View className="w-[40%] mx-5 my-3">
                <Button title="No" onPress={handleNo} type="secondary" />
              </View>
              <View className="w-[40%] mx-5 my-3">
                <Button title="Yes" type="primary" onPress={handleYes} />
              </View>
              <View className="w-[40%] mx-5 my-3">
                <Button title="Other" type="secondary" onPress={handleYes} />
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}