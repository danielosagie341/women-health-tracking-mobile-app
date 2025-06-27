import { Slot, SplashScreen } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthProvider } from "@/context/auth_context";
import { UserProfileProvider } from "@/context/profile_context";
import { NotificationProvider } from "@/context/notification_context";
import "@/constant/global.css";
import { useFonts } from "expo-font";
import { Itim_400Regular } from "@expo-google-fonts/itim";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";
import { useEffect } from "react";
import { Text, View, StyleSheet, Dimensions, Platform, StatusBar, LogBox } from "react-native";
import { ClinicalProvider } from "@/context/clinical_context";
import { NonClinicalProvider } from "@/context/non_clinical_context";
import { BiochemicalProvider } from "@/context/biochemical_context";
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import '@/api/firebase_config'; 

// Prevent splash screen from auto hiding
SplashScreen.preventAutoHideAsync();

// Ignore specific warnings - remove in production
LogBox.ignoreLogs(['Sending']);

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
            <View style={styles.errorContainer}>
                <Text style={styles.errorText}>Failed to load fonts.</Text>
            </View>
        );
    }

    return (
        <SafeAreaProvider>
            <AuthProvider>
                <UserProfileProvider>
                    <NotificationProvider>
                        <ClinicalProvider>
                            <NonClinicalProvider>
                                <BiochemicalProvider>
                                    <View style={styles.container}>
                                        <GestureHandlerRootView style={styles.rootContainer}>
                                            <Slot />
                                        </GestureHandlerRootView>
                                    </View>
                                </BiochemicalProvider>
                            </NonClinicalProvider>
                        </ClinicalProvider>
                    </NotificationProvider>
                </UserProfileProvider>
            </AuthProvider>
        </SafeAreaProvider>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "#fff",
    },
    rootContainer: {
        flex: 1,
        width: '100%',
        height: '100%',
        
    },
    errorContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#fff",
    },
    errorText: {
        fontSize: 16,
        color: "red",
    },
});