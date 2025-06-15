import { Text, View, KeyboardAvoidingView, ScrollView, Platform, SafeAreaView } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import CustomNumberInput from "@/components/CustomNumberInput";
import React, { useState } from "react";
import Button from "@/components/Button";
import { router } from "expo-router";
import Beaker from "@/assets/images/beaker-chemistry-yellow";
import { useBiochemicalData } from "@/context/biochemical_context";
import InfoBubble from "@/components/InfoBubble";

export default function Hydroxyprogesterone() {
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [hydroxyprogesterone, setHydroxyprogesterone] = useState(biochemicalData.hydroxyprogesterone);

  const handleNext = () => {
      updateBiochemicalData({ hydroxyprogesterone: hydroxyprogesterone })
      router.push("/(app)/(biochemical_data)/osterdiol");
    };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 15 }} keyboardShouldPersistTaps="handled">
          <SafeAreaView className="w-full h-full bg-white pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-interRegular text-pink-500 text-xl">Biochemical Data</Text>
            </View>

            <View className="flex flex-row justify-center w-full -ml-6 my-10">
              <Progress_Dots background="#000" height={7} width={40} totalSteps={7} currentStep={4} />
            </View>

            <View className="flex flex-row justify-between items-center px-10 mb-8">
              <Text></Text>
              <Text className="font-itimRegular text-2xl text-black text-center">
                17-hydroxyprogesterone
              </Text>
              <InfoBubble infoText="The 17-hydroxyprogesterone test measures the amount of 17-OHP in your blood" />
            </View>

            <View className="items-center my-auto">
              <Beaker />
            </View>
                      
            <View className={"flex flex-row justify-center w-full"}>
                <CustomNumberInput 
                  value={hydroxyprogesterone} 
                  onValueChange={(value) => { 
                      setHydroxyprogesterone(Number(value));
                  }} 
                  type="number"
                  width={350}
                  height={60}
                  borderColor="#D9D9D961"
                  bgColor="#EEE"
                  textColor="black"
                />
            </View>
                      
            <View className="w-full mt-16 flex-row justify-between">
              <View className="w-[40%]">
                <Button title="Previous" onPress={() => router.push("/(app)/(clinical_data)/pregnant")} type="secondary" />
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
}
