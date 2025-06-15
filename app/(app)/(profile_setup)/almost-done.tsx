import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, Text, View } from "react-native";
import Ola_Planting from "@/assets/images/ola-planting";
import Button from "@/components/Button";
import { router } from "expo-router";

export default function AlmostDone() {
        const handleNext = () => {
          
            router.push("/(app)/(profile_setup)/cycle-length");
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
                <View className="w-full h-full flex flex-col justify-end bg-white mb-16 px-6 py-6">

                    {/* Image */}
                    <View className="items-center mb-16">
                        <Ola_Planting />
                    </View>

                    
                    {/* Title */}
                    <View className="mb-8">
                        <Text className="font-itimRegular font-bold text-5xl text-primary text-center">
                            Almost done
                        </Text>
                    </View>

                    <View className="mb-12">
                        <Text className="font-itimRegular px-4 text-2xl text-black text-center">
                            We just need to ask a few more questions to finish up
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
