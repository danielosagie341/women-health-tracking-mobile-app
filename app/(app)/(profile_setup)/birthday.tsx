import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, Text, View } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import Button from "@/components/Button";
import { router } from "expo-router";
import { InputBar } from "@/components/InputBar";
import { useUserProfile } from "@/context/profile_context";
import { useAuth } from "@/context/auth_context";
import User_Birthday from "@/assets/images/user_Birthday";

// Utility function to format date to 'yyyy-mm-dd'
const formatDate = (dateString: string) => {
    try {
        return new Date(dateString).toISOString().split("T")[0]; // yyyy-mm-dd
    } catch {
        return "";
    }
};

const Birthday = () => {
    const { userProfile } = useUserProfile();
    const { fetchUserProfile, updateUserProfileOnServer } = useAuth();
    const [DOB, setDOB] = useState(userProfile?.DOB || "");

    // Load user profile on mount if not already present
    useEffect(() => {
        const loadProfile = async () => {
            if (!userProfile) {
                const profile = await fetchUserProfile();
                if (profile) {
                    setDOB(profile.DOB || "");
                }
            }
        };
        loadProfile();
    }, [userProfile]);

    const handleNext = async () => {
        // Format DOB before sending it to the server
        const formattedDOB = formatDate(DOB);

        const updated = await updateUserProfileOnServer({ DOB: formattedDOB });

        if (updated) {
            router.push("/(app)/(profile_setup)/user_weight");
        }
    };

    return (
        <SafeAreaView className="flex-1 bg-white">
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                style={{ flex: 1 }}
            >
                <ScrollView
                    contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 15 }}
                    keyboardShouldPersistTaps="handled"
                >
                    <View className="w-full h-full bg-white pt-6 py-5">
                        <View className="flex-row justify-between w-7/12">
                            <BackButton />
                            <Text className="font-interRegular text-pink-500 text-xl">Sign Up</Text>
                        </View>

                        <View className="items-center my-12">
                            <Progress_Dots width={30} totalSteps={7} currentStep={1} />
                        </View>

                        <View className="mb-20">
                            <Text className="font-itimRegular text-2xl text-secondary text-center">
                                When is your birthday?
                            </Text>
                        </View>

                        <View className="w-full flex flex-row justify-center items-center mb-20">
                            <User_Birthday />
                        </View>

                        <InputBar
                            value={DOB}
                            onChangeText={setDOB}
                            placeholder="Date of Birth"
                            type="date"
                        />

                        <View className="w-full mt-16 flex-row justify-between">
                            <View className="w-[40%]">
                                <Button title="Back" onPress={() => router.back()} type="secondary" />
                            </View>
                            <View className="w-[40%]">
                                <Button title="Next" type="primary" onPress={handleNext} />
                            </View>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

export default Birthday;
