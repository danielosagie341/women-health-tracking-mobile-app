import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, Text, View } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import Button from "@/components/Button";
import { router } from "expo-router";
import User_Tall from "@/assets/images/user_Tall";
import { DropdownBar } from "@/components/DropDownBar";
import { useUserProfile } from "@/context/profile_context";
import { useAuth } from "@/context/auth_context";

export default function User_Ethnicity() {
  const { userProfile } = useUserProfile();
  const { fetchUserProfile, updateUserProfileOnServer } = useAuth();

  const [ethnicity, setEthnicity] = useState(userProfile?.ethnicity || "");

  // Load user profile on mount if not already present
  useEffect(() => {
    const loadProfile = async () => {
      if (!userProfile) {
        const profile = await fetchUserProfile();
        if (profile) {
          setEthnicity(profile.ethnicity || "");
        }
      }
    };
    loadProfile();
  }, [userProfile]);

  const handleNext = async () => {
    const updated = await updateUserProfileOnServer({ ethnicity });

    if (updated) {
      router.push("/(app)/(profile_setup)/user_location");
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
              <Progress_Dots width={30} totalSteps={7} currentStep={4} />
            </View>

            <View className="mb-8">
              <Text className="font-itimRegular text-2xl text-secondary text-center">
                What is your Ethnicity?
              </Text>
            </View>

            <View className="items-center right-20 mb-10">
              <User_Tall />
            </View>

            <View className="my-auto">
              <DropdownBar
                options={["African", "Arab", "Asian", "Latino", "Native", "Other"]}
                placeholder="Ethnicity"
                onValueChange={setEthnicity}
                selectedValue={ethnicity}
              />
            </View>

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
}
