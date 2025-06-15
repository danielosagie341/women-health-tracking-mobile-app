import React, { useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, SafeAreaView, Linking } from "react-native";
import { router } from "expo-router";
import Button from "@/components/Button";
import BackButton from "@/components/BackButton";

export default function Privacy() {
    const [agreements, setAgreements] = useState({
        dataCollection: false,
        lawfulBases: false,
        dataProtection: false,
        dataRetention: false,
    });

    const toggleCheckbox = (key: keyof typeof agreements) => {
        setAgreements((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    return (
        <SafeAreaView className="flex-1">
            <ScrollView contentContainerStyle={{ flexGrow: 1, backgroundColor: "white", padding: 24 }}>
                {/* Header */}
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <BackButton />
                    <Text style={{ flex: 1, textAlign: "center", fontSize: 25, color: "#9976A7", fontWeight: "500" }}>
                        Privacy Policy
                    </Text>
                    <Text style={{ width: 24 }} />
                </View>

                <Text style={{ fontSize: 16, color: "#333", marginTop: 24, marginBottom: 16 }}>
                    This privacy notice tells you what to expect us to do with your personal information.
                </Text>

                <View className="justify-start min-h-450 mb-auto">
                    {/* Data Collection Section */}
                    <TouchableOpacity
                        onPress={() => toggleCheckbox("dataCollection")}
                        style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 20 }}
                        activeOpacity={0.7}
                    >
                        <View
                            style={{
                                width: 20,
                                height: 20,
                                borderRadius: 4,
                                borderWidth: 1.5,
                                borderColor: "#9976A7",
                                justifyContent: "center",
                                alignItems: "center",
                                marginRight: 10,
                            }}
                        >
                            {agreements.dataCollection && (
                                <Text style={{ color: "#9976A7", fontSize: 16, fontWeight: "bold" }}>✓</Text>
                            )}
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 18, fontWeight: "bold", color: "#9976A7", marginBottom: 8 }}>
                                What information we collect, use, and why
                            </Text>
                            <Text style={{ fontSize: 14, color: "#333" }}>
                                We may collect or use the following information for research or archiving purposes:
                            </Text>
                            <View style={{ marginLeft: 10, marginTop: 5 }}>
                                <Text style={{ fontSize: 14, color: "#333", marginBottom: 2 }}>• Personal information, such as name, email, and phone number</Text>
                                <Text style={{ fontSize: 14, color: "#333", marginBottom: 2 }}>• City of residence</Text>
                                <Text style={{ fontSize: 14, color: "#333", marginBottom: 2 }}>• Record of consent, where appropriate</Text>
                                <Text style={{ fontSize: 14, color: "#333", marginBottom: 2 }}>• Medical questionnaires</Text>
                                <Text style={{ fontSize: 14, color: "#333", marginBottom: 2 }}>• Relevant medical history</Text>
                                <Text style={{ fontSize: 14, color: "#333", marginBottom: 8 }}>• Measurements data such as your weight, height and Body Mass Index</Text>
                            </View>
                            <Text style={{ fontSize: 14, color: "#333" }}>
                                We may also use your email to send you information about Woost, our services and future surveys that you may participate in. You can opt out or ask to be removed.
                            </Text>
                        </View>
                    </TouchableOpacity>

                    {/* Lawful Bases Section */}
                    <TouchableOpacity
                        onPress={() => toggleCheckbox("lawfulBases")}
                        style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 20 }}
                        activeOpacity={0.7}
                    >
                        <View
                            style={{
                                width: 20,
                                height: 20,
                                borderRadius: 4,
                                borderWidth: 1.5,
                                borderColor: "#9976A7",
                                justifyContent: "center",
                                alignItems: "center",
                                marginRight: 10,
                            }}
                        >
                            {agreements.lawfulBases && (
                                <Text style={{ color: "#9976A7", fontSize: 16, fontWeight: "bold" }}>✓</Text>
                            )}
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 18, fontWeight: "bold", color: "#9976A7", marginBottom: 8 }}>
                                Lawful bases and data protection rights
                            </Text>
                            <Text style={{ fontSize: 14, color: "#333", marginBottom: 5 }}>
                                Our lawful bases for collecting or using your information for research or archiving purposes is:
                            </Text>
                            <Text style={{ fontSize: 14, color: "#333", marginBottom: 8 }}>
                                You have given your consent to the processing of your personal data. All of your data protection rights may apply, except the right to object. To be clear, you do have the right to withdraw your consent.
                            </Text>
                        </View>
                    </TouchableOpacity>

                    {/* Data Retention Section - New dedicated checkbox */}
                    <TouchableOpacity
                        onPress={() => toggleCheckbox("dataRetention")}
                        style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 20 }}
                        activeOpacity={0.7}
                    >
                        <View
                            style={{
                                width: 20,
                                height: 20,
                                borderRadius: 4,
                                borderWidth: 1.5,
                                borderColor: "#9976A7",
                                justifyContent: "center",
                                alignItems: "center",
                                marginRight: 10,
                            }}
                        >
                            {agreements.dataRetention && (
                                <Text style={{ color: "#9976A7", fontSize: 16, fontWeight: "bold" }}>✓</Text>
                            )}
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 18, fontWeight: "bold", color: "#9976A7", marginBottom: 8 }}>
                                How long we keep your information
                            </Text>
                            <Text style={{ fontSize: 14, color: "#333" }}>
                                We only retain your information for as long as is necessary for the purpose for which it was collected. At Woost, we believe in minimizing the amount of data we collect as our research contributes to addressing health and social inequalities among women and understanding how we can address the gaps in these services.
                            </Text>
                        </View>
                    </TouchableOpacity>

                    {/* Data Protection Section */}
                    <TouchableOpacity
                        onPress={() => toggleCheckbox("dataProtection")}
                        style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 20 }}
                        activeOpacity={0.7}
                    >
                        <View
                            style={{
                                width: 20,
                                height: 20,
                                borderRadius: 4,
                                borderWidth: 1.5,
                                borderColor: "#9976A7",
                                justifyContent: "center",
                                alignItems: "center",
                                marginRight: 10,
                            }}
                        >
                            {agreements.dataProtection && (
                                <Text style={{ color: "#9976A7", fontSize: 16, fontWeight: "bold" }}>✓</Text>
                            )}
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 18, fontWeight: "bold", color: "#9976A7", marginBottom: 8 }}>
                                How we protect your data
                            </Text>
                            <Text style={{ fontSize: 14, color: "#333" }}>
                                We comply with our obligations under data protection legislation and in order to keep your personal information confidential, we will pseudonymize your data where necessary. Any surveys you may take will be anonymized and will not be shared or processed in a way that identifies you.
                            </Text>
                            <Text style={{ fontSize: 14, color: "#333", marginTop: 8 }}>
                                The information and communications systems our partners use to use will be stored in a secure and encrypted system by Nightingm and and on Azure which has UK and EU instances.
                            </Text>
                        </View>
                    </TouchableOpacity>

                    {/* Contact Info Section */}
                        <View style={{ marginLeft: 30, flex: 1, marginBottom: 20 }}>
                            <Text style={{ fontSize: 18, fontWeight: "bold", color: "#9976A7", marginBottom: 8 }}>
                                Contact us
                            </Text>
                            <Text style={{ fontSize: 14, color: "#333" }}>
                                If you have any concerns about our use of your personal data, you can make a complaint to us using the contact details below. If you are not satisfied with our response to your complaint about the retention of your personal data, such as your name, contact details and answers to any questions, at any time.
                            </Text>
                        </View>

                    {/* Post Section - No Checkbox */}
                    <View style={{ marginLeft: 30, marginBottom: 20 }}>
                        <Text style={{ fontSize: 18, fontWeight: "bold", color: "#9976A7", marginBottom: 8 }}>
                            Post
                        </Text>
                        <Text style={{ fontSize: 14, color: "#333", marginBottom: 12 }}>
                            3rd Floor, 86-90 Paul Street, London, EC2A 4NE
                        </Text>
                        
                        <Text style={{ fontSize: 18, fontWeight: "bold", color: "#9976A7", marginBottom: 8 }}>
                            Email
                        </Text>
                        <Text 
                            style={{ fontSize: 14, color: "#9976A7", textDecorationLine: "underline", marginBottom: 12 }}
                            onPress={() => Linking.openURL("mailto:codered@woost.me")}
                        >
                            codered@woost.me
                        </Text>
                        
                        <Text style={{ fontSize: 18, fontWeight: "bold", color: "#9976A7", marginBottom: 8 }}>
                            Unresolved issues and complaints
                        </Text>
                        <Text style={{ fontSize: 14, color: "#333" }}>
                            If you remain unsatisfied with how we use your data, you may contact the Information Commissioner's Office, Wycliffe House, Water Lane, Wilmslow, Cheshire, SK9 5AF, telephone: 0303 123 1113 (local rate).
                        </Text>
                    </View>
                </View>

                {/* Accept All Button */}
                <TouchableOpacity 
                    onPress={() => setAgreements({ 
                        dataCollection: true, 
                        lawfulBases: true,
                        dataRetention: true,
                        dataProtection: true, 
                    })}
                >
                    <Text style={{ textAlign: "center", color: "#9976A7", fontSize: 16, marginBottom: 16, marginTop: 24 }}>
                        Accept all
                    </Text>
                </TouchableOpacity>

                {/* Next Button */}
                <Button 
                    title="Next" 
                    onPress={() => router.push("/(app)/(home)")} 
                    type="primary" 
                    disabled={!agreements.dataCollection || !agreements.lawfulBases || !agreements.dataRetention || !agreements.dataProtection} 
                />
            </ScrollView>
        </SafeAreaView>
    );
}