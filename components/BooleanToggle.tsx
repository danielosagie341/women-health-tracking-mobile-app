import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

interface BooleanToggleProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

const BooleanToggle: React.FC<BooleanToggleProps> = ({ label, value, onChange }) => {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[styles.option, value && styles.selectedOption]}
          onPress={() => onChange(true)}
        >
          <Text style={[styles.optionText, value && styles.selectedText]}>Yes</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.option, !value && styles.selectedOption]}
          onPress={() => onChange(false)}
        >
          <Text style={[styles.optionText, !value && styles.selectedText]}>No</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
  },
  label: {
    fontSize: 14,
    marginBottom: 8,
    fontWeight: "500",
    color: "#E1699D",
  },
  toggleContainer: {
    flexDirection: "row",
    borderRadius: 8,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#ddd",
  },
  option: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f5f5",
  },
  selectedOption: {
    backgroundColor: "#C995F9",
  },
  optionText: {
    fontSize: 16,
    color: "#555",
  },
  selectedText: {
    color: "white",
    fontWeight: "600",
  },
});

export default BooleanToggle;