import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Alert,
  Platform,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  SafeAreaView,
} from "react-native";
import BackButton from "@/components/BackButton";
import Progress_Dots from "@/components/Progress_Dots";
import Button from "@/components/Button";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useUserProfile } from "@/context/profile_context";
import { useAuth } from "@/context/auth_context";


export default function Userimage() {
  const { userProfile, updateUserProfile } = useUserProfile();
  const { fetchUserProfile, updateUserProfileOnServer } = useAuth();

  const [imageUri, setImageUri] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const loadProfile = async () => {
      const profile = await fetchUserProfile();
      const serverImage = profile?.image;
      if (typeof serverImage === 'string' && serverImage) {
        setImageUri(serverImage);
      }
    };
    loadProfile();
  }, []);

  const handleNext = async () => {
    router.push("/(app)/(profile_setup)/almost-done");
  };

  const handleImagePick = () => {
    Alert.alert("Image Picking Disabled", "Image picking is temporarily disabled for debugging.");
  };

  const launchImage = async (mode: "camera" | "gallery") => {
    const permissionResult =
      mode === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (permissionResult.status !== "granted") {
      Alert.alert("Permission Denied", "You need to allow access to proceed.");
      return;
    }

    const result =
      mode === "camera"
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            quality: 1,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            quality: 1,
          });
          console.log(result)
    if (!result.canceled && result.assets?.[0]) {
      const localUri = result.assets[0].uri;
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
              <Text className="font-interRegular text-pink-500 text-xl">Sign Up</Text>
            </View>

            <View className="items-center my-12">
              <Progress_Dots width={30} totalSteps={7} currentStep={7} />
            </View>

            <View className="mb-20">
              <Text className="font-itimRegular text-2xl text-secondary text-center">
                Add a profile pic! (Image Disabled)
              </Text>
            </View>

            <Pressable onPress={handleImagePick} className="items-center mb-20">
              <View style={styles.imagePreviewPlaceholder}><Text>Image Display Disabled</Text></View>
            </Pressable>

            {successMessage !== "" && (
              <Text style={styles.successMessage}>{successMessage}</Text>
            )}

            <View className="w-full mt-24 flex-row justify-between">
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

const styles = StyleSheet.create({
  imagePreview: {
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 2,
    borderColor: "#9976A7",
  },
  imagePreviewPlaceholder: { // Added for placeholder
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 2,
    borderColor: "#9976A7",
    backgroundColor: "#e0e0e0",
    justifyContent: "center",
    alignItems: "center",
  },
  successMessage: {
    textAlign: "center",
    color: "green",
    fontWeight: "bold",
    fontSize: 16,
    marginTop: -10,
  },
});
