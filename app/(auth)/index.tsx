import { View, Animated } from "react-native";
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import SplashBg from "@/assets/images/splashBg";
import Logo from "@/assets/images/logo-main";
import { StatusBar } from "expo-status-bar";
import WhiteButton from "@/components/WhiteButton";


export default function AuthIndex() {
    const fadeAnim = useRef(new Animated.Value(0)).current; // Initial opacity: 0

    useEffect(() => {
        const timer = setTimeout(() => {
            Animated.timing(fadeAnim, {
                toValue: 1, // Target opacity
                duration: 500, // Animation duration (0.5s)
                useNativeDriver: true, // Optimized for performance
            }).start();
        }, 3000); // Delay before starting animation (3s)

        return () => clearTimeout(timer); // Cleanup timer if component unmounts
    }, []);

        //         useEffect(() => {
    //     console.log("[Auth Provider] useEffect triggered. Checking authentication status...");
    //     checkAuthStatus();
    // }, []);

    return (
        <View className="w-full h-full bg-white pt-16 px-4 relative">
            <StatusBar translucent={true} backgroundColor='transparent' style='light' />
            {/* Background */}
            <View className="absolute top-0 left-0 bg-[#6000A0]">
                <SplashBg />
            </View>

            {/* Logo */}
            <View className="items-center justify-end w-full h-[400px]">
                <Logo />
            </View>

            {/* Buttons with Fade-in Effect */}
            <Animated.View 
                style={{ 
                    opacity: fadeAnim, // Bind opacity to animation
                    position: 'absolute',
                    bottom: 20,
                    right: 5,
                    width: '100%',
                    gap: 20
                }}
            >
                <WhiteButton title="Sign Up" onPress={() => router.push('/(auth)/onboard')} />
                <WhiteButton title="Log In" onPress={() => router.push('/(auth)/sign_in')} type="secondary" />
            </Animated.View>
        </View>
    );
}
