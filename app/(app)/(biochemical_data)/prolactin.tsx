import { View, Text, StyleSheet } from "react-native";
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";
import { InputBar } from "@/components/InputBar";
import InfoBubble from "@/components/InfoBubble";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import ProlactinModule from "@/assets/images/science";
import ProgressDots from "@/components/Progress_Dots";

const ProlactinScreen = () => {
  const router = useRouter();
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [prolactin, setProlactin] = useState<number | null>(
    biochemicalData.prolactin
  );

  const handleNext = () => {
    updateBiochemicalData({ prolactin });
    router.push("/(app)/(biochemical_data)/tsh");
  };

  const handleSkip = () => {
    updateBiochemicalData({ prolactin: null });
    router.push("/(app)/(biochemical_data)/tsh");
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>Biochemical Data</Text>
        <View style={{ width: 26 }} />
      </View>

      <ProgressDots background="black" totalSteps={14} currentStep={13} />

      <View style={styles.content}>
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>Prolactin</Text>
          <InfoBubble infoText="Prolactin is made in a small gland at the back of the brain" />
        </View>

        <View className="my-auto">
          <ProlactinModule />
        </View>

        <View style={styles.inputContainer}>
          <InputBar
            placeholder=""
            value={prolactin?.toString() || ""}
            onChangeText={(text: string) =>
              setProlactin(parseFloat(text) || null)
            }
            unit="mU/L"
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
    </View>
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

export default ProlactinScreen;
