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
import CustomNumberInput from "@/components/CustomNumberInput";

const NonClinicalData: React.FC = () => {
  const { user } = useAuth();
  const {
    nonClinicalData,
    updateNonClinicalData,
    fetchNonClinicalData,
  } = useNonClinicalData();

  const [isLoading, setIsLoading] = useState(true);

  // Form state
  const [formData, setFormData] = useState({
    // Boolean fields
    degreeOfHairGrowth: nonClinicalData.degreeOfHairGrowth || false,
    frequentlyRemovesHair: nonClinicalData.frequentlyRemovesHair || false,
    skinType: nonClinicalData.skinType || false,
    skinDarkening: nonClinicalData.skinDarkening || false,
    irregularPeriod: nonClinicalData.irregularPeriod || false,
    
    // Numeric fields
    degreeOfHairLoss: nonClinicalData.degreeOfHairLoss?.toString() || "",
    persistingAcne: nonClinicalData.persistingAcne?.toString() || "",
    numberOfTampons: nonClinicalData.numberOfTampons?.toString() || "",
    numberOfPadsPerCycle: nonClinicalData.numberOfPadsPerCycle?.toString() || "",
    menstrualCup: nonClinicalData.menstrualCup?.toString() || "",
    BMI: nonClinicalData.BMI?.toString() || "",
    waistHipRatio: nonClinicalData.waistHipRatio ? {
      left: nonClinicalData.waistHipRatio.left?.toString() || "",
      right: nonClinicalData.waistHipRatio.right?.toString() || ""
    } : { left: "", right: "" },
  });

  // Menstrual cup options
  const menstrualCupOptions = ["1 hours", "2 hours", "3 hours", "4 hours"];
  
  // Hair loss degree options
  const hairLossOptions = ["Type 1", "Type 2"];

  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true);
        await fetchNonClinicalData();
        
        setFormData({
          // Boolean fields
          degreeOfHairGrowth: Boolean(nonClinicalData.degreeOfHairGrowth),
          frequentlyRemovesHair: Boolean(nonClinicalData.frequentlyRemovesHair),
          skinType: Boolean(nonClinicalData.skinType),
          skinDarkening: Boolean(nonClinicalData.skinDarkening),
          irregularPeriod: Boolean(nonClinicalData.irregularPeriod),
          
          // Numeric fields
          degreeOfHairLoss: nonClinicalData.degreeOfHairLoss?.toString() || "",
          persistingAcne: nonClinicalData.persistingAcne?.toString() || "",
          numberOfTampons: nonClinicalData.numberOfTampons?.toString() || "",
          numberOfPadsPerCycle: nonClinicalData.numberOfPadsPerCycle?.toString() || "",
          menstrualCup: nonClinicalData.menstrualCup?.toString() || "",
          BMI: nonClinicalData.BMI?.toString() || "",
          waistHipRatio: nonClinicalData.waistHipRatio ? {
            left: nonClinicalData.waistHipRatio.left?.toString() || "",
            right: nonClinicalData.waistHipRatio.right?.toString() || ""
          } : { left: "", right: "" },
        });
      } catch (err) {
        console.error("Failed to fetch non-clinical data:", err);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleRatioChange = (field: string, left: string, right: string) => {
    const leftNum = parseFloat(left);
    const rightNum = parseFloat(right);

    const ratio = (leftNum && rightNum && rightNum !== 0)
      ? (leftNum / rightNum).toFixed(2)
      : "";

    setFormData((prev) => ({
      ...prev,
      [field]: {
        left,
        right,
        ratio,
      },
    }));
  };



  const handleBooleanChange = (field: string, value: boolean) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleDropdownChange = (field: string, displayValue: string) => {
    // Handle menstrual cup hours (convert "X hours" to X)
    if (field === "menstrualCup") {
      const numericValue = parseInt(displayValue.split(" ")[0], 10);
      setFormData((prev) => ({
        ...prev,
        [field]: numericValue.toString(),
      }));
    } 
    // Handle hair loss types (convert "Type X" to X)
    else if (field === "degreeOfHairLoss") {
      const numericValue = parseInt(displayValue.split(" ")[1], 10);
      setFormData((prev) => ({
        ...prev,
        [field]: numericValue.toString(),
      }));
    }
  };

  // Inside the handleSave function in non-clinical-data.tsx
  const handleSave = async () => {
    try {
      setIsLoading(true);
      
      // Calculate the waist-hip ratio
      const leftValue = parseFloat(formData.waistHipRatio.left) || 0;
      const rightValue = parseFloat(formData.waistHipRatio.right) || 0;
      const waistHipRatio = rightValue !== 0 ? 
        {
          left: leftValue,
          right: rightValue,
          ratio: parseFloat((leftValue / rightValue).toFixed(2))
        } : 
        {
          left: leftValue,
          right: rightValue,
          ratio: 0
        };
      
      // Prepare updates object
      const updates = {
        // Boolean fields
        degreeOfHairGrowth: formData.degreeOfHairGrowth,
        frequentlyRemovesHair: formData.frequentlyRemovesHair,
        skinType: formData.skinType,
        skinDarkening: formData.skinDarkening,
        irregularPeriod: formData.irregularPeriod,
        
        // Numeric fields
        degreeOfHairLoss: parseInt(formData.degreeOfHairLoss) || undefined,
        persistingAcne: parseInt(formData.persistingAcne) || undefined,
        numberOfTampons: parseInt(formData.numberOfTampons) || undefined,
        numberOfPadsPerCycle: parseInt(formData.numberOfPadsPerCycle) || undefined,
        menstrualCup: parseInt(formData.menstrualCup) || undefined,
        BMI: parseFloat(formData.BMI) || undefined,
        waistHipRatio: waistHipRatio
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

  // Get display value for menstrual cup dropdown
  const getMenstrualCupDisplay = () => {
    const value = parseInt(formData.menstrualCup);
    if (isNaN(value) || value < 1 || value > 4) return "";
    return `${value} hours`;
  };

  // Get display value for hair loss dropdown
  const getHairLossDisplay = () => {
    const value = parseInt(formData.degreeOfHairLoss);
    if (isNaN(value) || value < 1 || value > 2) return "";
    return `Type ${value}`;
  };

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
            <Text style={styles.headerText}>Non-Clinical Data</Text>
            <View />
          </View>

          <View style={styles.inputsContainer}>
            {/* Boolean toggles */}
            <View style={styles.section}>
              
              <BooleanToggle
                label="Hair Growth"
                value={formData.degreeOfHairGrowth}
                onChange={(value) => handleBooleanChange("degreeOfHairGrowth", value)}
              />
              
              <BooleanToggle
                label="Frequently Remove Hair"
                value={formData.frequentlyRemovesHair}
                onChange={(value) => handleBooleanChange("frequentlyRemovesHair", value)}
              />
              
              <View className="my-5">
                <Text style={styles.inputLabel}>Hair Loss Type</Text>
                <DropdownBar
                  options={hairLossOptions}
                  onValueChange={(value) => handleDropdownChange("degreeOfHairLoss", value)}
                  selectedValue={getHairLossDisplay()}
                />
              </View>

              <UpdateInput
                type="text"
                placeholder="Persistent Acne"
                value={formData.persistingAcne}
                onChangeText={(text) => handleInputChange("persistingAcne", text)}
                
              />

              <BooleanToggle
                label="Dry/Flaky Skin"
                value={formData.skinType}
                onChange={(value) => handleBooleanChange("skinType", value)}
              />
              
                <UpdateInput
                type="text"
                placeholder="Tampons Used"
                value={formData.numberOfTampons}
                onChangeText={(text) => handleInputChange("numberOfTampons", text)}
                
              />
              
              <UpdateInput
                type="text"
                placeholder="Pads Used"
                value={formData.numberOfPadsPerCycle}
                onChangeText={(text) => handleInputChange("numberOfPadsPerCycle", text)}
                
              />

              <View className="my-5">
                <Text style={styles.inputLabel}>Menstrual Cup</Text>
                <DropdownBar
                  options={menstrualCupOptions}
                  onValueChange={(value) => handleDropdownChange("menstrualCup", value)}
                  selectedValue={getMenstrualCupDisplay()}
                />
              </View>

              <BooleanToggle
                label="Skin Darkening"
                value={formData.skinDarkening}
                onChange={(value) => handleBooleanChange("skinDarkening", value)}
              />

              <UpdateInput
                type="text"
                placeholder="BMI"
                value={formData.BMI}
                onChangeText={(text) => handleInputChange("BMI", text)}
                
              />

              <Text style={styles.inputLabel}>Waist-Hip Ratio</Text>
                <CustomNumberInput
                  type="ratio"
                  value={formData.waistHipRatio}
                  width={350}
                  placeholder="inches"
                  onValueChange={(value) => {
                    if (typeof value === "object") {
                      handleRatioChange("waistHipRatio", value.left, value.right);
                    }
                  }}

                />

              <BooleanToggle
                label="Do You Experience Irregular Periods"
                value={formData.irregularPeriod}
                onChange={(value) => handleBooleanChange("irregularPeriod", value)}
              />
              
            </View>
            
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
    color: "#E1699D"
  },
  ratioContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ratioInput: {
    flex: 1,
  },
  ratioSeparator: {
    marginHorizontal: 10,
    fontSize: 18,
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

export default NonClinicalData;