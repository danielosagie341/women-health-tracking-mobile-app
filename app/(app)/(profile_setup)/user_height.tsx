import { Text, View, KeyboardAvoidingView, ScrollView, Platform, SafeAreaView } from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import TextField from "@/components/TextField";
import React, { useEffect, useState } from "react";
import Button from "@/components/Button";
import { router } from "expo-router";
import User_Tall from "@/assets/images/user_Tall";
import { InputBar } from "@/components/InputBar";
import { useUserProfile } from "@/context/profile_context";
import { useAuth } from "@/context/auth_context";

const User_height = () => {
    const { userProfile } = useUserProfile();
    const { fetchUserProfile, updateUserProfileOnServer } = useAuth();
    const [height, setHeight] = useState(userProfile?.height?.toString() || "");

    // Load user profile on mount if not already present
       useEffect(() => {
    if (userProfile?.height) {
        setHeight(userProfile.height.toString());
    } else {
        const loadProfile = async () => {
            const profile = await fetchUserProfile();
            if (profile?.height) {
                setHeight(profile.height.toString());
            }
        };
        loadProfile();
    }
}, [userProfile]);
   
       const handleNext = async () => {
           // Convert height to a number before sending to the server
           const numericheight = parseFloat(height);
           if (!isNaN(numericheight)) {
               const updated = await updateUserProfileOnServer({ height: numericheight });
   
               if (updated) {
                   router.push("/(app)/(profile_setup)/user_ethnicity");
               }
           } else {
               // Handle invalid input here if necessary (e.g., alert the user)
               console.error("Invalid height value");
           }
       };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined} // ✅ Adjusts for keyboard
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 15 }}
        keyboardShouldPersistTaps="handled" // ✅ Ensures taps close keyboard
      >
        <View className={'w-full h-full bg-white pt-6 py-5'}>
          <View className={'flex-row justify-between w-7/12'}>
            <BackButton />
            <Text className={'font-interRegular text-pink-500 text-xl'}>Sign Up</Text>
          </View>

          <View className={'items-center my-12'}>
            <Progress_Dots width={30} totalSteps={7} currentStep={3} />
          </View>

          <View className={'mb-14'}>
            <Text className={'font-itimRegular text-2xl text-secondary text-center'}>
              How tall are you ?
            </Text>
          </View>

          <View className={'items-center right-20 mb-14'}>
            <User_Tall />
          </View>

          <InputBar 
            value={height} 
            onChangeText={(text) => setHeight(text)} 
            placeholder="height" 
            type="height" 
          />

          <View className={'w-full mt-16 flex-row justify-between'}>
            <View className={'w-[40%]'}>
              <Button title={'Back'} onPress={() => router.back()} type={'secondary'} />
            </View>
            <View className={'w-[40%]'}>
              <Button title={'Next'} type={'primary'}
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

export default User_height;
