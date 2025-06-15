import {
    Keyboard,
    Platform,
    Pressable,
    SafeAreaView,
    ScrollView,
    Text,
    TouchableWithoutFeedback,
    View,
    Dimensions
} from "react-native";

import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { Link, router } from "expo-router";
import { useAuth } from "@/context/auth_context";
import TextField from "@/components/TextField";
import Button from "@/components/Button";
import { Facebook } from "@/assets/icons/FacebookIcon";
import { Google } from "@/assets/icons/GoogleIcon";
import { Controller, useForm } from "react-hook-form";
import { useState, useEffect } from "react";
import * as Linking from "expo-linking";
import PatternBackground from "@/assets/images/pattern-background-two";
import { StatusBar } from "expo-status-bar";

export default function SignIn() {
    const screenWidth = Dimensions.get('window').width;
    const screenHeight = Dimensions.get('window').height;
    
    const {
        control,
        handleSubmit,
        formState: { errors },
        setError,
        clearErrors
    } = useForm({
        defaultValues: {
            email: "",
            password: "",
        }
    });

    const { signIn, signInWithGoogle, loading: authLoading } = useAuth(); // Renamed loading to authLoading

    // Set up deep linking handler
    useEffect(() => {
        // Set up a listener for when the app opens via the custom URL scheme
        const subscription = Linking.addEventListener('url', handleDeepLink);
        
        // Check if app was opened with a deep link
        Linking.getInitialURL().then(url => {
            if (url) {
                handleDeepLink({ url });
            }
        });

        return () => {
            subscription.remove();
        };
    }, []);

    // Handle deep link redirects from Google authentication
    const handleDeepLink = async ({ url }: { url: string }) => {
        if (url && url.includes('my-app://auth')) {
            console.log('Deep link detected:', url);
            // Extract token from URL
            const token = url.split('token=')[1];
            if (token) {
                console.log('Token received from deep link:', token);
                // Your logic to handle the token, e.g., save to AuthContext
                router.replace("/(app)/(home)");
            }
        }
    };

    const handleLogin = async (data: { email: string; password: string }) => {
        try {
            // authLoading is already true from useAuth's signIn method
            clearErrors(); // Clear previous errors
            await signIn(data.email, data.password);
            router.replace("/(app)/(home)");
        } catch (err: any) {
            console.error("[handleLogin]", err);
            
            // Parse error message
            const errorMsg = err.message || "An error occurred";
            const cleanErrorMsg = errorMsg.replace("Error: ", "");
            
            // Set field-specific errors based on the error message content
            if (cleanErrorMsg.toLowerCase().includes("user not found") || 
                cleanErrorMsg.toLowerCase().includes("does not exist") ||
                cleanErrorMsg.toLowerCase().includes("no user found") ||
                cleanErrorMsg.toLowerCase().includes("invalid email")) {
                setError("email", { 
                    type: "manual", 
                    message: "This email is not registered" 
                });
            } else if (cleanErrorMsg.toLowerCase().includes("incorrect password") || 
                      cleanErrorMsg.toLowerCase().includes("invalid password") ||
                      cleanErrorMsg.toLowerCase().includes("wrong password")) {
                setError("password", { 
                    type: "manual", 
                    message: "Incorrect password" 
                });
            } else if (cleanErrorMsg.toLowerCase().includes("not verified")) {
                setError("email", { 
                    type: "manual", 
                    message: "Email not verified. Please check your inbox" 
                });
            } else if (cleanErrorMsg.toLowerCase().includes("account locked") || 
                      cleanErrorMsg.toLowerCase().includes("too many attempts")) {
                setError("password", { 
                    type: "manual", 
                    message: "Account temporarily locked. Try again later" 
                });
            } else {
                // For any other errors, set on email field as fallback
                setError("email", { 
                    type: "manual", 
                    message: "Login failed. Please check your credentials" 
                });
            }
        }
    };

    const handleGoogleSignIn = async () => {
        try {
            clearErrors(); // Clear previous errors
            await signInWithGoogle();
            // Navigation will happen in the auth context after successful login
        } catch (err: any) {
            console.error("[handleGoogleSignIn]", err);
            const errorMsg = err.message || "Google sign-in failed";
            const cleanErrorMsg = errorMsg.replace("Error: ", "");
            
            // Set appropriate field error for Google sign-in failures
            setError("email", { 
                type: "manual", 
                message: cleanErrorMsg
            });
        }
    };

    return (
        <SafeAreaView className="flex-1">
            <StatusBar translucent={true} backgroundColor="transparent" style="light" />
            <View className="absolute w-full top-0 left-0 right-0" style={{ height: screenHeight * 0.3 }}>
                <PatternBackground width="100%" height="100%" />
            </View>

            <KeyboardAwareScrollView
                enableOnAndroid={true}
                extraScrollHeight={Platform.OS === 'ios' ? 80 : 120}
                keyboardOpeningTime={0}
                contentContainerStyle={{ flexGrow: 1, paddingTop: screenHeight * 0.15 }}
                keyboardShouldPersistTaps="handled"
            >
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <View className="flex-1 mx-4">
                        <View style={{ marginTop: screenHeight * 0.1 }} />
                        
                        <View className="bg-white p-5 rounded-xl shadow-sm" 
                              style={{ width: '100%', maxWidth: 500, alignSelf: 'center' }}>
                            
                            <Text className="font-interBold text-secondary text-2xl">Log In</Text>
                            <View className="w-full my-5">
                                <Text className="font-interRegular tracking-wide">
                                    Welcome back, please enter your details to continue.
                                </Text>
                            </View>

                            {/* Email Field */}
                            <View className="w-full gap-1.5 my-3.5">
                                <Text className="font-interRegular">Email Address</Text>
                                <Controller
                                    control={control}
                                    rules={{
                                        required: "Email is required",
                                        pattern: {
                                            value: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}$/,
                                            message: "Invalid email format"
                                        }
                                    }}
                                    render={({ field: { onChange, value } }) => (
                                        <TextField
                                            value={value}
                                            onChangeText={(text) => {
                                                onChange(text);
                                                if (errors.email) clearErrors("email");
                                            }}
                                            emailEntry={true}
                                            error={errors.email?.message}
                                            placeholder="Enter your email"
                                        />
                                    )}
                                    name="email"
                                />
                            </View>

                            {/* Password Field */}
                            <View className="w-full gap-1.5 my-3.5">
                                <Text className="font-interRegular">Password</Text>
                                <Controller
                                    control={control}
                                    name="password"
                                    rules={{
                                        required: "Password is required",
                                        minLength: {
                                            value: 6,
                                            message: "Password must be at least 6 characters"
                                        }
                                    }}
                                    render={({ field: { onChange, value } }) => (
                                        <TextField
                                            value={value}
                                            onChangeText={(text) => {
                                                onChange(text);
                                                if (errors.password) clearErrors("password");
                                            }}
                                            secureTextEntry={true}
                                            error={errors.password?.message}
                                            placeholder="Enter your password"
                                        />
                                    )}
                                />
                            </View>

                            <View className="flex-row justify-end mb-6">
                                <Link href="/forgot_password" className="font-interMedium">
                                    Forgot Password?
                                </Link>
                            </View>

                            <View className="w-full py-4 bg-white gap-y-8">
                                <View className="w-full">
                                    <Button title={authLoading ? "Processing..." : "Log In"} onPress={handleSubmit(handleLogin)} />
                                </View>

                                {/* Alternative Sign In Methods */}
                                <View className="w-full gap-5">
                                    <Text className="text-center font-interRegular">Or log in with</Text>
                                    <View className="flex-row justify-center items-center gap-x-9">
                                        <Pressable>
                                            <Facebook size={26} />
                                        </Pressable>
                                        <Pressable onPress={handleGoogleSignIn}>
                                            <Google size={44} />
                                        </Pressable>
                                    </View>
                                </View>

                                <Text className="font-interRegular text-center mb-6">
                                    Not Registered?{" "}
                                    <Link href={"/(auth)/sign_up"} className="font-interRegular text-secondary">
                                        Sign Up
                                    </Link>
                                </Text>
                            </View>
                        </View>
                    </View>
                </TouchableWithoutFeedback>
            </KeyboardAwareScrollView>
        </SafeAreaView>
    );
}