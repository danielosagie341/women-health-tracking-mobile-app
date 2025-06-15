import { Text, View, KeyboardAvoidingView, ScrollView, Platform, SafeAreaView } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import CustomNumberInput from "@/components/CustomNumberInput";
import React, { useState } from "react";
import Button from "@/components/Button";
import { router } from "expo-router";
import Biologist from "@/assets/images/bind";
import { useBiochemicalData } from "@/context/biochemical_context";
import InfoBubble from "@/components/InfoBubble";

export default function HormoneBind() {
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [hormoneBind, setHormoneBind] = useState(biochemicalData.hormoneBind)

  const handleNext = () => {
    updateBiochemicalData({ hormoneBind: hormoneBind });
    router.push("/(app)/(biochemical_data)/fai");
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
              <Progress_Dots background="#000" height={7} width={40} totalSteps={7} currentStep={1} />
            </View>

            <View className="flex flex-row justify-between items-center px-10 mb-8">
              <Text></Text>
              <Text className="font-itimRegular text-2xl text-black text-center">
                Sex hormone-binding globulin
              </Text>
              <InfoBubble infoText="SHGB is a  reproductive hormone produced by the liver that plays a vital role in both male and female reproductive health " />
            </View>

            <View className="items-center my-auto">
              <Biologist />
            </View>

            <View className={"flex flex-row justify-center w-full"}>
              <CustomNumberInput 
                value={hormoneBind} 
                onValueChange={(value) => { 
                    setHormoneBind(Number(value));
                }} 
                type="number" // ✅ Use "ratio" since it's a two-value input
                width={350}
                height={60}
                borderColor="#D9D9D961"
                bgColor="#EEE"
                textColor="black"
              />
            </View>

            <View className="w-full mt-16 flex-row justify-between">
              <View className="w-[40%]">
                <Button title="Previous" onPress={() => router.push("/(app)/(biochemical_data)")} type="secondary" />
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


