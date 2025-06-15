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
import BodyTypes from "@/assets/images/female-body-types";
import { InputBar } from "@/components/InputBar";
import { useNonClinicalData } from "@/context/non_clinical_context";
import { useAuth } from "@/context/auth_context";

const Bmi = () => {
  const { nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading } = useNonClinicalData();
  const { user, fetchUserProfile } = useAuth();
  const [bmi, setBmi] = useState<string>(nonClinicalData.BMI?.toString() || "");
  const [suggestedBmi, setSuggestedBmi] = useState<string | null>(null);


  // Fetch backend data on mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Sync local state when nonClinicalData.bmi changes
  useEffect(() => {
    if (nonClinicalData.BMI !== undefined) {
      setBmi(nonClinicalData.BMI.toString());
    }
  }, [nonClinicalData.BMI]);

useEffect(() => {
  const fetchData = async () => {
    await fetchNonClinicalData();
    const profile = await fetchUserProfile();

    if (profile) {
      const weight = profile.weight; // assumed to be in kg
      const heightInCm = profile.height; // assumed to be in cm
      const heightInMeters = heightInCm / 100;

      if (!isNaN(weight) && !isNaN(heightInMeters) && heightInMeters > 0) {
        const bmi = weight / (heightInMeters * heightInMeters);
        setSuggestedBmi(bmi.toFixed(1));
      }
    }
  };

  fetchData();
}, []);




  const handleNext = async () => {
    const numericBmi = parseFloat(String(bmi));

    if (isNaN(numericBmi)) {
      alert("Please enter a valid numeric BMI.");
      return;
    }

    await updateNonClinicalData({ BMI: numericBmi });
    router.push("/(app)/(non_clinical_data)/waist-hip");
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
                currentStep={9} 
              />
            </View>

            {suggestedBmi && (
              <View className="mb-4">
                <Text className="text-center font-interRegular text-base text-gray-700 px-4">
                  We have already calculated your BMI from the information you gave us earlier and we suggest <Text className="font-bold">{suggestedBmi}</Text> as your most likely BMI.
                </Text>
              </View>
            )}

            <View className="mb-14">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Body Mass Index (BMI)
              </Text>
            </View>

            <View className="items-center mb-14">
              <BodyTypes />
            </View>

            <InputBar 
              value={bmi} 
              onChangeText={(text) => setBmi(text)} 
              placeholder="BMI"
              type="bmi" 
            />

            <View className="w-full mt-16 flex-row justify-between">
              <View className="w-[40%]">
                <Button title="Back" onPress={() => router.back()} type="secondary" />
              </View>
              <View className="w-[40%]">
                <Button title="Next" onPress={handleNext} type="primary" />
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>  
    </SafeAreaView>
  );
};

export default Bmi;
