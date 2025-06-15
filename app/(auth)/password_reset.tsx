import React, { useState, useRef, useEffect } from "react";
import {
  SafeAreaView,
  Text,
  View,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Pressable,
  TextInput,
} from "react-native";
import { useAuth } from "@/context/auth_context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useLocalSearchParams } from "expo-router";
import BackButton from "@/components/BackButton";

// Placeholder function for resending OTP Code (Replace with actual API call)
const resendOtpCode = async (email: string) => {
  console.log("[Resend OTP] Resending OTP for email:", email);
  return new Promise<void>((resolve) => setTimeout(resolve, 1000));
};

export default function VerifyOTP() {
  const { verify } = useAuth();
  const { email } = useLocalSearchParams<{ email: string }>();
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(30);
  const [isVerified, setIsVerified] = useState(false);
  const digitRefs = useRef<Array<any>>([]);
  


  // Start a countdown timer for the resend button
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (resendTimer > 0) {
      timer = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendTimer]);

  // Handle OTP digit change
  const handleDigitChange = (text: string, index: number) => {
    if (text.length > 1) text = text.slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = text;
    setOtpDigits(newDigits);
    if (text && index < 5) {
      digitRefs.current[index + 1].focus();
    }
  };

  // Handle backspace key press
  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === "Backspace" && otpDigits[index] === "" && index > 0) {
      digitRefs.current[index - 1].focus();
    }
  };

  // Combine digits into one OTP string
  const otp = otpDigits.join("");

  // Handle OTP verification
  const handleVerify = async () => {
      if (!email || otp.length !== 6) return;
      console.log(email, otp);
    setLoading(true);
    try {
      console.log("[Verify OTP] Verifying with email:", email, "and OTP:", otp);
      await verify(email, otp);
      setIsVerified(true);
      setTimeout(() => router.replace(`/(auth)/verify_otp?email=${email}&otp=${otp}`), 2000); // Redirect after 2 sec
    } catch (error: any) {
      console.error("[OTP Verification Error]:", error.message);
    }
    setLoading(false);
  };

  // Handle Resend Code button press
  const handleResend = async () => {
    if (!email) return;
    setLoading(true);
    try {
      await resendOtpCode(email);
      setResendTimer(30);
    } catch (error) {
      console.error("[Resend OTP Error]:", error);
    }
    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.container}>
        <View style={styles.content}>
            <View className="w-full flex-row items-center my-5 gap-x-4">
                <BackButton />
                <Text className="font-interBold text-secondary text-2xl">Password Reset</Text>
            </View>
            {isVerified ? (
            // Show verified screen
            <View style={styles.verifiedContainer}>
                <Text style={styles.verifiedText}>✅ OTP Verified!</Text>
            </View>
            ) : (
            // Show OTP input screen
            <>
                <Text style={styles.header}>Verify OTP</Text>
                <Text style={styles.subHeader}>
                Enter the 6-digit code sent to{" "}
                <Text style={styles.emailText}>{email || "Loading..."}</Text>
                </Text>
                <View style={styles.otpContainer}>
                {otpDigits.map((digit, index) => (
                    <View key={index} style={styles.otpBox}>
                    <Text
                        style={styles.otpText}
                        onPress={() => digitRefs.current[index].focus()}
                    >
                        {digit}
                    </Text>
                    <TextInput
                        style={styles.hiddenInput}
                        keyboardType="number-pad"
                        maxLength={1}
                        ref={(ref) => (digitRefs.current[index] = ref)}
                        value={digit}
                        onChangeText={(text) => handleDigitChange(text, index)}
                        onKeyPress={(e) => handleKeyPress(e, index)}
                    />
                    </View>
                ))}
                </View>
                <Pressable style={styles.verifyButton} onPress={handleVerify} disabled={loading || otp.length !== 6}>
                <Text style={styles.verifyButtonText}>{loading ? "Verifying..." : "Verify OTP"}</Text>
                </Pressable>
                <View style={styles.resendContainer}>
                {resendTimer > 0 ? (
                    <Text style={styles.resendText}>Resend code in 0:{resendTimer.toString().padStart(2, "0")}</Text>
                ) : (
                    <Pressable onPress={handleResend}>
                    <Text style={styles.resendLink}>Resend Code</Text>
                    </Pressable>
                )}
                </View>
            </>
            )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "white" },
  container: { flex: 1, justifyContent: "center", paddingHorizontal: 20 },
  content: { alignItems: "center", height: '100%' },
  header: { fontSize: 24, fontWeight: "bold", color: "#333", marginVertical: 10 },
  subHeader: { fontSize: 16, color: "#555", marginVertical: 30, textAlign: "center" },
  emailText: { color: "#E37DB4", fontWeight: "bold" },
  otpContainer: { flexDirection: "row", justifyContent: "space-between", width: "100%", marginVertical: 20 },
  otpBox: {
    width: 50,
    height: 50,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 5,
    position: "relative",
  },
  otpText: { fontSize: 20, fontWeight: "bold" },
  hiddenInput: {
    position: "absolute",
    opacity: 0,
    width: "100%",
    height: "100%",
  },
  verifyButton: {
    backgroundColor: "#E37DB4",
    paddingVertical: 15,
    paddingHorizontal: 40,
      borderRadius: 8,
    marginVertical: 30
  },
  verifyButtonText: { color: "white", fontSize: 16, fontWeight: "bold" },
  resendContainer: { marginTop: 20 },
  resendText: { color: "#999", fontSize: 14 },
  resendLink: { color: "#E37DB4", fontSize: 16, textDecorationLine: "underline" },
  verifiedContainer: { alignItems: "center", marginTop: 20 },
  verifiedText: { fontSize: 22, fontWeight: "bold", color: "#4CAF50" },
  redirectText: { fontSize: 16, color: "#555", marginTop: 10 },
});

