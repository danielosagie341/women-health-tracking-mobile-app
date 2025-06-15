import { Text, View, KeyboardAvoidingView, ScrollView, Platform, SafeAreaView } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import React, { useState } from "react";
import Button from "@/components/Button";
import { router } from "expo-router";
import Float from "@/assets/images/hmb";
import { useClinicalData } from "@/context/clinical_context";

export default function HMB() {
  const { clinicalData, updateClinicalData } = useClinicalData();
  const [hmb, setHMB] = useState(clinicalData.hmb || "");

    const handleNext = () => {
        setHMB("yes"); 
        updateClinicalData({ hmb: "yes" });  // ✅ Use "yes" directly
        router.push("/(app)/(pcos)/data-selection-screen");
      };
    
      const handleNo = () => {
        setHMB("no"); 
        updateClinicalData({ hmb: "no" }); 
        router.push("/(app)/(pcos)/data-selection-screen");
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
              <Progress_Dots background="#000" height={7} width={50} totalSteps={6} currentStep={5} />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Have you been diagnosed with Heavy Menstrual Flow (HMB)?
              </Text>
            </View>

            <View className="items-center my-auto">
              <Float />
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
