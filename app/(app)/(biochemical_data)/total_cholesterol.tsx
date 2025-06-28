import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";
import { InputBar } from "@/components/InputBar";
import InfoBubble from "@/components/InfoBubble";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import TotalCholesterolModule from "@/assets/images/chemistry-lab-red";
import ProgressDots from "@/components/Progress_Dots";

const TotalCholesterolScreen = () => {
  const router = useRouter();
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [totalCholesterol, setTotalCholesterol] = useState<string>(
    biochemicalData.totalCholesterol?.toString() || ""
  );

  const handleNext = () => {
    updateBiochemicalData({
      totalCholesterol: totalCholesterol.trim() === "" ? null : parseFloat(totalCholesterol),
    });
    router.push("/(app)/(biochemical_data)/free_testosterone");
  };

  const handleSkip = () => {
    updateBiochemicalData({ totalCholesterol: null });
    router.push("/(app)/(biochemical_data)/free_testosterone");
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 0}
    >
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>Biochemical Data</Text>
        <View style={{ width: 26 }} />
      </View>

      <ProgressDots background="black" totalSteps={15} currentStep={13} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>Total Cholesterol</Text>
          <InfoBubble infoText="Total cholesterol is the overall measure of cholesterol in your blood, including LDL and HDL." />
        </View>

        <View className="my-auto">
          <TotalCholesterolModule />
        </View>

        <View style={styles.inputContainer}>
          <InputBar
            value={totalCholesterol}
            onChangeText={setTotalCholesterol}
            placeholder="mg/dL"
            type="number"
          />
        </View>
      </ScrollView>

      <View style={styles.buttonContainer}>
        <Button
          title="Skip"
          onPress={handleSkip}
          type="secondary"
          style={{ button: "flex-1" }}
        />
        <View style={{ width: 10 }} />
        <Button
          title="Next"
          onPress={handleNext}
          style={{ button: "flex-1" }}
        />
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#fff",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    paddingTop: 40,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#E1699D",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "space-around",
  },
  content: {
    flex: 1,
    justifyContent: "space-around",
    alignItems: "center",
    width: "100%",
  },
  questionContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: '100%',
    marginBottom: 20,
  },
  questionText: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    flex: 1,
  },
  inputContainer: {
    width: "100%",
    marginBottom: 20,
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    paddingVertical: 20,
  },
});

export default TotalCholesterolScreen;
