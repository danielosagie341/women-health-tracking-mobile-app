import React from "react";
import { View, StyleSheet } from "react-native";
import { Picker } from "@react-native-picker/picker";

interface DropdownBarProps {
    width?: number;
    options: string[];
    placeholder?: string;
    selectedValue: string;
    onValueChange: (value: string) => void;
}

const DropdownBar: React.FC<DropdownBarProps> = ({
    width,
    options,
    placeholder,
    selectedValue,
    onValueChange,
}) => {
    return (
        <View style={[styles.container, {width: width || '100%'}]}>
            <Picker
                selectedValue={selectedValue}
                onValueChange={onValueChange}
                style={styles.picker}
                dropdownIconColor="#9976A7"
            >
                {/* Placeholder option */}
                {placeholder && <Picker.Item label={placeholder} value="" color="gray" />}

                {/* Dropdown options */}
                {options.map((option, index) => (
                    <Picker.Item key={index} label={option} value={option} color="#9976A7" />
                ))}
            </Picker>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        borderWidth: 1,
        borderColor: "#C4C4C4",  // Light gray border
        borderRadius: 25,  // Rounded corners
        backgroundColor: "#D9D9D9",  // Light background
        paddingHorizontal: 16,
        justifyContent: "center",
        height: 50,  // Adjusted height to match design
        shadowColor: "#9976A7",
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,  // Shadow for Android
    },
    picker: {
        fontSize: 16,
        color: "#9976A7",
    },
});

export { DropdownBar };
