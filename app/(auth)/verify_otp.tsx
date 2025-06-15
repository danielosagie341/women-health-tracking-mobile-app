import React, { useState } from "react";
import {
  SafeAreaView,
  Text,
  View,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/context/auth_context";
import BackButton from "@/components/BackButton";
import TextField from "@/components/TextField";
import { useForm } from "react-hook-form";

export default function ResetPassword() {
    const {formState: { errors } } = useForm({
        defaultValues: { password: "", confirmPassword: "" }
    });
    
  const { resetPassword } = useAuth();
  const { email } = useLocalSearchParams<{ email: string; otp: string }>();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleResetPassword = async () => {
      if (!email || password.length < 6 || password !== confirmPassword) {
          console.error("Invalid input");
          return;
      }
          await resetPassword(email, password);
          router.replace("/(auth)/sign_in");
  };

  return (
    <SafeAreaView className="flex-1">
        <ScrollView className="w-screen h-screen bg-white px-5 flex-1 pt-3">
            <SafeAreaView style={styles.container}>
                
                <View className="w-full flex-row items-center my-5 gap-x-4">
                    <BackButton />
                    <Text className="font-interBold text-secondary text-2xl">Forgot Password</Text>
                </View>

                <Text style={styles.header}>Reset Password</Text>
                <Text style={styles.subHeader}>Enter your new password below.</Text>

                  <View className="mb-16 w-full">
                      <View className="my-5">
                          <TextField
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry={true}
                            error={errors.password?.message}
                            placeholder="New Password"
                        />
                        </View>
                        
                        
                      <View className="my-5">
                           <TextField
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            secureTextEntry={true}
                            error={errors.password?.message}
                            placeholder="Confirm Password"
                        />
                       </View>
                    </View>
                

                <Pressable style={styles.button} onPress={handleResetPassword} disabled={loading}>
                    <Text style={styles.buttonText}>{loading ? "Resetting..." : "Reset Password"}</Text>
                </Pressable>
            </SafeAreaView>
        </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  header: { fontSize: 24, fontWeight: "bold", marginVertical: 10 },
  subHeader: { fontSize: 16, color: "#555", marginVertical: 20, textAlign: "center" },
  input: {
    width: "100%",
    padding: 10,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    marginVertical: 15,
  },
  button: {
    backgroundColor: "#E37DB4",
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 8,
  },
  buttonText: { color: "white", fontSize: 16, fontWeight: "bold" },
});
