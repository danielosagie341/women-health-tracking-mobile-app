import { Stack } from "expo-router";
import { View } from "react-native";

/**
 * Layout component for the History section of the app
 * Provides a Stack navigator for all history-related screens
 */
export default function HistoryLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="cycle-history"
        options={{
          headerShown: false,
          title: "Cycle History",
        }}
      />
    </Stack>
  );
}
