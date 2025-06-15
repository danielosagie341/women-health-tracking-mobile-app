import { Text, View, KeyboardAvoidingView, ScrollView, Platform, SafeAreaView } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import React, { useState } from "react";
import Button from "@/components/Button";
import { router } from "expo-router";
import PregnancyTest from "@/assets/images/pregnancy-test";
import { useClinicalData } from "@/context/clinical_context";

export default function Pregnant() {
  const { clinicalData, updateClinicalData } = useClinicalData();
  const [pregnant, setPregnant] = useState(clinicalData.pregnant || "");

  const handleNext = () => {
      setPregnant("yes"); 
      updateClinicalData({ pregnant: "yes" });  // ✅ Use "yes" directly
      router.push("/(app)/(clinical_data)/miscarriage");
    };
  
    const handleNo = () => {
      setPregnant("no"); 
      updateClinicalData({ pregnant: "no" }); 
      router.push("/(app)/(clinical_data)/miscarriage");
    };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 15 }} keyboardShouldPersistTaps="handled">
          <SafeAreaView className="w-full h-full bg-white pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-interRegular text-pink-500 text-xl">Clinical Data</Text>
            </View>

            <View className=" flex flex-row justify-start items-center my-10">
              <Progress_Dots background="#000" height={7} width={50} totalSteps={6} currentStep={3} />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Have You Ever Been Pregnant?
              </Text>
            </View>

            <View className="items-center my-auto">
              <PregnancyTest />
            </View>

            <View className="w-full mt-16 flex-row justify-between">
              <View className="w-[40%]">
                <Button title="No" onPress={handleNo} type="secondary" />
              </View>
              <View className="w-[40%]">
                <Button title="Yes" type="primary" onPress={handleNext} />
              </View>
            </View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
