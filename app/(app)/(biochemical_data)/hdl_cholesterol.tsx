import { View, Text, StyleSheet, KeyboardAvoidingView, ScrollView, Platform } from "react-native";
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";
import { InputBar } from "@/components/InputBar";
import InfoBubble from "@/components/InfoBubble";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import HdlCholesterolModule from "@/assets/images/chemistry-lab-blue";
import ProgressDots from "@/components/Progress_Dots";

const HdlCholesterolScreen = () => {
  const router = useRouter();
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [hdlCholesterol, setHdlCholesterol] = useState<number | null>(
    biochemicalData.hdlCholesterol
  );

  const handleNext = () => {
    updateBiochemicalData({ hdlCholesterol });
    router.push("/(app)/(biochemical_data)/total_cholesterol");
  };

  const handleSkip = () => {
    updateBiochemicalData({ hdlCholesterol: null });
    router.push("/(app)/(biochemical_data)/total_cholesterol");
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

      <ProgressDots background="black" totalSteps={15} currentStep={12} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>HDL Cholesterol</Text>
          <InfoBubble infoText="HDL (High-Density Lipoprotein) is often called 'good' cholesterol. It helps remove other forms of cholesterol from your bloodstream." />
        </View>

        <View className="my-auto">
          <HdlCholesterolModule />
        </View>

        <View style={styles.inputContainer}>
          <InputBar
            value={hdlCholesterol?.toString() || ""}
            onChangeText={(text: string) =>
              setHdlCholesterol(parseFloat(text) || null)
            }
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

export default HdlCholesterolScreen;
