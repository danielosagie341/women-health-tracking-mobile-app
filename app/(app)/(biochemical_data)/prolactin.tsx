import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from "react-native";
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useBiochemicalData } from "@/context/biochemical_context";
import { InputBar } from "@/components/InputBar";
import InfoBubble from "@/components/InfoBubble";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import ProlactinModule from "@/assets/images/prolactin";
import ProgressDots from "@/components/Progress_Dots";

const ProlactinScreen = () => {
  const router = useRouter();
  const { biochemicalData, updateBiochemicalData } = useBiochemicalData();
  const [prolactin, setProlactin] = useState<string>(biochemicalData.prolactin?.toString() || "");
      
        const handleNext = () => {
          updateBiochemicalData({
            dheas: prolactin.trim() === "" ? null : parseFloat(prolactin),
          });
          router.push("/(app)/(biochemical_data)/tsh");
        };

  const handleSkip = () => {
    updateBiochemicalData({ prolactin: null });
    router.push("/(app)/(biochemical_data)/tsh");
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

      <ProgressDots background="black" totalSteps={15} currentStep={14} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>Prolactin</Text>
          <InfoBubble infoText="It is a hormone that's responsible for lactation, breast development, and hundreds of other bodily functions." />
        </View>

        <View className="my-auto ml-12">
          <ProlactinModule />
        </View>

        <View style={styles.inputContainer}>
          <InputBar
            placeholder="mIU/L"
            value={prolactin}
            onChangeText={setProlactin}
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

export default ProlactinScreen;
