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
import BodyTypes from "@/assets/images/waist-hip";
import { InputBar } from "@/components/InputBar";
import { useNonClinicalData } from "@/context/non_clinical_context";
import { useAuth } from "@/context/auth_context";
import CustomNumberInput from "@/components/CustomNumberInput";

export default function WaistHip() {
  const { nonClinicalData, updateNonClinicalData, fetchNonClinicalData, isLoading } = useNonClinicalData();
  const { user, fetchUserProfile } = useAuth();
  const [waistHipRatio, setWaistHipRatio] = useState<{ left: string; right: string }>({
        left: nonClinicalData.waistHipRatio?.left?.toString(),
        right: nonClinicalData.waistHipRatio?.right?.toString(),
      });
  const [suggestedRatio, setSuggestedRatio] = useState<string | null>(null);

  // Fetch backend data on mount
  useEffect(() => {
    fetchNonClinicalData();
  }, []);

  // Sync local state when nonClinicalData.waistHipRatio changes
  useEffect(() => {
    if (nonClinicalData.waistHipRatio) {
      setWaistHipRatio({
        left: nonClinicalData.waistHipRatio.left?.toString(),
        right: nonClinicalData.waistHipRatio.right?.toString()
      });
    }
  }, [nonClinicalData.waistHipRatio]);

  useEffect(() => {
    const fetchData = async () => {
      await fetchNonClinicalData();
      const profile = await fetchUserProfile();

      if (profile && profile.height && profile.weight) {
        // Calculate suggested ratio (example logic)
        const suggestedValue = ((profile.height / 2.54) / (profile.weight / 2.2)).toFixed(2);
        setSuggestedRatio(suggestedValue);
      }
    };

    fetchData();
  }, []);

  const handleNext = async () => {
    try {
      const left = parseFloat(waistHipRatio.left);
      const right = parseFloat(waistHipRatio.right);
      
      if (isNaN(left) || isNaN(right) || right === 0) {
        console.warn("Invalid input for waist or hip measurement.");
        return;
      }

      const ratio = parseFloat((left / right).toFixed(2));

      await updateNonClinicalData({
        waistHipRatio: {
          left,
          right,
          ratio
        }
      });

      router.push("/(app)/(non_clinical_data)/irregular-period");
    } catch (error) {
      console.error("Error updating waist-hip ratio:", error);
    }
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
              <Text className="font-arial text-pink-500 text-xl">Non-Clinical Data</Text>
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

            <View className="mb-14">
              <Text className="font-arial text-2xl text-black text-center">
                Waist-Hip Ratio
              </Text>
            </View>

            <View className="items-center mb-14">
              <BodyTypes />
            </View>

                   
            <View className="w-full flex flex-row justify-center">
                <CustomNumberInput 
                    value={waistHipRatio} 
                    onValueChange={(text) => setWaistHipRatio(text as { left: string; right: string })}
                    type="ratio"
                    width={350}
                    height={60}
                    borderColor="#D9D9D961"
                    bgColor="#EEE"
                    textColor="black"
                    placeholder="inches"          
                />
            </View>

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
}