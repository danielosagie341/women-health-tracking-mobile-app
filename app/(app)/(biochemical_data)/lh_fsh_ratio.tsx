import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import React, { useState, useEffect } from "react";
import { useRouter } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";
import { InputBar } from "@/components/InputBar";
import InfoBubble from "@/components/InfoBubble";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import LhFsh from "@/assets/images/lh_fsh";
import ProgressDots from "@/components/Progress_Dots";

const LhFshRatioScreen = () => {
  const router = useRouter();
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [lhFshRatio, setLhFshRatio] = useState<string>(
    biochemicalData.lhFshRatio !== null && biochemicalData.lh !== undefined ? biochemicalData.lhFshRatio.toString() : ""
  );

        const handleNext = () => {
    updateBiochemicalData({
    lhFshRatio:
      lhFshRatio.trim() === "" ? null : parseFloat(lhFshRatio),
  });
    router.push("/(app)/(biochemical_data)/progesterone");
  };
  
  useEffect(() => {
    const { lh, fsh } = biochemicalData;
    if (lh && fsh) {
      const calculatedLhFshRatio = lh / fsh;
      setLhFshRatio(calculatedLhFshRatio.toFixed(2));
    }
  }, [biochemicalData.lh, biochemicalData.fsh]);


  const handleSkip = () => {
    updateBiochemicalData({ lhFshRatio: null });
    router.push("/(app)/(biochemical_data)/progesterone");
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

      <ProgressDots background="black" totalSteps={15} currentStep={6} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>Luteinizing Hormone (LH) : Follicle Stimulating Hormone (FSH)</Text>
          <InfoBubble infoText="LH : FSH is the ratio between Luteinizing Hormone and Follicle Stimulating Hormone" />
        </View>

        <View className="my-auto">
          <LhFsh />
        </View>

        <View style={styles.inputContainer}>
          <InputBar
            value={lhFshRatio}
            onChangeText={ setLhFshRatio}
            type="number"
            editable={!biochemicalData.lh || !biochemicalData.fsh}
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

export default LhFshRatioScreen;
