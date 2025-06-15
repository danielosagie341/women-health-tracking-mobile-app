import { Keyboard, SafeAreaView, Text, TouchableWithoutFeedback, View } from "react-native";
import { useAuth } from "@/context/auth_context";
import { router } from "expo-router";
import TextField from "@/components/TextField";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";
import { Controller, useForm } from "react-hook-form";
import { useState } from "react";

export default function ForgotPassword() {
    const { forgotPassword } = useAuth();
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const {
        control,
        handleSubmit,
        formState: { errors },
    } = useForm({
        defaultValues: {
            email: "",
        },
    });

    const handleResetPress = async (data: { email: string }) => {
        setLoading(true);
        setErrorMessage(null);
        try {
            await forgotPassword(data.email);
            router.push({ pathname: "/(auth)/password_reset", params: { email: data.email } });
        } catch (error) {
            console.error("[Forgot Password Error]:", error);
            setErrorMessage("Failed to send OTP. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView>
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                <View>
                <View className="w-full flex-row items-center my-5 gap-x-4">
                    <BackButton />
                    <Text className="font-interBold text-secondary text-2xl">Forgot Password</Text>
                </View>
                <View className="w-screen h-screen bg-white px-5 my-auto flex">
                    
                    <View className="w-full mb-5">
                        <Text className="font-interRegular">Please enter your email address so we can find your account</Text>
                    </View>

                    {/* Email Input Field */}
                    <View className="w-full gap-1.5 my-3.5">
                        <Text className="font-interRegular">Email</Text>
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
                                <TextField
                                    value={value}
                                    onChangeText={onChange}
                                    emailEntry={true}
                                    error={errors.email?.message}
                                    placeholder="Enter your email"
                                />
                            )}
                            name="email"
                        />
                    </View>

                    {/* Error Message */}
                    {errorMessage && <Text className="text-red-500 text-center mt-2">{errorMessage}</Text>}

                    {/* Submit Button */}
                    <View className="w-full my-16">
                        <Button
                            title={loading ? "Sending..." : "Send email"}
                            onPress={handleSubmit(handleResetPress)}
                            disabled={loading}
                        />
                    </View>
                </View>
                </View>
            </TouchableWithoutFeedback>
        </SafeAreaView>
    );
}
