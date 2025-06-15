import { View, Text, Pressable, SafeAreaView } from "react-native";
import { useRouter, useSegments } from "expo-router";
import { HomeIcon, CalendarIcon, FlowerIcon, CogIcon, UserCircleIcon, ClipboardCheckIcon } from "lucide-react-native";

export default function BottomNav() {
    const router = useRouter();
    const segments = useSegments();

    const tabs = [
        { name: "Home", route: "(home)", icon: HomeIcon },
        { name: "Daily Log", route: "(daily)/daily-log", icon: ClipboardCheckIcon },
        { name: "Calendar", route: "(settings)/cycle-calendar-screen", icon: CalendarIcon },
        { name: "History", route: "(history)/cycle-history", icon: ClipboardCheckIcon },
        { name: "PCOS", route: "(profile_setup)/almost-done", icon: FlowerIcon },
        { name: "Me", route: "(me)/profile-page", icon: UserCircleIcon },
    ];

    return (
        <SafeAreaView className="inline-flex-1">
            <View className="flex-row justify-between items-center bg-white py-4 px-6 border-t border-gray-200">
                {tabs.map((tab) => {
                    const isActive = segments.includes(tab.route.split("/").pop());

                    return (
                        <Pressable key={tab.name} onPress={() => router.push(`/(app)/${tab.route}`)} className="flex items-center">
                            <tab.icon size={20} color={isActive ? "purple" : "gray"} />
                            <Text className={`text-xs ${isActive ? "text-purple-500 font-medium" : "text-gray-500"}`}>{tab.name}</Text>
                        </Pressable>
                    );
                })}
            </View>
        </SafeAreaView>
    );
}
