import React, { createContext, useState, useContext, useEffect, useCallback, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert } from "react-native";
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
  normalizePeriodDayField,
  calculatePrediction
} from "@/sevices/monthly-period.service";
import { v4 as uuidv4 } from 'uuid'; // Ensure uuid is installed: npm install uuid @types/uuid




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

// ====================================================================
// SIMPLE HELPER FUNCTIONS
// ====================================================================

// ADD THESE HELPER FUNCTIONS HERE:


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
  const dates: Date[] = [];
  let currentDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const lastDate = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());

  while (currentDate <= lastDate) {
    dates.push(new Date(currentDate));
    currentDate.setDate(currentDate.getDate() + 1);
  }
  return dates;
};

// Helper function to safely parse date strings (YYYY-MM-DD or ISO) into local Date objects at midnight
const parseDateString = (dateString: string | undefined | null): Date => {
  if (!dateString) return new Date(NaN);

  // Attempt to parse as YYYY-MM-DD first
  if (dateString.match(/^\\d{4}-\\d{2}-\\d{2}$/)) {
    const parts = dateString.split('-').map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      // Month is 0-indexed for Date constructor
      return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    }
  }

  // Fallback to parsing as a full ISO string (or other formats Date constructor handles)
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return new Date(NaN);
  // Normalize to local midnight
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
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

  // Extend the DailyCycleData interface to include the numberOfPads property
  interface ExtendedDailyCycleData extends DailyCycleData {
    numberOfPads?: number;
  }

  // REMOVE UserProfileContextProps as UserProfileContextType is the comprehensive one
  /*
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
  */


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
    
    getMostRecentHistoricalDateForPredictions: () => Promise<string | null>;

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
   const [predictions, setPredictions] = useState<PredictionData[]>([]);
  const [currentCycleDetails, setCurrentCycleDetails] = useState<CycleDetails>({ /* initial state */ });
  const isProcessingCycleCalcsRef = useRef(false); // Assuming this ref exists
  
  
  // Notification States
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false);
  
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

  
  const getNextPeriodStartDate = useCallback((): string | null => {
    if (!userProfile.startDate || !userProfile.cycleLength || !isPredictionsEnabled) {
      return null;
    }
    const today = formatDateToLocalYMD(new Date());
    const futurePredictions = predictions
      .filter(p => p.nextPeriodStartDate >= today)
      .sort((a, b) => a.nextPeriodStartDate.localeCompare(b.nextPeriodStartDate));

    if (futurePredictions.length > 0) {
      return futurePredictions[0].nextPeriodStartDate;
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

  // ====================================================================
  // PROFILE DATA MANAGEMENT
  // ====================================================================
  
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
    };

    if (user?._id) {
        loadUserProfile();
    }
  }, [user?._id]); // Removed userProfile from deps to avoid loop with mergedProfile

  const updateUserProfile = async (updates: Partial<UserProfile>) => {
    try {
      const newProfile = { ...userProfile, ...updates };
      setUserProfile(newProfile);
      
      if (user?._id) {
        await AsyncStorage.setItem(`userProfile_${user._id}`, JSON.stringify(newProfile));
        
        // If cycleLength or periodLength are updated, we might need to inform the backend
        // For now, this only updates local state and AsyncStorage
        // Consider if a backend PUT to user profile endpoint is needed here
        console.log("User profile updated locally. Backend update for these fields might be separate.");
      }
      return newProfile;
    } catch (error) {
      console.error("Failed to update profile:", error);
      throw error;
    }
  };

  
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

  // ====================================================================
  // CORE PERIOD TRACKING AND SAVING LOGIC
  // ====================================================================

  const saveMonthlyRecordToBackend = async (recordToSave: MonthlyPeriodRecord): Promise<MonthlyPeriodRecord | null> => {
      if (!user?._id) {
        Alert.alert("Error", "User not identified. Cannot save data.");
        console.log("⚠️ Cannot save monthly record - no user ID");
        return null;
      }
      const token = await AsyncStorage.getItem("userToken");
      if (!token) {
        Alert.alert("Error", "Authentication token not found. Please log in again.");
        console.log("⚠️ Cannot save monthly record - no token");
        return null;
      }

      // Ensure recordToSave has necessary fields
      if (!recordToSave.year || !recordToSave.month) {
          Alert.alert("Error", "Year and month are required to save monthly record.");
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

      const cycleLength = userProfile.cycleLength || 28;
      const periodLength = userProfile.periodLength || 5;

      const calculatedCycleStartDate = cycleStartDateForCalc ? formatToStartOfDayUTCString(cycleStartDateForCalc) : undefined;
      const calculatedCycleEndDate = cycleStartDateForCalc ? formatToEndOfDayUTCString(addDays(cycleStartDateForCalc, cycleLength - 1)) : undefined;
      const calculatedPeriodStartDate = calculatedCycleStartDate; // Same as cycle start for period tracking
      const calculatedPeriodEndDate = periodEndDateForCalc ? formatToEndOfDayUTCString(periodEndDateForCalc) : 
                                    (cycleStartDateForCalc ? formatToEndOfDayUTCString(addDays(cycleStartDateForCalc, periodLength - 1)) : undefined);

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

      // Helper function to safely extract number value
      const extractNumberValue = (value: any): number => {
          if (typeof value === 'number' && !isNaN(value)) {
              return Math.max(0, Math.floor(value));
          }
          if (typeof value === 'string') {
              const parsed = parseInt(value, 10);
              return !isNaN(parsed) ? Math.max(0, parsed) : 0;
          }
          return 0;
      };

      // Calculate monthly aggregates
      const dailyRecordsProcessed = (recordToSave.dailyRecords || []).map(dr => {
          const processedRecord = {
              date: dr?.date || "",
              isPeriodDay: extractBooleanValue(dr?.isPeriodDay),
              symptoms: Array.isArray(dr?.symptoms) ? dr.symptoms : [],
              mood: typeof dr?.mood === 'string' ? dr.mood : "neutral",
              notes: typeof dr?.notes === 'string' ? dr.notes : "",
              numberOfPads: extractNumberValue(dr?.numberOfPads),
              isManualEntry: Boolean(dr?.isManualEntry),
          };

          // Log any problematic records for debugging
          if (dr && (
              typeof dr.isPeriodDay === 'object' ||
              (dr.numberOfPads !== undefined && typeof dr.numberOfPads !== 'number') ||
              !dr.date
          )) {
              console.warn("⚠️ Problematic daily record detected and fixed:", {
                  original: dr,
                  processed: processedRecord
              });
          }

          return processedRecord;
      });

      // Calculate monthly data aggregates
      const totalPads = dailyRecordsProcessed.reduce((sum, record) => sum + record.numberOfPads, 0);
      const moodCounts = dailyRecordsProcessed.reduce((acc, record) => {
          acc[record.mood] = (acc[record.mood] || 0) + 1;
          return acc;
      }, {} as Record<string, number>);
      const avgMood = Object.keys(moodCounts).reduce((a, b) => moodCounts[a] > moodCounts[b] ? a : b) || "neutral";
      
      // Check if this month has any period days
      const hasPeriodDays = dailyRecordsProcessed.some(record => record.isPeriodDay);

      // Build payload matching the working Postman structure
      const payload = {
          year: recordToSave.year,
          month: recordToSave.month,
          cycleLength: cycleLength,
          periodLength: periodLength,
          
          // Main cycle dates (matching Postman structure)
          cycleStartDate: calculatedCycleStartDate,
          cycleEndDate: calculatedCycleEndDate,
          periodStartDate: calculatedPeriodStartDate, // Note: Postman uses periodStartDate, not actualPeriodStartDate
          periodEndDate: calculatedPeriodEndDate,     // Note: Postman uses periodEndDate, not actualPeriodEndDate
          
          // Period flag
          isPeriod: hasPeriodDays,
          
          // Phase objects (matching Postman nested structure)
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

          // Monthly aggregated data (matching Postman structure)
          monthlyData: {
              weight: userProfile.weight || 0,
              height: userProfile.height || 0,
              avgMood: avgMood,
              totalPads: totalPads
          },

          // Daily records array
          dailyRecords: dailyRecordsProcessed,
          
          // Manual flags
          isManuallyStarted: Boolean(recordToSave.isManuallyStarted),
          isManuallyEnded: Boolean(recordToSave.isManuallyEnded)
      };

      // Remove undefined values to clean up payload
      Object.keys(payload).forEach(keyStr => {
          const key = keyStr as keyof typeof payload; // Cast the string key
          if (payload[key] === undefined) {
              delete payload[key];
          }
      });

      console.log("💾 Saving to backend (/api/v1/period/{userId}/monthly) - Postman-compatible format:", JSON.stringify(payload, null, 2));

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
          Alert.alert("Save Error", `Failed to save monthly data to backend. Status: ${resp.status}. ${errorData}`);
          console.warn("Save monthly record to backend failed:", resp.status, errorData);
          return null;
        }

        const responseData = await resp.json();
        const savedRecord = responseData.data as MonthlyPeriodRecord;

        if (savedRecord) {
          console.log("✅ Monthly record saved successfully:", savedRecord);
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
          return savedRecord;
        }
      } catch (error: any) {
        Alert.alert("Save Error", `An error occurred while saving: ${error.message}`);
        console.error("Failed to save monthly record to backend:", error);
      }
      return null;
  };

  const saveDailyCycleData = async (date: Date, dailyDetails: Partial<ExtendedDailyCycleData>): Promise<boolean> => {
    if (!user?._id) {
      Alert.alert("Error", "User not authenticated.");
      return false;
    }
    if (date > new Date() && !__DEV__) { 
      Alert.alert("Invalid Date", "Cannot log data for a future date.");
      return false;
    }

    const year = date.getFullYear();
    const month = date.getMonth() + 1; 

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
            // any other fields from ExtendedDailyCycleData that might be in updatedDailyRecordData
        };
      } else {
        monthRecord.dailyRecords.push(updatedDailyRecordData);
      }

      monthRecord.dailyRecords.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      
      const periodDaysInMonth = monthRecord.dailyRecords.filter(dr => normalizePeriodDayField(dr.isPeriodDay) as unknown as boolean); // Changed to 'as unknown as boolean'
      if (periodDaysInMonth.length > 0) {
        monthRecord.actualPeriodStartDate = formatDateToLocalYMD(parseISOToLocalDateMidnight(periodDaysInMonth[0].date));
        monthRecord.actualPeriodEndDate = formatDateToLocalYMD(parseISOToLocalDateMidnight(periodDaysInMonth[periodDaysInMonth.length - 1].date));
      } else {
        monthRecord.actualPeriodStartDate = undefined;
        monthRecord.actualPeriodEndDate = undefined;
      }
      
      const savedRecord = await saveMonthlyRecordToBackend(monthRecord); 
      if (savedRecord) {
        // saveMonthlyRecordToBackend already updates the main cache.
        // We need to ensure the local 'monthlyData' state for the selected month is also updated.
        if (selectedMonth.getFullYear() === year && selectedMonth.getMonth() + 1 === month) {
          setMonthlyData(savedRecord); // savedRecord is the sanitized version from the backend or post-processing in saveMonthlyRecordToBackend
        }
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

    const year = date.getFullYear();
    const month = date.getMonth() + 1;

    // First, mark the selected day as a period day
    const dailySaveSuccess = await saveDailyCycleData(date, { isPeriodDay: true, isManualEntry: true });

    if (!dailySaveSuccess) {
      Alert.alert("Error", "Failed to mark the day as a period. Please try again.");
      return null;
    }

    // Then, fetch the updated record and set manual flags
    let monthRecord = await getMonthlyData(year, month);

    if (!monthRecord) {
      // This case should ideally be handled by saveDailyCycleData creating the record
      // If it's still null, something went wrong.
      console.error("Error in startNewPeriod: monthRecord is null after saveDailyCycleData.");
      Alert.alert("Error", "Could not retrieve monthly data to start period. Please try again.");
      return null;
    }
    
    // Ensure isHistorical is set (it should be by getMonthlyData or saveDailyCycleData)
    if (monthRecord.isHistorical === undefined) {
        monthRecord.isHistorical = isDateHistorical(new Date(year, month - 1, 1));
    }

    monthRecord.isManuallyStarted = true;
    monthRecord.manualStartDate = formatDateToLocalYMD(date); // Store as YYYY-MM-DD

    // Recalculate actualPeriodStartDate and actualPeriodEndDate
    const periodDaysInMonth = monthRecord.dailyRecords.filter(dr => dr.isPeriodDay);
    if (periodDaysInMonth.length > 0) {
      monthRecord.actualPeriodStartDate = formatDateToLocalYMD(parseISOToLocalDateMidnight(periodDaysInMonth[0].date));
      // Do not set actualPeriodEndDate here, as it's just the start of a new period
    } else {
      // This should not happen if saveDailyCycleData worked
      monthRecord.actualPeriodStartDate = formatDateToLocalYMD(date);
    }
    
    const savedRecord = await saveMonthlyRecordToBackend(monthRecord);
    if (savedRecord) {
      invalidateMonth(year, month);
       if (selectedMonth.getFullYear() === year && selectedMonth.getMonth() + 1 === month) {
          setMonthlyData(savedRecord);
        }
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

  const confirmPeriodOccurred = async (startDate: Date, endDate: Date): Promise<boolean> => {
    if (!user?._id) {
      Alert.alert("Error", "User not authenticated.");
      return false;
    }
    if (startDate > new Date() || endDate > new Date() && !__DEV__) {
        Alert.alert("Invalid Date", "Cannot confirm period for future dates.");
        return false;
    }
    if (endDate < startDate) {
        Alert.alert("Invalid Range", "End date cannot be before start date.");
        return false;
    }

    const datesToLog = getDatesInRange(startDate, endDate);
    let allSavesSuccessful = true;

    for (const date of datesToLog) {
      // Pass numberOfPads as 0 explicitly if not provided, though saveDailyCycleData handles default
      const success = await saveDailyCycleData(date, { isPeriodDay: true, numberOfPads: 0, isManualEntry: true });
      if (!success) {
        allSavesSuccessful = false;
        console.warn(`Failed to save period day for ${formatDateToLocalYMD(date)} during confirmPeriodOccurred`);
      }
    }

    if (!allSavesSuccessful && datesToLog.length > 0) {
        Alert.alert("Partial Success", "Some period days could not be saved. Please check your connection and try again.");
    }

    const affectedMonths = new Set<string>();
    datesToLog.forEach(d => affectedMonths.add(`${d.getFullYear()}-${d.getMonth() + 1}`));

    for (const monthYearStr of affectedMonths) {
        const [yearStr, monthStr] = monthYearStr.split('-');
        const year = parseInt(yearStr);
        const month = parseInt(monthStr);

        let monthRecord = await getMonthlyData(year, month); // Will get sanitized data
        if (monthRecord) {
            if (monthRecord.isHistorical === undefined) {
                 monthRecord.isHistorical = isDateHistorical(new Date(year, month - 1, 1));
            }

            const confirmedStartDateStr = formatDateToLocalYMD(startDate);
            const confirmedEndDateStr = formatDateToLocalYMD(endDate);

            const monthStartDateObj = new Date(year, month - 1, 1);
            const monthEndDateObj = new Date(year, month, 0); // Last day of the month

            if (startDate >= monthStartDateObj && startDate <= monthEndDateObj) { // Overall start is in this month
                monthRecord.isManuallyStarted = true;
                monthRecord.manualStartDate = confirmedStartDateStr;
            }
            if (endDate >= monthStartDateObj && endDate <= monthEndDateObj) { // Overall end is in this month
                monthRecord.isManuallyEnded = true;
                monthRecord.manualEndDate = confirmedEndDateStr;
            }
            
            const periodDaysInThisMonth = monthRecord.dailyRecords.filter(dr => 
                (normalizePeriodDayField(dr.isPeriodDay) as unknown as boolean) && // Changed to '(...) as unknown as boolean'
                dr.date.startsWith(`${year}-${String(month).padStart(2,'0')}`)
            );
             if (periodDaysInThisMonth.length > 0) {
                monthRecord.actualPeriodStartDate = formatDateToLocalYMD(parseISOToLocalDateMidnight(periodDaysInThisMonth[0].date));
                monthRecord.actualPeriodEndDate = formatDateToLocalYMD(parseISOToLocalDateMidnight(periodDaysInThisMonth[periodDaysInThisMonth.length - 1].date));
            } else {
                 monthRecord.actualPeriodStartDate = undefined;
                 monthRecord.actualPeriodEndDate = undefined;
            }

            const saved = await saveMonthlyRecordToBackend(monthRecord); 
            if (!saved) {
                allSavesSuccessful = false; 
                console.warn(`Failed to update flags for month ${year}-${month} during confirmPeriodOccurred`);
            } else {
                 if (selectedMonth.getFullYear() === year && selectedMonth.getMonth() + 1 === month) {
                    setMonthlyData(saved);
                }
            }
        } else {
            allSavesSuccessful = false;
            console.warn(`Could not fetch monthRecord for ${year}-${month} during confirmPeriodOccurred finalization.`);
        }
    }
    
    if (allSavesSuccessful && datesToLog.length > 0) {
        Alert.alert("Success", "Period days confirmed and saved.");
    } else if (!allSavesSuccessful && datesToLog.length > 0) {
        Alert.alert("Error", "There was an issue saving some of the period information. Please try again or check individual days.");
    }
    return allSavesSuccessful;
  };


  // ====================================================================
  // PREDICTIONS AND CYCLE STATUS
  // ====================================================================

  const savePredictionsToBackend = async (predictions: PeriodPrediction[]): Promise<void> => {
    if (!user?._id) {
      Alert.alert("Error", "User not identified. Cannot save predictions.");
      console.log("⚠️ Cannot save predictions - no user ID");
      return;
    }
    if (!predictions || predictions.length === 0) {
      console.log("🔮 No predictions provided to save.");
      return;
    }

    const token = await AsyncStorage.getItem("userToken");
    if (!token) {
      Alert.alert("Error", "Authentication token not found. Please log in again.");
      console.log("⚠️ Cannot save predictions - no token");
      return;
    }

    let successCount = 0;
    const totalCount = predictions.length;

    console.log(`🔮 Attempting to save ${totalCount} predictions to backend...`);

    for (const predictionItem of predictions) {
      const {
        nextPeriodStartDate, // YYYY-MM-DD string from PeriodPrediction
        nextPeriodEndDate,   // YYYY-MM-DD string from PeriodPrediction
        fertileWindowStartDate, // YYYY-MM-DD string from PeriodPrediction
        fertileWindowEndDate,   // YYYY-MM-DD string from PeriodPrediction
        // ovulationDate, // YYYY-MM-DD string, can be used if needed
      } = predictionItem;

      // Use cycleLength from userProfile that was used to generate these predictions
      const currentCycleLength = userProfile.cycleLength || 28;

      // Calculate predicted period length from the prediction item's dates
      const predictedPeriodStartDt = parseDateStringToUTCDate(nextPeriodStartDate);
      const predictedPeriodEndDt = parseDateStringToUTCDate(nextPeriodEndDate);
      let calculatedPeriodLength = currentCycleLength; // Fallback
      if (!isNaN(predictedPeriodStartDt.getTime()) && !isNaN(predictedPeriodEndDt.getTime())) {
          const diffTime = Math.abs(predictedPeriodEndDt.getTime() - predictedPeriodStartDt.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
          if (diffDays > 0) {
            calculatedPeriodLength = diffDays;
          }
      }


      const pCycleStartDateDt = parseDateStringToUTCDate(nextPeriodStartDate);
      const pPeriodStartDateDt = parseDateStringToUTCDate(nextPeriodStartDate);
      const pPeriodEndDateDt = parseDateStringToUTCDate(nextPeriodEndDate);

      const pCycleEndDateDt = addDays(pCycleStartDateDt, currentCycleLength - 1);

      // Follicular phase: from day after period ends to day before fertile window starts
      const pFollicularStartDateDt = addDays(pPeriodEndDateDt, 1);
      const pFollicularEndDateDt = addDays(parseDateStringToUTCDate(fertileWindowStartDate), -1);
      
      const { startDate: validFollicularStart, endDate: validFollicularEnd } = ensureValidPhaseRange(
        pFollicularStartDateDt.toISOString(),
        pFollicularEndDateDt.toISOString()
      );

      // Ovulatory phase: is the fertile window
      const pOvulatoryStartDateDt = parseDateStringToUTCDate(fertileWindowStartDate);
      const pOvulatoryEndDateDt = parseDateStringToUTCDate(fertileWindowEndDate);

      const { startDate: validOvulatoryStart, endDate: validOvulatoryEnd } = ensureValidPhaseRange(
        pOvulatoryStartDateDt.toISOString(),
        pOvulatoryEndDateDt.toISOString()
      );

      // Luteal phase: from day after fertile window ends to cycle end date
      const pLutealStartDateDt = addDays(pOvulatoryEndDateDt, 1);
      const pLutealEndDateDt = pCycleEndDateDt; 

      const { startDate: validLutealStart, endDate: validLutealEnd } = ensureValidPhaseRange(
        pLutealStartDateDt.toISOString(),
        pLutealEndDateDt.toISOString()
      );

      const payload = {
        cycleLength: currentCycleLength,
        periodLength: calculatedPeriodLength, 
        periodStartDate: pPeriodStartDateDt.toISOString(),
        periodEndDate: pPeriodEndDateDt.toISOString(),
        cycleStartDate: pCycleStartDateDt.toISOString(),
        cycleEndDate: pCycleEndDateDt.toISOString(),

        follicularPhase: {
          startDate: validFollicularStart,
          endDate: validFollicularEnd,
        },
        ovulatoryPhase: {
          startDate: validOvulatoryStart,
          endDate: validOvulatoryEnd,
        },
        lutealPhase: {
          startDate: validLutealStart,
          endDate: validLutealEnd,
        },
        // Add isPrediction: true if your backend expects it for this endpoint
        // isPrediction: true, 
      };

      try {
        // Step 1: Attempt to POST (create)
        console.log(`🔮 POSTing prediction starting ${nextPeriodStartDate} for user ${user._id}`);
        let response = await fetch(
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

        let responseData = await response.json();

        if (response.ok) { // Status 201 Created
          console.log(`✅ Prediction created successfully for cycle starting ${nextPeriodStartDate}:`, responseData.data);
          successCount++;
        } else if (response.status === 400 && responseData.message && responseData.message.trim() === "Prediction data already exists, please update it.") {
          // Step 2: If creation failed because it exists, attempt to PATCH (update)
          console.log(`⚠️ Prediction for cycle starting ${nextPeriodStartDate} already exists. Attempting PATCH...`);
          response = await fetch(
            `https://woost-backend-server.onrender.com/api/v1/period/${user._id}/prediction`,
            {
              method: "PATCH", // Use PATCH for updates
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(payload), // Send the full payload for update
            }
          );
          responseData = await response.json();
          if (response.ok) {
            console.log(`✅ Prediction updated successfully for cycle starting ${nextPeriodStartDate}:`, responseData.data);
            successCount++;
          } else {
            console.error(`❌ Failed to PATCH prediction for cycle starting ${nextPeriodStartDate}. Status: ${response.status}`, responseData);
          }
        } else {
          // Other error during POST
          console.error(`❌ Failed to POST prediction for cycle starting ${nextPeriodStartDate}. Status: ${response.status}`, responseData);
        }
      } catch (error) {
        console.error(`❌ Network or other error saving prediction for cycle starting ${nextPeriodStartDate}:`, error);
      }
    }

    // if (successCount === totalCount && totalCount > 0) {
    //   Alert.alert("Success", `${successCount} prediction(s) saved successfully.`);
    // } else if (successCount > 0 && totalCount > 0) {
    //   Alert.alert("Partial Success", `${successCount} out of ${totalCount} prediction(s) saved. Check logs for errors.`);
    // } else if (totalCount > 0) {
    //   Alert.alert("Error", "Failed to save any predictions. Please check logs.");
    // }
  };

  const getPrediction = async (): Promise<PeriodPrediction[] | null> => { // Return type updated to PeriodPrediction[]
    if (!user?._id || !userProfile.startDate) {
      console.log("User ID or start date missing, cannot calculate prediction.");
      setPredictions([]); // Clear predictions if inputs are missing
      return null;
    }

    if (!userProfile.isPredictionsEnabled) {
      console.log("🔮 Predictions are disabled by the user.");
      setPredictions([]); // Clear predictions if disabled
      return null;
    }

    try {
      const mostRecentStartDateString = await getMostRecentHistoricalDateForPredictions();
      console.log("🔮 getPrediction: mostRecentStartDateString:", mostRecentStartDateString); // Added log

      if (!mostRecentStartDateString) {
        console.log("No valid last period start date found for predictions.");
        setPredictions([]); // Clear predictions if no valid start date
        return null;
      }

      const cycleLength = Number(userProfile.cycleLength) || 28; // Default if not set

      // Determine periodLength with the new priority
      const currentDate = new Date();
      const currentYear = currentDate.getFullYear();
      const currentMonth = currentDate.getMonth() + 1; // 1-based month
      const DEFAULT_PERIOD_LENGTH = 5;

      const currentMonthlyData = getMonthlyDataFromCache(currentYear, currentMonth);
      
      const periodLength = 
        currentMonthlyData?.periodLength ??
        userProfile.periodLength ??
        DEFAULT_PERIOD_LENGTH;

      console.log("🔮 getPrediction: cycleLength:", cycleLength, "periodLength:", periodLength); // Added log

      if (cycleLength <= 0 || periodLength <= 0) {
        console.warn("Invalid cycle or period length for prediction:", { cycleLength, periodLength });
        return null;
      }
      
      // Call the updated calculatePrediction from the service, expecting an array
      const predictionsArray = calculatePrediction(
        mostRecentStartDateString,
        cycleLength,
        periodLength,
        2 // Generate 2 predictions
      );

      // After generating predictionsArray:
    if (predictionsArray && predictionsArray.length > 0) {
      console.log(`🔮 Generated ${predictionsArray.length} predictions:`, predictionsArray);
      setPredictions(predictionsArray); // <-- ADD THIS LINE TO UPDATE STATE
      await savePredictionsToBackend(predictionsArray); // Fire and forget, or handle promise if needed
      return predictionsArray;
    }

      if (!predictionsArray || predictionsArray.length === 0) {
        console.log("No predictions could be calculated.");
        setPredictions([]); // Clear predictions if none calculated
        return null;
      }
      
      // This part might be redundant if the above block handles it, but ensures state is set.
      setPredictions(predictionsArray); // <-- ENSURE STATE IS UPDATED
      console.log(`🔮 Generated ${predictionsArray.length} predictions:`, predictionsArray);
      return predictionsArray;

    } catch (error) {
      console.error("Error in getPrediction:", error);
      setPredictions([]); // Clear predictions on error
      return null;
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
    if (!user?._id) return null;
    try {
      // Prioritize userProfile.startDate as it's meant to be the last known period start
      if (userProfile.startDate) {
        const startDateObj = parseDateString(userProfile.startDate);
        if (!isNaN(startDateObj.getTime()) && startDateObj <= new Date()) {
            return formatDateToLocalYMD(startDateObj); // Return in YYYY-MM-DD
        }
      }
      // Fallback to fetching all records if userProfile.startDate is not reliable
      const allRecords = await getMonthlyPeriodRecords(user._id);
      if (!allRecords || allRecords.length === 0) return null;
      
      return findMostRecentHistoricalDate(allRecords); // This service fn should return YYYY-MM-DD or null
    } catch (error) {
      console.error("Error getting most recent historical date:", error);
      return null;
    }
  };

  

  const loadCycleData = async (): Promise<void> => {
    if (isProcessingCycleCalcsRef.current) { // <-- ADD MUTEX CHECK
      console.log("🔄 Cycle calculation already in progress, skipping.");
      return;
    }
    isProcessingCycleCalcsRef.current = true; // <-- SET MUTEX

    try {
      if (!user?._id) {
        console.log("⚠️ Cannot load cycle data - no user ID");
        // isProcessingCycleCalcsRef.current = false; // Release mutex if returning early - handled in finally
        return;
      }
      // Optionally, set a more specific loading state if you have one
      // e.g., setIsLoadingCycleDetails(true); 
      setIsLoadingProfile(true); // Using existing loading state for now

      console.log("🔄 Loading cycle data for home page...");
      await getPrediction(); // Call the new getPrediction (which now sets 'predictions' state)
      
      const today = new Date();
      const currentYear = today.getFullYear();
      const currentMonth = today.getMonth() + 1; // JavaScript months are 0-indexed
      
      // Ensure data for the current month is loaded or refreshed
      // This will use the cache or fetch from the backend as needed
      await getMonthlyData(currentYear, currentMonth); 
      
      // Potentially update other states or trigger re-renders if necessary
      setCacheVersion(prev => prev + 1); // Increment to reflect potential data changes
      console.log("✅ Cycle data loaded successfully for home page.");

    } catch (errorCaught: any) { // Catch specific errors
      console.error("❌ Failed to load cycle data for home page:", errorCaught);
      // Optionally, set an error state in the context to inform the UI
      // setErrorState(errorCaught.message || "Failed to load cycle data.");
    } finally {
      // Optionally, reset the specific loading state
      // e.g., setIsLoadingCycleDetails(false);
      setIsLoadingProfile(false); // Reset the loading state
      isProcessingCycleCalcsRef.current = false; // <-- RELEASE MUTEX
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
    saveMonthlyData: saveMonthlyRecordToBackend, // Alias to the new backend function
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


    // Debugging
    logMonthlyDataCache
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
