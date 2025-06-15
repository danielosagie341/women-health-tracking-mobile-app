import { Redirect } from 'expo-router';

export default function AppRootIndex() {
  // This will redirect from "/(app)" to "/(app)/(home)"
  return <Redirect href="/(app)/(home)" />;
}
