import React, { useEffect, useState } from "react";
import {
  View,
  TextInput,
  FlatList,
  TouchableOpacity,
  Text,
  StyleSheet,
  Alert,
  ScrollView,
} from "react-native";

interface AddressInputProps {
  br?: number;
  placeholder: string;
  value: string | undefined;
  onChangeText: (text: string) => void;
}

const AddressInput: React.FC<AddressInputProps> = ({ br, placeholder, value, onChangeText }) => {
  const [query, setQuery] = useState(value);
  const [suggestions, setSuggestions] = useState<{ display_name: string }[]>([]);
  const [isSuggestionSelected, setIsSuggestionSelected] = useState(false);

  useEffect(() => {
    setQuery(value);
  }, [value]);


  const fetchLocations = async (text: string) => {
    setQuery(text);
    onChangeText(text); // Update parent state
    setIsSuggestionSelected(false); // Reset selection flag

    if (text.length < 3) return; // Prevent unnecessary API calls

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${text}`
      );
      const data = await response.json();
      setSuggestions(data);
    } catch (error) {
      console.error("Error fetching location data:", error);
    }
  };

  const handleSelection = (selectedAddress: string) => {
    setQuery(selectedAddress);
    onChangeText(selectedAddress); // Update parent state
    setSuggestions([]); // Hide suggestions after selection
    setIsSuggestionSelected(true); // Mark that a suggestion was selected
  };

  const handleBlur = () => {
    if (!isSuggestionSelected && suggestions.length > 0) {
      Alert.alert("Select an Address", "Please choose an address from the suggestions.");
    }
  };

  return (
    <View style={styles.container}>
      <TextInput
        style={[styles.input, {borderRadius: br ? br : 30}]}
        placeholder={placeholder}
        value={query}
        onChangeText={fetchLocations}
      />
       {suggestions.length > 0 && (
              <ScrollView
                style={styles.suggestionsContainer}
                keyboardShouldPersistTaps="handled"
              >
                {suggestions.map((item, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.suggestionItem}
                    onPress={() => handleSelection(item.display_name)}
                  >
                    <Text>{item.display_name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    marginVertical: 10,
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: "#9976A7",
    opacity: 0.6,
    paddingHorizontal: 15,
    fontSize: 16,
    backgroundColor: "#D9D9D961",
  },
  suggestionsContainer: {
    maxHeight: 150,
    backgroundColor: "#fff",
    borderRadius: 10,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  suggestionItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#ddd",
  },
});

export default AddressInput;
