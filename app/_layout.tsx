import { Slot, SplashScreen } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthProvider } from "@/context/auth_context"; // ✅ Updated from SessionProvider
import { UserProfileProvider } from "@/context/profile_context"; // ✅ Import UserProfileProvider
import { NotificationProvider } from "@/context/notification_context"; // ✅ Import NotificationProvider
import "@/constant/global.css"; // Re-enabling NativeWind
import { useFonts } from "expo-font";
import { Itim_400Regular } from "@expo-google-fonts/itim";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";
import { useEffect } from "react";
import { Text, View } from "react-native";
import { ClinicalProvider } from "@/context/clinical_context";
import { NonClinicalProvider } from "@/context/non_clinical_context";
import { BiochemicalProvider } from "@/context/biochemical_context";
import '@/api/firebase_config'; 

// Prevent splash screen from auto hiding
SplashScreen.preventAutoHideAsync();

export default function Root() {
    const [fontsLoaded, fontError] = useFonts({
        Itim_400Regular,
        Inter_400Regular,
        Inter_500Medium,
        Inter_600SemiBold,
        Inter_700Bold,
    });

    useEffect(() => {
        if (fontsLoaded || fontError) {
            SplashScreen.hideAsync();
        }
    }, [fontsLoaded, fontError]);

    if (!fontsLoaded && !fontError) {
        return null;
    }
    

    if (fontError) {
        return (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
                <Text style={{ fontSize: 16, color: "red" }}>Failed to load fonts.</Text>
            </View>
        );
    }

    return (
        <AuthProvider>
            <UserProfileProvider>
                <NotificationProvider>
                    <ClinicalProvider>
                        <NonClinicalProvider>
                            <BiochemicalProvider>
                                <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#fff" }}>
                                    <Slot />
                                </GestureHandlerRootView>
                            </BiochemicalProvider>
                        </NonClinicalProvider>
                    </ClinicalProvider>
                </NotificationProvider>
            </UserProfileProvider>
        </AuthProvider>
    );
}
