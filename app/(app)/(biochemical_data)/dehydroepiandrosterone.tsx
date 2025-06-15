import { Text, View, KeyboardAvoidingView, ScrollView, Platform, SafeAreaView } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import CustomNumberInput from "@/components/CustomNumberInput";
import React, { useState } from "react";
import Button from "@/components/Button";
import { router } from "expo-router";
import Science from "@/assets/images/science";
import { useBiochemicalData } from "@/context/biochemical_context";
import InfoBubble from "@/components/InfoBubble";

export default function Dehydroepiandrosterone() {
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [dehydroepiandrosterone, setDehydroepiandrosterone] = useState(biochemicalData.dehydroepiandrosterone);

  const handleNext = () => {
      updateBiochemicalData({ dehydroepiandrosterone: dehydroepiandrosterone })
      router.push("/(app)/(home)");
    };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 15 }} keyboardShouldPersistTaps="handled">
          <View className="w-full h-full bg-white pt-6 py-5">
            <View className="flex-row justify-between w-8/12">
              <BackButton />
              <Text className="font-interRegular text-pink-500 text-xl">Biochemical Data</Text>
            </View>

            <View className="flex flex-row justify-center w-full -ml-6 my-10">
              <Progress_Dots background="#000" height={7} width={40} totalSteps={7} currentStep={6} />
            </View>

            <View className="flex flex-row justify-between items-center px-10 mb-8">
              <Text></Text>
              <Text className="font-itimRegular text-2xl text-black text-center">
                Dehydroepiandrosterone sulphate
              </Text>
              <InfoBubble infoText="It is a hormone produced by adrenal glands and it is responsible for the production of other hormones such as testosterone and estrogen" />
            </View>

            <View className="items-center my-auto">
              <Science />
            </View>
                      
            <View className={"flex flex-row justify-center w-full"}>
               <CustomNumberInput 
                  value={dehydroepiandrosterone} 
                  onValueChange={(value) => { 
                      setDehydroepiandrosterone(Number(value));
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
                <Button title="Previous" onPress={() => router.push("/(app)/(biochemical_data)/osterdiol")} type="secondary" />
              </View>
              <View className="w-[40%]">
                <Button title="Next" type="primary" onPress={handleNext} />
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
