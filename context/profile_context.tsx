import React, { createContext, useState, useContext, useEffect, useCallback, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, AppState } from "react-native";
import { useAuth } from "@/context/auth_context";
import {
  formatDateToLocalYMD,
  parseDateStringToUTCDate, // Ensure this is imported
  addDays as calendarAddDays,
  getDatesBetween,
} from "@/utils/calendar-utils";
// Import the simplified monthly period service
import {
  MonthlyPeriodRecord,
  DailyCycleData,
  PeriodPrediction,
  getMonthlyPeriodRecord,
  getMonthlyPeriodRecords,
  createMonthlyPeriodRecord,
  updateMonthlyPeriodRecord,
  findMostRecentHistoricalDate,
  formatDateToYMD,
  normalizePeriodDayField,
  calculatePrediction,
  filterPredictions
} from "@/sevices/monthly-period.service";
import { v4 as uuidv4 } from 'uuid'; // Ensure uuid is installed: npm install uuid @types/uuid

// Import the new utilities at the top of your file
import { calculateCyclePhases, calculateTotalCycleDays } from '@/utils/cycle-phases';
import * as PeriodPredictionService from "@/sevices/period-prediction.service";
import { groupPeriodDaysIntoCycles } from "@/utils/period-length-calculator";


// ====================================================================
// SIMPLE HELPER FUNCTIONS
// ====================================================================

/**
 * Format a Date to midday UTC ISO string for consistent storage
 */
const formatToMiddayUTCString = (date: Date): string => {
  const d = new Date(date);
  d.setUTCHours(12, 0, 0, 0);
  return d.toISOString();
};

// Helper function to safely extract boolean from potentially nested object
const extractBooleanValue = (value: any): boolean => {
    if (typeof value === 'boolean') {
        return value;
    }
    if (typeof value === 'object' && value !== null) {
        if ('isPeriodDay' in value) {
            return Boolean(value.isPeriodDay);
        }
        return Boolean(value);
    }
    if (typeof value === 'string') {
        return value.toLowerCase() === 'true';
    }
    if (typeof value === 'number') {
        return value !== 0;
    }
    return false;
};


// Helper function to safely extract number from various input types
const extractNumberValue = (value: any): number => {
    if (typeof value === 'number' && !isNaN(value)) {
        return value;
    }
    if (typeof value === 'string') {
        const parsed = parseFloat(value);
        return isNaN(parsed) ? 0 : parsed;
    }
    // For objects or other types, or if null/undefined, default to 0
    return 0; 
};

const groupDatesByMonth = (dates: (Date | string)[]): Record<string, Date[]> => {
  return dates.reduce((acc, date) => {
    // Convert string to Date if needed
    const d = typeof date === "string" ? new Date(date) : date;
    if (!(d instanceof Date) || isNaN(d.getTime())) {
      console.warn("groupDatesByMonth: Skipping invalid date", date);
      return acc;
    }
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const key = `${year}-${month}`;
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(d);
    return acc;
  }, {} as Record<string, Date[]>);
};

/**
 * Ensures that the start date is not after the end date for a phase.
 * If endDate is before startDate, it adjusts endDate to be the same as startDate.
 * Expects ISO date strings and returns ISO date strings.
 */
const ensureValidPhaseRange = (startDate: string, endDate: string): { startDate: string, endDate: string } => {
  if (!startDate || !endDate) {
    // If either is missing, can't determine a valid range, return as is or handle error
    // For now, returning them, assuming upstream logic might make them undefined intentionally
    return { startDate, endDate };
  }
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    // Invalid date strings provided
    console.warn("ensureValidPhaseRange: Invalid date strings provided", { startDate, endDate });
    return { startDate, endDate }; // Or throw error
  }

  if (end < start) {
    console.warn(`ensureValidPhaseRange: endDate (${endDate}) was before startDate (${startDate}). Adjusting endDate to match startDate.`);
    return { startDate, endDate: startDate }; // Adjusting endDate to be same as startDate
  }
  return { startDate, endDate };
};


/**
 * Parse ISO string to local date set to midnight
 */
const parseISOToLocalDateMidnight = (isoString: string): Date => {
  const date = new Date(isoString);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0);
};

/**
 * Format date to display format (e.g., "Jan 15")
 */
const formatDateToMonthDay = (dateString: string): string => {
  if (!dateString) return "";
  const localDate = parseISOToLocalDateMidnight(dateString);
  if (isNaN(localDate.getTime())) return "Invalid Date";
  return localDate.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

// Helper function to add days to a date
const addDays = (date: Date, days: number): Date => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const parseNumberOrDefault = (value: any, defaultValue: number = 0): number => {
    if (typeof value === 'number' && !isNaN(value)) {
        return value;
    }
    if (typeof value === 'string') {
        const parsed = parseFloat(value);
        return !isNaN(parsed) ? parsed : defaultValue;
    }
    return defaultValue;
};

const formatToStartOfDayUTCString = (date: Date): string => {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
};

const formatToEndOfDayUTCString = (date: Date): string => {
  const d = new Date(date);
  d.setUTCHours(23, 59, 59, 999);
  return d.toISOString();
};
  
const getDatesInRange = (startDate: Date, endDate: Date): Date[] => {
  if (!(startDate instanceof Date) || isNaN(startDate.getTime())) {
    console.warn("getDatesInRange: Invalid startDate", startDate);
    return [];
  }
  if (!(endDate instanceof Date) || isNaN(endDate.getTime())) {
    console.warn("getDatesInRange: Invalid endDate", endDate);
    return [];
  }
  const dates: Date[] = [];
  let currentDate = new Date(startDate);
  while (currentDate <= endDate) {
    dates.push(new Date(currentDate));
    currentDate.setDate(currentDate.getDate() + 1);
  }
  return dates;
};

// Helper function to safely parse date strings (YYYY-MM-DD or ISO) into local Date objects at midnight
const parseDateString = (dateString: string | undefined | null): Date => {
  if (!dateString) return new Date(NaN);

  // Fallback to parsing as a full ISO string (or other formats Date constructor handles)
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return new Date(NaN);
  // Normalize to UTC midnight to avoid timezone shifts
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};




// ====================================================================
// NOTIFICATION TYPES
// ====================================================================

export type NotificationType = 'general' | 'period' | 'fertility' | 'ovulation' | 'test' | null;

export interface Notification {
  id: string; // Unique ID
  title: string;
  message: string;
  date: string; // ISO date string
  read: boolean;
  type: NotificationType;
  // Optional: Add any other relevant fields, e.g., action, data for navigation
  action?: string; 
  actionData?: Record<string, any>;
}

// ====================================================================
// USER PROFILE TYPES
// ====================================================================

  export interface UserProfile {
    _id: string;
    cycleLength: number;
    periodLength: number;
    startDate?: string; // Last period start date ISO string
    isPredictionsEnabled: boolean;
    // Other basic profile fields
    phoneNumber: string;
    DOB: string;
    weight: number;
    height: number;
    ethnicity: string;
    image: string;
    location: string;
    address: string;
  }

  export interface CycleDetails {
    currentCycleStartDate?: string;
    currentCycleEndDate?: string;
    predictedNextPeriodStartDate?: string;
    predictedNextPeriodEndDate?: string;
    estimatedOvulationDate?: string;
    fertileWindowStart?: string;
    fertileWindowEnd?: string;
    currentCycleLength?: number;
    averageCycleLength?: number; // Or from profile if not dynamically calculated
    currentPeriodLength?: number;
    averagePeriodLength?: number; // Or from profile
    currentDayOfCycle?: number;
    currentPhase?: 'menstrual' | 'follicular' | 'ovulatory' | 'luteal' | 'unknown';
  }  

  // Extend the DailyCycleData interface to include the numberOfPads property
  interface ExtendedDailyCycleData extends DailyCycleData {
    numberOfPads?: number;
  }

  export interface HistoricalCycleAnalysis {
  selectedRecord: MonthlyPeriodRecord; // The specific historical record being analyzed
  cyclesTrackedUpToSelected: number;
  averageCycleLengthUpToSelected: number;
  averagePeriodLengthUpToSelected: number;
  // totalPeriodDaysUpToSelected: number; // Clarify if this is needed and how it's defined
  // Phases (follicular, ovulatory, luteal) will be directly from selectedRecord
}

  export interface UserProfileContextProps {
    // Basic profile management
    userProfile: UserProfile;
    // Change return type to match implementation
    updateUserProfile: (updates: Partial<UserProfile>) => Promise<UserProfile>;
    isLoadingProfile: boolean;
    
    // Period tracking core functionality
    // Updated signature for logPeriodDay
    logPeriodDay: (
      date: Date, 
      dailyDetails: { 
        isPeriodDay: boolean; 
        symptoms?: string[]; 
        mood?: string; 
        notes?: string; 
        numberOfPads?: number; 
      }
    ) => Promise<MonthlyPeriodRecord | null>;
    getPrediction: () => Promise<PeriodPrediction[] | null>; // Corrected return type
    isPeriodActive: () => boolean;
    startNewPeriod: (date: Date) => Promise<MonthlyPeriodRecord | null>;
    endCurrentPeriod: (date: Date) => Promise<MonthlyPeriodRecord | null>;
    confirmPeriodOccurred: (startDate: Date, endDate: Date) => Promise<boolean>;
    togglePredictions: (enabled: boolean) => Promise<void>; // Added togglePredictions
    saveDeclinedPeriodDay: (dateString: string) => Promise<boolean>;
    isDateDeclined: (dateString: string) => Promise<boolean>;
    // Monthly data management
    getMonthlyData: (year: number, month: number) => Promise<MonthlyPeriodRecord | null>;
    // Update signature to match saveMonthlyRecordToBackend
    saveMonthlyData: (data: MonthlyPeriodRecord) => Promise<MonthlyPeriodRecord | null>;
    
    // Cache management
    monthlyDataCache: Map<string, MonthlyPeriodRecord>;
    clearCache: () => void;
    invalidateMonth: (year: number, month: number) => void;
    
    // Add the missing function - just checks cache without API call
    getMonthlyDataFromCache: (year: number, month: number) => MonthlyPeriodRecord | undefined;
      
    // Update this line to add the memoized version
    saveDailyCycleData: (date: Date, data: Partial<ExtendedDailyCycleData>) => Promise<boolean>;
    getDailyCycleData: (date: Date) => Promise<ExtendedDailyCycleData | null>;
    memoizedGetDailyCycleData: (date: Date) => Promise<ExtendedDailyCycleData | null>;
    loadNotifications: () => Promise<void>; // This was a placeholder, ensure it\'s correctly handled
    
    // Formatting helpers
    formatDateToMonthDay: (dateString: string) => string;

    // Calendar navigation functions
    selectedMonth: Date;
    setSelectedMonth: (date: Date) => void;
    isHistoricalMonth: (date: Date) => boolean; // Updated to take Date parameter
    isDateHistorical: (date: Date) => boolean; // Added for individual date checks
    
    // Enhanced calendar data support
    loadMonthlyData: (year: number, month: number) => Promise<void>;
    loadCycleData: () => Promise<void>;
    monthlyData: MonthlyPeriodRecord | null;
    isLoadingMonthlyData: boolean;
    cacheVersion: number; // Track cache changes for React re-renders
    
    // New function to get most recent historical date
    getMostRecentHistoricalDateForPredictions: () => Promise<string | null>;

    // Debugging
    logMonthlyDataCache: () => void; 
  }



  export interface UserProfileContextType {
    // Basic profile management
    userProfile: UserProfile;
    updateUserProfile: (updates: Partial<UserProfile>) => Promise<UserProfile>;
    isLoadingProfile: boolean;
    
    // Period tracking core functionality
    logPeriodDay: (
      date: Date, 
      dailyDetails: { 
        isPeriodDay: boolean; 
        symptoms?: string[]; 
        mood?: string; 
        notes?: string; 
        numberOfPads?: number; 
      }
    ) => Promise<MonthlyPeriodRecord | null>;
    getPrediction: () => Promise<PeriodPrediction[] | null>;
    isPeriodActive: () => boolean;
    startNewPeriod: (date: Date) => Promise<MonthlyPeriodRecord | null>;
    endCurrentPeriod: (date: Date) => Promise<MonthlyPeriodRecord | null>;
    confirmPeriodOccurred: (startDate: Date, endDate: Date) => Promise<boolean>;
    togglePredictions: (enabled: boolean) => Promise<void>;

    // Monthly data management
    getMonthlyData: (year: number, month: number) => Promise<MonthlyPeriodRecord | null>;
    saveMonthlyData: (data: MonthlyPeriodRecord) => Promise<MonthlyPeriodRecord | null>;
    
    // Cache management
    monthlyDataCache: Map<string, MonthlyPeriodRecord>;
    clearCache: () => void;
    invalidateMonth: (year: number, month: number) => void;
    getMonthlyDataFromCache: (year: number, month: number) => MonthlyPeriodRecord | undefined;
    checkIfPredictionConfirmed: (predictionDate: string) => Promise<boolean>;
    saveDailyCycleData: (date: Date, data: Partial<ExtendedDailyCycleData>) => Promise<boolean>;
    getDailyCycleData: (date: Date) => Promise<ExtendedDailyCycleData | null>;
    memoizedGetDailyCycleData: (date: Date) => Promise<ExtendedDailyCycleData | null>;
    
    // Formatting helpers
    formatDateToMonthDay: (dateString: string) => string;

    // Calendar navigation functions
    selectedMonth: Date;
    setSelectedMonth: (date: Date) => void;
    isHistoricalMonth: (date: Date) => boolean; // Updated to take Date parameter
    isDateHistorical: (date: Date) => boolean; // Added for individual date checks
    
    // Enhanced calendar data support
    loadMonthlyData: (year: number, month: number) => Promise<void>;
    loadCycleData: () => Promise<void>;
    monthlyData: MonthlyPeriodRecord | null;
    isLoadingMonthlyData: boolean;
    cacheVersion: number; // Track cache changes for React re-renders
    currentCycleDetails: CycleDetails;
    isLoadingCurrentCycleDetails: boolean; // <-- Add this
    calculateCurrentCycleDetails: () => Promise<void>;
    getHistoricalCycleData: () => { cycleLength: number, periodLength: number };
  
    getMostRecentHistoricalDateForPredictions: () => Promise<string | null>;
    saveDeclinedPeriodDay: (dateString: string) => Promise<boolean>;
    isDateDeclined: (dateString: string) => Promise<boolean>;
    // Debugging
    logMonthlyDataCache: () => void; 

    // Notification Management
    notifications: Notification[];
    isLoadingNotifications: boolean;
    hasUnreadNotifications: boolean;
    loadNotifications: () => Promise<void>; 
    addNotification: (notificationData: Omit<Notification, 'id' | 'date' | 'read'>) => Promise<Notification | null>;
    addNotificationsBatch: (newNotificationsData: Notification[]) => Promise<void>;
    markNotificationAsRead: (notificationId: string) => Promise<void>;
    markAllNotificationsAsRead: () => Promise<void>;
    deleteNotification: (notificationId: string) => Promise<void>;
    deleteAllNotifications: () => Promise<void>;
    getAllPredictions: (includePast?: boolean) => Promise<PeriodPrediction[] | null>;
    getOverduePredictedPeriods: () => Promise<string[]>;
  
    // Historical cycle analysis
    historicalCycleAnalysis: HistoricalCycleAnalysis | null;
    isLoadingHistoricalAnalysis: boolean;
    loadHistoricalCycleAnalysis: (selectedHistoricalRecord: MonthlyPeriodRecord) => Promise<void>;
    testContextProp: string; // Added for testing
  }


// ====================================================================
// CONTEXT PROVIDER
// ====================================================================


const UserProfileContext = createContext<UserProfileContextType | null>(null); // Use UserProfileContextType

const ASYNC_STORAGE_NOTIFICATIONS_KEY_PREFIX = 'user_notifications_list_';

export const UserProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [monthlyDataCache, setMonthlyDataCache] = useState<Map<string, MonthlyPeriodRecord>>(new Map());
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());
  const [monthlyData, setMonthlyData] = useState<MonthlyPeriodRecord | null>(null);
  const [isLoadingMonthlyData, setIsLoadingMonthlyData] = useState<boolean>(false);
  const [cacheVersion, setCacheVersion] = useState<number>(0);
  const [successfullySavedPredictionKeys, setSuccessfullySavedPredictionKeys] = useState<Set<string>>(new Set());

  // Inside UserProfileProvider
const [historicalCycleAnalysis, setHistoricalCycleAnalysis] = useState<HistoricalCycleAnalysis | null>(null);
const [isLoadingHistoricalAnalysis, setIsLoadingHistoricalAnalysis] = useState<boolean>(false);
  interface PredictionData {
  date: string; // ISO date string, e.g., "2025-07-15"
  type: 'period_start' | 'period_end' | 'ovulation' | 'fertile_window_start' | 'fertile_window_end';
  // You could add more properties like a description or confidence level
  description?: string;
}


const [lastDailyCheck, setLastDailyCheck] = useState<string | null>(null);

useEffect(() => {
  // Force refresh of most recent historical date when component mounts
  const refreshMostRecentDate = async () => {
    console.log("🔄 Calendar View mounted - refreshing most recent historical date");
    const updatedDate = await getMostRecentHistoricalDateForPredictions();
    console.log(`📅 Most recent historical date: ${updatedDate || 'none found'}`);
    
    if (updatedDate) {
      // Force cycle details refresh if needed
      calculateCurrentCycleDetails();
    }
  };
  
  refreshMostRecentDate();
}, []);


useEffect(() => {
  // Function to check if we need to run daily update
  const checkIfDailyUpdateNeeded = async () => {
    const today = formatDateToLocalYMD(new Date());
    
    // Only run if we haven't checked today
    if (lastDailyCheck !== today) {
      console.log("📆 Running daily update of historical period data");
      await getMostRecentHistoricalDateForPredictions();
      setLastDailyCheck(today);
    }
  };
  
  // Check immediately when app starts
  checkIfDailyUpdateNeeded();
  
  // Set a timer to check every hour while app is running
  // This ensures it will run once per day even if app stays open
  const intervalId = setInterval(checkIfDailyUpdateNeeded, 60 * 60 * 1000);
  
  return () => clearInterval(intervalId);
}, [lastDailyCheck]);

// Add after the getPrediction function
const savePredictionsInBackground = (predictions: PeriodPrediction[]): void => {
  // Use setTimeout to make this non-blocking
  setTimeout(() => {
    savePredictionsToBackend(predictions)
      .then(() => console.log("✅ Predictions saved to backend successfully in background"))
      .catch(error => console.error("❌ Background save of predictions failed:", error));
  }, 100);
};

interface CycleDetails {
  currentCycleStartDate?: string; // ISO date string
  currentCycleEndDate?: string;   // ISO date string (actual or predicted)
  predictedNextPeriodStartDate?: string; // ISO date string
  predictedNextPeriodEndDate?: string;   // ISO date string
  estimatedOvulationDate?: string; // ISO date string
  fertileWindowStart?: string; // ISO date string
  fertileWindowEnd?: string;   // ISO date string
  currentCycleLength?: number; // in days
  averageCycleLength?: number; // in days
  currentPeriodLength?: number; // in days
  averagePeriodLength?: number; // in days
  currentDayOfCycle?: number;
  currentPhase?: 'menstrual' | 'follicular' | 'ovulatory' | 'luteal' | 'unknown';
}
   const [predictions, setPredictions] = useState<PredictionData[]>([]);
  const [currentCycleDetails, setCurrentCycleDetails] = useState<CycleDetails>({ /* initial state */ });
   const [isLoadingCurrentCycleDetails, setIsLoadingCurrentCycleDetails] = useState<boolean>(false); // <-- Add this state
  const isProcessingCycleCalcsRef = useRef(false); // Assuming this ref exists
  const [isLoading, setIsLoading] = useState<boolean>(true); // Or false, depending on initial logic
  
  // Notification States
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false);
  const [lastPredictionUpdate, setLastPredictionUpdate] = useState<number>(0);
  const PREDICTION_UPDATE_INTERVAL = 3600000; // 1 hour in milliseconds
  const [userProfile, setUserProfile] = useState<UserProfile>({
    _id: "",
    cycleLength: 28,
    periodLength: 5,
    isPredictionsEnabled: true,
    phoneNumber: "",
    DOB: "",
    weight: 0,
    height: 0,
    ethnicity: "",
    image: "",
    location: "",
    address: ""
  });


    // Ensure isPredictionsEnabled is derived correctly, e.g., from userProfile
  const isPredictionsEnabled = userProfile.isPredictionsEnabled ?? false;

  // Add this near your other useEffects
  useEffect(() => {
    // Function to handle app coming to foreground
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === 'active') {
        // App has come to the foreground
        console.log("📱 App resumed - checking for updated period data");
        getMostRecentHistoricalDateForPredictions();
      }
    };

    // Modern API returns a subscription object
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    
    return () => {
      // Call remove() on the subscription instead of using removeEventListener
      subscription.remove();
    };
  }, []);


  const calculateCurrentCycleDetails = async (
  override?: { cycleLength: number; periodLength: number }
): Promise<void> => {
  if (isProcessingCycleCalcsRef.current) {
    console.log("🔄 calculateCurrentCycleDetails: Calculation already in progress. Skipping.");
    return;
  }
  
  console.log("🔄 calculateCurrentCycleDetails: Starting calculation");
  isProcessingCycleCalcsRef.current = true;
  setIsLoadingCurrentCycleDetails(true);

  try {
    // Get the latest cycle data from the server first
    let serverCycleData = null;
    try {
      const token = await AsyncStorage.getItem("userToken");
      if (token) {
        const response = await fetch(
          `https://woost-backend-server.onrender.com/api/v1/cycle-data/${user?._id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        
        if (response.ok) {
          const data = await response.json();
          if (data.success && data.data) {
            serverCycleData = data.data;
            console.log("📊 Fetched latest cycle data from server:", serverCycleData);
          }
        }
      }
    } catch (error) {
      console.error("❌ Error fetching latest cycle data:", error);
    }
    
    const mostRecentStartDate = await getMostRecentHistoricalDateForPredictions();
    
    if (!mostRecentStartDate) {
      console.log("❌ No historical data found for cycle calculations");
      setCurrentCycleDetails({});
      return;
    }
    
    const lastPeriodStartDateString = mostRecentStartDate;
    const lastPeriodStartDate = parseDateString(lastPeriodStartDateString);
    
    console.log(`✅ Using historical start date: ${lastPeriodStartDateString}`);

    // --- Calculate latest cycle length from period history ---
    const allPeriodDays = Array.from(monthlyDataCache.values())
      .flatMap((month: any) => (month && month.dailyRecords ? month.dailyRecords : []))
      .filter((r: any) => r.isPeriodDay)
      .map((r: any) => new Date(r.date))
      .sort((a, b) => a.getTime() - b.getTime());

    let calculatedCycleLength: number | undefined = undefined;
    if (allPeriodDays.length >= 2) {
      const last = allPeriodDays[allPeriodDays.length - 1];
      const prev = allPeriodDays[allPeriodDays.length - 2];
      calculatedCycleLength = Math.round((last.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      console.log("📊 Calculated cycle length from history:", calculatedCycleLength);
    }
    
    // Use overrides first, then server data, then local profile
    let cycleLength: number;
    let periodLength: number;

    if (override) {
      console.log("📊 Using overridden cycle/period length for calculation:", override);
      cycleLength = override.cycleLength;
      periodLength = override.periodLength;
    } else if (serverCycleData) {
      console.log("📊 Using server cycle/period length for calculation:", {
        cycleLength: serverCycleData.cycleLength,
        periodLength: serverCycleData.periodLength
      });
      cycleLength = serverCycleData.cycleLength;
      periodLength = serverCycleData.periodLength;
      
      // Update local state to match server
      setUserProfile(prev => ({
        ...prev,
        cycleLength: cycleLength,
        periodLength: periodLength
      }));
    } else {
      console.log("📊 Using profile cycle/period length for calculation from userProfile state.");
      cycleLength = userProfile.cycleLength || 28;
      periodLength = userProfile.periodLength || 5;
    }
    
    console.log(`📊 Using definitive cycle length: ${cycleLength}, period length: ${periodLength}`);
    
    if (!cycleLength || cycleLength <= 0 || !periodLength || periodLength <= 0) {
      console.log("🔄 calculateCurrentCycleDetails: Invalid calculated cycle/period data", { cycleLength, periodLength });
      if (!userProfile?.cycleLength || userProfile.cycleLength <= 0 || !userProfile?.periodLength || userProfile.periodLength <= 0) {
        console.log("🔄 calculateCurrentCycleDetails: Invalid profile data too, cannot calculate");
        setCurrentCycleDetails({});
        return;
      }
    }

    const today = new Date(); 
    const todayUTC = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));

    const diffTime = todayUTC.getTime() - lastPeriodStartDate.getTime();
    let currentDayOfCycle = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
    
    let currentPhase: CycleDetails['currentPhase'] = 'unknown';
    let currentCycleStartDate = lastPeriodStartDateString;
    let currentCycleEndDate = formatDateToYMD(addDays(lastPeriodStartDate, cycleLength - 1));

    if (currentDayOfCycle > cycleLength) {
      const firstPredictionStartDate = predictions.find(p => p.type === 'period_start')?.date;
      if (firstPredictionStartDate) {
        const predictedCycleStartDate = parseDateString(firstPredictionStartDate);
        if (!isNaN(predictedCycleStartDate.getTime()) && todayUTC >= predictedCycleStartDate) {
          currentCycleStartDate = firstPredictionStartDate;
          const newDiffTime = todayUTC.getTime() - predictedCycleStartDate.getTime();
          currentDayOfCycle = Math.floor(newDiffTime / (1000 * 60 * 60 * 24)) + 1;
          currentCycleEndDate = formatDateToYMD(addDays(predictedCycleStartDate, cycleLength - 1));
        } else {
          console.warn(`🔄 calculateCurrentCycleDetails: Day ${currentDayOfCycle} exceeds cycle length ${cycleLength}, but next prediction is in the future. Phase might be inaccurate.`);
        }
      } else {
        console.warn(`🔄 calculateCurrentCycleDetails: Day ${currentDayOfCycle} exceeds cycle length ${cycleLength}, and no predictions available for rollover. Phase might be inaccurate.`);
      }
    }

    // --- NEW ROBUST PHASE CALCULATION ---
    if (currentDayOfCycle >= 1 && currentDayOfCycle <= cycleLength) {
      // 1. Menstrual Phase
      if (currentDayOfCycle <= periodLength) {
        currentPhase = 'menstrual';
      } else {
        // 2. Estimate Ovulation Day with fallback for short cycles
        let ovulationDay = cycleLength - 14; // Standard clinical assumption
        if (ovulationDay <= periodLength) {
          // Fallback for short/long cycles: Ovulation is roughly in the middle of the non-period days
          const daysAfterPeriod = cycleLength - periodLength;
          ovulationDay = periodLength + Math.round(daysAfterPeriod / 2);
        }
        ovulationDay = Math.max(ovulationDay, periodLength + 1); // Ensure it's at least one day after the period

        // 3. Define Ovulatory Window (e.g., 4 days)
        const ovulationWindowStart = Math.max(periodLength + 1, ovulationDay - 2);
        const ovulationWindowEnd = Math.min(cycleLength - 1, ovulationDay + 1);

        // 4. Determine current phase based on the calculated windows
        if (currentDayOfCycle < ovulationWindowStart) {
          currentPhase = 'follicular';
        } else if (currentDayOfCycle >= ovulationWindowStart && currentDayOfCycle <= ovulationWindowEnd) {
          currentPhase = 'ovulatory';
        } else {
          currentPhase = 'luteal';
        }
      }
    } else {
      // Handle cases where currentDayOfCycle is outside the 1-cycleLength range
      if (currentDayOfCycle > cycleLength) {
          console.warn(`🔄 calculateCurrentCycleDetails: Day ${currentDayOfCycle} exceeds cycle length ${cycleLength}. Phase might be inaccurate.`);
      }
      if (currentDayOfCycle < 1) {
          console.warn(`🔄 calculateCurrentCycleDetails: Calculated day ${currentDayOfCycle} is before the cycle start. Phase will be 'unknown'.`);
      }
      currentPhase = 'unknown';
    }
    // --- END OF NEW PHASE CALCULATION ---

    let predictedNextPeriodStartDate: string | undefined = undefined;
    let predictedNextPeriodEndDate: string | undefined = undefined;
    let estimatedOvulationDate: string | undefined = undefined;
    let fertileWindowStart: string | undefined = undefined;
    let fertileWindowEnd: string | undefined = undefined;

    if (predictions && predictions.length > 0) {
      const relevantPeriodStartPrediction = predictions.find(p => {
        if (p.type === 'period_start') {
          const pDate = parseDateString(p.date);
          return !isNaN(pDate.getTime()) && pDate >= lastPeriodStartDate;
        }
        return false;
      });
      
      if(relevantPeriodStartPrediction) {
        predictedNextPeriodStartDate = relevantPeriodStartPrediction.date;
        const nextCycleStartDate = parseDateString(predictedNextPeriodStartDate);
        if (!isNaN(nextCycleStartDate.getTime())) {
          predictedNextPeriodEndDate = formatDateToYMD(addDays(nextCycleStartDate, periodLength - 1));
        }
      }
    }

    if (!estimatedOvulationDate && currentDayOfCycle) {
      const baseDateForFallback = parseDateString(currentCycleStartDate);
      if(!isNaN(baseDateForFallback.getTime())) {
        const fallbackOvulationDay = cycleLength - 14;
        if (fallbackOvulationDay > 0) {
          estimatedOvulationDate = formatDateToYMD(addDays(baseDateForFallback, fallbackOvulationDay - 1));
        }
      }
    }
    
    if (!fertileWindowStart && estimatedOvulationDate) {
      const ovDate = parseDateString(estimatedOvulationDate);
      if(!isNaN(ovDate.getTime())){
        fertileWindowStart = formatDateToYMD(addDays(ovDate, -5));
        fertileWindowEnd = formatDateToYMD(addDays(ovDate, 1));
      }
    }

    const newCycleDetails: CycleDetails = {
      currentCycleStartDate: currentCycleStartDate,
      currentCycleEndDate: currentCycleEndDate,
      predictedNextPeriodStartDate: predictedNextPeriodStartDate,
      predictedNextPeriodEndDate: predictedNextPeriodEndDate,
      estimatedOvulationDate: estimatedOvulationDate,
      fertileWindowStart: fertileWindowStart,
      fertileWindowEnd: fertileWindowEnd,
      currentCycleLength: cycleLength,
      averageCycleLength: cycleLength,
      currentPeriodLength: periodLength,
      averagePeriodLength: periodLength,
      currentDayOfCycle: currentDayOfCycle,
      currentPhase: currentPhase,
    };
    
    console.log("🔄 calculateCurrentCycleDetails: Calculated new details:", newCycleDetails);
    setCurrentCycleDetails(newCycleDetails);

  } catch (error) {
    console.error("❌ calculateCurrentCycleDetails: Error during calculation:", error);
    setCurrentCycleDetails({});
  } finally {
    setIsLoadingCurrentCycleDetails(false);
    isProcessingCycleCalcsRef.current = false;
    console.log("🔄 calculateCurrentCycleDetails: Calculation finished.");
  }
};

// To track dates that were explicitly confirmed as NOT period days
const saveDeclinedPeriodDay = async (dateString: string): Promise<boolean> => {
  try {
    // Get existing declined dates from storage
    const storedDatesJson = await AsyncStorage.getItem("declinedPeriodDates");
    let declinedDates: string[] = storedDatesJson ? JSON.parse(storedDatesJson) : [];
    
    // Add the new date if it's not already in the list
    if (!declinedDates.includes(dateString)) {
      declinedDates.push(dateString);
      // Store back to AsyncStorage
      await AsyncStorage.setItem("declinedPeriodDates", JSON.stringify(declinedDates));
      console.log(`Saved declined period date: ${dateString}`);
    }
    
    return true;
  } catch (error) {
    console.error("Error saving declined period date:", error);
    return false;
  }
};

// Add this function to check if a date was already declined
const isDateDeclined = async (dateString: string): Promise<boolean> => {
  try {
    const storedDatesJson = await AsyncStorage.getItem("declinedPeriodDates");
    if (!storedDatesJson) return false;
    
    const declinedDates: string[] = JSON.parse(storedDatesJson);
    return declinedDates.includes(dateString);
  } catch (error) {
    console.error("Error checking if date was declined:", error);
    return false;
  }
};
  
  const getNextPeriodStartDate = useCallback((): string | null => {
    if (!userProfile.startDate || !userProfile.cycleLength || !isPredictionsEnabled) {
      return null;
    }
    const today = formatDateToLocalYMD(new Date());
    const futurePeriodStartPredictions = predictions
      .filter(p => p.type === 'period_start' && p.date >= today) // Filter by type and use p.date
      .sort((a, b) => a.date.localeCompare(b.date)); // Sort using .date

    if (futurePeriodStartPredictions.length > 0) {
      return futurePeriodStartPredictions[0].date; // Return the .date property
    }
    
    // Fallback if no future predictions in the array
    if (userProfile.startDate && userProfile.cycleLength > 0) {
        try {
            const lastPeriodDateObj = new Date(userProfile.startDate);
            if (isNaN(lastPeriodDateObj.getTime())) {
                console.warn("UserProfileContext: Invalid lastPeriodDate in userProfile:", userProfile.startDate);
                return null;
            }
            // Calculate next period start date based on the last period and cycle length
            const nextPeriodDateObj = new Date(lastPeriodDateObj.setDate(lastPeriodDateObj.getDate() + userProfile.cycleLength));
            return formatDateToLocalYMD(nextPeriodDateObj);
        } catch (e) {
            console.error("UserProfileContext: Error calculating next period from lastPeriodDate:", e);
            return null;
        }
    }
    return null;
  }, [userProfile.startDate, userProfile.cycleLength, userProfile.startDate, isPredictionsEnabled, predictions]);


  

// Helper to transform PeriodPrediction[] from the service to PredictionData[] for UI state
const transformPeriodPredictionsToPredictionData = (
  periodPredictions: PeriodPrediction[]
): PredictionData[] => {
  const allPredictionData: PredictionData[] = [];
  periodPredictions.forEach(pp => {
    if (pp.nextPeriodStartDate) {
      allPredictionData.push({
        date: pp.nextPeriodStartDate,
        type: 'period_start',
        description: `Predicted Period Start (Cycle ${pp.cycleNumber})`,
      });
    }
    if (pp.nextPeriodEndDate) {
      allPredictionData.push({
        date: pp.nextPeriodEndDate,
        type: 'period_end',
        description: `Predicted Period End (Cycle ${pp.cycleNumber})`,
      });
    }
    // Assuming PeriodPrediction from your service includes ovulationDate
    if (pp.ovulationDate) {
      allPredictionData.push({
        date: pp.ovulationDate,
        type: 'ovulation',
        description: `Predicted Ovulation (Cycle ${pp.cycleNumber})`,
      });
    }
    if (pp.fertileWindowStartDate) {
      allPredictionData.push({
        date: pp.fertileWindowStartDate,
        type: 'fertile_window_start',
        description: `Fertile Window Starts (Cycle ${pp.cycleNumber})`,
      });
    }
    if (pp.fertileWindowEndDate) {
      allPredictionData.push({
        date: pp.fertileWindowEndDate,
        type: 'fertile_window_end',
        description: `Fertile Window Ends (Cycle ${pp.cycleNumber})`,
      });
    }
  });
  return allPredictionData;
};


const getHistoricalCycleData = (): { cycleLength: number, periodLength: number } => {
  const defaultCycleLength = userProfile?.cycleLength || 28;
  const defaultPeriodLength = userProfile?.periodLength || 5;
  
  try {
    // Get all monthly records and sort by date (most recent first)
    const records = Array.from(monthlyDataCache.values())
      // Only include records that have an actualPeriodStartDate
      .filter(record => record && record.actualPeriodStartDate !== undefined && record.actualPeriodStartDate !== null)
      .sort((a, b) => {
        // Sort by year and month, most recent first
        const dateA = new Date(a.year, a.month - 1);
        const dateB = new Date(b.year, b.month - 1);
        return dateB.getTime() - dateA.getTime();
      });
    
    if (records.length === 0) {
      console.log("📊 No historical records found, using defaults");
      return { cycleLength: defaultCycleLength, periodLength: defaultPeriodLength };
    }

    // 1. Get most recent period length
    let recentPeriodLength = defaultPeriodLength;
    for (const record of records) {
      if (record.periodLength && record.periodLength > 0) {
        recentPeriodLength = record.periodLength;
        console.log(`📊 Found recent period length: ${recentPeriodLength} days`);
        break;
      }
    }

    // 2. Calculate cycle length from last two period start dates
     let calculatedCycleLength = defaultCycleLength;
    
    // Make sure we have at least 2 records with start dates
    if (records.length >= 2 && records[0].actualPeriodStartDate && records[1].actualPeriodStartDate) {
      // Type safety: We've already filtered out records without actualPeriodStartDate
      const mostRecentDate = new Date(records[0].actualPeriodStartDate);
      const secondMostRecentDate = new Date(records[1].actualPeriodStartDate);
      
      if (!isNaN(mostRecentDate.getTime()) && !isNaN(secondMostRecentDate.getTime())) {
        // Calculate days between (most recent minus previous)
        const diffTime = mostRecentDate.getTime() - secondMostRecentDate.getTime();
        calculatedCycleLength = Math.round(diffTime / (1000 * 60 * 60 * 24));
        
        // Sanity check: ensure cycle length is reasonable (typically 21-45 days)
        if (calculatedCycleLength < 21 || calculatedCycleLength > 45) {
          console.log(`⚠️ Calculated cycle length (${calculatedCycleLength} days) outside normal range, using profile default`);
          calculatedCycleLength = defaultCycleLength;
        } else {
          console.log(`📊 Calculated cycle length from history: ${calculatedCycleLength} days`);
        }
      }
    } else {
      console.log("📊 Not enough historical data to calculate cycle length, using default");
    }
    
    return { 
      cycleLength: calculatedCycleLength, 
      periodLength: recentPeriodLength 
    };
  } catch (error) {
    console.error("❌ Error calculating historical cycle data:", error);
    return { cycleLength: defaultCycleLength, periodLength: defaultPeriodLength };
  }
};

const generateAndSavePredictions = async (
    // latestMonthlyRecords: MonthlyPeriodRecord[], // This parameter might be unused if relying on getMostRecentHistoricalDateForPredictions
    profile: UserProfile // Assuming profile is of type UserProfile
  ): Promise<PredictionData[]> => {
    console.log("🔮 Generating predictions based on profile:", {
      profileCycleLength: profile.cycleLength,
      profilePeriodLength: profile.periodLength,
    });

    if (!profile.cycleLength || profile.cycleLength <= 0) {
      console.warn("⚠️ Cannot generate predictions: User profile cycle length is not set or invalid.");
      setPredictions([]); // Clear state
      return [];
    }
    if (!profile.periodLength || profile.periodLength <= 0) {
        console.warn("⚠️ Cannot generate predictions: User profile period length is not set or invalid.");
        setPredictions([]);
        return [];
    }

    const mostRecentStartDateString = await getMostRecentHistoricalDateForPredictions();
    if (!mostRecentStartDateString) {
        console.warn("⚠️ Cannot generate predictions: No most recent start date found.");
        setPredictions([]);
        return [];
    }

    const allPeriodDays = Array.from(monthlyDataCache.values())
      .flatMap((month: any) => (month && month.dailyRecords ? month.dailyRecords : []))
      .filter((r: any) => r.isPeriodDay)
      .map((r: any) => new Date(r.date))
      .sort((a, b) => a.getTime() - b.getTime());

    let cycleLength = Number(profile.cycleLength) || 28;
    if (allPeriodDays.length >= 2) {
      const last = allPeriodDays[allPeriodDays.length - 1];
      const prev = allPeriodDays[allPeriodDays.length - 2];
      cycleLength = Math.round((last.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
    }
    const periodLength = Number(profile.periodLength) || 5;
    const numberOfPredictionsToGenerate = 3;

    // Call the imported service function 'calculatePrediction'
    const periodPredictionsArray: PeriodPrediction[] | null = calculatePrediction( // <--- CHANGE TYPE HERE
      mostRecentStartDateString,
      cycleLength,
      periodLength,
      numberOfPredictionsToGenerate
    );

    if (periodPredictionsArray && periodPredictionsArray.length > 0) {
      console.log(`🔮 Generated ${periodPredictionsArray.length} raw period predictions:`, periodPredictionsArray);
      
      // Save the raw PeriodPrediction[] to the backend
      await savePredictionsToBackend(periodPredictionsArray); 

      // Transform PeriodPrediction[] to PredictionData[] for the UI state
      const predictionDataArray = transformPeriodPredictionsToPredictionData(periodPredictionsArray);
      
      console.log(`🔮 Transformed to ${predictionDataArray.length} UI prediction data points:`, predictionDataArray);
      setPredictions(predictionDataArray); // Update state with PredictionData[]
      return predictionDataArray; // Return PredictionData[] as per function signature
    } else {
      console.log("🔮 No period predictions were generated by the service.");
      setPredictions([]); // Clear predictions if none are generated
      return [];
    }
  };

  // ====================================================================
  // PREDICTION TOGGLE
  // ====================================================================
  const togglePredictions = async (enabled: boolean) => {
    // Optimistically update UI and prepare new profile data
    let profileToSave: UserProfile | undefined;
    setUserProfile(prevProfile => {
      profileToSave = { ...prevProfile, isPredictionsEnabled: enabled };
      return profileToSave;
    });

    try {
      if (user?._id && profileToSave) { // profileToSave will be set here
        await AsyncStorage.setItem(`userProfile_${user._id}`, JSON.stringify(profileToSave));
        console.log(`🔮 Predictions setting (${enabled}) saved to AsyncStorage.`);
      } else if (!user?._id) {
        console.warn("User ID not available, prediction preference not saved to AsyncStorage.");
      }
    } catch (error) {
      console.error("Failed to save toggled prediction state to AsyncStorage:", error);
      Alert.alert("Storage Error", "Could not save prediction preference. It may reset on app restart.");
      // Revert UI state because saving failed
      setUserProfile(prevProfile => ({ ...prevProfile, isPredictionsEnabled: !enabled }));
    }
  };

  const updatePredictions = async (): Promise<void> => {
    if (!user?._id || !userProfile?.isPredictionsEnabled) {
      console.log("⚠️ Predictions disabled or user not available");
      setPredictions([]);
      return;
    }

    try {
      const mostRecentStartDate = await getMostRecentHistoricalDateForPredictions();
      if (!mostRecentStartDate) {
        console.log("❌ No last period start date found for predictions");
        setPredictions([]);
        return;
      }

      // Default to common values if profile data is invalid
      const cycleLength = userProfile.cycleLength > 0 ? userProfile.cycleLength : 28;
      const periodLength = userProfile.periodLength > 0 ? userProfile.periodLength : 5;
      
      // Generate 6 predictions (more than needed, will be filtered)
      const calculatedPredictions = calculatePrediction(
        mostRecentStartDate,
        cycleLength,
        periodLength,
        6 // Generate extra so we have enough after filtering
      );
      
      if (!calculatedPredictions) {
        console.log("❌ Failed to calculate predictions");
        setPredictions([]);
        return;
      }
      
      // Apply our new filter to limit predictions to future and two months ahead
      const filteredPredictions = filterPredictions(calculatedPredictions);
      console.log(`📅 Generated ${calculatedPredictions.length} predictions, filtered to ${filteredPredictions.length}`);
      
      // Save filtered predictions to backend
      if (filteredPredictions.length > 0) {
        try {
          await savePredictionsToBackend(filteredPredictions);
        } catch (error) {
          console.error("Failed to save predictions to backend:", error);
          // Continue with UI update even if backend save fails
        }
      }
      
      // Transform to UI format and update state
      const predictionDataArray = transformPeriodPredictionsToPredictionData(filteredPredictions);
      setPredictions(predictionDataArray);
      
    } catch (error) {
      console.error("❌ Error updating predictions:", error);
      setPredictions([]);
    }
};

  // ====================================================================
  // PROFILE DATA MANAGEMENT
  // ====================================================================
  
  // Define your API base URL here
  const API_BASE_URL = "https://woost-backend-server.onrender.com/api/v1";
  
  // Load user profile on login
    useEffect(() => {
      const loadUserProfile = async () => {
        if (!user?._id) {
          setIsLoadingProfile(false);
          return;
        }
        
        try {
          setIsLoadingProfile(true);
          
          const cachedProfile = await AsyncStorage.getItem(`userProfile_${user._id}`);
          if (cachedProfile) {
            setUserProfile(JSON.parse(cachedProfile));
          }
          
          const token = await AsyncStorage.getItem("userToken");
          if (!token) {
            setIsLoadingProfile(false);
            return;
          }
  
          // This fetch seems to be for basic cycleLength, periodLength, startDate
          // It might need to be reconciled with the new /period API or be a separate profile fetch
          const resp = await fetch(
            `https://woost-backend-server.onrender.com/api/v1/cycle-data/${user._id}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
            }
          );
  
          if (!resp.ok) {
            console.warn("Profile (cycle-data) fetch failed:", resp.statusText);
            // setIsLoadingProfile(false); // Keep it true if another fetch is coming or rely on default
            // return;
          } else {
            const payload = await resp.json();
            if (payload.data) {
              const cd = payload.data;
              
              const updatedProfilePart: Partial<UserProfile> = {
                _id: user._id, // ensure _id is set from user object
                cycleLength: cd.cycleLength || userProfile.cycleLength || 28,
                periodLength: cd.periodLength || userProfile.periodLength || 5,
                startDate: cd.cycleStartDate || userProfile.startDate // Store as YYYY-MM-DD
              };
              
              // Merge with existing state, then with fetched data
              setUserProfile(prevProfile => {
                const merged = { ...prevProfile, ...updatedProfilePart };
                AsyncStorage.setItem(`userProfile_${user._id}`, JSON.stringify(merged));
                return merged;
              });
            }
          }
        } catch (error) {
          console.warn("Failed to load profile (cycle-data):", error);
        } finally {
          setIsLoadingProfile(false);
        }
        try {
          const timestampStr = await AsyncStorage.getItem(`predictionTimestamp_${user._id}`);
          if (timestampStr) {
            setLastPredictionUpdate(parseInt(timestampStr, 10));
          }
        } catch (e) {
          console.error("Failed to load prediction timestamp:", e);
        }
      };
      if (user?._id) {
          loadUserProfile();
      }
    }, [user?._id]); // Removed userProfile from deps to avoid loop with mergedProfile

  const updateUserProfile = async (updates: Partial<UserProfile>): Promise<UserProfile> => {
    if (!user?._id) {
      console.error("Cannot update profile: User not authenticated.");
      return userProfile;
    }

    // Optimistically update the UI state
    const newProfile = { ...userProfile, ...updates };
    setUserProfile(newProfile);

    try {
      // Save to local storage for immediate persistence
      await AsyncStorage.setItem(`userProfile_${user._id}`, JSON.stringify(newProfile));
      
      const token = await AsyncStorage.getItem("userToken");
      if (!token) {
        console.warn("Cannot update profile on backend: No auth token found.");
        return newProfile;
      }

      // Separate cycle data from other profile data
      const cycleDataUpdates: Partial<{ cycleLength: number; periodLength: number; startDate: string }> = {};
      const otherProfileUpdates: Partial<UserProfile> = {};
      
      Object.keys(updates).forEach(key => {
        const k = key as keyof UserProfile;
        if (k === 'cycleLength' || k === 'periodLength' || k === 'startDate') {
          (cycleDataUpdates as any)[k] = updates[k];
        } else {
          (otherProfileUpdates as any)[k] = updates[k];
        }
      });

      let allUpdatesSuccessful = true;

      // --- 1. Update Cycle Data via the correct endpoint ---
      if (Object.keys(cycleDataUpdates).length > 0) {
        const cyclePayload: any = {};
        if (cycleDataUpdates.cycleLength !== undefined) cyclePayload.cycleLength = cycleDataUpdates.cycleLength;
        if (cycleDataUpdates.periodLength !== undefined) cyclePayload.periodLength = cycleDataUpdates.periodLength;
        if (cycleDataUpdates.startDate !== undefined) cyclePayload.cycleStartDate = cycleDataUpdates.startDate; // Backend expects cycleStartDate

        console.log(`🚀 Updating cycle data on backend for user: ${user._id} with payload:`, cyclePayload);
        const cycleResponse = await fetch(
          `https://woost-backend-server.onrender.com/api/v1/cycle-data/${user._id}`,
          {
            method: "PATCH", // Use PATCH for the cycle-data endpoint
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(cyclePayload),
          }
        );

        if (!cycleResponse.ok) {
          allUpdatesSuccessful = false;
          const errorText = await cycleResponse.text();
          console.error("❌ Failed to update user cycle data on backend. Status:", cycleResponse.status, "Response:", errorText);
          Alert.alert("Sync Error", "Your cycle settings could not be saved to the server.");
        } else {
          const responseData = await cycleResponse.json();
          console.log("✅ User cycle data successfully updated on backend:", responseData.data);
        }
      }

      // --- 2. Update other profile data (if any) ---
      if (Object.keys(otherProfileUpdates).length > 0) {
        console.log(`🚀 Updating other user profile data on backend for user: ${user._id} with changes:`, otherProfileUpdates);
        const profileResponse = await fetch(
          `https://woost-backend-server.onrender.com/api/v1/user/${user._id}`,
          {
            method: "PUT", // Use PUT for the general user endpoint
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(otherProfileUpdates),
          }
        );

        if (!profileResponse.ok) {
          allUpdatesSuccessful = false;
          const errorText = await profileResponse.text();
          console.error("❌ Failed to update other user profile data on backend. Status:", profileResponse.status, "Response:", errorText);
          console.log("Sync Error", "Your profile changes could not be saved to the server.");
        } else {
          const responseData = await profileResponse.json();
          console.log("✅ Other user profile data successfully updated on backend:", responseData.data);
        }
      }

      if (allUpdatesSuccessful) {
        console.log("✅ User profile updates successfully synced with backend.");
      }

      return newProfile;
    } catch (error) {
      console.error("❌ Error in updateUserProfile:", error);
      Alert.alert("Error", "An error occurred while updating your profile.");
      return newProfile;
    }
  };

    
  const getMonthlyData = async (year: number, month: number): Promise<MonthlyPeriodRecord | null> => {
    const cacheKey = `${year}-${month}`;
    const cachedData = getMonthlyDataFromCache(year, month);
    if (cachedData) {
      // Assuming data in cache was already sanitized before being put there.
      return cachedData;
    }
    
    if (!user?._id) return null;
    
    try {
      const data = await getMonthlyPeriodRecord(user._id, year, month); // From service
      if (data) {
        // Sanitize data as soon as it's fetched
        const sanitizedData: MonthlyPeriodRecord = {
          ...data,
          dailyRecords: data.dailyRecords ? data.dailyRecords.map(dr => ({
            ...dr,
            date: dr.date, 
            isPeriodDay: normalizePeriodDayField(dr.isPeriodDay) as unknown as boolean, // Changed to 'as unknown as boolean'
            symptoms: dr.symptoms || [],
            mood: dr.mood || "neutral",
            notes: dr.notes || "",
            numberOfPads: (typeof dr.numberOfPads === 'number' && !isNaN(dr.numberOfPads)) ? dr.numberOfPads : 0,
            isManualEntry: dr.isManualEntry === true, 
          })) : [],        };

        setMonthlyDataCache(prev => {
          const newCache = new Map(prev);
          newCache.set(cacheKey, sanitizedData); // Cache the sanitized data
          return newCache;
        });
        return sanitizedData;
      }
      return null;
    } catch (error) {
      console.error(`Failed to load monthly data for ${month}/${year}:`, error);
      return null;
    }
  };

  const fetchUserProfileAndInitialData = useCallback(async (forceRefresh = false) => {
    console.log("🚀 CONTEXT: fetchUserProfileAndInitialData - Called. forceRefresh:", forceRefresh);
    // Consistently use 'user' from the auth context/hook, which is in the dependency array
    if (!user?.token || !user?._id) {
      console.warn("🚀 CONTEXT: fetchUserProfileAndInitialData - No token or user ID in user object. Aborting.");
      setIsLoading(false);
      setUserProfile({
    _id: "",
    cycleLength: 28,
    periodLength: 5,
    isPredictionsEnabled: true,
    phoneNumber: "",
    DOB: "",
    weight: 0,
    height: 0,
    ethnicity: "",
    image: "",
    location: "",
    address: ""
  }); // This is now valid due to useState<UserProfile | null>(null)
      return;
    }
    // Use 'isLoading' state variable here
    if (isLoading && !forceRefresh) {
      console.log("🚀 CONTEXT: fetchUserProfileAndInitialData - Already loading and not forcing refresh. Skipping.");
      return;
    }

    console.log("🚀 CONTEXT: fetchUserProfileAndInitialData - Setting isLoading to true.");
    setIsLoading(true);

    try {
      // Fetch user profile
      // Consistently use 'user._id' from the auth context/hook
      console.log(`🚀 CONTEXT: fetchUserProfileAndInitialData - Fetching profile for user ID: ${user._id}`);
      const profileResponse = await fetch(`${API_BASE_URL}/user/${user._id}`, {
        headers: { 'Authorization': `Bearer ${user.token}` },
      });

      if (!profileResponse.ok) {
        const errorText = await profileResponse.text();
        console.error("🚀 CONTEXT: fetchUserProfileAndInitialData - Failed to fetch user profile. Status:", profileResponse.status, "Response:", errorText);
        throw new Error('Failed to fetch user profile');
      }

      const profileData = await profileResponse.json();
      console.log("🚀 CONTEXT: fetchUserProfileAndInitialData - Raw profile data from API:", JSON.stringify(profileData, null, 2));

      if (!profileData.success || !profileData.data) {
        console.error("🚀 CONTEXT: fetchUserProfileAndInitialData - Profile data API response not successful or missing data field.");
        throw new Error('Invalid profile data format');
      }

      const fetchedUserProfile = profileData.data as UserProfile;
      console.log("🚀 CONTEXT: fetchUserProfileAndInitialData - Parsed fetchedUserProfile:", JSON.stringify(fetchedUserProfile, null, 2));
      
      if (!fetchedUserProfile._id) {
          console.warn("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
          console.warn("🚀 CRITICAL CONTEXT: fetchUserProfileAndInitialData - Fetched user profile is MISSING _id or _id is EMPTY:", fetchedUserProfile._id);
          console.warn("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
      }

      setUserProfile(fetchedUserProfile);
      console.log("🚀 CONTEXT: fetchUserProfileAndInitialData - User profile state updated.");

      const currentYear = new Date().getFullYear();
      const currentMonth = new Date().getMonth() + 1; 
      
      await getMonthlyData(currentYear, currentMonth); 
      
      let prevMonth = currentMonth - 1;
      let prevYear = currentYear;
      if (prevMonth === 0) {
          prevMonth = 12;
          prevYear--;
      }
      await getMonthlyData(prevYear, prevMonth);

      let nextMonth = currentMonth + 1;
      let nextYear = currentYear;
      if (nextMonth === 13) {
          nextMonth = 1;
          nextYear++;
      }
      await getMonthlyData(nextYear, nextMonth);

      console.log("🚀 CONTEXT: fetchUserProfileAndInitialData - Initial data fetch complete.");

    } catch (error) {
      console.error("❌ CONTEXT: fetchUserProfileAndInitialData - Error during initial data fetch:", error);
      setUserProfile({
    _id: "",
    cycleLength: 28,
    periodLength: 5,
    isPredictionsEnabled: true,
    phoneNumber: "",
    DOB: "",
    weight: 0,
    height: 0,
    ethnicity: "",
    image: "",
    location: "",
    address: ""
  }); // This is now valid
    } finally {
      console.log("🚀 CONTEXT: fetchUserProfileAndInitialData - Setting isLoading to false in finally block.");
      setIsLoading(false);
    }
  }, [user, API_BASE_URL, isLoading, setIsLoading, setUserProfile, getMonthlyData]); // Added 'isLoading' to dependency array


  const loadHistoricalCycleAnalysis = useCallback(async (selectedHistoricalRecord: MonthlyPeriodRecord) => {
    console.log("🚀 CONTEXT: loadHistoricalCycleAnalysis - Function called.");
    // Log the user object from auth context to ensure it's available
    console.log("🚀 CONTEXT: loadHistoricalCycleAnalysis - Current auth user object:", JSON.stringify(user, null, 2));
    console.log("🚀 CONTEXT: loadHistoricalCycleAnalysis - Selected historical record:", JSON.stringify(selectedHistoricalRecord, null, 2));

    // Use user._id directly from useAuth()
    if (!user?._id || !selectedHistoricalRecord) {
      console.warn("🚀 CONTEXT: loadHistoricalCycleAnalysis - Condition check: !user?._id (from auth) is", !user?._id, "|| !selectedHistoricalRecord is", !selectedHistoricalRecord);
      console.warn("🚀 CONTEXT: loadHistoricalCycleAnalysis - Missing user._id (from auth context) or selectedHistoricalRecord. Aborting.");
      setHistoricalCycleAnalysis(null);
      setIsLoadingHistoricalAnalysis(false); 
      return;
    }
    
    console.log("🚀 CONTEXT: loadHistoricalCycleAnalysis - Setting isLoadingHistoricalAnalysis to true.");
    setIsLoadingHistoricalAnalysis(true);
    setHistoricalCycleAnalysis(null); // Clear previous analysis

    try {
      // Use user._id directly from useAuth() for the API call
      console.log(`🚀 CONTEXT: loadHistoricalCycleAnalysis - Attempting to fetch period history for user: ${user._id}`);
      const allUserRecordsResponse = await fetch(`${API_BASE_URL}/period/${user._id}/history?limit=200`); 
      console.log("🚀 CONTEXT: loadHistoricalCycleAnalysis - API response status:", allUserRecordsResponse.status);

      if (!allUserRecordsResponse.ok) {
        const errorText = await allUserRecordsResponse.text();
        console.error("🚀 CONTEXT: loadHistoricalCycleAnalysis - Failed to fetch period history. Status:", allUserRecordsResponse.status, "Response:", errorText);
        throw new Error(`Failed to fetch period history for analysis. Status: ${allUserRecordsResponse.status}`);
      }

      const allUserRecordsData = await allUserRecordsResponse.json();
      console.log("🚀 CONTEXT: loadHistoricalCycleAnalysis - Parsed API response data:", allUserRecordsData);

      if (!allUserRecordsData.success || !Array.isArray(allUserRecordsData.data)) {
        console.error("🚀 CONTEXT: loadHistoricalCycleAnalysis - Invalid data format for period history:", allUserRecordsData);
        throw new Error("Invalid data format for period history");
      }
      const allMonthlyRecords: MonthlyPeriodRecord[] = allUserRecordsData.data;
      console.log(`🚀 CONTEXT: loadHistoricalCycleAnalysis - Fetched ${allMonthlyRecords.length} total monthly records.`);

      const relevantRecords = allMonthlyRecords.filter(record => {
        if (!record || typeof record.year !== 'number' || typeof record.month !== 'number') {
          console.warn("🚀 CONTEXT: loadHistoricalCycleAnalysis - Filtering out invalid record:", record);
          return false;
        }
        // Ensure selectedHistoricalRecord has year and month
        if (typeof selectedHistoricalRecord.year !== 'number' || typeof selectedHistoricalRecord.month !== 'number') {
            console.warn("🚀 CONTEXT: loadHistoricalCycleAnalysis - selectedHistoricalRecord is missing year or month:", selectedHistoricalRecord);
            return false; // Or handle this error appropriately
        }
        if (record.year < selectedHistoricalRecord.year) return true;
        if (record.year === selectedHistoricalRecord.year && record.month <= selectedHistoricalRecord.month) return true;
        return false;
      }).sort((a, b) => { 
        if (a.year !== b.year) return a.year - b.year;
        return a.month - b.month;
      });

      console.log(`🚀 CONTEXT: loadHistoricalCycleAnalysis - Found ${relevantRecords.length} relevant records up to selected month ${selectedHistoricalRecord.year}-${selectedHistoricalRecord.month}.`);

      if (relevantRecords.length === 0) {
        console.warn("🚀 CONTEXT: loadHistoricalCycleAnalysis - No relevant historical records found for analysis up to the selected point.");
        const emptyAnalysis: HistoricalCycleAnalysis = {
            selectedRecord: selectedHistoricalRecord,
            cyclesTrackedUpToSelected: 0,
            averageCycleLengthUpToSelected: 0,
            averagePeriodLengthUpToSelected: 0,
        };
        setHistoricalCycleAnalysis(emptyAnalysis); 
        // setIsLoadingHistoricalAnalysis(false); // Already in finally, but can be here too for clarity
        return; // Return after setting empty analysis
      }

      let totalCycleLength = 0;
      let cycleCount = 0;
      let totalPeriodLength = 0;
      let periodCount = 0;

      relevantRecords.forEach(record => {
        if (record.cycleLength && record.cycleLength > 0) {
          totalCycleLength += record.cycleLength;
          cycleCount++;
        }
        if (record.periodLength && record.periodLength > 0) {
          totalPeriodLength += record.periodLength;
          periodCount++;
        }
      });
      console.log(`🚀 CONTEXT: loadHistoricalCycleAnalysis - Calculations: totalCycleLength=${totalCycleLength}, cycleCount=${cycleCount}, totalPeriodLength=${totalPeriodLength}, periodCount=${periodCount}`);

      const analysis: HistoricalCycleAnalysis = {
        selectedRecord: selectedHistoricalRecord,
        cyclesTrackedUpToSelected: cycleCount,
        averageCycleLengthUpToSelected: cycleCount > 0 ? Math.round(totalCycleLength / cycleCount) : 0,
        averagePeriodLengthUpToSelected: periodCount > 0 ? Math.round(totalPeriodLength / periodCount) : 0,
      };
      console.log("🚀 CONTEXT: loadHistoricalCycleAnalysis - Calculated analysis:", analysis);

      setHistoricalCycleAnalysis(analysis);
      console.log("🚀 CONTEXT: loadHistoricalCycleAnalysis - Successfully set historicalCycleAnalysis state.");

    } catch (error) {
      console.error("❌ CONTEXT: loadHistoricalCycleAnalysis - Error during analysis:", error);
      setHistoricalCycleAnalysis(null); 
    } finally {
      console.log("🚀 CONTEXT: loadHistoricalCycleAnalysis - Setting isLoadingHistoricalAnalysis to false in finally block.");
      setIsLoadingHistoricalAnalysis(false);
    }
  }, [user, API_BASE_URL, setIsLoadingHistoricalAnalysis, setHistoricalCycleAnalysis]); // Ensure 'user' is from useAuth() and in deps

  // ====================================================================
  // NOTIFICATION DATA MANAGEMENT
  // ====================================================================

  const getNotificationsStorageKey = useCallback(() => {
    if (!user?._id) return null;
    return `${ASYNC_STORAGE_NOTIFICATIONS_KEY_PREFIX}${user._id}`;
  }, [user?._id]);

  // Update hasUnreadNotifications whenever notifications change
  useEffect(() => {
    setHasUnreadNotifications(notifications.some(n => !n.read));
  }, [notifications]);

  const _saveNotificationsToStorage = async (notifsToSave: Notification[]) => {
    const storageKey = getNotificationsStorageKey();
    if (!storageKey) {
      console.warn("Cannot save notifications: User ID not available.");
      return;
    }
    try {
      // Sort by date descending (newest first) before saving
      const sortedNotifications = [...notifsToSave].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      await AsyncStorage.setItem(storageKey, JSON.stringify(sortedNotifications));
    } catch (e) {
      console.error("Failed to save notifications to storage", e);
    }
  };

  const loadNotifications = useCallback(async () => {
    const storageKey = getNotificationsStorageKey();
    if (!storageKey) {
      console.warn("Cannot load notifications: User ID not available.");
      setNotifications([]);
      return;
    }
    setIsLoadingNotifications(true);
    try {
      const storedNotifications = await AsyncStorage.getItem(storageKey);
      if (storedNotifications) {
        const parsedNotifications = JSON.parse(storedNotifications) as Notification[];
        // Ensure sorting by date descending (newest first) upon load
        parsedNotifications.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setNotifications(parsedNotifications);
      } else {
        setNotifications([]); 
      }
    } catch (e) {
      console.error("Failed to load notifications from storage", e);
      setNotifications([]); 
        } finally {
      setIsLoadingNotifications(false);
    }
  }, [getNotificationsStorageKey]);

  const addNotification = useCallback(async (notificationData: Omit<Notification, 'id' | 'date' | 'read'>): Promise<Notification | null> => {
    const newNotification: Notification = {
      ...notificationData,
      id: uuidv4(),
      date: new Date().toISOString(),
      read: false,
    };
    // Add to the beginning of the array for newest first, then sort to be sure
    const updatedNotifications = [newNotification, ...notifications];
    updatedNotifications.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    setNotifications(updatedNotifications);
    await _saveNotificationsToStorage(updatedNotifications);
    return newNotification;
  }, [notifications, _saveNotificationsToStorage]);
  

  const addNotificationsBatch = useCallback(async (newNotificationsData: Notification[]) => {
    if (!newNotificationsData || newNotificationsData.length === 0) return;

    setNotifications(prevNotifications => {
      const notificationMap = new Map<string, Notification>();
      // Add existing notifications to map
      prevNotifications.forEach(n => notificationMap.set(n.id, n));
      // Add new/updated notifications to map (overwriting existing if IDs match)
      newNotificationsData.forEach(n => notificationMap.set(n.id, n));
      
      const mergedNotifications = Array.from(notificationMap.values());
      mergedNotifications.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      _saveNotificationsToStorage(mergedNotifications); // Save immediately after updating state
      return mergedNotifications;
    });
  }, [_saveNotificationsToStorage]);


  const markNotificationAsRead = useCallback(async (notificationId: string) => {
    const updatedNotifications = notifications.map(n =>
      n.id === notificationId ? { ...n, read: true } : n
    );
    setNotifications(updatedNotifications);
    await _saveNotificationsToStorage(updatedNotifications);
  }, [notifications, _saveNotificationsToStorage]);

  const markAllNotificationsAsRead = useCallback(async () => {
    const updatedNotifications = notifications.map(n => n.read ? n : { ...n, read: true });
    if (updatedNotifications.some((n, i) => n.read !== notifications[i]?.read)) { // Check if any change occurred
        setNotifications(updatedNotifications);
        await _saveNotificationsToStorage(updatedNotifications);
    }
  }, [notifications, _saveNotificationsToStorage]);

  
  const deleteNotification = useCallback(async (notificationId: string) => {
    const updatedNotifications = notifications.filter(n => n.id !== notificationId);
    setNotifications(updatedNotifications);
    await _saveNotificationsToStorage(updatedNotifications);
  }, [notifications, _saveNotificationsToStorage]);

  const deleteAllNotifications = useCallback(async () => {
    setNotifications([]);
    await _saveNotificationsToStorage([]);
  }, [_saveNotificationsToStorage]);

  
  // Effect to load notifications when user ID becomes available
  useEffect(() => {
    if (user?._id) {
      loadNotifications();
    } else {
      // Clear notifications if user logs out
      setNotifications([]);
      // Optionally clear from storage if desired, but loadNotifications handles user-specific keys
    }
  }, [user?._id, loadNotifications]);
  


  // ====================================================================
  // MONTHLY DATA CACHE MANAGEMENT
  // ====================================================================

  const invalidateMonth = (year: number, month: number) => {
    const cacheKey = `${year}-${month}`;
    setMonthlyDataCache(prev => {
      const newCache = new Map(prev);
      newCache.delete(cacheKey);
      return newCache;
    });
    setCacheVersion(prev => prev + 1);
  };

  const clearCache = () => {
    setMonthlyDataCache(new Map());
    setCacheVersion(prev => prev + 1);
  };

  const getMonthlyDataFromCache = (year: number, month: number): MonthlyPeriodRecord | undefined => {
    const cacheKey = `${year}-${month}`;
    return monthlyDataCache.get(cacheKey);
  };


  // ====================================================================
  // CORE PERIOD TRACKING AND SAVING LOGIC
  // ====================================================================

  
  // Adapter to match the expected saveMonthlyData signature

  function getLatestPeriodCycle(dailyRecords: Array<{ date: string, isPeriodDay: boolean }>) {
  const allPeriodDays = dailyRecords
    .filter(r => r.isPeriodDay)
    .map(r => new Date(r.date));
  const cycles = groupPeriodDaysIntoCycles(allPeriodDays);
  const lastCycle = cycles.length > 0 ? cycles[cycles.length - 1] : null;
  return {
    periodStartDate: lastCycle ? lastCycle.startDate : null,
    periodEndDate: lastCycle ? lastCycle.endDate : null,
    periodLength: lastCycle ? lastCycle.length : 0,
  };
}
  
const saveMonthlyRecordToBackend = async (recordToSave: MonthlyPeriodRecord): Promise<MonthlyPeriodRecord | null> => {
  if (!user?._id) {
    Alert.alert("Error", "User not identified. Cannot save data.");
    console.log("⚠️ Cannot save monthly record - no user ID");
    return null;
  }
  
  const token = await AsyncStorage.getItem("userToken");
  if (!token) {
    console.log("Error", "Authentication token not found. Please log in again.");
    console.log("⚠️ Cannot save monthly record - no token");
    return null;
  }

  // Ensure recordToSave has necessary fields
  if (!recordToSave.year || !recordToSave.month) {
      console.log("Error", "Year and month are required to save monthly record.");
      console.error("Year and month missing in recordToSave", recordToSave);
      return null;
  }

  // Calculate cycle start and end dates
  let actualPeriodStartDateObj: Date | null = null;
  if (recordToSave.actualPeriodStartDate) {
      actualPeriodStartDateObj = parseDateString(recordToSave.actualPeriodStartDate);
  }

  let cycleStartDateForCalc: Date | null = null;
  if (recordToSave.isManuallyStarted && recordToSave.manualStartDate) {
      cycleStartDateForCalc = parseDateString(recordToSave.manualStartDate);
  } else if (actualPeriodStartDateObj && !isNaN(actualPeriodStartDateObj.getTime())) {
      cycleStartDateForCalc = actualPeriodStartDateObj;
  }

  let periodEndDateForCalc: Date | null = null;
  if (recordToSave.isManuallyEnded && recordToSave.manualEndDate) {
      periodEndDateForCalc = parseDateString(recordToSave.manualEndDate);
  } else if (recordToSave.actualPeriodEndDate) {
      periodEndDateForCalc = parseDateString(recordToSave.actualPeriodEndDate);
  }

  const cycleLength = recordToSave.cycleLength || userProfile.cycleLength || 28;
  const periodLength = recordToSave.periodLength || userProfile.periodLength || 5;
  const periodStartDate = recordToSave.actualPeriodStartDate || recordToSave.periodStartDate || (recordToSave.dailyRecords && recordToSave.dailyRecords[0]?.date);
  const periodEndDate = recordToSave.actualPeriodEndDate || recordToSave.periodEndDate || periodStartDate;

  const actualStartDateForCycle = actualPeriodStartDateObj && !isNaN(actualPeriodStartDateObj.getTime()) ?  actualPeriodStartDateObj : cycleStartDateForCalc;
  const calculatedCycleStartDate = actualStartDateForCycle ? formatToStartOfDayUTCString(actualStartDateForCycle) : undefined;
  const calculatedCycleEndDate = actualStartDateForCycle ? formatToEndOfDayUTCString(addDays(actualStartDateForCycle, cycleLength - 1)) : undefined;

  // Phase calculations
  let follicularPhaseStartDate, follicularPhaseEndDate,
      ovulatoryPhaseStartDate, ovulatoryPhaseEndDate,
      lutealPhaseStartDate, lutealPhaseEndDate;

  if (cycleStartDateForCalc) {
      const ovulationDayEstimate = Math.round(cycleLength / 2);
      const estimatedOvulationDate = addDays(cycleStartDateForCalc, ovulationDayEstimate - 1);

      // Follicular phase: starts after period ends
      const periodEndForPhases = periodEndDateForCalc || addDays(cycleStartDateForCalc, periodLength - 1);
      follicularPhaseStartDate = formatToStartOfDayUTCString(addDays(periodEndForPhases, 1));
      
      // Ovulatory phase: 3 days around estimated ovulation
      ovulatoryPhaseStartDate = formatToStartOfDayUTCString(addDays(estimatedOvulationDate, -1));
      ovulatoryPhaseEndDate = formatToEndOfDayUTCString(addDays(estimatedOvulationDate, 1));
      
      // Follicular ends when ovulatory begins
      follicularPhaseEndDate = formatToEndOfDayUTCString(addDays(parseDateString(ovulatoryPhaseStartDate), -1));
      
      // Luteal phase: starts after ovulatory, ends with cycle
      lutealPhaseStartDate = formatToStartOfDayUTCString(addDays(parseDateString(ovulatoryPhaseEndDate), 1));
      lutealPhaseEndDate = calculatedCycleEndDate;

      // Ensure valid ranges
      const follicularRange = ensureValidPhaseRange(follicularPhaseStartDate!, follicularPhaseEndDate!);
      follicularPhaseStartDate = follicularRange.startDate;
      follicularPhaseEndDate = follicularRange.endDate;

      const ovulatoryRange = ensureValidPhaseRange(ovulatoryPhaseStartDate!, ovulatoryPhaseEndDate!);
      ovulatoryPhaseStartDate = ovulatoryRange.startDate;
      ovulatoryPhaseEndDate = ovulatoryRange.endDate;

      const lutealRange = ensureValidPhaseRange(lutealPhaseStartDate!, lutealPhaseEndDate!);
      lutealPhaseStartDate = lutealRange.startDate;
      lutealPhaseEndDate = lutealRange.endDate;
  }

  // Calculate monthly aggregates
  const dailyRecordsProcessed = (recordToSave.dailyRecords || []).map(dr => ({
      date: dr?.date || "",
      isPeriodDay: typeof dr?.isPeriodDay === 'boolean' ? dr.isPeriodDay : false,
      symptoms: Array.isArray(dr?.symptoms) ? dr.symptoms : [],
      mood: typeof dr?.mood === 'string' ? dr.mood : "neutral",
      notes: typeof dr?.notes === 'string' ? dr.notes : "",
      numberOfPads: typeof dr?.numberOfPads === 'number' ? dr.numberOfPads : 0,
      isManualEntry: Boolean(dr?.isManualEntry),
  }));

  // Calculate period days in month
  const periodDaysInMonth = dailyRecordsProcessed.filter(dr => dr.isPeriodDay === true);
  const hasPeriodDays = periodDaysInMonth.length > 0;

  if (hasPeriodDays) {
    // Get all period days as Date[]
    const allPeriodDays = periodDaysInMonth.map(dr => new Date(dr.date));
    // Group into cycles
    const cycles = groupPeriodDaysIntoCycles(allPeriodDays);
    const lastCycle = cycles.length > 0 ? cycles[cycles.length - 1] : null;

    if (lastCycle) {
      recordToSave.actualPeriodStartDate = lastCycle.startDate.toISOString();
      recordToSave.actualPeriodEndDate = lastCycle.endDate.toISOString();
      recordToSave.periodStartDate = lastCycle.startDate.toISOString();
      recordToSave.periodEndDate = lastCycle.endDate.toISOString();
      recordToSave.periodLength = lastCycle.length;
    }
  }

  // Build payload matching the backend structure
  const payload = {
      userId: recordToSave.userId,
      year: recordToSave.year,
      month: recordToSave.month,
      cycleLength: cycleLength,
      periodLength: periodDaysInMonth.length > 0 ? periodDaysInMonth.length : periodLength, 
      cycleStartDate: recordToSave.actualPeriodStartDate || calculatedCycleStartDate,
      cycleEndDate: calculatedCycleEndDate,
      periodStartDate: recordToSave.actualPeriodStartDate,
      periodEndDate: recordToSave.actualPeriodEndDate,
      isPeriod: hasPeriodDays && periodDaysInMonth.length > 0,
      follicularPhase: follicularPhaseStartDate && follicularPhaseEndDate ? {
          startDate: follicularPhaseStartDate,
          endDate: follicularPhaseEndDate
      } : undefined,
      ovulatoryPhase: ovulatoryPhaseStartDate && ovulatoryPhaseEndDate ? {
          startDate: ovulatoryPhaseStartDate,
          endDate: ovulatoryPhaseEndDate
      } : undefined,
      lutealPhase: lutealPhaseStartDate && lutealPhaseEndDate ? {
          startDate: lutealPhaseStartDate,
          endDate: lutealPhaseEndDate
      } : undefined,
      monthlyData: {
          weight: parseNumberOrDefault(userProfile.weight, 0),
          height: parseNumberOrDefault(userProfile.height, 0),
          avgMood: "neutral",
          totalPads: dailyRecordsProcessed.reduce((sum, record) => sum + record.numberOfPads, 0)
      },
      dailyRecords: dailyRecordsProcessed,
      isManuallyStarted: Boolean(recordToSave.isManuallyStarted),
      isManuallyEnded: Boolean(recordToSave.isManuallyEnded)
  };

  // Remove undefined values to clean up payload
  Object.keys(payload).forEach(key => {
      if (payload[key as keyof typeof payload] === undefined) {
          delete payload[key as keyof typeof payload];
      }
  });

  try {
    const resp = await fetch(
      `https://woost-backend-server.onrender.com/api/v1/period/${user._id}/monthly`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    if (!resp.ok) {
      const errorData = await resp.text();
      console.log("Save Error", `Failed to save monthly data to backend. Status: ${resp.status}. ${errorData}`);
      console.warn("Save monthly record to backend failed:", resp.status, errorData);
      return null;
    }

    const responseData = await resp.json();
    const savedRecord = responseData.data as MonthlyPeriodRecord;

    if (savedRecord) {
      // Update cache
      const cacheKey = `${savedRecord.year}-${savedRecord.month}`;
      setMonthlyDataCache(prev => new Map(prev).set(cacheKey, savedRecord));
      setCacheVersion(prev => prev + 1);

      // Update userProfile.startDate if this save results in a new most recent period start
      const newPeriodStartString = recordToSave.actualPeriodStartDate || recordToSave.manualStartDate;
      if (newPeriodStartString) {
          const newPeriodStartDate = parseDateString(newPeriodStartString);
          const currentProfileStartDate = userProfile.startDate ? parseDateString(userProfile.startDate) : null;
          if (!currentProfileStartDate || newPeriodStartDate > currentProfileStartDate) {
              if (newPeriodStartDate <= new Date()) { 
                  updateUserProfile({ startDate: formatDateToLocalYMD(newPeriodStartDate) });
              }
          }
      }
      // --- CRITICAL: Always recalculate cycle details and predictions after any save ---
      await calculateCurrentCycleDetails();
      await updatePredictions();
      return savedRecord;
    }
  } catch (error: any) {
    console.log("Save Error", `An error occurred while saving: ${error.message}`);
    console.error("Failed to save monthly record to backend:", error);
  }
  return null;
};

  const saveMonthlyDataAdapter = async (data: MonthlyPeriodRecord): Promise<MonthlyPeriodRecord | null> => {
  return saveMonthlyRecordToBackend(data);
};
  
const confirmPeriodOccurred = async (startDate: Date, endDate: Date): Promise<boolean> => {
  console.log(`🔮 CONTEXT: confirmPeriodOccurred called with startDate: ${startDate.toISOString()}, endDate: ${endDate.toISOString()}, periodLength: ${userProfile?.periodLength}`);

  if (!user?._id) {
    console.error("❌ CONTEXT: confirmPeriodOccurred - User ID not found. Cannot confirm period.");
    return false;
  }

  // Get the previous period start date for cycle length calculation
  const previousPeriodStartDateString = await getMostRecentHistoricalDateForPredictions();

  if (startDate > endDate) {
    console.error("❌ CONTEXT: confirmPeriodOccurred - Start date cannot be after end date.");
    return false;
  }

  // Single day confirmation
  if (startDate.getTime() === endDate.getTime()) {
    console.log(`✨ CONTEXT: Single day period confirmation for ${formatDateToLocalYMD(startDate)}`);

    // Save as a daily log (this will handle all required fields)
    const success = await saveDailyCycleData(startDate, {
      isPeriodDay: true,
      isManualEntry: true,
      notes: 'Confirmed from period confirmation modal'
    });

    if (success) {
      console.log(`✅ CONTEXT: Successfully confirmed single period day: ${formatDateToLocalYMD(startDate)}`);

      // If we have a previous period start date, update cycle length
      if (previousPeriodStartDateString) {
        const previousPeriodStartDate = parseDateString(previousPeriodStartDateString);

        if (!isNaN(previousPeriodStartDate.getTime()) && startDate > previousPeriodStartDate) {
          const diffTime = Math.abs(startDate.getTime() - previousPeriodStartDate.getTime());
          const newCycleLength = Math.round(diffTime / (1000 * 60 * 60 * 24));

          if (newCycleLength >= 10 && newCycleLength <= 100) {
            console.log(`🔢 CONTEXT: Single day confirmation - calculated new cycle length: ${newCycleLength} days.`);
            try {
              const token = await AsyncStorage.getItem("userToken");
              if (token) {
                const payload = {
                  userId: user._id,
                  cycleLength: newCycleLength,
                  periodLength: 1,
                  cycleStartDate: formatToStartOfDayUTCString(startDate),
                };
                const response = await fetch(`https://woost-backend-server.onrender.com/api/v1/period/${user._id}`, {
                  method: "PATCH",
                  headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify(payload),
                });
                if (response.ok) {
                  console.log(`✅ CONTEXT: Single day confirmation - cycle length updated to ${newCycleLength}`);
                  updateUserProfile({
                    ...userProfile,
                    cycleLength: newCycleLength,
                    periodLength: 1
                  });
                } else {
                  console.error("❌ CONTEXT: Single day confirmation - failed to update cycle length on server:", await response.text());
                }
              }
            } catch (error) {
              console.error("❌ CONTEXT: Single day confirmation - error updating cycle length:", error);
            }
          }
        }
      }
      return true;
    } else {
      console.error(`❌ CONTEXT: Failed to confirm single period day: ${formatDateToLocalYMD(startDate)}`);
      return false;
    }
  }

  // MULTI-DAY PERIOD CONFIRMATION - FIXED VERSION
  let allSavesSuccessful = true;
  const datesToLog = getDatesBetween(startDate, endDate);
  console.log(`🔄 CONTEXT: Confirming ${datesToLog.length} period days from ${formatDateToLocalYMD(startDate)} to ${formatDateToLocalYMD(endDate)}`);

  // Group by month to minimize API calls
  const monthGroups = groupDatesByMonth(datesToLog);

  for (const monthKey of Object.keys(monthGroups)) {
    const [year, month] = monthKey.split('-').map(Number);
    const datesInMonth = monthGroups[monthKey];

    try {
      // CRITICAL FIX: Load existing monthly record first, just like saveDailyCycleData does
      let monthRecord = await getMonthlyData(year, month);

      if (!monthRecord) {
        // Create new record with proper structure
        monthRecord = {
          userId: user._id,
          year: year,
          month: month,
          cycleLength: userProfile.cycleLength || 28,
          periodLength: userProfile.periodLength || 5,
          dailyRecords: [],
          isHistorical: isDateHistorical(new Date(year, month - 1, 1)),
        };
      }

      // Ensure dailyRecords array exists
      if (!monthRecord.dailyRecords) {
        monthRecord.dailyRecords = [];
      }

      // Add/update daily records for each period day in this month
      datesInMonth.forEach(date => {
        const dateISOString = formatToMiddayUTCString(date);
        const existingRecordIndex = monthRecord.dailyRecords.findIndex(
          (r) => r.date === dateISOString
        );

        const dailyRecordData = {
          date: dateISOString,
          isPeriodDay: true,
          isManualEntry: true,
          symptoms: [],
          mood: 'neutral',
          notes: 'Confirmed from edit dates',
          numberOfPads: 0,
        };

        if (existingRecordIndex > -1) {
          // Update existing record
          monthRecord.dailyRecords[existingRecordIndex] = {
            ...monthRecord.dailyRecords[existingRecordIndex],
            ...dailyRecordData
          };
        } else {
          // Add new record
          monthRecord.dailyRecords.push(dailyRecordData);
        }
      });

      // Sort daily records by date
      monthRecord.dailyRecords.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      // CRITICAL FIX: Recalculate period start/end dates based on actual period days
      const periodDaysInMonth = monthRecord.dailyRecords.filter(dr => dr.isPeriodDay === true);
      
      if (periodDaysInMonth.length > 0) {
        // Sort by date to find first and last
        periodDaysInMonth.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        
        // Update period start/end dates based on actual period days
        monthRecord.actualPeriodStartDate = formatDateToLocalYMD(parseISOToLocalDateMidnight(periodDaysInMonth[0].date));
        monthRecord.actualPeriodEndDate = formatDateToLocalYMD(parseISOToLocalDateMidnight(periodDaysInMonth[periodDaysInMonth.length - 1].date));
        monthRecord.periodStartDate = monthRecord.actualPeriodStartDate;
        monthRecord.periodEndDate = monthRecord.actualPeriodEndDate;
        monthRecord.isPeriod = true;
        monthRecord.periodLength = periodDaysInMonth.length;
        
        console.log(`📊 Recalculated period dates for ${year}-${month} based on ${periodDaysInMonth.length} period days: ${monthRecord.actualPeriodStartDate} to ${monthRecord.actualPeriodEndDate}`);
      }

      // Use the existing saveMonthlyRecordToBackend function which handles proper payload structure
      const saved = await saveMonthlyRecordToBackend(monthRecord);
      
      if (!saved) {
        allSavesSuccessful = false;
        console.warn(`❌ CONTEXT: Failed to save monthly record for ${year}-${month} during confirmPeriodOccurred`);
      } else {
        console.log(`✅ CONTEXT: Successfully saved monthly record for ${year}-${month}`);
      }

    } catch (error) {
      console.error(`❌ CONTEXT: Error processing month ${year}-${month}:`, error);
      allSavesSuccessful = false;
    }
  }

  // After saving, update profile cycle/period length if possible
  if (allSavesSuccessful && previousPeriodStartDateString) {
    const previousPeriodStartDate = parseDateString(previousPeriodStartDateString);
    const newPeriodStartDate = startDate;

    if (!isNaN(previousPeriodStartDate.getTime()) && newPeriodStartDate > previousPeriodStartDate) {
      const diffTime = Math.abs(newPeriodStartDate.getTime() - previousPeriodStartDate.getTime());
      const newCycleLength = Math.round(diffTime / (1000 * 60 * 60 * 24));
      const periodLengthDays = datesToLog.length;

      if (newCycleLength >= 10 && newCycleLength <= 100) {
        console.log(`🔢 CONTEXT: Multi-day confirmation - calculated new cycle length: ${newCycleLength} days with period length: ${periodLengthDays} days`);
        try {
          const token = await AsyncStorage.getItem("userToken");
          if (token) {
            const payload = {
              userId: user._id,
              cycleLength: newCycleLength,
              periodLength: periodLengthDays,
              cycleStartDate: newPeriodStartDate.toISOString(),
            };
            const response = await fetch(`https://woost-backend-server.onrender.com/api/v1/period/${user._id}`, {
              method: "PATCH",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(payload),
            });
            if (response.ok) {
              console.log(`✅ CONTEXT: Multi-day confirmation - profile updated with cycleLength: ${newCycleLength}, periodLength: ${periodLengthDays}`);
              updateUserProfile({
                ...userProfile,
                cycleLength: newCycleLength,
                periodLength: periodLengthDays
              });
            } else {
              console.error("❌ CONTEXT: Multi-day confirmation - failed to update cycle length on server:", await response.text());
            }
          }
        } catch (error) {
          console.error("❌ CONTEXT: Multi-day confirmation - error updating cycle length:", error);
        }
      } else {
        console.warn(`⚠️ CONTEXT: Calculated cycle length from confirmation (${newCycleLength}) is unusual. Not updating profile.`);
      }
    }
  }

  if (allSavesSuccessful && datesToLog.length > 0) {
    console.log("Success", "Period days confirmed and saved.");
  } else if (!allSavesSuccessful && datesToLog.length > 0) {
    console.log("Partial Success", "Some period days may not have been saved correctly.");
  }

  return allSavesSuccessful;
};
  
const saveDailyCycleData = async (date: Date, dailyDetails: Partial<ExtendedDailyCycleData>): Promise<boolean> => {
  if (!user?._id) {
    console.log("Error", "User not authenticated.");
    return false;
  }
  if (date > new Date() && !__DEV__) { 
    Alert.alert("Invalid Date", "Cannot log data for a future date.");
    return false;
  }

  const year = date.getFullYear();
  const month = date.getMonth() + 1; 
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;

  try {
    let monthRecord = await getMonthlyData(year, month); // This will now return sanitized data

    if (!monthRecord) {
      monthRecord = {
        userId: user._id,
        year: year,
        month: month,
        cycleLength: userProfile.cycleLength,
        periodLength: userProfile.periodLength,
        dailyRecords: [], 
        isHistorical: isDateHistorical(new Date(year, month -1, date.getDate())), 
      };
    } else {
      if (monthRecord.isHistorical === undefined) {
        monthRecord.isHistorical = isDateHistorical(new Date(year, month - 1, 1)); 
      }
    }
    
    if (!monthRecord.dailyRecords) { 
      monthRecord.dailyRecords = [];
    }

    const dateISOString = formatToMiddayUTCString(date);
    const existingRecordIndex = monthRecord.dailyRecords.findIndex(
      (r) => r.date === dateISOString
    );

    const currentIsPeriodDay = dailyDetails.isPeriodDay === true; // Ensures boolean

    const updatedDailyRecordData: ExtendedDailyCycleData = {
      date: dateISOString,
      isPeriodDay: currentIsPeriodDay, // boolean
      symptoms: dailyDetails.symptoms || [],
      mood: dailyDetails.mood || "neutral",
      notes: dailyDetails.notes || "",
      numberOfPads: dailyDetails.numberOfPads !== undefined ? Number(dailyDetails.numberOfPads) : 0, // number
      isManualEntry: true, // boolean
    };
    
    // Debug log for period status
    console.log(`📦 PERIOD DEBUG: DailyLogScreen - Saving data: {"isPeriodDay": ${currentIsPeriodDay}, "isPeriodDayType": "${typeof currentIsPeriodDay}"}`);

    if (existingRecordIndex > -1) {
      const existingRecord = monthRecord.dailyRecords[existingRecordIndex];
      // Explicitly assign fields from updatedDailyRecordData to ensure correct types and values
      monthRecord.dailyRecords[existingRecordIndex] = {
          ...existingRecord, // Spread existing first to keep any other potential fields
          date: updatedDailyRecordData.date,
          isPeriodDay: updatedDailyRecordData.isPeriodDay,
          symptoms: updatedDailyRecordData.symptoms,
          mood: updatedDailyRecordData.mood,
          notes: updatedDailyRecordData.notes,
          numberOfPads: updatedDailyRecordData.numberOfPads,
          isManualEntry: updatedDailyRecordData.isManualEntry,
      };
    } else {
      monthRecord.dailyRecords.push(updatedDailyRecordData);
    }

    monthRecord.dailyRecords.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // IMPORTANT: Recalculate period start/end dates based ONLY on days that are marked as period days
    const periodDaysInMonth = monthRecord.dailyRecords.filter(dr => dr.isPeriodDay === true);
    
    if (periodDaysInMonth.length > 0) {
      // Sort by date to find first and last
      periodDaysInMonth.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      
      // Update period start/end dates based on actual period days
      monthRecord.actualPeriodStartDate = formatDateToLocalYMD(parseISOToLocalDateMidnight(periodDaysInMonth[0].date));
      monthRecord.actualPeriodEndDate = formatDateToLocalYMD(parseISOToLocalDateMidnight(periodDaysInMonth[periodDaysInMonth.length - 1].date));
      monthRecord.isPeriod = true;
      
      console.log(`📊 Recalculated period dates based on ${periodDaysInMonth.length} period days: ${monthRecord.actualPeriodStartDate} to ${monthRecord.actualPeriodEndDate}`);
    } else {
      // If no period days exist, mark the month as not having a period
      monthRecord.actualPeriodStartDate = undefined;
      monthRecord.actualPeriodEndDate = undefined;
      monthRecord.isPeriod = false;
      console.log("📊 No period days found in this month after update");
    }

    const savedRecord = await saveMonthlyRecordToBackend(monthRecord);

    if (savedRecord) {
      // We need to ensure the local 'monthlyData' state for the selected month is also updated.
      if (selectedMonth.getFullYear() === year && selectedMonth.getMonth() + 1 === month) {
        setMonthlyData(savedRecord); // savedRecord is the sanitized version from the backend or post-processing in saveMonthlyRecordToBackend
      }
      // --- CRITICAL: Always recalculate cycle details and predictions after any save ---
      await calculateCurrentCycleDetails();
      await loadMonthlyData(year, month); // Reload edited month
    if (year !== currentYear || month !== currentMonth) {
      await loadMonthlyData(currentYear, currentMonth); // Reload current month if different
    }
    await calculateCurrentCycleDetails();
    await updatePredictions();
    setCacheVersion(prev => prev + 1);
      // invalidateMonth is called by saveMonthlyRecordToBackend if successful, which also increments cacheVersion.
      return true;
    }
    return false;
  } catch (error) {
    console.error("Error in saveDailyCycleData:", error);
    Alert.alert("Error", "Could not save daily cycle data. Please try again.");
    return false;
  }
};

  const logPeriodDay = async (
    date: Date,
    dailyDetails: {
      isPeriodDay: boolean;
      symptoms?: string[];
      mood?: string;
      notes?: string;
      numberOfPads?: number;
    }
  ): Promise<MonthlyPeriodRecord | null> => {
    console.log(`📝 Logging period day for ${formatDateToLocalYMD(date)}: isPeriodDay=${dailyDetails.isPeriodDay}`);
    const success = await saveDailyCycleData(date, {
      isPeriodDay: dailyDetails.isPeriodDay,
      symptoms: dailyDetails.symptoms,
      mood: dailyDetails.mood,
      notes: dailyDetails.notes,
      numberOfPads: dailyDetails.numberOfPads,
      isManualEntry: true,
    });
    if (success) {
      // Refetch the potentially updated monthly record to return it
      return getMonthlyData(date.getFullYear(), date.getMonth() + 1);
    }
    return null;
  };


const startNewPeriod = async (date: Date): Promise<MonthlyPeriodRecord | null> => {
  if (!user?._id) {
    Alert.alert("Error", "User not authenticated.");
    return null;
  }
  if (date > new Date() && !__DEV__) {
    Alert.alert("Invalid Date", "Cannot start a period on a future date.");
    return null;
  }

  const previousPeriodStartDateString = await getMostRecentHistoricalDateForPredictions();

  const year = date.getFullYear();
  const month = date.getMonth() + 1;

  const monthRecord: MonthlyPeriodRecord = {
    userId: user._id,
    year,
    month,
    periodStartDate: date.toISOString(),
    actualPeriodStartDate: date.toISOString(),
    actualPeriodEndDate: date.toISOString(),
    periodLength: 1,
    cycleLength: userProfile.cycleLength || 28,
    isHistorical: isDateHistorical(date),
    dailyRecords: [
      {
        date: formatToMiddayUTCString(date),
        isPeriodDay: true,
        isManualEntry: true,
        symptoms: [],
        mood: 'neutral',
        notes: '',
        numberOfPads: 0,
      }
    ]
  };

  const savedRecord = await saveMonthlyRecordToBackend(monthRecord);

  if (savedRecord && previousPeriodStartDateString) {
    const previousPeriodStartDate = parseDateString(previousPeriodStartDateString);
    const newPeriodStartDate = date;

    if (!isNaN(previousPeriodStartDate.getTime()) && newPeriodStartDate > previousPeriodStartDate) {
      const diffTime = Math.abs(newPeriodStartDate.getTime() - previousPeriodStartDate.getTime());
      const newCycleLength = Math.round(diffTime / (1000 * 60 * 60 * 24));

      if (newCycleLength >= 10 && newCycleLength <= 100) {
        console.log(`🔢 Automatically calculated new cycle length: ${newCycleLength} days. Updating profile.`);
        
        try {
          // Update the cycle length directly with the API
          const token = await AsyncStorage.getItem("userToken");
          if (token) {
            const payload = {
              userId: user._id,
              cycleLength: newCycleLength,
              // Include other fields to maintain them
              periodLength: userProfile.periodLength || 5,
              cycleStartDate: newPeriodStartDate.toISOString(),
            };
            
            console.log("📊 Updating cycle length through API:", payload);
            
            const response = await fetch(
              `https://woost-backend-server.onrender.com/api/v1/cycle-data/${user._id}`,
              {
                method: "PATCH",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
              }
            );
            
            if (response.ok) {
              console.log("✅ Cycle length updated successfully on server");
              
              // Update local state to match
              setUserProfile(prev => ({
                ...prev,
                cycleLength: newCycleLength
              }));
              
              // Save to AsyncStorage for immediate local persistence
              const updatedProfile = {
                ...userProfile,
                cycleLength: newCycleLength
              };
              await AsyncStorage.setItem(`userProfile_${user._id}`, JSON.stringify(updatedProfile));
              
              // Force refresh cycle details with new length
              await calculateCurrentCycleDetails({
                cycleLength: newCycleLength,
                periodLength: 1
              });
            } else {
              console.error("❌ Failed to update cycle length on server:", await response.text());
            }
          }
        } catch (error) {
          console.error("❌ Error updating cycle length:", error);
        }
      } else {
        console.warn(`⚠️ Calculated cycle length (${newCycleLength}) is unusual. Not updating profile.`);
      }
    }
  }

  if (savedRecord) {
    invalidateMonth(year, month);
     if (selectedMonth.getFullYear() === year && selectedMonth.getMonth() + 1 === month) {
      setSelectedMonth(new Date(date));
    }
    Alert.alert("Success", "Period start date saved.");
    return savedRecord;
  }

  Alert.alert("Error", "Failed to save manual period start. Please try again.");
  return null;
};

  const endCurrentPeriod = async (date: Date): Promise<MonthlyPeriodRecord | null> => {
    if (!user?._id) {
      Alert.alert("Error", "User not authenticated.");
      return null;
    }
    if (date > new Date() && !__DEV__) {
      Alert.alert("Invalid Date", "Cannot end a period on a future date.");
      return null;
    }

    const year = date.getFullYear();
    const month = date.getMonth() + 1;

    // Mark the selected day as a period day
    const dailySaveSuccess = await saveDailyCycleData(date, { isPeriodDay: true, isManualEntry: true });

    if (!dailySaveSuccess) {
      Alert.alert("Error", "Failed to mark the day as a period. Please try again.");
      return null;
    }

    let monthRecord = await getMonthlyData(year, month);

    if (!monthRecord) {
      console.error("Error in endCurrentPeriod: monthRecord is null after saveDailyCycleData.");
      Alert.alert("Error", "Could not retrieve monthly data to end period. Please try again.");
      return null;
    }

    if (monthRecord.isHistorical === undefined) {
        monthRecord.isHistorical = isDateHistorical(new Date(year, month - 1, 1));
    }

    monthRecord.isManuallyEnded = true;
    monthRecord.manualEndDate = formatDateToLocalYMD(date); // Store as YYYY-MM-DD

    // Recalculate actualPeriodStartDate and actualPeriodEndDate
    const periodDaysInMonth = monthRecord.dailyRecords.filter(dr => dr.isPeriodDay);
    if (periodDaysInMonth.length > 0) {
      monthRecord.actualPeriodStartDate = formatDateToLocalYMD(parseISOToLocalDateMidnight(periodDaysInMonth[0].date));
      monthRecord.actualPeriodEndDate = formatDateToLocalYMD(parseISOToLocalDateMidnight(periodDaysInMonth[periodDaysInMonth.length - 1].date));
    } else {
      // This should not happen if saveDailyCycleData worked
       monthRecord.actualPeriodEndDate = formatDateToLocalYMD(date);
    }
    
    const savedRecord = await saveMonthlyRecordToBackend(monthRecord);
    if (savedRecord) {
      invalidateMonth(year, month);
      if (selectedMonth.getFullYear() === year && selectedMonth.getMonth() + 1 === month) {
        setMonthlyData(savedRecord);
      }
      return savedRecord;
    }
    Alert.alert("Error", "Failed to save manual period end. Please try again.");
    return null;
  };



  // ====================================================================
  // PREDICTIONS AND CYCLE STATUS
  // ====================================================================
const savePredictionsToBackend = async (predictions: PeriodPrediction[]): Promise<boolean> => {
  if (!user?._id) {
    Alert.alert("Error", "User not identified. Cannot save predictions.");
    console.log("⚠️ Cannot save predictions - no user ID");
    return false;
  }

  const token = await AsyncStorage.getItem("userToken");
  if (!token) {
    console.log("⚠️ Cannot save predictions - no auth token");
    return false;
  }

  // If we're only sending one prediction (next month's prediction)
  if (predictions.length === 1) {
    const prediction = predictions[0];
    console.log(`🚀 Saving next prediction to backend: Start date ${prediction.nextPeriodStartDate}`);
    
    try {
      // Use correct property names and get missing properties from userProfile
      const periodStartDate = prediction.nextPeriodStartDate;
      const periodEndDate = prediction.nextPeriodEndDate;
      const cycleLength = userProfile.cycleLength || 28; // These don't exist on PeriodPrediction
      const periodLength = userProfile.periodLength || 5; // These don't exist on PeriodPrediction
      
      // Create payload with calculated phases
      const payload = {
        userId: user._id,
        cycleLength: cycleLength,
        periodLength: periodLength,
        cycleStartDate: periodStartDate,
        cycleEndDate: addDays(new Date(periodStartDate), cycleLength - 1).toISOString(),
        periodStartDate: periodStartDate,
        periodEndDate: periodEndDate,
        follicularPhase: {
  startDate: addDays(new Date(periodStartDate), periodLength).toISOString(),
  // For short cycles, make follicular phase at least 20% of remaining days
  endDate: addDays(new Date(periodStartDate), periodLength + Math.max(2, Math.floor((cycleLength-periodLength) * 0.4))).toISOString(),
},
ovulatoryPhase: {
  // Start after follicular phase
  startDate: addDays(new Date(periodStartDate), periodLength + Math.max(2, Math.floor((cycleLength-periodLength) * 0.4)) + 1).toISOString(),
  // 3 day ovulatory phase
  endDate: addDays(new Date(periodStartDate), periodLength + Math.max(2, Math.floor((cycleLength-periodLength) * 0.4)) + 3).toISOString(),
},
lutealPhase: {
  // Start after ovulatory phase
  startDate: addDays(new Date(periodStartDate), periodLength + Math.max(2, Math.floor((cycleLength-periodLength) * 0.4)) + 4).toISOString(),
  // End at cycle end
  endDate: addDays(new Date(periodStartDate), cycleLength - 1).toISOString(),
}
      };
      
      console.log("📦 Sending prediction payload:", payload);
      
      // Rest of the function remains the same...
      let response = await fetch(
        `https://woost-backend-server.onrender.com/api/v1/period/${user._id}/prediction`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );
      
      // Safely parse the response
      let responseData;
      try {
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          responseData = await response.json();
        } else {
          const errorText = await response.text();
          console.error(`Received non-JSON response: ${errorText.substring(0, 100)}...`);
          responseData = { success: false, message: "Non-JSON response received" };
        }
      } catch (error) {
        console.error("Failed to parse response:", error);
        responseData = { success: false, message: "Failed to parse response" };
      }
      
      if (response.ok) {
        console.log("✅ Next prediction updated successfully:", responseData.data);
        return true;
      }
      
      // If PATCH fails with "not found", try POST to create it
      if (response.status === 404 || response.status === 400) {
        console.log("⚠️ Prediction not found or invalid for PATCH, trying POST...");
        response = await fetch(
          `https://woost-backend-server.onrender.com/api/v1/period/${user._id}/prediction`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          }
        );
        
        try {
          responseData = await response.json();
        } catch (error) {
          console.error("Failed to parse POST response:", error);
          responseData = { success: false, message: "Failed to parse POST response" };
        }
        
        if (response.ok) {
          console.log("✅ Next prediction created successfully:", responseData.data);
          return true;
        }
      }
      
      console.error("❌ Failed to save next prediction to backend:", responseData);
      return false;
      
    } catch (error) {
      console.error("❌ Network or other error saving next prediction:", error);
      return false;
    }
  }
  
  // Multiple predictions handling code remains unchanged...
  else {
    console.log("⚠️ No predictions to save or multiple predictions provided.");
    return false;
  }
};


const getPrediction = async (forceUpdate = false): Promise<PeriodPrediction[] | null> => {
    if (!user?._id || !userProfile.isPredictionsEnabled) {
      console.log("🔮 User ID missing or predictions disabled");
      setPredictions([]);
      return null;
    }

    try {
      // Check if we need to update predictions
      const now = Date.now();
      const shouldUpdate = forceUpdate || 
                          (now - lastPredictionUpdate > PREDICTION_UPDATE_INTERVAL) || 
                          predictions.length === 0;
                          
      if (!shouldUpdate) {
        console.log("📊 Using cached predictions - skipping backend update");
        return null;
      }
      
      const mostRecentStartDate = await getMostRecentHistoricalDateForPredictions();
      if (!mostRecentStartDate) {
        console.log("❌ No historical period start date found");
        setPredictions([]);
        return null;
      }

      console.log(`🔍 Using most recent period start: ${mostRecentStartDate}`);
      
      // Use profile data with fallbacks
      const allPeriodDays = Array.from(monthlyDataCache.values())
        .flatMap((month: any) => (month && month.dailyRecords ? month.dailyRecords : []))
        .filter((r: any) => r.isPeriodDay)
        .map((r: any) => new Date(r.date))
        .sort((a, b) => a.getTime() - b.getTime());

      let cycleLength = Number(userProfile.cycleLength) || 28;
      if (allPeriodDays.length >= 2) {
        const last = allPeriodDays[allPeriodDays.length - 1];
        const prev = allPeriodDays[allPeriodDays.length - 2];
        cycleLength = Math.round((last.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      }
      const { periodLength: historicalPeriodLength } = getHistoricalCycleData();
      const periodLength = historicalPeriodLength > 0 ? historicalPeriodLength : 
        (userProfile.periodLength > 0 ? userProfile.periodLength : 5);

      // Generate 6 predictions - include BOTH past and future
      const allPredictions = calculatePrediction(
        mostRecentStartDate,
        cycleLength,
        periodLength,
        6
      );
      
      if (!allPredictions || allPredictions.length === 0) {
        console.log("❌ No predictions could be calculated");
        setPredictions([]);
        return null;
      }
      
      // Find the IMMEDIATE NEXT prediction, even if it's in the past
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const mostRecentStartDateObj = new Date(mostRecentStartDate);
      
      // Get the immediate next cycle from last period
      const immediateNextPredictionDate = new Date(mostRecentStartDateObj);
      immediateNextPredictionDate.setDate(immediateNextPredictionDate.getDate() + cycleLength);
      
      console.log(`📊 Immediate next period should be: ${immediateNextPredictionDate.toISOString().split('T')[0]}`);
      
      // For UI display, filter to only show future dates
      // This is more user-friendly as users don't want to see past predictions in the UI
      const filteredPredictions = filterPredictions(allPredictions);
      
      console.log(`📅 Generated ${allPredictions.length} predictions, filtered to ${filteredPredictions.length} for UI display`);
      
      // Transform filtered predictions for UI display
      if (filteredPredictions.length > 0) {
        const predictionDataForState = transformPeriodPredictionsToPredictionData(filteredPredictions);
        setPredictions(predictionDataForState);
        
        // Find the prediction that matches our immediate next calculated date
        // We'll save this one to the backend even if it's in the past
        const immediateNextPrediction = allPredictions[0]; // The first one is always the immediate next
        
        console.log(`📊 Saving immediate next prediction to backend: ${immediateNextPrediction.nextPeriodStartDate}`);
        
        // Save the immediate next prediction to backend (non-blocking)
        savePredictionsInBackground([immediateNextPrediction]);
        
        // Update timestamp
        updatePredictionTimestamp(now);
        
        return filteredPredictions;
      } else {
        console.log("⚠️ No predictions remain after filtering for UI");
        setPredictions([]);
        return null;
      }
    } catch (error) {
      console.error("❌ Error calculating predictions:", error);
      setPredictions([]);
      return null;
    }
};

const updatePredictionTimestamp = (timestamp: number): void => {
  setLastPredictionUpdate(timestamp);
  if (user?._id) {
    AsyncStorage.setItem(`predictionTimestamp_${user._id}`, timestamp.toString())
      .catch(e => console.error("Failed to save prediction timestamp:", e));
  }
};

  // Add this function after getPrediction()
  const getAllPredictions = async (includePast: boolean = false): Promise<PeriodPrediction[] | null> => {
    if (!user?._id || !userProfile.isPredictionsEnabled) {
      console.log("🔮 User ID missing or predictions disabled");
      return null;
    }

    try {
      const mostRecentStartDate = await getMostRecentHistoricalDateForPredictions();
      if (!mostRecentStartDate) {
        console.log("❌ No historical period start date found");
        return null;
      }
      
      console.log(`🔍 Using most recent period start for ALL predictions: ${mostRecentStartDate}`);
      
      // Use profile data with fallbacks
      const cycleLength = userProfile.cycleLength > 0 ? userProfile.cycleLength : 28;
      const periodLength = userProfile.periodLength > 0 ? userProfile.periodLength : 5;

      // Generate more predictions than needed
      const calculatedPredictions = calculatePrediction(
        mostRecentStartDate,
        cycleLength,
        periodLength,
        6 // Generate more predictions to ensure we have enough
      );
      
      if (!calculatedPredictions || calculatedPredictions.length === 0) {
        console.log("❌ No predictions could be calculated");
        return null;
      }
      
      // In the getAllPredictions function
      if (includePast) {
        console.log(`📅 Returning all ${calculatedPredictions.length} predictions including past dates for confirmation`);
        return calculatedPredictions;
      } else {
        // Apply time-based filtering for UI display only, include current day
        const filteredPredictions = filterPredictions(calculatedPredictions, true);
        console.log(`📅 Generated ${calculatedPredictions.length} predictions, filtered to ${filteredPredictions.length} for UI`);
        return filteredPredictions;
      }
    } catch (error) {
      console.error("❌ Error calculating all predictions:", error);
      return null;
    }
  };

  // Checks if a period prediction has already been confirmed by the user
  const checkIfPredictionConfirmed = async (predictionDate: string): Promise<boolean> => {
    if (!user?._id) return false;
    
    try {
      // Parse the prediction date string to ensure consistent format
      const predictionDateObj = new Date(predictionDate);
      predictionDateObj.setHours(0, 0, 0, 0); // Normalize to start of day
      
      // Get the year and month from prediction date
      const year = predictionDateObj.getFullYear();
      const month = predictionDateObj.getMonth() + 1; // 1-based
      
      console.log(`🔍 Checking if prediction for ${predictionDate} was already confirmed...`);
      
      // Get the monthly record for the prediction's month
      const monthlyRecord = await getMonthlyData(year, month);
      
      if (!monthlyRecord || !monthlyRecord.dailyRecords) {
        console.log(`ℹ️ No monthly record found for ${year}-${month}, prediction not confirmed`);
        return false;
      }
      
      // Check if there is any day in this month's record marked as a period day
      // that matches the prediction date
      const matchingDayRecord = monthlyRecord.dailyRecords.find(record => {
        const recordDate = new Date(record.date);
        recordDate.setHours(0, 0, 0, 0);
        
        // Check if dates match and the day is marked as a period day OR it was manually started
        return recordDate.getDate() === predictionDateObj.getDate() && 
              (record.isPeriodDay === true || record.isManualEntry === true);
      });
      
      const isConfirmed = Boolean(matchingDayRecord);
      console.log(`${isConfirmed ? '✅' : '❌'} Prediction for ${predictionDate} ${isConfirmed ? 'was' : 'was not'} previously confirmed`);
      
      return isConfirmed;
    } catch (error) {
      console.error(`❌ Error checking if prediction was confirmed for ${predictionDate}:`, error);
      return false; // Default to not confirmed if there's an error
    }
  };

  // Update getOverduePredictedPeriod
  const getOverduePredictedPeriods = async (): Promise<{date: string, confirmed: boolean}[]> => {
    if (!user?._id || !userProfile?.isPredictionsEnabled) {
      console.log("🏠 HOME: Overdue check skipped - user not logged in or predictions disabled.");
      return [];
    }
    console.log("🔍 Checking for overdue predicted periods");

    try {
      // First, get the list of previously declined dates from AsyncStorage
      const storedDatesJson = await AsyncStorage.getItem("declinedPeriodDates");
      const declinedDates: string[] = storedDatesJson ? JSON.parse(storedDatesJson) : [];
      console.log(`📆 Found ${declinedDates.length} previously declined dates in storage`);
      
      // Get all predictions including past ones
      const predictionsResult = await getAllPredictions(true);

      if (!predictionsResult || predictionsResult.length === 0) {
        console.log("🏠 HOME: No predictions available to check.");
        return [];
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Track individual days that need confirmation
      const overdueList: {date: string, confirmed: boolean}[] = [];
      const checkedMonths: { [key: string]: MonthlyPeriodRecord | null } = {};
      const confirmedDates = new Set<string>();

      for (const prediction of predictionsResult) {
        if (!prediction.nextPeriodStartDate || !prediction.nextPeriodEndDate) continue;

        const predictionStartDate = new Date(prediction.nextPeriodStartDate);
        predictionStartDate.setHours(0, 0, 0, 0);
        
        const predictionEndDate = new Date(prediction.nextPeriodEndDate);
        predictionEndDate.setHours(0, 0, 0, 0);

        // If prediction is in the future, skip it
        if (predictionStartDate > today) {
          console.log(`🆔 Prediction for ${prediction.nextPeriodStartDate} is in the future, skipping`);
          continue;
        }

        console.log(`📆 Found potential overdue prediction: ${prediction.nextPeriodStartDate} to ${prediction.nextPeriodEndDate}`);

        // Split date range into individual days
        const predictedPeriodDays: Date[] = [];
        const tempDate = new Date(predictionStartDate);
        while (tempDate <= predictionEndDate) {
          // Only add days that aren't in the future
          if (tempDate <= today) {
            predictedPeriodDays.push(new Date(tempDate));
          }
          tempDate.setDate(tempDate.getDate() + 1);
        }

        // Check each day individually
        for (const day of predictedPeriodDays) {
          const dateKey = formatDateToLocalYMD(day);
          
          // Skip if we've already confirmed this day
          if (confirmedDates.has(dateKey)) {
            console.log(`📆 Date ${dateKey} already confirmed earlier`);
            continue;
          }
          
          // IMPORTANT: Skip days that were previously declined
          if (declinedDates.includes(dateKey)) {
            console.log(`📆 Date ${dateKey} was previously declined, skipping`);
            continue;
          }

          // Check if this date has already been logged in monthly records
          const year = day.getFullYear();
          const month = day.getMonth() + 1;
          const monthKey = `${year}-${month}`;

          // Cache monthly record lookups to avoid repeated API calls
          if (checkedMonths[monthKey] === undefined) {
            console.log(`👤 getMonthlyPeriodRecord called with userId: ${user._id} for month ${monthKey}`);
            checkedMonths[monthKey] = await getMonthlyPeriodRecord(user._id, year, month);
          }
          const monthRecord = checkedMonths[monthKey];

          // Check if this day was already logged as a period day
          let isConfirmed = false;
          if (monthRecord && monthRecord.dailyRecords && monthRecord.dailyRecords.length > 0) {
            isConfirmed = monthRecord.dailyRecords.some(record => {
              const recordDate = new Date(record.date);
              recordDate.setHours(0, 0, 0, 0);
              return recordDate.toDateString() === day.toDateString() && record.isPeriodDay === true;
            });
          }

          if (isConfirmed) {
            confirmedDates.add(dateKey);
          } else {
            console.log(`🆔 Adding unconfirmed period day: ${dateKey}`);
            overdueList.push({
              date: dateKey,
              confirmed: false
            });
          }
        }
      }

      // Sort by date (oldest first)
      overdueList.sort((a, b) => 
        new Date(a.date).getTime() - new Date(b.date).getTime()
      );

      console.log(`👤 Found ${overdueList.length} unconfirmed individual period days`);
      return overdueList;

    } catch (error) {
      console.error("❌ Error fetching overdue predicted period days:", error);
      return [];
    }
  };


  // ====================================================================
  // HISTORICAL DATA CHECKS
  // ====================================================================

  const isPeriodActive = (): boolean => {
    // Placeholder: This needs a robust implementation based on current date and cycle data.
    // For now, let's check if today is marked as a period day in the current month's data.
    // This is a very basic check and might not be accurate for predictions or future/past dates.
    const today = new Date();
    const year = today.getFullYear();
    const monthNum = today.getMonth() + 1;
    const currentMonthRecord = getMonthlyDataFromCache(year, monthNum);
    if (currentMonthRecord) {
        const todayUTCString = formatToMiddayUTCString(today);
        const todayRecord = currentMonthRecord.dailyRecords.find(dr => dr.date === todayUTCString);
        return todayRecord?.isPeriodDay || false;
    }
    // If no data for current month, or no specific record for today, assume not active.
    // A better approach would use the latest period start and period length.
    console.warn("isPeriodActive is using placeholder logic.");
    return false; 
  };

  // ====================================================================
  // OTHER EXISTING FUNCTIONS (getDailyCycleData, memoized, etc.)
  // ====================================================================
  // (Keep existing isHistoricalMonth, isDateHistorical, loadMonthlyData, loadNotifications, getDailyCycleData, memoizedGetDailyCycleData, getMostRecentHistoricalDateForPredictions, loadCycleData)
  // Ensure `loadCycleData` calls the new `getPrediction` if it was calling a different one.
  // The `addDays`, `formatToMiddayUTCString`, etc. helpers are at the top of the file.
  // The duplicate helper functions block that was around line 578-633 in previous version should be removed.

  const isHistoricalMonth = (date: Date): boolean => {
    const today = new Date();
    if (date.getFullYear() < today.getFullYear()) return true;
    if (date.getFullYear() > today.getFullYear()) return false;
    return date.getMonth() < today.getMonth();
  };

  const isDateHistorical = (date: Date): boolean => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);
    return checkDate < today;
  };

  const loadMonthlyData = async (year: number, month: number): Promise<void> => {
    if (!user?._id) {
      console.log("⚠️ Cannot load monthly data - no user ID");
      return;
    }
    setIsLoadingMonthlyData(true);
    const cacheKey = `${year}-${month}`;
    try {
      const cachedData = getMonthlyDataFromCache(year, month);
      if (cachedData && cachedData.year === year && cachedData.month === month && Array.isArray(cachedData.dailyRecords)) {
        setMonthlyData(cachedData);
        setIsLoadingMonthlyData(false);
        return;
      } else if (cachedData) {
        console.warn("🔧 DEBUG loadMonthlyData - Cache data invalid! Clearing corrupted cache entry.");
        invalidateMonth(year, month);
      }
      
      const data = await getMonthlyPeriodRecord(user._id, year, month);
      setMonthlyData(data);
      if (data) {
        setMonthlyDataCache(prev => {
          const newCache = new Map(prev);
          newCache.set(cacheKey, data);
          return newCache;
        });
        setCacheVersion(prev => prev + 1);
      }
    } catch (error) {
      console.error(`Failed to load monthly data for ${month}/${year}:`, error);
    } finally {
      setIsLoadingMonthlyData(false);
    }
  };

  const getDailyCycleData = async (date: Date): Promise<ExtendedDailyCycleData | null> => {
    if (!user?._id) {
      console.log("⚠️ Cannot load daily data - no user ID");
      return null;
    }
    const year = date.getFullYear();
    const monthNum = date.getMonth() + 1;
    const day = date.getDate();
    console.log(`🔍 DEBUG getDailyCycleData - Fetching data for ${year}-${monthNum}-${day}`);
    try {
      let monthRecord = await getMonthlyData(year, monthNum); // This should return a record processed by processBackendRecord
      const defaultData: ExtendedDailyCycleData = {
        date: formatToMiddayUTCString(date),
        isPeriodDay: false, 
        symptoms: [],
        mood: 'neutral',
        notes: '',
        isManualEntry: false,
        numberOfPads: undefined // Changed from 0 to undefined to match type
      };
      if (!monthRecord) {
        console.log(`🔍 No monthly record found for ${year}-${monthNum}, creating empty daily data`);
        return defaultData;
      }
      const dateISOString = formatToMiddayUTCString(date);
      const targetDate = dateISOString.split('T')[0];
      const dayRecord = monthRecord.dailyRecords.find(record => {
        const recordDate = record.date.split('T')[0];
        return recordDate === targetDate;
      });

      if (dayRecord) {
        console.log(`🔍 Found daily record for ${targetDate}`);
        // isPeriodDay should already be a boolean due to processBackendRecord in the service
        return {
          ...defaultData, // Provide defaults for any missing optional fields
          ...dayRecord,   // Spread the found record
          isPeriodDay: dayRecord.isPeriodDay === true, // Ensure it's strictly boolean
          isManualEntry: dayRecord.isManualEntry === true, // Ensure it's strictly boolean
          numberOfPads: dayRecord.numberOfPads === undefined ? undefined : Number(dayRecord.numberOfPads), // Ensure number or undefined
        };
      }
      console.log(`🔍 No daily record found for ${targetDate}, returning default data`);
      return defaultData;
    } catch (error) {
      console.error(`Failed to get daily cycle data for ${date}:`, error);
      return null; // Or return defaultData if preferred on error
    }
  };

  const memoizedGetDailyCycleData = useCallback(
  (() => {
    const cache = new Map<string, {
      data: ExtendedDailyCycleData | null;
      timestamp: number;
    }>();
    return async (date: Date): Promise<ExtendedDailyCycleData | null> => {
      const dateStr = formatToMiddayUTCString(date).split('T')[0];
      const cached = cache.get(dateStr);
      const now = Date.now();
      if (cached && now - cached.timestamp < 30000) { // 30 second cache
        return cached.data;
      }
      
      const rawData = await getDailyCycleData(date); // This calls the non-memoized version

      // rawData here is the result of the above getDailyCycleData, which already processes and defaults.
      // So, rawData.isPeriodDay should be a reliable boolean.
      if (rawData) {
        const dataToCache: ExtendedDailyCycleData = {
            ...rawData, // rawData is already shaped like ExtendedDailyCycleData or is null
            isPeriodDay: rawData.isPeriodDay === true, // Redundant if getDailyCycleData guarantees boolean, but safe
            isManualEntry: rawData.isManualEntry === true, // ditto
            numberOfPads: rawData.numberOfPads === undefined ? undefined : Number(rawData.numberOfPads),
        };
        cache.set(dateStr, { data: dataToCache, timestamp: now });
        return dataToCache;
      } else {
        // Handle null case from getDailyCycleData (e.g., error)
        // getDailyCycleData already returns a default object if monthRecord not found,
        // so null here likely means an actual error during fetch.
        // Depending on desired behavior, could return null or a default.
        // For consistency with getDailyCycleData, let's ensure a default structure if it was meant to return one.
         const defaultDataForCacheOnError: ExtendedDailyCycleData = {
            date: formatToMiddayUTCString(date),
            isPeriodDay: false,
            symptoms: [],
            mood: 'neutral',
            notes: '',
            isManualEntry: false,
            numberOfPads: undefined
        };
        cache.set(dateStr, { data: defaultDataForCacheOnError, timestamp: now });
        return defaultDataForCacheOnError;
      }
    };
  })(),
  [user?._id, getDailyCycleData] // getDailyCycleData is stable if not dependent on changing state outside user._id
  );

  const getMostRecentHistoricalDateForPredictions = async (): Promise<string | null> => {
    if (!user?._id) {
      console.log("⚠️ getMostRecentHistoricalDateForPredictions: No user ID available");
      return null;
    }

    try {
      // Get all monthly records (including current month)
      const allRecords = await getMonthlyPeriodRecords(user._id);

      // Find the most recent period day in all records
      let mostRecentDate: string | null = null;
      for (const record of allRecords) {
        if (record.dailyRecords && record.dailyRecords.length > 0) {
          // Find all period days in this record
          const periodDays = record.dailyRecords
            .filter(dr => dr.isPeriodDay)
            .map(dr => dr.date.split('T')[0]);
          if (periodDays.length > 0) {
            // Get the latest date in this month
            const latest = periodDays.sort().reverse()[0];
            if (!mostRecentDate || latest > mostRecentDate) {
              mostRecentDate = latest;
            }
          }
        }
      }

      if (mostRecentDate) {
        return mostRecentDate;
      }

      // Fallback to userProfile.startDate if no records found
      if (userProfile.startDate) {
        return userProfile.startDate;
      }

      return null;
    } catch (error) {
      console.error("❌ Error getting most recent historical date:", error);
      return null;
    }
  };
  

 const loadCycleData = async (forceRefresh = false): Promise<void> => {
    if (isProcessingCycleCalcsRef.current && !forceRefresh) {
      console.log("📊 calculateCurrentCycleDetails: Calculation already in progress. Skipping.");
      return;
    }
    
    isProcessingCycleCalcsRef.current = true;
    setIsLoadingProfile(true);

    try {
      if (!user?._id) {
        console.log("⚠️ Cannot load cycle data - no user ID");
        return;
      }

      console.log("🔄 Loading cycle data for home page...");
      
      // First load monthly data for current month
      const today = new Date();
      const currentYear = today.getFullYear();
      const currentMonth = today.getMonth() + 1;
      
      await getMonthlyData(currentYear, currentMonth);
      
      // Use cached predictions if available and not forcing refresh
      await getPrediction(forceRefresh);
      
      // Calculate current cycle details
      await calculateCurrentCycleDetails();

      // Always recalculate predictions and cycle details after loading data
      await updatePredictions();
      await calculateCurrentCycleDetails();

      // Update cache version to trigger UI updates
      setCacheVersion(prev => prev + 1);
      
      console.log("✅ Cycle data loaded successfully");
    } catch (error) {
      console.error("❌ Failed to load cycle data:", error);
    } finally {
      setIsLoadingProfile(false);
      isProcessingCycleCalcsRef.current = false;
    }
 };


  // --- Debugging and development tools ---
  const logMonthlyDataCache = () => {
    console.log("📂 Monthly Data Cache Contents:");
    monthlyDataCache.forEach((value, key) => {
      console.log(`  ${key}:`, JSON.stringify(value, null, 2));
    });
  };


  const contextValue: UserProfileContextType = { // Use UserProfileContextType
    userProfile,
    updateUserProfile,
    isLoadingProfile,
    logPeriodDay,
    getPrediction,
    isPeriodActive,
    startNewPeriod,
    endCurrentPeriod,
    confirmPeriodOccurred,
    getMonthlyData,
    saveMonthlyData: saveMonthlyDataAdapter, // Use the adapter function
    monthlyDataCache,
    clearCache,
    invalidateMonth,
    getMonthlyDataFromCache,
    saveDailyCycleData, // Expose the new saveDailyCycleData
    getDailyCycleData,
    memoizedGetDailyCycleData,
    loadNotifications,
    formatDateToMonthDay, // This is the global helper, ensure it's defined or remove if not used by components directly
    selectedMonth,
    setSelectedMonth,
    isHistoricalMonth,
    isDateHistorical,
    loadMonthlyData,
    loadCycleData,
    monthlyData,
    isLoadingMonthlyData,
    cacheVersion,
    getMostRecentHistoricalDateForPredictions,
    togglePredictions, 
    calculateCurrentCycleDetails,
    isLoadingCurrentCycleDetails,
    currentCycleDetails,

    // Notification states and functions
    notifications,
    isLoadingNotifications,
    hasUnreadNotifications,
    addNotification,
    addNotificationsBatch,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification,
    deleteAllNotifications,
    getHistoricalCycleData,
    historicalCycleAnalysis,
    isLoadingHistoricalAnalysis,
    checkIfPredictionConfirmed,
    loadHistoricalCycleAnalysis,
    testContextProp: "Hello from Context!", // Added for testing
    // Debugging
    logMonthlyDataCache,
    getAllPredictions,
    getOverduePredictedPeriods,
    saveDeclinedPeriodDay,
    isDateDeclined,
  }

  return (
    <UserProfileContext.Provider value={contextValue}>
      {children}
    </UserProfileContext.Provider>
  );
};

export const useUserProfile = () => {
  const context = useContext(UserProfileContext);
  if (!context) {
    throw new Error("useUserProfile must be used within a UserProfileProvider");
  }
  return context;
};
function setIsLoading(arg0: boolean) {
  throw new Error("Function not implemented.");
}

