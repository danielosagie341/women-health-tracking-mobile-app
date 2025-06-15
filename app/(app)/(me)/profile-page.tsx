import React, { useState, useEffect } from "react";
import { View, Text, Image, Pressable, StyleSheet, ScrollView, SafeAreaView, Alert } from "react-native";
import { useUserProfile } from "@/context/profile_context";
import { router } from "expo-router";
import { Ionicons, MaterialIcons, FontAwesome5 } from "@expo/vector-icons";
import PatternBackground from "@/assets/images/pattern-background";
import { useAuth } from "@/context/auth_context";
import * as ImagePicker from "expo-image-picker";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function ProfilePage() {
  const { userProfile, updateUserProfile } = useUserProfile();
  const { signOut, fetchUserProfile, updateUserProfileOnServer } = useAuth();
  const [imageUri, setImageUri] = useState(typeof userProfile?.image === 'string' ? userProfile.image : "");
  const [successMessage, setSuccessMessage] = useState("");
  const [profile, setProfile] = useState<{ firstName: string; lastName: string; email: string }>({
    firstName: "",
    lastName: "",
    email: "",
  });

  // Fetch user profile when the component mounts
  useEffect(() => {
    const loadDataFromStorage = async () => {
      try {
        // Try to get the image from AsyncStorage first
        const cachedImageUri = await AsyncStorage.getItem('user_profile_image');
        if (typeof cachedImageUri === 'string' && cachedImageUri) {
          setImageUri(cachedImageUri);
          // Also update the context with the cached image if necessary,
          // or ensure updateUserProfile handles types correctly.
          // updateUserProfile({ image: cachedImageUri }); // Consider if this is needed here or handled elsewhere
        }
      } catch (error) {
        console.error("Error retrieving cached image:", error);
      }
    };
    
    const fetchProfile = async () => {
      // Then try to get profile from the server
      const fetchedProfile = await fetchUserProfile();
      if (fetchedProfile) {
        setProfile({
          firstName: fetchedProfile.firstName || "",
          lastName: fetchedProfile.lastName || "",
          email: fetchedProfile.email || "",
        });

        const serverImage = fetchedProfile.image;
        // If there's an image in the profile from server
        if (typeof serverImage === 'string' && serverImage) {
          // Set if imageUri is not already set by cache or if server image is different
          if (!imageUri || imageUri !== serverImage) {
            setImageUri(serverImage);
          }
        }
      }
    };
    
    // Load data in sequence - first from storage, then from server
    loadDataFromStorage().then(fetchProfile);
  }, []);

  const saveImageToStorage = async (uri: string) => {
    try {
      // Save to AsyncStorage
      await AsyncStorage.setItem('user_profile_image', uri);
      // Also update the context
      updateUserProfile({ image: uri });
      
      setSuccessMessage("Image saved successfully!");
      
      // Hide success message after 3 seconds
      setTimeout(() => {
        setSuccessMessage("");
      }, 3000);
      
      return true;
    } catch (error) {
      console.error("Error saving image to storage:", error);
      Alert.alert("Error", "Failed to save image to storage");
      return false;
    }
  };

  // Function to handle taking or picking an image
  const handleImagePick = () => {
    Alert.alert("Upload Photo", "Choose an option", [
      { text: "Take a Photo", onPress: () => launchImage("camera") },
      { text: "Choose from Gallery", onPress: () => launchImage("gallery") },
      { text: "Cancel", style: "cancel" },
    ]);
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
    
    if (!result.canceled && result.assets?.[0]) {
      const localUri = result.assets[0].uri;
      setImageUri(localUri); // Set the URI in state
      
      // Save to AsyncStorage immediately
      await saveImageToStorage(localUri);
      
      // Try to update on server if endpoint is ready
      try {
        const updated = await updateUserProfileOnServer({ image: localUri });
        if (updated) {
          console.log("Profile image also updated on server!");
        }
      } catch (error) {
        console.log("Server update failed, but image saved locally", error);
        // It's okay if server update fails since we've already saved locally
      }
    }
  };

  const handleNavigation = (route: string) => {
    if (route) {
      router.push(route as any); // Use type assertion to bypass strict type checking for now
    }
  };

  // Add this console log before the return statement
  console.log(
    "ProfilePage - Render:",
    "typeof imageUri:", typeof imageUri, "imageUri:", imageUri,
    "typeof userProfile.image:", typeof userProfile?.image, "userProfile.image:", userProfile?.image
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar translucent={true} backgroundColor="transparent" style="light" />
      {/* Background Image */}
      <View style={styles.background}>
        <PatternBackground width="100%" height="100%" />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer}>
        {/* Profile Section */}
        <View style={styles.profileContainer}>
          <Pressable onPress={handleImagePick} style={styles.imageWrapper}>
            {/* Add this console log right before the Image component or its placeholder */}
            {(() => {
              console.log("ProfilePage - Image decision:", "typeof imageUri:", typeof imageUri, "value:", imageUri, "condition:", typeof imageUri === 'string' && imageUri.trim() !== '' && (imageUri.startsWith('http') || imageUri.startsWith('file') || imageUri.startsWith('data:image')));
              return null;
            })()}
            {typeof imageUri === 'string' && imageUri.trim() !== '' && (imageUri.startsWith('http') || imageUri.startsWith('file') || imageUri.startsWith('data:image')) ? (
              <Image source={{ uri: imageUri }} style={styles.image} />
            ) : (
              <View style={styles.placeholderImage}>
                <Text style={styles.placeholderText}>
                  {profile.firstName ? profile.firstName.charAt(0).toUpperCase() : ""}
                  {profile.lastName ? profile.lastName.charAt(0).toUpperCase() : ""}
                </Text>
              </View>
            )}
            <View style={styles.editIcon}>
              <MaterialIcons name="edit" size={30} color="white" />
            </View>
          </Pressable>

          <Text style={styles.username}>{profile.firstName} {profile.lastName}</Text>
          <Text style={styles.email}>{profile.email}</Text>
          
          {successMessage ? (
            <Text style={styles.successMessage}>{successMessage}</Text>
          ) : null}
        </View>

        {/* Popup Menu */}
        <View style={styles.menuContainer}>
          {menuItems.map(({ title, icon, iconType, route }, index) => (
            title !== "Log Out" ? (
              <Pressable
                key={index}
                style={styles.menuItem}
                onPress={() => handleNavigation(route)}
              >
                {renderIcon(icon, iconType)}
                <Text style={styles.menuText}>{title}</Text>
                <Ionicons name="chevron-forward" size={20} color="#333" />
              </Pressable>
            ) : (
              <Pressable
                key={index}
                style={styles.logoutItem}
                onPress={signOut}
              >
                {renderIcon(icon, iconType)}
                <Text style={styles.menuText}>Log Out</Text>
                <Ionicons name="chevron-forward" size={20} color="#333" />
              </Pressable>
            )
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// Menu items with corresponding icons and routes
const menuItems = [
  { title: "Edit Profile", icon: "person", iconType: "Ionicons", route: "/(app)/(me)/updateProfile" },
  { title: "Edit Life Style Information", icon: "heart", iconType: "Ionicons", route: "/(app)/(me)/life-style" },
  { title: "Edit Cycle Information", icon: "sync", iconType: "MaterialIcons", route: "/(app)/(me)/cycle-settings" },
  { title: "Edit Clinical Data", icon: "heartbeat", iconType: "FontAwesome5", route: "/(app)/(me)/clinical-data" },
  { title: "Edit Biochemical Data", icon: "flask", iconType: "FontAwesome5", route: "/(app)/(me)/biochemical-data" },
  { title: "Edit Non-Clinical Data", icon: "notes-medical", iconType: "FontAwesome5", route: "/(app)/(me)/non-clinical-data" },
  { title: "Settings", icon: "lock", iconType: "FontAwesome5", route: "/(app)/(settings)/settings-page" },
  // { title: "Help", icon: "help-circle", iconType: "Ionicons", route: "/(app)/(me)/updateProfile" },
  { title: "Log Out", icon: "exit-to-app", iconType: "MaterialIcons", route: "/(app)/(me)/updateProfile" },
];

// Function to render icons
const renderIcon = (icon: string, iconType: string) => {
  switch (iconType) {
    case "Ionicons":
      return <Ionicons name={icon as any} size={22} color="red" />;
    case "MaterialIcons":
      return <MaterialIcons name={icon as any} size={22} color="red" />;
    case "FontAwesome5":
      return <FontAwesome5 name={icon as any} size={20} color="red" />;
    default:
      return null;
  }
};

// Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "white",
  },
  background: {
    position: "absolute",
    width: "100%",
    height: "40%",
    top: 0,
    left: 0,
    right: 0,
  },
  scrollContainer: {
    flexGrow: 1,
    alignItems: "center",
    paddingTop: 60,
  },
  profileContainer: {
    alignItems: "center",
    marginBottom: 30,
  },
  imageWrapper: {
    position: "relative",
    width: 150,
    height: 150,
    borderRadius: 100,
    backgroundColor: "#ddd",
  },
  image: {
    width: 150,
    height: 150,
    borderRadius: 100,
    overflow: "hidden",
    borderWidth: 3,
    borderColor: '#E1699D',
    borderStyle: 'solid',
  },
  placeholderImage: {
    width: 150,
    height: 150,
    borderRadius: 100,
    overflow: "hidden",
    borderWidth: 3,
    borderColor: '#E1699D',
    borderStyle: 'solid',
    backgroundColor: '#f1f1f1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 36,
    color: '#E1699D',
  },
  editIcon: {
    position: "absolute",
    bottom: 5,
    right: 5,
    backgroundColor: "#E1699D",
    borderRadius: 100,
    padding: 5,
  },
  username: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
    marginTop: 10,
  },
  email: {
    fontSize: 14,
    color: "#fff",
  },
  successMessage: {
    marginTop: 10,
    color: "white",
    backgroundColor: "rgba(0, 128, 0, 0.7)",
    padding: 8,
    borderRadius: 5,
    fontSize: 14,
    fontWeight: "bold",
  },
  menuContainer: {
    backgroundColor: "white",
    width: "90%",
    borderRadius: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    paddingVertical: 10,
    marginBottom: 50,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#ddd",
  },
  logoutItem: {
    marginTop: 50,
    borderBottomWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderBottomColor: "#ddd",
  },
  menuText: {
    flex: 1,
    fontSize: 16,
    color: "#333",
    marginLeft: 15,
  },
});