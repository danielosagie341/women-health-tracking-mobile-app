import React, {useState} from "react";
import {Pressable, Text, TextInput, View} from "react-native";
import {Eye, EyeOff} from "lucide-react-native";

interface TextFieldProps {
    placeholder: string;
    secureTextEntry?: boolean;
    emailEntry?: boolean;
    phoneNumberEntry?: boolean;
    value: string;
    onChangeText: (text: string) => void;
    error?: string;
}

const TextField: React.FC<TextFieldProps> = ({
                                                 placeholder,
                                                 secureTextEntry = false,
                                                 emailEntry = false,
                                                 phoneNumberEntry = false,
                                                 value,
                                                 onChangeText,
                                                 error,
                                             }) => {
    const [isPasswordVisible, setIsPasswordVisible] = useState(!secureTextEntry);
    const [isFocused, setIsFocused] = useState(false);

    const handleFocus = () => setIsFocused(true);
    const handleBlur = () => setIsFocused(false);

    const handleChangeText = (text: string) => {
        let formattedText = text;
        if (emailEntry) {
            formattedText = text.replace(/\s/g, "").toLowerCase();
        } else if (phoneNumberEntry) {
            formattedText = text.replace(/[^0-9]/g, "").slice(0, 11);
        }
        onChangeText(formattedText);
    };

    return (
        <View className="w-full my-2">
            <View
                className={`border ${error ? "border-red-500" : "border-primary"} 
                rounded-xl flex-row items-center px-4 py-4 bg-white`}
            >
                <TextInput
                    className="text-black font-normal flex-1 items-center"
                    placeholder={value ? "" : placeholder} // Hide placeholder when typing
                    placeholderTextColor="gray"
                    secureTextEntry={!isPasswordVisible}
                    keyboardType={emailEntry ? "email-address" : phoneNumberEntry ? "numeric" : "default"}
                    autoCapitalize="none"
                    value={value}
                    onChangeText={handleChangeText}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    style={{
                        lineHeight: 22,
                        textAlignVertical: "center",
                        fontSize: 16,
                    }}
                />
                {secureTextEntry && (
                    <Pressable onPress={() => setIsPasswordVisible(!isPasswordVisible)}>
                        {isPasswordVisible ? (
                            <Eye className="text-gray-600" size={20}/>
                        ) : (
                            <EyeOff className="text-gray-600" size={20}/>
                        )}
                    </Pressable>
                )}
            </View>
            {error && <Text className="text-red-500 text-sm mt-1">{error}</Text>}
        </View>
    );
};

export default TextField;