import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, SafeAreaView, StyleSheet, Platform, KeyboardAvoidingView } from "react-native";
import BackButton from "@/components/BackButton";
import Button from "@/components/Button";
import UpdateInput from "@/components/UpdateInput";
import { useAuth } from "@/context/auth_context";
import { router } from "expo-router";
import AddressInput from "@/components/AddressInput";

const UpdateProfile: React.FC = () => {
  const { user, fetchUserProfile, updateUserProfileOnServer } = useAuth();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");

  const [phoneNumber, setPhoneNumber] = useState("");
  const [DOB, setDOB] = useState("");
  const [weight, setWeight] = useState(""); // Change to string
  const [height, setHeight] = useState("");
  const [address, setAddress] = useState("");

  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toISOString().split("T")[0]; // yyyy-mm-dd
    } catch {
      return "";
    }
  };

  useEffect(() => {
    const loadProfile = async () => {
      const profile = await fetchUserProfile();
      console.log(profile);
      if (profile) {
        setFirstName(profile.firstName || "");
        setLastName(profile.lastName || "");
        setEmail(profile.email || "");
        setPhoneNumber(profile.phoneNumber || "");
        setDOB(formatDate(profile.DOB));
        setWeight(String(profile.weight)); // Ensure weight is a string // Convert weight to string
        setHeight(String(profile.height));
        setAddress(profile.address || "");
      }
    };

    loadProfile();
  }, []);

  const handleSave = async () => {
    // Clean payload: Remove empty/undefined values
    const cleanPayload = (data: Record<string, any>) =>
      Object.fromEntries(Object.entries(data).filter(([_, v]) => v !== "" && v !== undefined));

    // Parse DOB to Date format if needed
    const parsedDOB = DOB ? new Date(DOB).toISOString() : "";

    const userProfileData = cleanPayload({
      firstName,
      lastName,
      phoneNumber,
      DOB: parsedDOB,
      weight: Number(weight), // Ensure weight is stored as a number
      height: Number(height),
      address,
    });

    const success = await updateUserProfileOnServer(userProfileData);

    if (success) {
      // Re-fetch from server to ensure context/localStorage sync
      const updatedProfile = await fetchUserProfile();
      if (updatedProfile) {
        // Update local state manually if you want immediate UI reflect
        setFirstName(updatedProfile.firstName || "");
        setLastName(updatedProfile.lastName || "");
        setPhoneNumber(updatedProfile.phoneNumber || "");
        setDOB(updatedProfile.DOB);
        setWeight(String(updatedProfile.weight)); // Convert weight back to string
        setHeight(String(updatedProfile.height));
        setAddress(updatedProfile.address || "");

        router.push("/(app)/(home)");
      }
    }
  };

  return (
    <SafeAreaView className="flex-1">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View className="flex-row justify-between">
            <BackButton />
            <Text className="font-semibold text-pink-500 text-3xl">Profile</Text>
            <View />
          </View>

          <View className="my-auto">
            <UpdateInput type="text" placeholder="First Name" value={firstName} onChangeText={setFirstName} />
            <UpdateInput type="text" placeholder="Last Name" value={lastName} onChangeText={setLastName} />
            <UpdateInput type="text" placeholder="Email" value={email} editable={false} />

            <UpdateInput type="tel" placeholder="Phone Number" value={phoneNumber} onChangeText={setPhoneNumber} />
            <UpdateInput type="date" placeholder="Date of Birth" value={DOB} onChangeText={setDOB} />
            <UpdateInput type="text" placeholder="Weight" value={weight} onChangeText={setWeight} />
            <UpdateInput type="text" placeholder="Height" value={height} onChangeText={setHeight} />
            <AddressInput br={10} placeholder="Address" value={address} onChangeText={setAddress} />
          </View>

          <Button title="Save Changes" type="primary" onPress={handleSave} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: "white",
    flexGrow: 1,
  },
});

export default UpdateProfile;
