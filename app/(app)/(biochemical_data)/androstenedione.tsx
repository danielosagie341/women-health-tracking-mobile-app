import { View, Text, StyleSheet, KeyboardAvoidingView, ScrollView, Platform } from "react-native";
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";
import { InputBar } from "@/components/InputBar";
import InfoBubble from "@/components/InfoBubble";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import AndrostenedioneModule from "@/assets/images/beaker-chemistry-red";
import ProgressDots from "@/components/Progress_Dots";

const AndrostenedioneScreen = () => {
  const router = useRouter();
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [androstenedione, setAndrostenedione] = useState<string>(
    biochemicalData.androstenedione?.toString() || ""
  );

  const handleNext = () => {
    updateBiochemicalData({
      androstenedione: androstenedione.trim() === "" ? null : parseFloat(androstenedione),
    });
    router.push("/(app)/(biochemical_data)/anti_mullerian_hormone");
  };

  const handleSkip = () => {
    updateBiochemicalData({ androstenedione: null });
    router.push("/(app)/(biochemical_data)/anti_mullerian_hormone");
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={styles.header}>
          <BackButton />
          <Text style={styles.headerTitle}>Biochemical Data</Text>
          <View style={{ width: 26 }} />
        </View>

        <ProgressDots background="black" totalSteps={15} currentStep={10} />

        <View style={styles.content}>
          <View style={styles.questionContainer}>
            <Text style={styles.questionText}>Androstenedione</Text>
            <InfoBubble infoText="It is a steroidal hormone produced in male and female gonads and it’s key role is the production of estrogen and testosterone" />
          </View>

          <View className="my-auto">
            <AndrostenedioneModule />
          </View>

          <View style={styles.inputContainer}>
            <InputBar
              value={androstenedione}
              onChangeText={setAndrostenedione}
              placeholder="nmol/L"
              type="number"
            />
          </View>
        </View>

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
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  scrollContainer: {
    flexGrow: 1,
    padding: 20,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#E1699D",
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

export default AndrostenedioneScreen;
