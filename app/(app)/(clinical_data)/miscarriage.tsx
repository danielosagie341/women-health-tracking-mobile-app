import { Text, View, KeyboardAvoidingView, ScrollView, Platform, SafeAreaView } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import React, { useState } from "react";
import Button from "@/components/Button";
import { router } from "expo-router";
import MiscarriageImage from "@/assets/images/anxiety";
import { useClinicalData } from "@/context/clinical_context";

export default function Miscarriage() {
  const { clinicalData, updateClinicalData } = useClinicalData();
  const [miscarriage, setMiscarriage] = useState(clinicalData.miscarriage || "");

   const handleNext = () => {
       setMiscarriage("yes"); 
       updateClinicalData({ miscarriage: "yes" });  // ✅ Use "yes" directly
       router.push("/(app)/(clinical_data)/hmb");
     };
   
     const handleNo = () => {
       setMiscarriage("no"); 
       updateClinicalData({ miscarriage: "no" }); 
       router.push("/(app)/(clinical_data)/hmb");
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
              <Progress_Dots background="#000" height={7} width={50} totalSteps={6} currentStep={4} />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Have You Ever Had a Miscarriage?
              </Text>
            </View>

            <View className="items-center my-auto">
              <MiscarriageImage />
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
