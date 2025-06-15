import React, { useState, useContext, useEffect } from "react";
import { View, Text, ScrollView, SafeAreaView, StyleSheet, Platform, KeyboardAvoidingView } from "react-native";
import BackButton from "@/components/BackButton";
import Button from "@/components/Button";
import UpdateInput from "@/components/UpdateInput";
import { useAuth } from "@/context/auth_context";  // Import authentication context
import { router } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";

const BiochemicalData: React.FC = () => {
  const { user } = useAuth(); // Get user from auth context
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();

  // Initialize state with context values
  const [testosterone, setTestosterone] = useState(biochemicalData?.testosterone);
  const [hormoneBind, setHormoneBind] = useState(biochemicalData?.hormoneBind);
  const [fai, setFai] = useState<{ left: string; right: string }>({
        left: biochemicalData.fai?.left?.toString(),
        right: biochemicalData.fai?.right?.toString(),
      });
  const [androstendion, setAndrostendion] = useState(biochemicalData?.androstendion);
  const [dehydroepiandrosterone, setDehydroepiandrosterone] = useState(biochemicalData?.dehydroepiandrosterone);
  const [osterdiol, setOsterdiol] = useState(biochemicalData?.osterdiol);
  const [hydroxyprogesterone, setHydroxyprogesterone] = useState(biochemicalData?.hydroxyprogesterone);

  // Sync state when biochemicalData updates
  useEffect(() => {
    setTestosterone(biochemicalData?.testosterone);
    setHormoneBind(biochemicalData?.hormoneBind);
    setFai({ left: biochemicalData?.fai?.left?.toString(), right: biochemicalData?.fai?.right?.toString() })
    setAndrostendion(biochemicalData?.androstendion);
    setDehydroepiandrosterone(biochemicalData?.dehydroepiandrosterone);
    setOsterdiol(biochemicalData?.osterdiol);
    setHydroxyprogesterone(biochemicalData?.hydroxyprogesterone);
  }, [biochemicalData]);

  const handleSave = () => {
    updateBiochemicalData({
      testosterone: Number(testosterone),
      hormoneBind: Number(hormoneBind),
      fai: Object(fai),
      androstendion: Number(androstendion),
      dehydroepiandrosterone: Number(dehydroepiandrosterone),
      osterdiol: Number(osterdiol),
      hydroxyprogesterone: Number(hydroxyprogesterone),
    });
      router.push("/(app)/(me)/profile-page");
  };

  const combination = fai.left + " : " + fai.right

  return (
    <SafeAreaView className="flex-1">
          <KeyboardAvoidingView 
                  behavior={Platform.OS === "ios" ? "padding" :undefined} 
                  style={{ flex: 1 }}
              >
                  <ScrollView 
                  contentContainerStyle={ styles.container}
                      keyboardShouldPersistTaps="handled"
                  >
        <View className="flex-row justify-between">
          <BackButton />
          <Text className="font-semibold text-pink-500 text-3xl">Biochemical Data</Text>
          <View></View>
        </View>

        <View className="mt-5">
          {/* Editable fields from biochemicalData */}
          <UpdateInput type="number" placeholder="Testosterone" value={testosterone} onChangeText={setTestosterone} />
          <UpdateInput type="number" placeholder="Sex Hormone-Binding Globin" value={hormoneBind} onChangeText={setHormoneBind} />
            <UpdateInput type="text" placeholder="Free Androgen Index " value={combination} onChangeText={(value) => {
              // Split the string on colon
              const parts = value.split(":");
              // Update state with left and right values. If parts are missing, use empty string.
              setFai({
                left: parts[0]?.trim() || "",
                right: parts[1]?.trim() || "",
              });
          }} />
          <UpdateInput type="number" placeholder="Androstendions" value={androstendion} onChangeText={setAndrostendion} />
          <UpdateInput type="number" placeholder="Dehydroepiandrosterone Sulphate" value={dehydroepiandrosterone} onChangeText={setDehydroepiandrosterone} />
          <UpdateInput type="number" placeholder="Osterdiol" value={osterdiol} onChangeText={setOsterdiol} />
          <UpdateInput type="number" placeholder="17-hydroxyprogesterone" value={hydroxyprogesterone} onChangeText={setHydroxyprogesterone} />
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

export default BiochemicalData;
