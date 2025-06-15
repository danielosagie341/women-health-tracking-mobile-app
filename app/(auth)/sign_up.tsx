import React from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  SafeAreaView,
  Text,
  TouchableWithoutFeedback,
  View,
  Dimensions
} from "react-native";
import { Link, router } from "expo-router";
import { useForm, Controller } from "react-hook-form";
import { useState } from "react";
import TextField from "@/components/TextField";
import Button from "@/components/Button";
import { useAuth } from "@/context/auth_context";
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import PatternBackground from "@/assets/images/pattern-background-two";
import { StatusBar } from "expo-status-bar";

export default function Sign_up() {
  const screenWidth = Dimensions.get('window').width;
  const screenHeight = Dimensions.get('window').height;

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
    setError,
  } = useForm({
    defaultValues: {
      firstName: "",
      surname: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const { signUp, loading } = useAuth();
  const password = watch("password");
  const [signUpError, setSignUpError] = useState("");

  const handleRegister = async (data: { firstName: string; surname: string; email: string; password: string }) => {
    try {
      loading
      setSignUpError(""); // Clear previous errors
      await signUp(data.firstName, data.surname, data.email, data.password);
      router.push("/(auth)/privacy");
      !loading
    } catch (err: any) {
      console.error("[handleRegister]", err.message);
      // If error indicates the user already exists, set the error on email field.
      if (err.message.toLowerCase().includes("already exists")) {
        setError("email", { type: "manual", message: "Email already exists" });
      } else {
        setSignUpError(err.message ? "Invalid email or password" : "Registration failed. Please try again.");
      }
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
              <Text className="font-interBold text-secondary text-2xl">Sign Up</Text>
              <View className="w-full my-5">
                <Text className="font-interRegular tracking-wide">
                  Create your account to get started
                </Text>
              </View>

              {/* Display signup error if any */}
              {signUpError ? (
                <View className="w-full my-2">
                  <Text className="font-interRegular text-red-500">{signUpError}</Text>
                </View>
              ) : null}

              <View className="w-full gap-0.5 my-3">
                <Text className="font-interRegular">First Name</Text>
                <Controller
                  control={control}
                  rules={{ required: "First name is required" }}
                  render={({ field: { onChange, value } }) => (
                    <TextField value={value} onChangeText={onChange} placeholder="Enter your first name" error={errors.firstName?.message} />
                  )}
                  name="firstName"
                />
              </View>

              <View className="w-full gap-0.5 my-3">
                <Text className="font-interRegular">Surname</Text>
                <Controller
                  control={control}
                  rules={{ required: "Surname is required" }}
                  render={({ field: { onChange, value } }) => (
                    <TextField value={value} onChangeText={onChange} placeholder="Enter your surname" error={errors.surname?.message} />
                  )}
                  name="surname"
                />
              </View>

              <View className="w-full gap-1 my-3">
                <Text className="font-interRegular">Email Address</Text>
                <Controller
                  control={control}
                  rules={{
                    required: "Email is required",
                    pattern: {
                      value: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}$/,
                      message: "Invalid email address",
                    },
                  }}
                  render={({ field: { onChange, value } }) => (
                    <TextField value={value} onChangeText={onChange} emailEntry={true} error={errors.email?.message} placeholder="Enter your email" />
                  )}
                  name="email"
                />
              </View>

              <View className="w-full gap-1 my-3">
                <Text className="font-interRegular">Password</Text>
                <Controller
                  control={control}
                  rules={{ required: "Password is required", minLength: { value: 6, message: "Password must be at least 6 characters" } }}
                  render={({ field: { onChange, value } }) => (
                    <TextField value={value} onChangeText={onChange} secureTextEntry placeholder="Enter your password" error={errors.password?.message} />
                  )}
                  name="password"
                />
              </View>

              <View className="w-full gap-1 my-3">
                <Text className="font-interRegular">Confirm Password</Text>
                <Controller
                  control={control}
                  rules={{
                    required: "Please confirm your password",
                    validate: value => value === password || "Passwords do not match",
                  }}
                  render={({ field: { onChange, value } }) => (
                    <TextField value={value} onChangeText={onChange} secureTextEntry placeholder="Confirm Password" error={errors.confirmPassword?.message} />
                  )}
                  name="confirmPassword"
                />
              </View>

              <View className="w-full gap-y-6 my-8">
                <Button title={loading ? "Processing..." : "Continue →"} onPress={handleSubmit(handleRegister)} />
                <Text className="font-interRegular text-center">
                  Registered?{" "}
                  <Link className="font-interRegular text-secondary" href="/(auth)/sign_in">
                    Log In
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