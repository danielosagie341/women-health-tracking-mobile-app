import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import User_PhoneNumber from "@/assets/images/user_PhoneNumber";
import { useState, useEffect } from "react";
import Button from "@/components/Button";
import { usePathname, useRouter } from "expo-router";
import { InputBar } from "@/components/InputBar";
import { useUserProfile } from "@/context/profile_context";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/auth_context";

const PhoneNumber = () => {
    const { userProfile } = useUserProfile();
    const { updateUserProfileOnServer, fetchUserProfile } = useAuth();
    const [phoneNumber, setPhoneNumber] = useState(userProfile?.phoneNumber || "");

    const pathname = usePathname();
    const router = useRouter();

    // Fetch user profile data on mount if not already loaded
    useEffect(() => {
        const loadProfile = async () => {
            if (!userProfile) {
                const profile = await fetchUserProfile();
                if (profile) {
                    setPhoneNumber(profile.phoneNumber || "");
                }
            }
        };
        loadProfile();
    }, [userProfile]);

    const handleNext = async () => {
        // Patch the phone number to the server (updateUserProfileOnServer)
        const updated = await updateUserProfileOnServer({ phoneNumber });

        if (updated) {
            // Navigate to the next screen
            router.push("/(app)/(profile_setup)/birthday");
        }
    };

    return (
        <SafeAreaView className="flex-1">
            <KeyboardAvoidingView 
                behavior={Platform.OS === "ios" ? "padding" : undefined} 
                style={{ flex: 1 }}
            >
                <ScrollView 
                    contentContainerStyle={{ flexGrow: 1 }} 
                    keyboardShouldPersistTaps="handled"
                >
                    <View className="w-full h-full bg-white py-6 px-6">
                        {/* Header Section */}
                        <View className="flex-row justify-between w-7/12">
                            <BackButton />
                            <Text className="font-interRegular text-pink-500 text-xl">Sign Up</Text>
                        </View>

                        {/* Progress Dots */}
                        <View className="items-center my-5">
                            <Progress_Dots width={30} totalSteps={7} currentStep={0} />
                        </View>

                        {/* Title */}
                        <View className="mb-12">
                            <Text className="font-itimRegular text-2xl text-secondary text-center">
                                What's your phone number?
                            </Text>
                        </View>

                        {/* Image */}
                        <View className="items-center right-12 mb-16">
                            <User_PhoneNumber />
                        </View>

                        {/* Phone Number Input */}
                        <InputBar 
                            value={phoneNumber} 
                            onChangeText={(text) => setPhoneNumber(text)} 
                            placeholder="Phone number" 
                            type="tel" 
                        />

                        {/* Next Button */}
                        <View className="justify-center mt-16 items-center">
                            <View className="w-1/2">
                                <Button 
                                    title="Next" 
                                    type="primary" 
                                    onPress={handleNext} 
                                />
                            </View>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

export default PhoneNumber;
