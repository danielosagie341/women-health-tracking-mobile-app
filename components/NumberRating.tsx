import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

interface NumberRatingProps {
  onSelect: (value: number) => void;
  initialValue?: number;
}

const NumberRating: React.FC<NumberRatingProps> = ({ onSelect, initialValue = 0 }) => {
  const [selected, setSelected] = useState(initialValue);

  const handleSelect = (value: number) => {
    setSelected(value);
    onSelect(value);
  };

  return (
    <View style={styles.container}>
      {[1, 2, 3, 4, 5].map((num) => (
        <TouchableOpacity
          key={num}
          style={[
            styles.circle,
            selected === num ? styles.selected : styles.unselected,
          ]}
          onPress={() => handleSelect(num)}
        >
          <Text style={selected === num ? styles.selectedText : styles.unselectedText}>
            {num}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 20,
  },
  circle: {
    width: 60,
    height: 60,
    borderRadius: '100%',
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 5,
  },
  selected: {
    backgroundColor: "#9976A7", // Highlight color
  },
  unselected: {
    backgroundColor: "#9976A7", // Faded color
    opacity: 0.4,
  },
  selectedText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 20
  },
  unselectedText: {
    color: "#fff",
  },
});

export default NumberRating;
