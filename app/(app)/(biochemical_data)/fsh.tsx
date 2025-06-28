import { View, Text, StyleSheet, KeyboardAvoidingView, ScrollView, Platform } from "react-native";
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";
import { InputBar } from "@/components/InputBar";
import InfoBubble from "@/components/InfoBubble";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import FshModule from "@/assets/images/fsh";
import ProgressDots from "@/components/Progress_Dots";

const FshScreen = () => {
  const router = useRouter();
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  // Use string state for input
  const [fsh, setFsh] = useState<string>(
    biochemicalData.fsh !== null && biochemicalData.fsh !== undefined ? biochemicalData.fsh.toString() : ""
  );

  const handleNext = () => {
    const parsedFsh = fsh.trim() === "" ? null : parseFloat(fsh);
    updateBiochemicalData({ fsh: isNaN(parsedFsh as number) ? null : parsedFsh });
    router.push("/(app)/(biochemical_data)/lh_fsh_ratio");
  };

  const handleSkip = () => {
    updateBiochemicalData({ fsh: null });
    router.push("/(app)/(biochemical_data)/lh_fsh_ratio");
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

      <ProgressDots background="black" totalSteps={15} currentStep={4} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>Follicle Stimulating Hormone (FSH)</Text>
          <InfoBubble infoText="FSH is a hormone produced by the anterior pituitary in response to gonadotropin releasing hormone from the hypothalamus" />
        </View>

        <View className="my-auto">
          <FshModule />
        </View>

        <View style={styles.inputContainer}>
          <InputBar
            value={fsh}
            onChangeText={setFsh}
            placeholder="U/L"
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
    width: "100%",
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

export default FshScreen;
