import React, { useState } from "react";
import { 
  View, TextInput, TouchableOpacity, Text, StyleSheet, Platform, Image 
} from "react-native";
import CountryPicker, { Country, CountryCode } from "react-native-country-picker-modal";
import DateTimePicker from "@react-native-community/datetimepicker";
import { ChevronUp, ChevronDown, Calendar } from "lucide-react-native";

interface UpdateInputProps {
  type?: "text" | "number" | "tel" | "date" | "weight" | "height";
  label?: string;
  placeholder?: string;
  value: string | number | undefined;
  onChangeText?: (text: string) => void;
  editable?: boolean;
}

const UpdateInput: React.FC<UpdateInputProps> = ({ 
  type = "text", 
  label,
  placeholder, 
  value, 
  onChangeText = () => {}, 
  editable = true
}) => {
  // Common state for phone and date types
  const [countryCode, setCountryCode] = useState<CountryCode>("GB");
  const [callingCode, setCallingCode] = useState("+44");
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  // State for numeric types (weight/height)
  const [numericValue, setNumericValue] = useState<number>(
    parseInt(typeof value === "number" ? value.toString() : value || "0") || 0
  );

  // Phone Input Formatting
  const handlePhoneInput = (text: string) => {
    if (!editable) return;
    let formattedText = text.replace(/[^0-9]/g, "").slice(0, 15);
    onChangeText(formattedText);
  };

  // Handle Country Selection
  const handleCountrySelect = (country: Country) => {
    if (!editable) return;
    setCountryCode(country.cca2);
    setCallingCode("+" + country.callingCode[0]);
  };

  // Handle Date Change
  const handleDateChange = (event: any, date?: Date) => {
    setShowDatePicker(false);
    if (date && editable) {
      setSelectedDate(date);
      onChangeText(date.toISOString().split("T")[0]);
    }
  };

  // Handle Numeric Change for weight/height (both via arrows and text input)
  const handleNumericChange = (increment: boolean) => {
    if (!editable) return;
    const newValue = increment ? numericValue + 1 : Math.max(numericValue - 1, 0);
    setNumericValue(newValue);
    onChangeText(`${newValue}`);
  };

  // Render Date input as a TouchableOpacity so the whole field is the trigger
  const renderDateInput = () => (
    <TouchableOpacity 
      style={styles.dateInputContainer} 
      onPress={() => editable && setShowDatePicker(true)} 
      activeOpacity={editable ? 0.7 : 1}
    >
      <Text style={value ? styles.inputText : styles.placeholderText}>
        {value || placeholder}
      </Text>
      {showDatePicker && (
        <View style={styles.datePickerWrapper}>
          <DateTimePicker
            value={selectedDate || new Date()}
            mode="date"
            display={Platform.OS === "ios" ? "default" : "calendar"}
            onChange={handleDateChange}
            style={styles.datePicker}
          />
        </View>
      )}
    </TouchableOpacity>
  );

  // Render Numeric input for weight and height: Editable TextInput with unit on left and arrows on right
  const renderNumericInput = () => (
    <View style={styles.numericContainer}>
      <View style={styles.numericValueContainer}>
        <TextInput
          style={[styles.numericInput, !editable && styles.disabledText]}
          keyboardType="numeric"
          value={numericValue.toString()}
          onChangeText={(text) => {
            const parsed = parseInt(text) || 0;
            setNumericValue(parsed);
            onChangeText(`${parsed}`);
          }}
          editable={editable}
        />
      </View>
      <View style={styles.numericArrows}>
        <TouchableOpacity onPress={() => handleNumericChange(false)} disabled={!editable}>
            <Text style={styles.unitText}>{type === "weight" ? "kg" : "cm"}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View>
      <View style={[styles.inputContainer, !editable && styles.disabledInput]}>
      {/* Small Red Label */}
        <Text style={styles.label}>{label || placeholder}</Text>
              
              <View className="flex flex-row items-center">
                  {type === "tel" && (
          <>
            {/* Country flag on the left */}
            <TouchableOpacity 
              onPress={() => editable && setShowCountryPicker(true)} 
              style={styles.countryFlagContainer}
              disabled={!editable}
            >
             {type === "tel" && (
          <CountryPicker
            visible={showCountryPicker}
            withFilter
            withFlag
            withCallingCode
            withAlphaFilter
            onSelect={handleCountrySelect}
            onClose={() => setShowCountryPicker(false)}
            countryCode={countryCode}
          />
        )}
            </TouchableOpacity>
            {/* Divider */}
            <View style={styles.divider} />
          </>
        )}

        {type === "date" 
          ? renderDateInput() 
          : type === "weight" || type === "height"
          ? renderNumericInput()
          : (
            <TextInput
              style={[
                styles.input, 
                !editable && styles.disabledText
              ]}
              keyboardType={type === "number" ? "numeric" : type === "tel" ? "phone-pad" : "default"}
              placeholder={placeholder}
              placeholderTextColor="#9976A7"
              value={typeof value === "number" ? value.toString() : value}
              onChangeText={type === "tel" ? handlePhoneInput : onChangeText}
              editable={editable}
            />
          )
        }

        
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  label: {
    fontSize: 14,
    color: "#E1699D",
    marginTop: 5,
    fontWeight: "500",
  },
  inputContainer: {
    flexDirection: "column",
    alignItems: "flex-start",
    borderWidth: 1,
    borderColor: "#D9D9D9",
    borderRadius: 10,
    paddingHorizontal: 15,
    backgroundColor: "#F7F2FA",
    height: 60,
    marginVertical: 20,
      
    
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "black",
    paddingVertical: 10,
  },
  inputText: {
    fontSize: 16,
    color: "black",
  },
  placeholderText: {
    fontSize: 16,
    color: "#9976A7",
  },
  disabledText: {
    color: "#A9A9A9",
  },
  countryFlagContainer: {
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  countryFlag: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  divider: {
    width: 2,
    height: "60%",
    backgroundColor: "#D9D9D9",
    marginRight: 5,
  },
  numericContainer: {
    flex: 1,
    flexDirection: "row",
      alignItems: "center",
      
  },
  numericValueContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingTop: Platform.OS === "ios" ? 10 : 0,
  },
  numericInput: {
    fontSize: 16,
      color: "black",
    flex: 1, 
  },
  unitText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#9976A7",
    marginLeft: 5,
  },
  numericArrows: {
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 10,
  },
  dateInputContainer: {
    flex: 1,
    justifyContent: "center",
    paddingVertical: 10,
  },
  datePickerWrapper: {
    position: "absolute",
    top: -250, // Positioned below the input; adjust as needed
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: "#fff",
    borderRadius: 10,
    elevation: 5, // for Android shadow
    shadowColor: "#000", // for iOS shadow
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  datePicker: {
      padding: 3,
      zIndex: 101,
      backgroundColor: "#9976A7",
  },
  iconRight: {
    position: "absolute",
    right: 15,
  },
  disabledInput: {
    backgroundColor: "#EDEDED",
  },
});

export default UpdateInput;
