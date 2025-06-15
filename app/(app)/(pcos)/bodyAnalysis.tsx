import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, Text, View } from "react-native";
import WomanReading from "@/assets/images/woman-reading";
import Button from "@/components/Button";
import { router } from "expo-router";
import BackButton from "@/components/BackButton";

export default function BodyAnalysis() {
        const handleNext = () => {
          
            router.push("/(app)/(pcos)/data-selection-screen");
        };

    return (
        <SafeAreaView className="flex-1 bg-white">
                    <KeyboardAvoidingView 
            behavior={Platform.OS === "ios" ? "padding" : undefined} 
            style={{ flex: 1 }}
        >
            <ScrollView 
                contentContainerStyle={{ flexGrow: 1 }} 
                keyboardShouldPersistTaps="handled"
            >
                <View className="w-full h-full flex flex-col justify-start bg-white mb-16 px-6 py-6">

                    <View className={''}>
                        <BackButton/>
                    </View>

                    {/* Image */}
                    <View className="items-center my-20">
                        <WomanReading />
                    </View>


                    <View className="my-auto">
                        <Text className="font-itimRegular px-4 text-2xl text-black text-center">
                            Please provide us with additional information for analytics
                        </Text>
                    </View>


                    {/* Next Button */}
                    <View className="justify-center mt-16 items-center">
                        <View className="w-1/2">
                            <Button 
                                title="Continue" 
                                type="primary" 
                                onPress={handleNext} 
                            />
                        </View>
                    </View>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>          
        </SafeAreaView>
    );
}
