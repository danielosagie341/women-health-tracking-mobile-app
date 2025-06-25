import { Stack } from "expo-router";

export default function BiochemicalDataLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="shbg" />
      <Stack.Screen name="fai" />
      <Stack.Screen name="lh" />
      <Stack.Screen name="fsh" />
      <Stack.Screen name="lh_fsh_ratio" />
      <Stack.Screen name="progesterone" />
      <Stack.Screen name="oestradiol" />
      <Stack.Screen name="dheas" />
      <Stack.Screen name="androstenedione" />
      <Stack.Screen name="anti_mullerian_hormone" />
      <Stack.Screen name="17_hydroxyprogesterone" />
      <Stack.Screen name="prolactin" />
      <Stack.Screen name="tsh" />
    </Stack>
  );
}
