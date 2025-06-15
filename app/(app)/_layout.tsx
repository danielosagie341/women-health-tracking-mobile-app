import { ActivityIndicator, Text, View } from "react-native";
import { Redirect, Slot, useRouter, useSegments } from "expo-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/auth_context";
import "../../constant/global.css";
import BottomNav from "@/components/BottomNav";

// Define User interface based on the properties you're checking
interface User {
  phoneNumber?: string;
  DOB?: string;
  weight?: number | string;
  height?: number | string;
  ethnicity?: string;
  location?: string;
  address?: string; // Added address property
  // Add other properties as needed
}

export default function AppLayout() {
  const { user, loading, fetchUserProfile } = useAuth();
  const segments = useSegments() as string[]; // Explicitly cast to string[]
  const router = useRouter();
  const [userProfile, setUserProfile] = useState<User | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  // Fix route checks
  const isInProfileSetup = segments.includes("(profile_setup)");
  const isInAuth = segments.includes("(auth)");
  const isInClinicalData = segments.includes("(clinical_data)");
  const isInNonClinicalData = segments.includes("(non_clinical_data)");

  // Fetch user profile directly
  useEffect(() => {
    async function loadUserProfile() {
      if (user) {
        try {
          setProfileLoading(true);
          const profile = await fetchUserProfile();
            setUserProfile(profile);
            console.log("profile:", profile);
        } catch (error) {
          console.error("Failed to fetch user profile:", error);
        } finally {
          setProfileLoading(false);
        }
      } else {
        setProfileLoading(false);
      }
    }

    loadUserProfile();
  }, [user, fetchUserProfile]);

  // Check if user profile is incomplete
  const isProfileIncomplete = user && 
    (!userProfile || 
      !userProfile.phoneNumber ||
      !userProfile.DOB ||
      !userProfile.weight ||
      !userProfile.height ||
      !userProfile.ethnicity ||
      !userProfile.address
    );

  const [hasRedirected, setHasRedirected] = useState(false);

  // Handle profile completion redirect
  useEffect(() => {
    if (!loading && !profileLoading && user && isProfileIncomplete && !isInProfileSetup && !isInAuth && !hasRedirected) {
      console.log("✅ Redirecting to profile setup...");
      setHasRedirected(true);
      router.replace("/(app)/(profile_setup)");
    }
  }, [loading, profileLoading, user, userProfile, isInProfileSetup, isInAuth, hasRedirected, router]);

  // Show loading while either auth or profile is loading
  if (loading || profileLoading) {
      return (
          <View style={{flex: 1, backgroundColor: "#fff", justifyContent: "center", alignItems: "center"}}>
            <ActivityIndicator size="large" color="#ff69b4" />
          </View>
    )
  }
    
  // Only redirect to auth if not already in auth routes
  if (!user && !isInAuth) {
    return <Redirect href="/(auth)" />;
  }

  return (
    <>
      <Slot />
      {!isInAuth && !isInProfileSetup && !isInClinicalData && !isInNonClinicalData && <BottomNav />}
    </>
  );
}