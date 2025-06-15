import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  SafeAreaView,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
} from "react-native";
import BackButton from "@/components/BackButton";
import Button from "@/components/Button";
import UpdateInput from "@/components/UpdateInput";
import BooleanToggle from "@/components/BooleanToggle";
import { useAuth } from "@/context/auth_context";
import { router } from "expo-router";
import { useNonClinicalData } from "@/context/non_clinical_context";
import { DropdownBar } from "@/components/DropDownBar";

const LifeStyle: React.FC = () => {
  const { user } = useAuth();
  const {
    nonClinicalData,
    updateNonClinicalData,
    fetchNonClinicalData,
  } = useNonClinicalData();

  const [isLoading, setIsLoading] = useState(true);

  // Form state
  const [formData, setFormData] = useState({
    weightGain: nonClinicalData.weightGain || false,
    exerciseRegularly: nonClinicalData.exerciseRegularly || false,
    fastFood: nonClinicalData.fastFood || false,
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true);
        await fetchNonClinicalData();
        
        setFormData({
          // Boolean fields
          weightGain: Boolean(nonClinicalData.weightGain),
          exerciseRegularly: Boolean(nonClinicalData.exerciseRegularly),
          fastFood: Boolean(nonClinicalData.fastFood),
        });
      } catch (err) {
        console.error("Failed to fetch non-clinical data:", err);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  const handleBooleanChange = (field: string, value: boolean) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };


  const handleSave = async () => {
    try {
      setIsLoading(true);
      
      // Prepare updates object
      const updates = {
        weightGain: formData.weightGain,
        exerciseRegularly: formData.exerciseRegularly,
        fastFood: formData.fastFood,
      };
      
      await updateNonClinicalData(updates);
      router.push("/(app)/(me)/profile-page");
    } catch (err) {
      console.error("Failed to update non-clinical data:", err);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#ff69b4" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <BackButton />
            <Text style={styles.headerText}>Life Style Data</Text>
            <View />
          </View>

          <View style={styles.inputsContainer}>
             
            <BooleanToggle
            label="Eat Fast Food"
            value={formData.fastFood}
            onChange={(value) => handleBooleanChange("fastFood", value)}
            />
            
            <BooleanToggle
            label="Exercise Regularly"
            value={formData.exerciseRegularly}
            onChange={(value) => handleBooleanChange("exerciseRegularly", value)}
            />

            <BooleanToggle
            label="Weight Gain"
            value={formData.weightGain}
            onChange={(value) => handleBooleanChange("weightGain", value)}
            />
            
          </View>

          <View style={styles.buttonContainer}>
            <Button title="Save Changes" type="primary" onPress={handleSave} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: "white",
    flexGrow: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  headerText: {
    fontWeight: "600",
    fontSize: 24,
    color: "pink"
  },
  inputsContainer: {
    marginTop: 10,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 10,
    color: "#6000A0",
  },
  inputLabel: {
    fontSize: 16,
    marginBottom: 30,
  },
  buttonContainer: {
    marginTop: 20,
    marginBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "white",
  },
});

export default LifeStyle;