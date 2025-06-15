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
import FastFood from "@/assets/images/fast-food";

export default function FastFoodScreen() {
  const { nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading } = useNonClinicalData();
  const [eatsFastFood, setEatsFastFood] = useState<boolean | null>(null);

  // Fetch backend data on mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Sync local state when backend data updates
  useEffect(() => {
    if (nonClinicalData.fastFood !== undefined) {
      setEatsFastFood(nonClinicalData.fastFood);
    }
  }, [nonClinicalData.fastFood]);

  const handleNext = async (value: boolean) => {
    setEatsFastFood(value);
    await updateNonClinicalData({ fastFood: value });
    router.push("/(app)/(non_clinical_data)/exercise");
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 15 }} keyboardShouldPersistTaps="handled">
          <SafeAreaView className="w-full h-full bg-white pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-arial text-pink-500 text-xl">Life-Style Data</Text>
            </View>

            <View className="flex flex-row justify-center items-center my-10">
              <Progress_Dots background="#000" height={7} width={90} totalSteps={3} currentStep={0} />
            </View>

            <View className="mb-8">
              <Text className="font-arial text-2xl text-black text-center">
                Do you eat fast food?
              </Text>
            </View>

            <View className="items-center my-auto mb-12">
              <FastFood />
            </View>

            <View className="w-full my-auto flex-row justify-between">
              <View className="w-[40%]">
                <Button 
                  title="No" 
                  onPress={() => handleNext(false)} 
                  type={eatsFastFood === false ? "primary" : "secondary"} 
                />
              </View>
              <View className="w-[40%]">
                <Button 
                  title="Yes" 
                  onPress={() => handleNext(true)} 
                  type={eatsFastFood === true ? "primary" : "secondary"} 
                />
              </View>
            </View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}