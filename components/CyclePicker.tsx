import React, { useState, useRef, useEffect } from "react";
import { 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity,
  StyleSheet, 
  Dimensions 
} from "react-native";

const ITEM_HEIGHT = 50;
const VISIBLE_ITEMS = 9;
const SCREEN_WIDTH = Dimensions.get("window").width;

interface CyclePickerProps {
  options: string[];
  bg?: string;
  initialValue?: string;
  onValueChange: (value: string) => void;
}

const CyclePicker: React.FC<CyclePickerProps> = ({ options, initialValue, onValueChange, bg }) => {
  const initialIndex = initialValue ? options.indexOf(initialValue) : Math.floor(options.length / 2);
  const [selectedIndex, setSelectedIndex] = useState(initialIndex >= 0 ? initialIndex : 0);
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    // Ensure the selected item is in view on mount
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({ y: selectedIndex * ITEM_HEIGHT, animated: false });
    }, 500);
  }, []);

  const handleItemPress = (index: number) => {
    setSelectedIndex(index);
    onValueChange(options[index]);

    // Smoothly scroll to the selected item
    scrollViewRef.current?.scrollTo({ y: index * ITEM_HEIGHT, animated: true });
  };

  return (
    <View style={styles.container}>

      <ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingVertical: ITEM_HEIGHT * 4, minWidth: '100%' }}
        nestedScrollEnabled={true}
      >
        {options.map((item, index) => (
          <TouchableOpacity 
            key={index} 
            style={[
              styles.item, 
              index === selectedIndex && { backgroundColor: bg ? bg : "red" }
            ]}
            onPress={() => handleItemPress(index)}
          >
            <Text style={[styles.itemText, index === selectedIndex && styles.selectedText]}>
              {item}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: ITEM_HEIGHT * VISIBLE_ITEMS,
    alignItems: "center",
    position: "relative",
  },
  selectionBox: {
    position: "absolute",
    top: ITEM_HEIGHT * (VISIBLE_ITEMS / 2 - 0.5),
    height: ITEM_HEIGHT,
    width: "100%",
    borderWidth: 2,
    borderRadius: 10,
    zIndex: 1,
  },
  item: {
    height: ITEM_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  itemText: {
    fontSize: 20,
    color: "black",
  },
  selectedText: {
    color: "white",
    fontWeight: "bold",
  },
});

export default CyclePicker;
