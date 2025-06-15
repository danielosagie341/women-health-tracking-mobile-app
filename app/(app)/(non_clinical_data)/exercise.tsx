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
import { useNonClinicalData } from "@/context/non_clinical_context";
import Workout from "@/assets/images/workout";

export default function Exercise() {
  const { nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading } = useNonClinicalData();
  const [regularExercise, setRegularExercise] = useState<boolean | null>(null);

  // Fetch backend data on mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Sync local state when backend data updates
  useEffect(() => {
    if (nonClinicalData.exerciseRegularly !== undefined) {
      setRegularExercise(nonClinicalData.exerciseRegularly);
    }
  }, [nonClinicalData.exerciseRegularly]);

  const handleNext = async (value: boolean) => {
    setRegularExercise(value);
    await updateNonClinicalData({ exerciseRegularly: value });
    router.push("/(app)/(non_clinical_data)/weight-gain");
  };

  // Loading state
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
              <Text className="font-interRegular text-pink-500 text-xl">Life-Style Data</Text>
            </View>

            <View className="flex flex-row justify-center items-center my-10">
              <Progress_Dots background="#000" height={7} width={90} totalSteps={3} currentStep={1} />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Do you Exercise Regularly?
              </Text>
            </View>

            <View className="items-center my-auto mb-12">
              <Workout />
            </View>

            <View className="w-full my-auto flex-row justify-between">
              <View className="w-[40%]">
                <Button 
                  title="No" 
                  onPress={() => handleNext(false)} 
                  type={regularExercise === false ? "primary" : "secondary"} 
                />
              </View>
              <View className="w-[40%]">
                <Button 
                  title="Yes" 
                  onPress={() => handleNext(true)} 
                  type={regularExercise === true ? "primary" : "secondary"} 
                />
              </View>
            </View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
