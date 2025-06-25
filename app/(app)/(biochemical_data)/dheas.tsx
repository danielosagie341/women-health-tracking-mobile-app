import { View, Text, StyleSheet } from "react-native";
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";
import { InputBar } from "@/components/InputBar";
import InfoBubble from "@/components/InfoBubble";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import DheasModule from "@/assets/images/beaker-chemistry-yellow";
import ProgressDots from "@/components/Progress_Dots";

const DheasScreen = () => {
  const router = useRouter();
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [dheas, setDheas] = useState<number | null>(biochemicalData.dheas);

  const handleNext = () => {
    updateBiochemicalData({ dheas });
    router.push("/(app)/(biochemical_data)/androstenedione");
  };

  const handleSkip = () => {
    updateBiochemicalData({ dheas: null });
    router.push("/(app)/(biochemical_data)/androstenedione");
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>Biochemical Data</Text>
        <View style={{ width: 26 }} />
      </View>

      <ProgressDots background="black" totalSteps={21} currentStep={9} />

      <View style={styles.content}>
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>Dehydroepiandrosterone sulfate (DHEAS)</Text>
          <InfoBubble infoText="It is a hormone produced by adrenal glands and it is responsible for the production of other hormones such as testosterone and estrogen" />
        </View>

        <View className="my-auto">
          <DheasModule />
        </View>

        <View style={styles.inputContainer}>
          <InputBar
            placeholder=""
            value={dheas?.toString() || ""}
            onChangeText={(text: string) => setDheas(parseFloat(text) || null)}
            unit="umol/L"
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

export default DheasScreen;
