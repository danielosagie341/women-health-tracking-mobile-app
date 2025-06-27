import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";
import { InputBar } from "@/components/InputBar";
import InfoBubble from "@/components/InfoBubble";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import TriglyceridesModule from "@/assets/images/chemistry-lab-red";
import ProgressDots from "@/components/Progress_Dots";

const TriglyceridesScreen = () => {
  const router = useRouter();
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [triglycerides, setTriglycerides] = useState<number | null>(
    biochemicalData.triglycerides
  );

  const handleNext = () => {
    updateBiochemicalData({ triglycerides });
    router.push("/(app)/(biochemical_data)/hdl_cholesterol");
  };

  const handleSkip = () => {
    updateBiochemicalData({ triglycerides: null });
    router.push("/(app)/(biochemical_data)/hdl_cholesterol");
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

        <ProgressDots background="black" totalSteps={15} currentStep={11} />

        <View style={styles.content}>
          <View style={styles.questionContainer}>
            <Text style={styles.questionText}>Triglycerides</Text>
            <InfoBubble infoText="Triglycerides are a type of fat found in your blood. High levels can increase the risk of heart disease." />
          </View>

          <View className="my-auto">
            <TriglyceridesModule />
          </View>

          <View style={styles.inputContainer}>
            <InputBar
              placeholder=""
              value={triglycerides?.toString() || ""}
              onChangeText={(text: string) =>
                setTriglycerides(parseFloat(text) || null)
              }
              unit="mg/dL"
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
    justifyContent: "space-between",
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
  content: {
    flex: 1,
    justifyContent: "space-around",
  },
  questionContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  questionText: {
    fontSize: 24,
    fontWeight: "bold",
  },
  inputContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
  },
});

export default TriglyceridesScreen;
