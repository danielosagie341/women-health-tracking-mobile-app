import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  Text,
  View,
} from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import Button from "@/components/Button";
import { router } from "expo-router";
import User_location from "@/assets/images/user_Location";
import AddressInput from "@/components/AddressInput";
import { useUserProfile } from "@/context/profile_context";
import { useAuth } from "@/context/auth_context";

export default function User_Location() {
  const { userProfile, updateUserProfile } = useUserProfile();
  const { fetchUserProfile, updateUserProfileOnServer } = useAuth();

  const [address, setAddress] = useState(userProfile?.address || "");

  // Load user profile on mount if not already present
  useEffect(() => {
    const loadProfile = async () => {
      if (!userProfile || !userProfile._id) {
        const profile = await fetchUserProfile();
        if (profile) {
          updateUserProfile(profile);
          setAddress(profile.address || "");
        }
      }
    };
    loadProfile();
  }, [userProfile]);

  const handleNext = async () => {
    const updated = await updateUserProfileOnServer({ address });

    if (updated) {
      updateUserProfile({ ...userProfile, address });
      router.push("/(app)/(profile_setup)/user_profilePic");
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
          <View className="w-full h-full bg-white py-5">
            <View className="flex-row justify-between w-7/12">
              <BackButton />
              <Text className="font-interRegular text-xl">Sign Up</Text>
            </View>

            <View className="items-center text-pink-500 my-10">
              <Progress_Dots width={30} totalSteps={7} currentStep={5} />
            </View>

            <View className="mb-14">
              <Text className="font-itimRegular text-2xl text-secondary text-center">
                Where do you live?
              </Text>
            </View>

            <View className="items-center mb-14">
              <User_location />
            </View>

            <AddressInput
              placeholder="Address"
              value={address}
              onChangeText={setAddress}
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
}
