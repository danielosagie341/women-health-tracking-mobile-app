import { View, Text, StyleSheet, Image, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";
import { InputBar } from "@/components/InputBar";
import InfoBubble from "@/components/InfoBubble";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import LhModule from "@/assets/images/lh";
import ProgressDots from "@/components/Progress_Dots";

const LhScreen = () => {
  const router = useRouter();
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  // Use string state for input
  const [lh, setLh] = useState<string>(
    biochemicalData.lh !== null && biochemicalData.lh !== undefined ? biochemicalData.lh.toString() : ""
  );

  const handleNext = () => {
    const parsedLh = lh.trim() === "" ? null : parseFloat(lh);
    updateBiochemicalData({ lh: isNaN(parsedLh as number) ? null : parsedLh });
    router.push("/(app)/(biochemical_data)/fsh");
  };

  const handleSkip = () => {
    updateBiochemicalData({ lh: null });
    router.push("/(app)/(biochemical_data)/fsh");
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

      <ProgressDots background="black" totalSteps={15} currentStep={3} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>Luteinizing Hormone (LH)</Text>
          <InfoBubble infoText="LH is crucial for ovulation. In PCOS, LH levels may be elevated compared to FSH. Normal levels in the follicular phase are typically 2.4-12.6 IU/L." />
        </View>

        <View className="my-auto">
          <LhModule />
        </View>

        <View style={styles.inputContainer}>
          <InputBar
            value={lh}
            onChangeText={setLh}
            placeholder="U/L"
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

export default LhScreen;
