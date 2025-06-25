import { View, Text, StyleSheet } from "react-native";
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";
import { InputBar } from "@/components/InputBar";
import InfoBubble from "@/components/InfoBubble";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import ChemistryLabBlue from "@/assets/images/chemistry-lab-blue";
import ProgressDots from "@/components/Progress_Dots";

const ProgesteroneScreen = () => {
  const router = useRouter();
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [progesterone, setProgesterone] = useState<number | null>(
    biochemicalData.progesterone
  );

  const handleNext = () => {
    updateBiochemicalData({ progesterone });
    router.push("/(app)/(biochemical_data)/oestradiol");
  };

  const handleSkip = () => {
    updateBiochemicalData({ progesterone: null });
    router.push("/(app)/(biochemical_data)/oestradiol");
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>Biochemical Data</Text>
        <View style={{ width: 26 }} />
      </View>

      <ProgressDots background="black" totalSteps={15} currentStep={7} />

      <View style={styles.content}>
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>Progesterone</Text>
          <InfoBubble infoText="SHGB is a reproductive hormone produced by the liver that plays a vital role in both male and female reproductive health" />
        </View>

        <View className="my-auto">
          <ChemistryLabBlue />
        </View>

        <View style={styles.inputContainer}>
          <InputBar
            value={progesterone?.toString() || ""}
            onChangeText={(text: string) =>
              setProgesterone(parseFloat(text) || null)
            }
            unit="nmol/L"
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

export default ProgesteroneScreen;
