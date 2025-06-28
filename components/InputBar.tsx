import React, { useState } from "react";
import { View, TextInput, TouchableOpacity, Text, StyleSheet, Platform } from "react-native";
import CountryPicker, { Country, CountryCode } from "react-native-country-picker-modal";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Calendar, Flag } from "lucide-react-native";

interface InputBarProps {
  type?: "text" | "number" | "tel" | "date" | "weight" | "height" | "bmi";
  placeholder?: string;
  width?: number | string;
  value: string;
  onChangeText: (text: string) => void;
  editable?: boolean;
}

const InputBar: React.FC<InputBarProps> = ({
  type = "text",
  placeholder = "",
  width = "100%",
  value = "",
  onChangeText = () => {},
  editable = true,
}) => {
  const [countryCode, setCountryCode] = useState<CountryCode>("GB");
  const [callingCode, setCallingCode] = useState("+44");
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const handlePhoneInput = (text: string) => {
    let formattedText = text.replace(/[^0-9]/g, "").slice(0, 15);
    onChangeText(formattedText);
  };

  const handleNumberInput = (text: string) => {
    // Allow only numbers and a single decimal point
    let formattedText = text.replace(/[^0-9.]/g, '');
    // Prevent multiple decimals
    const parts = formattedText.split('.');
    if (parts.length > 2) {
      formattedText = parts[0] + '.' + parts.slice(1).join('');
    }
    onChangeText(formattedText);
  };

  const handleCountrySelect = (country: Country) => {
    setCountryCode(country.cca2);
    setCallingCode("+" + country.callingCode[0]);
  };

  const handleDateChange = (event: any, date?: Date) => {
    setShowDatePicker(false);
    if (date) {
      setSelectedDate(date);
      onChangeText(date.toISOString().split("T")[0]);
    }
  };

  return (
    <View style={[styles.inputContainer, { width: "100%" }]}>
      {type === "tel" && (
        <TouchableOpacity onPress={() => setShowCountryPicker(true)} style={styles.countryPicker}>
          <Flag size={18} color="#4CAF50" />
          <Text style={styles.countryCode}>{callingCode}</Text>
        </TouchableOpacity>
      )}

      <TextInput
        style={[styles.input, { textAlign: "right" }]}
        keyboardType={
          type === "number" ||
          type === "weight" ||
          type === "height" ||
          type === "bmi"
            ? "decimal-pad"
            : type === "tel"
            ? "phone-pad"
            : "default"
        }
          placeholder={placeholder}
          placeholderTextColor="#9976A7"
          value={selectedDate ? selectedDate.toDateString() : value}
          onChangeText={
            type === "tel"
              ? handlePhoneInput
              : type === "number" ||
                type === "weight" ||
                type === "height" ||
                type === "bmi"
              ? handleNumberInput
              : onChangeText
          }
          editable={type === "date" ? false : editable}
          inputMode={type === "number" ? "decimal" : undefined}
        />

      {type === "date" && (
        <>
          <TouchableOpacity onPress={() => setShowDatePicker(true)} style={styles.iconRight}>
            <Calendar size={30} color="#9976A7" />
          </TouchableOpacity>
          {showDatePicker && (
            <View style={styles.datePickerWrapper}>
              <DateTimePicker
                value={selectedDate || new Date()}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "calendar"}
                onChange={handleDateChange}
                textColor="#fff"
              />
            </View>
          )}
        </>
      )}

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
    </View>
  );
};

const styles = StyleSheet.create({
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#D9D9D9",
    borderRadius: 30,
    paddingHorizontal: 15,
    backgroundColor: "#D9D9D961",
    height: 70,
    marginVertical: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "black",
    paddingVertical: Platform.OS === "ios" ? 10 : 0,
  },
  countryPicker: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 10,
  },
  countryCode: {
    marginLeft: 5,
    fontSize: 16,
    fontWeight: "600",
    color: "black",
  },
  iconRight: {
    position: "absolute",
    right: 20,
  },
  datePickerWrapper: {
    position: "absolute",
    bottom: 90,
    width: "100%",
    backgroundColor: "#9976A7",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    padding: 10,
    zIndex: 10,
    elevation: 10,
  },
});

export { InputBar };