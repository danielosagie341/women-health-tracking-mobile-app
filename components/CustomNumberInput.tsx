import React from "react";
import { View, TextInput, StyleSheet, Text } from "react-native";

interface RatioValue {
  left: string;
  right: string;
}

interface CustomNumberInputProps {
  type: "number" | "ratio";
  width?: number;
  height?: number;
  borderColor?: string;
  bgColor?: string;
  placeholder?: string;
  textColor?: string;
  value: number | RatioValue; // Accepts either a single number or a ratio
  onValueChange: (value: string | RatioValue) => void; // Callback function
}

const CustomNumberInput: React.FC<CustomNumberInputProps> = ({
  type,
  width = 200,
  height = 50,
  borderColor = "#D9D9D961",
  bgColor = "#F5F5F5",
  textColor = "gray",
  value,
  placeholder,
  onValueChange,
}) => {
  // For number type, always convert number to string.
  const numberValue = typeof value === "number" ? value.toString() : "";

  // For ratio, ensure we always have an object.
  const ratioValue: RatioValue = typeof value === "object" ? value : { left: "", right: "" };

  const handleNumberChange = (text: string) => {
    onValueChange(text);
  };

  const handleRatioChange = (side: "left" | "right", text: string) => {
    const newValue = { ...ratioValue, [side]: text };
    onValueChange(newValue);
  };

  return (
    <View
      style={[
        styles.container,
        { width, height, borderColor, backgroundColor: bgColor },
      ]}
    >
      {type === "number" ? (
        // Single input with right-aligned placeholder
        <TextInput
          style={[styles.input, { color: textColor }]}
          keyboardType="numeric"
          placeholder="nmol/L"
          placeholderTextColor="gray"
          textAlign="right"
          value={numberValue}
          onChangeText={handleNumberChange}
        />
      ) : (
        // Two inputs separated by ":"
        <View style={styles.ratioContainer}>
          <TextInput
            style={[styles.ratioInput, { color: textColor }]}
            keyboardType="numeric"
            placeholder={placeholder ? placeholder : "FAI"}
            placeholderTextColor="gray"
            textAlign="center"
            value={ratioValue.left}
            onChangeText={(text) => handleRatioChange("left", text)}
          />
          <Text style={[styles.separator, { color: textColor }]}>:</Text>
          <TextInput
            style={[styles.ratioInput, { color: textColor }]}
            keyboardType="numeric"
            placeholder={placeholder ? placeholder : "FAI"}
            placeholderTextColor="gray"
            textAlign="center"
            value={ratioValue.right}
            onChangeText={(text) => handleRatioChange("right", text)}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 2,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 15,
  },
  input: {
    width: "100%",
    fontSize: 16,
  },
  ratioContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "80%",
  },
  ratioInput: {
    flex: 1,
    textAlign: "center",
    fontSize: 16,
  },
  separator: {
    fontSize: 18,
    fontWeight: "bold",
    marginHorizontal: 5,
  },
});

export default CustomNumberInput;
