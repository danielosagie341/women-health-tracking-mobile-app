import React, { useState, useEffect } from "react";
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, Text, View } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import Button from "@/components/Button";
import { router } from "expo-router";
import { InputBar } from "@/components/InputBar";
import { useUserProfile } from "@/context/profile_context";
import { useAuth } from "@/context/auth_context";
import User_Height from "@/assets/images/user_Height";

const User_Weight = () => {
    const { userProfile } = useUserProfile();
    const { fetchUserProfile, updateUserProfileOnServer } = useAuth();
    const [weight, setWeight] = useState(userProfile?.weight?.toString() || "");

    // Load user profile on mount if not already present
    useEffect(() => {
    if (userProfile?.weight) {
        setWeight(userProfile.weight.toString());
    } else {
        const loadProfile = async () => {
            const profile = await fetchUserProfile();
            if (profile?.weight) {
                setWeight(profile.weight.toString());
            }
        };
        loadProfile();
    }
}, [userProfile]);

    const handleNext = async () => {
        // Convert weight to a number before sending to the server
        const numericWeight = parseFloat(weight);
        if (!isNaN(numericWeight)) {
            const updated = await updateUserProfileOnServer({ weight: numericWeight });

            if (updated) {
                router.push("/(app)/(profile_setup)/user_height");
            }
        } else {
            // Handle invalid input here if necessary (e.g., alert the user)
            console.error("Invalid weight value");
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
                            <Progress_Dots width={30} totalSteps={7} currentStep={2} />
                        </View>

                        <View className="mb-20">
                            <Text className="font-itimRegular text-2xl text-secondary text-center">
                                How much do you weigh?
                            </Text>
                        </View>

                        <View className="w-full flex flex-row justify-center items-center mb-20">
                            <User_Height />
                        </View>

                        <InputBar
                            value={weight}
                            onChangeText={setWeight}
                            placeholder="Weight"
                            type="weight"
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

export default User_Weight;
