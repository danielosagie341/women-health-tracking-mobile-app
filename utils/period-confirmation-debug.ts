import AsyncStorage from "@react-native-async-storage/async-storage";

// Utility functions for debugging and managing period confirmations

export const getConfirmedPeriods = async (userId: string): Promise<Record<string, any>> => {
  try {
    const confirmedPeriodsKey = `confirmed_periods_${userId}`;
    const existingConfirmed = await AsyncStorage.getItem(confirmedPeriodsKey);
    return existingConfirmed ? JSON.parse(existingConfirmed) : {};
  } catch (error) {
    return {};
  }
};

export const clearConfirmedPeriods = async (userId: string): Promise<void> => {
  try {
    const confirmedPeriodsKey = `confirmed_periods_${userId}`;
    await AsyncStorage.removeItem(confirmedPeriodsKey);
  } catch (error) {
    console.error("Error clearing confirmed periods:", error);
  }
};

export const confirmPeriodManually = async (userId: string, date: string, occurred: boolean): Promise<void> => {
  try {
    const confirmedPeriodsKey = `confirmed_periods_${userId}`;
    const existingConfirmed = await AsyncStorage.getItem(confirmedPeriodsKey);
    const confirmedPeriods = existingConfirmed ? JSON.parse(existingConfirmed) : {};
    
    confirmedPeriods[date] = { occurred, confirmedAt: new Date().toISOString() };
    await AsyncStorage.setItem(confirmedPeriodsKey, JSON.stringify(confirmedPeriods));
  } catch (error) {
    console.error("Error manually confirming period:", error);
  }
};
