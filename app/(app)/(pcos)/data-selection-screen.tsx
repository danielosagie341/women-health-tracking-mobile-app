import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  SafeAreaView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { FontAwesome5 } from "@expo/vector-icons";
import { useClinicalData } from "@/context/clinical_context";
import { useBiochemicalData } from "@/context/biochemical_context";
import { useNonClinicalData } from "@/context/non_clinical_context";
import Doctor from "@/assets/images/doctor";
import BackButton from "@/components/BackButton";

const DataSelectionScreen = () => {
  const router = useRouter();
  const { clinicalData } = useClinicalData();
  const { biochemicalData } = useBiochemicalData();
  const { nonClinicalData,fetchNonClinicalData } = useNonClinicalData();

  // ✅ Checks if all fields are filled (non-empty strings, non-zero numbers, or true booleans)
  const isComplete = (data: Record<string, any>) =>
    Object.values(data).every((value) =>
      typeof value === "string"
        ? value.trim() !== ""
        : typeof value === "number"
        ? value !== 0
        : typeof value === "boolean"
        ? value === true || value === false // count boolean as always filled
        : true
    );
  
  console.log(clinicalData);

  const isLifeStyleComplete = [
  nonClinicalData.waistHipRatio,
  nonClinicalData.fastFood,
  nonClinicalData.exerciseRegularly,
].every(Boolean);

  const DataLinks = [
    {
      name: "Add clinical data",
      icon: "heart",
      route: "/(app)/(clinical_data)",
      complete: isComplete(clinicalData),
      solid: isComplete(clinicalData) ? true : false
    },
    {
      name: "Add biochemical data",
      icon: "flask",
      route: "/(app)/(biochemical_data)",
      complete: isComplete(biochemicalData),
      solid: isComplete(biochemicalData) ? true : false
    },
    {
      name: "Add non-clinical data",
      icon: "clipboard",
      route: "/(app)/(non_clinical_data)",
      complete: isComplete(fetchNonClinicalData),
      solid: isComplete(fetchNonClinicalData) ? true : false
    },
    {
      name: "Lifestyle",
      icon: "heart",
      route: "/(app)/(non_clinical_data)/fast-food",
      complete: !isLifeStyleComplete,
      solid: true
    },
  ];

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 30 }}
          keyboardShouldPersistTaps="handled"
        >
          <View>
            <BackButton />
          </View>

          <View className="my-20">
            <Doctor />
          </View>

          {DataLinks.map((item, index) => (
            <TouchableOpacity
              key={index}
              onPress={() => router.push(item.route)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingVertical: 15,
                marginVertical: 5,
                borderBottomWidth: index !== DataLinks.length - 1 ? 1 : 0,
                borderBottomColor: "#EAEAEA",
              }}
            >
              <FontAwesome5
                name={item.complete ? "check-circle" : item.icon}
                size={20}
                color={item.complete ? "green" : "#FF4081"}
                style={{ marginRight: 15 }}
                solid={item.solid}
              />
              <Text style={{ flex: 1, fontSize: 16, color: "#333" }}>{item.name}</Text>
              <FontAwesome5 name="chevron-right" size={16} color="#999" />
            </TouchableOpacity>
          ))}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default DataSelectionScreen;
