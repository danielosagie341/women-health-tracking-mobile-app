import React, { useState, useContext, useEffect } from "react";
import { View, Text, ScrollView, SafeAreaView, StyleSheet, Platform, KeyboardAvoidingView } from "react-native";
import BackButton from "@/components/BackButton";
import Button from "@/components/Button";
import UpdateInput from "@/components/UpdateInput";
import { useAuth } from "@/context/auth_context";
import { router } from "expo-router";
import { useClinicalData } from "@/context/clinical_context";

const UpdateProfile: React.FC = () => {
  const { user } = useAuth();
  const { clinicalData, updateClinicalData } = useClinicalData();

  // Initialize state with context values
  const [leftFolicleCount, setLeftFolicleCount] = useState(clinicalData?.folicleCount?.left || "");
  const [rightFolicleCount, setRightFolicleCount] = useState(clinicalData?.folicleCount?.right || "");
  const [diabetes, setDiabetes] = useState(clinicalData?.diabetes || "");
  const [pregnant, setPregnant] = useState(clinicalData?.pregnant || "");
  const [miscarriage, setMiscarriage] = useState(clinicalData?.miscarriage || "");
  const [hmb, setHmb] = useState(clinicalData?.hmb || "");

  // Sync state when clinicalData updates
  useEffect(() => {
    setLeftFolicleCount(clinicalData?.folicleCount?.left || "");
    setRightFolicleCount(clinicalData?.folicleCount?.right || "");
    setDiabetes(clinicalData?.diabetes || "");
    setPregnant(clinicalData?.pregnant || "");
    setMiscarriage(clinicalData?.miscarriage || "");
    setHmb(clinicalData?.hmb || "");
  }, [clinicalData]);

  const handleSave = () => {
    updateClinicalData({
      folicleCount: {
        left: leftFolicleCount,
        right: rightFolicleCount
      },
      diabetes,
      pregnant,
      miscarriage,
      hmb,
    });
    router.push("/(app)/(home)");
  };

  return (
    <SafeAreaView className="flex-1">
      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : undefined} 
        style={{ flex: 1 }}
      >
        <ScrollView 
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row justify-between">
            <BackButton />
            <Text className="font-semibold text-pink-500 text-3xl">Clinical Data</Text>
            <View></View>
          </View>

          <View className="mt-5">
            {/* Ovarian Follicles fields split into left and right */}
            <Text className="font-semibold text-gray-700 text-lg mb-2">Ovarian Follicles</Text>
            <View className="flex-row justify-between mb-4">
              <View className="w-[48%]">
                <UpdateInput 
                  type="text" 
                  placeholder="Left" 
                  value={leftFolicleCount} 
                  onChangeText={setLeftFolicleCount} 
                />
              </View>
              <View className="w-[48%]">
                <UpdateInput 
                  type="text" 
                  placeholder="Right" 
                  value={rightFolicleCount} 
                  onChangeText={setRightFolicleCount} 
                />
              </View>
            </View>
            
            {/* Other clinical data fields */}
            <UpdateInput type="text" placeholder="Diabetes" value={diabetes} onChangeText={setDiabetes} />
            <UpdateInput type="text" placeholder="Pregnancy" value={pregnant} onChangeText={setPregnant} />
            <UpdateInput type="text" placeholder="Miscarriage" value={miscarriage} onChangeText={setMiscarriage} />
            <UpdateInput type="text" placeholder="Heavy Menstrual Flow" value={hmb} onChangeText={setHmb} />
          </View>

          <Button title="Save Changes" type="primary" onPress={handleSave} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: "white",
    flexGrow: 1,
  },
});

export default UpdateProfile;