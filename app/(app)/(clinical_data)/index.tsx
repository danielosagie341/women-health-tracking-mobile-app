import { Text, View, KeyboardAvoidingView, ScrollView, Platform, SafeAreaView } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import React, { useState } from "react";
import Button from "@/components/Button";
import { router } from "expo-router";
import Women_Talking from "@/assets/images/folicles";
import { DropdownBar } from "@/components/DropDownBar";
import { useClinicalData } from "@/context/clinical_context";
import { InputBar } from "@/components/InputBar";

const Ovarian = () => {
  const { clinicalData, updateClinicalData } = useClinicalData();
  const [rightFolicleCount, setRightFolicleCount] = useState(
    clinicalData.folicleCount?.right || ""
  );

  const handleNext = () => {
    updateClinicalData({
      folicleCount: {
        right: rightFolicleCount
      }
    });
    router.push("/(app)/(clinical_data)/ovarian-folicle-left");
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
              <Progress_Dots background="#000" height={7} width={50} totalSteps={6} currentStep={0} />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-black text-center">
                Total number of OVARIAN FOLLICLES on the right
              </Text>
            </View>

            <View className="items-center mb-10">
              <Women_Talking />
            </View>

            <View className="flex flex-col items-center w-full my-auto">
              <InputBar 
                value={rightFolicleCount} 
                onChangeText={(text) => setRightFolicleCount(text)} 
                placeholder="Right"
                type="text" 
              />
            </View>

            <View className="w-full mt-16 flex-row justify-between">
              <View className="w-[40%]">
                <Button title="Back" onPress={() => router.back()} type="secondary" />
              </View>
              <View className="w-[40%]">
                <Button title="Next" type="primary" onPress={handleNext} />
              </View>
            </View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default Ovarian;