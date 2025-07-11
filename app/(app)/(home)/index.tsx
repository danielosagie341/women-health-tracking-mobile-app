import React, { useEffect, useState, useCallback, useRef, useMemo } from "react"; // Added useMemo
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  // RefreshControl // Import if you want to add pull-to-refresh
} from "react-native";
import { FontAwesome5 } from "@expo/vector-icons";
import { router } from "expo-router";
import GradientBg from "@/assets/images/gradient-bg"; 
import Baby from "@/assets/images/baby"; 
import WaterOutline from "@/assets/images/water-outline"; 
import MaterialSymbol from "@/assets/images/material-symbol"; 
import { StatusBar } from "expo-status-bar";
import { useUserProfile } from "@/context/profile_context";
import PeriodConfirmationModal from "@/components/PeriodConfirmationModal"; 
import { PeriodCalculationService, type CurrentCycleStatus } from "@/sevices/period-calculation.service"; // Added
import { calculateActualPeriodLength, type MonthlyData } from "@/utils/period-length-calculator"; // Added
import { useAuth } from "@/context/auth_context";
import { groupPeriodDaysIntoCycles } from '@/utils/period-length-calculator';
import { useCurrentCycleDetails } from '@/hooks/useCurrentCycleDetails';


const HomePage = () => {
  const currentDate = new Date().toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  const {
    userProfile,
    monthlyDataCache,
    loadCycleData, // Still useful for context-wide updates
    isLoadingProfile,
    // currentCycleDetails, // We'll use currentCycleStatusFromService primarily
    // isLoadingCycleDetails, 
    formatDateToMonthDay,
    endCurrentPeriod,
    startNewPeriod,
    hasUnreadNotifications,
    loadNotifications,
    getOverduePredictedPeriods,
    confirmPeriodOccurred,
    getMonthlyDataFromCache, // Needed for calculateActualPeriodLength
    saveDeclinedPeriodDay,
    saveDailyCycleData,
    getMonthlyData,
    isDateDeclined,
    loadMonthlyData,
  } = useUserProfile();
  const { user } = useAuth();

  const initialDataLoadedRef = useRef(false);

    // State for async period data
    const [periodData, setPeriodData] = useState<{
      isActive: boolean;
      dayNumber: number;
      daysUntilNext: number;
      isLoading: boolean;
    }>({
      isActive: false,
      dayNumber: 1,
      daysUntilNext: 0,
      isLoading: true
    });
  
    // Helper to get the current and previous monthly records
    const [cycleDetails, setCycleDetails] = useState<{
      cycleLength: number | null;
      periodLength: number | null;
      lastPeriodStart: string | null;
      nextPeriodDate: string | null;
    }>({
      cycleLength: null,
      periodLength: null, 
      lastPeriodStart: null,
      nextPeriodDate: null,
    });

    // State for real cycle data from PeriodCalculationService
    const [currentCycleStatus, setCurrentCycleStatus] = useState({
      isOnPeriod: false,
      cycleDay: 1,
      phase: 'Unknown' as string,
      daysUntilNextPeriod: 0,
      fertilityStatus: 'Low' as 'Low' | 'High' | 'Peak',
      confidence: 'low' as 'low' | 'medium' | 'high'
    });
    
  
    // Load real cycle data from PeriodCalculationService
    const loadPeriodData = useCallback(async () => {
      if (!userProfile._id) {
        setPeriodData({
          isActive: false,
          dayNumber: 1,
          daysUntilNext: 0,
          isLoading: false // Ensure loading state is cleared if no user ID
        });
        return;
      }
      
      try {
        setPeriodData(prev => ({ ...prev, isLoading: true }));
        
        console.log("🔄 Loading real cycle data from PeriodCalculationService...");
        
        // Get current cycle status
        const cycleStatus = await PeriodCalculationService.getCurrentCycleStatus(userProfile._id);
        setCurrentCycleStatus(cycleStatus);
        
        // Update period data state with real cycle information
        setPeriodData({
          isActive: cycleStatus.isOnPeriod,
          dayNumber: cycleStatus.cycleDay,
          daysUntilNext: cycleStatus.daysUntilNextPeriod,
          isLoading: false
        });
        
        console.log("✅ Cycle data loaded successfully:", {
          phase: cycleStatus.phase,
          cycleDay: cycleStatus.cycleDay,
          isOnPeriod: cycleStatus.isOnPeriod,
          confidence: cycleStatus.confidence
        });
        
      } catch (error) {
        console.error("❌ Error loading cycle data:", error);
        setPeriodData({
          isActive: false,
          dayNumber: 1,
          daysUntilNext: 0,
          isLoading: false
        });
      }
    }, [userProfile._id]);
  
    
      const fetchCycleDetails = async () => {
        try {
          const today = new Date();
          const year = today.getFullYear();
          const month = today.getMonth() + 1;
  
          // Get current and previous monthly records
          const currentRecord = await getMonthlyData(year, month);
          let prevMonth = month - 1;
          let prevYear = year;
          if (prevMonth === 0) {
            prevMonth = 12;
            prevYear = year - 1;
          }
          const prevRecord = await getMonthlyData(prevYear, prevMonth);
  
          // Find the most recent period start in the current record
          let lastPeriodStart = currentRecord?.periodStartDate || currentRecord?.actualPeriodStartDate || null;
          // Find the previous period start in the previous record
          let prevPeriodStart = prevRecord?.periodStartDate || prevRecord?.actualPeriodStartDate || null;
    
          // Calculate cycle length (days between period starts)
          let cycleLength = null;
          if (lastPeriodStart && prevPeriodStart) {
            const lastDate = new Date(lastPeriodStart);
            const prevDate = new Date(prevPeriodStart);
            cycleLength = Math.abs(Math.round((lastDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24)));
          }
  
          // Calculate period length (days between period start and end)
          let periodLength = null;
          if (currentRecord?.periodStartDate && currentRecord?.periodEndDate) {
            const start = new Date(currentRecord.periodStartDate);
            const end = new Date(currentRecord.periodEndDate);
            periodLength = Math.abs(Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))) + 1;
          } else if (currentRecord?.periodLength) {
            periodLength = currentRecord.periodLength;
          }
    
          // Next predicted period
          let nextPeriodDate = null;
          if (lastPeriodStart && cycleLength) {
            const nextDate = new Date(lastPeriodStart);
            nextDate.setDate(nextDate.getDate() + cycleLength);
            nextPeriodDate = nextDate.toISOString().split('T')[0];
          }
  
          setCycleDetails({
            cycleLength,
            periodLength,
            lastPeriodStart,
            nextPeriodDate,
          });
        } catch (error) {
          setCycleDetails({
            cycleLength: null,
            periodLength: null,
            lastPeriodStart: null,
            nextPeriodDate: null,
          });
        }
      };

  useEffect(() => {
  const initLoad = async () => {
    if (
      user?._id &&
      typeof loadCycleData === 'function' &&
      typeof loadNotifications === 'function' &&
      typeof loadMonthlyData === 'function' &&
      typeof loadPeriodData === 'function' &&
      typeof fetchCycleDetails === 'function' &&
      !initialDataLoadedRef.current
    ) {
      initialDataLoadedRef.current = true;
      try {
        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth() + 1;
        await Promise.all([
          loadCycleData(),
          loadNotifications(),
          loadMonthlyData(currentYear, currentMonth),
          loadPeriodData(),
          fetchCycleDetails()
        ]);
      } catch (error) {
        console.error("🏠 HOME: Error during initial data load (context):", error);
      }
    }
  };
  initLoad();
}, [user?._id, loadCycleData, loadNotifications, loadMonthlyData, loadPeriodData, fetchCycleDetails]);

  let allPeriodDays: Date[] = [];
  if (typeof monthlyDataCache === "object" && monthlyDataCache.size > 0) {
    allPeriodDays = Array.from(monthlyDataCache.values())
      .flatMap((month: any) => (month && month.dailyRecords ? month.dailyRecords : []))
      .filter((r: any) => r.isPeriodDay)
      .map((r: any) => new Date(r.date));
  }
  const cycles = groupPeriodDaysIntoCycles(allPeriodDays);
  const lastCycle = cycles.length > 0 ? cycles[cycles.length - 1] : null;
  const prevCycle = cycles.length > 1 ? cycles[cycles.length - 2] : null;

  const periodLength = lastCycle ? lastCycle.length : userProfile.periodLength || 5;
  const cycleLength = (lastCycle && prevCycle)
    ? Math.round((lastCycle.startDate.getTime() - prevCycle.startDate.getTime()) / (1000 * 60 * 60 * 24))
    : userProfile.cycleLength || 28;
  const lastPeriodStart = lastCycle ? lastCycle.startDate : (userProfile.startDate ? new Date(userProfile.startDate) : null);
  const nextPeriodDate = lastPeriodStart && cycleLength
    ? new Date(new Date(lastPeriodStart).getTime() + cycleLength * 24 * 60 * 60 * 1000)
    : null;

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  type OverdueDay = {date: string, confirmed: boolean};
  const [overdueDaysQueue, setOverdueDaysQueue] = useState<OverdueDay[]>([]);
  const [currentOverdueDay, setCurrentOverdueDay] = useState<OverdueDay | null>(null);
  

  // State for data from PeriodCalculationService
  const [currentCycleStatusFromService, setCurrentCycleStatusFromService] = useState<CurrentCycleStatus | null>(null);
  const [isLoadingCycleStatusService, setIsLoadingCycleStatusService] = useState(true);

  useEffect(() => {
    const initLoad = async () => {
      if (user?._id && typeof loadCycleData === 'function' && typeof loadNotifications === 'function') {
        if (!initialDataLoadedRef.current) {
          initialDataLoadedRef.current = true; 
          console.log("🏠 HOME: Initial mount & user ready: Triggering context's loadCycleData and loadNotifications.");
          try {
            await Promise.all([loadCycleData(), loadNotifications()]);
          } catch (error) {
            console.error("🏠 HOME: Error during initial data load (context):", error);
          }
        }
      } else if (!user?._id) {
          initialDataLoadedRef.current = false;
          console.log("🏠 HOME: User not available or logged out, initialDataLoadedRef reset.");
      }
    };
    initLoad();
  }, [user?._id, loadCycleData, loadNotifications]);

  // Effect to load data from PeriodCalculationService
  useEffect(() => {
    const loadRealCycleData = async () => {
      if (!user?._id) {
        console.log("🏠 HOME: loadRealCycleData - User ID not available yet. Setting default status.");
        setIsLoadingCycleStatusService(false);
        setCurrentCycleStatusFromService(PeriodCalculationService.DefaultCycleStatus);
        return;
      }

      setIsLoadingCycleStatusService(true);
      console.log(`🏠 HOME: loadRealCycleData - Fetching current cycle status from PeriodCalculationService for user ${user._id}. Fallback params: StartDate: ${userProfile?.startDate}, CycleLength: ${userProfile?.cycleLength}, PeriodLength: ${userProfile?.periodLength}`);
      try {
        // Use userProfile for fallback values if available, otherwise use auth user's basic details or app defaults
        const fallbackStartDate = userProfile?.startDate || user?.startDate; // Assuming user might have a basic startDate
        const fallbackCycleLength = userProfile?.cycleLength || user?.cycleLength || 28;
        const fallbackPeriodLength = userProfile?.periodLength || user?.periodLength || 5;

        const status = await PeriodCalculationService.getCurrentCycleStatus(
          user._id,
          fallbackStartDate,
          fallbackCycleLength,
          fallbackPeriodLength
        );
        console.log("🏠 HOME: loadRealCycleData - PeriodCalculationService status RECEIVED:", JSON.stringify(status, null, 2));
        
        if (status) {
          setCurrentCycleStatusFromService(status);
        } else {
          console.warn("🏠 HOME: loadRealCycleData - PeriodCalculationService returned null or undefined status. Setting default.");
          setCurrentCycleStatusFromService(PeriodCalculationService.DefaultCycleStatus);
        }
      } catch (error) {
        console.error("🏠 HOME: loadRealCycleData - Error fetching from PeriodCalculationService:", error);
        setCurrentCycleStatusFromService(PeriodCalculationService.DefaultCycleStatus); // Use default on error
      } finally {
        setIsLoadingCycleStatusService(false);
        console.log("🏠 HOME: loadRealCycleData - Finished attempt to load from PeriodCalculationService.");
      }
    };

    const timerId = setTimeout(loadRealCycleData, 100); 

    return () => clearTimeout(timerId); 
  }, [user?._id, userProfile?.startDate, userProfile?.cycleLength, userProfile?.periodLength, user?.startDate, user?.cycleLength, user?.periodLength]); // Added userProfile fields to dependencies

  useEffect(() => {
const checkOverdueConfirmations = async () => {
  if (!isLoadingProfile && !isLoadingCycleStatusService && user?._id && typeof getOverduePredictedPeriods === 'function') {
    try {
      console.log("🏠 HOME: Checking for overdue period confirmations...");
      const overdueList = await getOverduePredictedPeriods();
      if (overdueList && overdueList.length > 0) {
        console.log("🏠 HOME: Overdue period days found:", overdueList);
        
        // Filter out any days that have already been handled
        const unhandledDays = overdueList.filter(day => !day.confirmed);
        
        if (unhandledDays.length > 0) {
          setOverdueDaysQueue(unhandledDays);
          setCurrentOverdueDay(unhandledDays[0]);
          setShowConfirmationModal(true);
        } else {
          console.log("🏠 HOME: All overdue period days have been handled.");
        }
      } else {
        console.log("🏠 HOME: No overdue period days found.");
      }
    } catch (error) {
      console.error("🏠 HOME: Error checking overdue confirmations:", error);
    }
  }
    };
    // Delay this check slightly to allow PeriodCalculationService to load first
    const timer = setTimeout(checkOverdueConfirmations, 500);
    return () => clearTimeout(timer);
  }, [user?._id, getOverduePredictedPeriods, isLoadingProfile, isLoadingCycleStatusService]);

  // Add this function around line 298 before the return JSX

  let ovulationDay = null;
let ovulationDate = null;
let currentPhase = "Unknown";
let daysUntilNextPeriod = null;

if (cycleLength && periodLength && lastPeriodStart) {
  // Ovulation is typically 14 days before next period
  ovulationDay = Math.max(1, cycleLength - 14);
  ovulationDate = new Date(new Date(lastPeriodStart).getTime() + (ovulationDay - 1) * 24 * 60 * 60 * 1000);

  // Calculate current day in cycle
  const today = new Date();
  const periodStartDate = new Date(lastPeriodStart);
  const cycleDay = Math.floor((today.getTime() - periodStartDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  // Phase calculation (same as in CyclePhasesView)
  const ovulationDays = 3;
  const follicularDays = Math.max(1, Math.round((cycleLength - periodLength - ovulationDays) * 0.5));
  const lutealDays = cycleLength - periodLength - follicularDays - ovulationDays;

  if (cycleDay >= 1 && cycleDay <= periodLength) {
    currentPhase = "Menstrual";
  } else if (cycleDay <= periodLength + follicularDays) {
    currentPhase = "Follicular";
  } else if (cycleDay <= periodLength + follicularDays + ovulationDays) {
    currentPhase = "Ovulatory";
  } else if (cycleDay <= cycleLength) {
    currentPhase = "Luteal";
  }

  if (nextPeriodDate) {
    const nextPeriod = new Date(nextPeriodDate);
    daysUntilNextPeriod = Math.max(0, Math.ceil((nextPeriod.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
  }
}

const determineCurrentPeriodStatus = () => {
  const { currentCycleStatusFromService, isLoadingCycleStatusService } = homePageDisplayData;
  
  if (isLoadingCycleStatusService || !currentCycleStatusFromService) {
    return { onPeriod: false, periodDayNumber: 0 };
  }
  
  // Get the current month's record to check if period was manually started
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const monthRecord = getMonthlyDataFromCache(year, month);
  
  // A period is confirmed if:
  // 1. It was manually started by the user clicking "Period Starts" button
  // 2. OR there are actual period days recorded (not just predicted)
  const isConfirmedPeriod = Boolean(
    monthRecord?.isManuallyStarted || 
    monthRecord?.dailyRecords?.some(record => record.isPeriodDay === true)
  );
  
  // Only show as on period if service says we're on period AND it's confirmed
  const onPeriod = currentCycleStatusFromService.isOnPeriod && isConfirmedPeriod;
  
  // Only count days for confirmed periods
  const periodDayNumber = onPeriod ? 
    currentCycleStatusFromService.cycleDay : 
    0;
    
  return { onPeriod, periodDayNumber };
};

  const refreshData = useCallback(async () => {
    if (!user?._id) return;
    setIsRefreshing(true);
    console.log("🔄 HOME: Manual refresh triggered.");
    
    const promises = [];
    if (typeof loadCycleData === 'function') {
      promises.push(loadCycleData()); // Context data
    }
    if (typeof loadNotifications === 'function') {
      promises.push(loadNotifications()); // Notifications
    }
    
    // Refresh data from PeriodCalculationService
    promises.push(
      (async () => {
        setIsLoadingCycleStatusService(true);
        try {
          // Pass fallback parameters during refresh as well
          const fallbackStartDate = userProfile?.startDate || user?.startDate;
          const fallbackCycleLength = userProfile?.cycleLength || user?.cycleLength || 28;
          const fallbackPeriodLength = userProfile?.periodLength || user?.periodLength || 5;
          const status = await PeriodCalculationService.getCurrentCycleStatus(
            user._id,
            fallbackStartDate,
            fallbackCycleLength,
            fallbackPeriodLength
          );
          setCurrentCycleStatusFromService(status);
        } catch (error) {
          console.error("🏠 HOME: Error refreshing PeriodCalculationService data:", error);
          setCurrentCycleStatusFromService(PeriodCalculationService.DefaultCycleStatus);
        } finally {
          setIsLoadingCycleStatusService(false);
        }
      })()
    );

    try {
      await Promise.all(promises);
    } catch (error) {
      console.error("🏠 HOME: Error during manual refresh:", error);
    } finally {
      setIsRefreshing(false);
    }
  }, [user?._id, loadCycleData, loadNotifications]);

  const handleEndPeriod = async () => {
    if (!user?._id || isRefreshing) return;
    Alert.alert(
      "Confirm End Period",
      "Are you sure you want to mark your period as ended today?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              setIsRefreshing(true); // Visually indicate loading
              const result = await endCurrentPeriod(new Date());
              if (result) {
                Alert.alert("Period Ended", "Your period end has been logged.");
                await refreshData(); // Use the new refresh function
              } else {
                Alert.alert("Error", "Could not end period. Please try again.");
              }
            } catch (error: any) {
              console.error("❌ HOME: Error ending period:", error);
              Alert.alert("Error", `Failed to end period: ${error.message || "Unknown error"}`);
            } finally {
              setIsRefreshing(false);
            }
          },
        },
      ]
    );
  };

  const handleStartPeriod = async () => {
    if (!user?._id || isRefreshing) return;
    Alert.alert(
      "Confirm Start Period",
      "Are you sure you want to log the start of your period for today?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              setIsRefreshing(true);
              // Use the same logic as daily log
              const today = new Date();
              const result = await saveDailyCycleData(today, {
                isPeriodDay: true,
                isManualEntry: true,
                notes: 'Logged from home page'
              });
              if (result) {
                Alert.alert("Period Started", "Your new period day has been logged.");
                await refreshData();
              } else {
                Alert.alert("Error", "Could not start period. Please try again.");
              }
            } catch (error: any) {
              console.error("❌ HOME: Error starting period:", error);
              Alert.alert("Error", `Failed to start period: ${error.message || "Unknown error"}`);
            } finally {
              setIsRefreshing(false);
            }
          },
        },
      ]
    );
  };

  // Calculate the current cycle day
  function getCycleDay(lastPeriodStart: Date, nextPeriodStart: Date): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(lastPeriodStart);
    start.setHours(0, 0, 0, 0);
    const next = new Date(nextPeriodStart);
    next.setHours(0, 0, 0, 0);

    if (today < start) return 1; // Before period start
    if (today >= next) return 1; // New cycle should start

    // Days since last period start, inclusive
    return Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  }

  const handlePeriodConfirmation = async (occurred: boolean) => {
    if (!currentOverdueDay || typeof confirmPeriodOccurred !== 'function') return;
    
    try {
      // Parse the date string
      const dateObject = new Date(`${currentOverdueDay.date}T12:00:00.000Z`);

      if (isNaN(dateObject.getTime())) {
        console.error("Error confirming period: Invalid date provided", currentOverdueDay);
        Alert.alert("Error", "Invalid date for confirmation. Please try again.");
        return;
      }

      if (occurred) {
        // User confirmed this day is a period day
        await confirmPeriodOccurred(dateObject, dateObject);
        console.log(`User confirmed period day: ${currentOverdueDay.date}`);
      } else {
        console.log(`User reported NO period on ${currentOverdueDay.date}`);
        
        // IMPORTANT: Persist the declined date
        if (typeof saveDeclinedPeriodDay === 'function') {
          await saveDeclinedPeriodDay(currentOverdueDay.date);
        }
      }
      
      // In-memory handling remains the same
      const updatedQueue = [...overdueDaysQueue];
      const currentIndex = updatedQueue.findIndex(day => day.date === currentOverdueDay.date);
      
      if (currentIndex !== -1) {
        updatedQueue[currentIndex].confirmed = true;
        setOverdueDaysQueue(updatedQueue);
      }

      // Find the next unconfirmed day
      const nextUnconfirmedDay = updatedQueue.find(day => !day.confirmed);

      if (nextUnconfirmedDay) {
        setCurrentOverdueDay(nextUnconfirmedDay);
      } else {
        setCurrentOverdueDay(null);
        setShowConfirmationModal(false);
        await refreshData();
      }
    } catch (error) {
      console.error("Error confirming period day:", error);
      Alert.alert("Error", "Failed to save confirmation. Please try again.");
    }
  };

  const handleCloseModal = () => {
    setShowConfirmationModal(false);
  };

  const navigateToNotifications = () => router.push("/(app)/(settings)/notifications-page");
  const navigateToFollicularLuteal = () => router.push("/(app)/(settings)/follicular-luteal-page");

  const homePageDisplayData = useMemo(() => {
    const baseCycleLength = user.cycleLength || 28;
    const basePeriodLength = user.periodLength || 5;

    if (!currentCycleStatusFromService) {
      return {
        cycleLength: `${baseCycleLength} days`,
        periodLength: `${basePeriodLength} days`,
        nextPeriodDate: null, // Will be handled by nextPeriodStartDateDisplay logic
        isOnPeriod: false,
        cycleDay: 1,
        daysUntilNextPeriod: baseCycleLength,
        phase: "Unknown",
        fertilityStatus: "Low",
      };
    }
    
    const serviceStatus = currentCycleStatusFromService;
    let nextPeriodDateDisplayValue = serviceStatus.nextPeriodPrediction || null;

    // Adapter for getMonthlyDataFromCache
    const adaptedGetMonthlyDataFromCache = (year: number, month: number): MonthlyData | null => {
      if (!getMonthlyDataFromCache) return null;
      const record = getMonthlyDataFromCache(year, month);
      if (record) {
        return {
          periodLength: record.periodLength,
          dailyRecords: record.dailyRecords
            ? record.dailyRecords.map(dr => ({ date: dr.date, isPeriodDay: dr.isPeriodDay }))
            : undefined,
          actualPeriodStartDate: record.actualPeriodStartDate,
        };
      }
      return null;
    };

    const actualPeriodLengthString = calculateActualPeriodLength({
      getMonthlyDataFromCache: adaptedGetMonthlyDataFromCache,
      userPeriodLength: String(user.periodLength || 5)
    });
    
    // Determine actual cycle length (can be more complex, for now use service or profile)
    // For simplicity, we'll rely on the service's phase/day info or profile for cycle length indication.
    // A more detailed "actual average cycle length" could be added if needed.
    const cycleLengthDisplay = `${user.cycleLength || 28} days`;


    return {
      cycleLength: cycleLengthDisplay, // This is profile's setting, could be actual average if calculated
      periodLength: actualPeriodLengthString, // This is calculated actual
      nextPeriodDate: nextPeriodDateDisplayValue,
      isOnPeriod: serviceStatus.isOnPeriod,
      cycleDay: serviceStatus.cycleDay,
      daysUntilNextPeriod: serviceStatus.daysUntilNextPeriod,
      phase: serviceStatus.phase,
      fertilityStatus: serviceStatus.fertilityStatus,
    };
  }, [user, currentCycleStatusFromService, getMonthlyDataFromCache]);


  // Prioritize data from PeriodCalculationService if available and loaded
  const { onPeriod: onPeriodDisplay, periodDayNumber: periodDayNumberDisplay } = determineCurrentPeriodStatus();

  const daysUntilPeriodDisplay = !isLoadingCycleStatusService && currentCycleStatusFromService
    ? currentCycleStatusFromService.daysUntilNextPeriod
    : (homePageDisplayData.cycleLength || 28); // Fallback

  const nextPeriodStartDateDisplay = (homePageDisplayData.nextPeriodDate && typeof formatDateToMonthDay === 'function')
    ? formatDateToMonthDay(homePageDisplayData.nextPeriodDate)
    : "N/A";

  const currentPhaseDisplay: string = !isLoadingCycleStatusService && currentCycleStatusFromService
    ? currentCycleStatusFromService.phase
    : "Unknown"; // Fallback

  const cycleDayDisplay = (lastPeriodStart && nextPeriodDate)
    ? getCycleDay(lastPeriodStart, nextPeriodDate)
    : 1;

  const fertilityStatusDisplay: string = !isLoadingCycleStatusService && currentCycleStatusFromService
    ? currentCycleStatusFromService.fertilityStatus
    : "Low"; // Fallback

  // Combined loading state for major UI elements
  const isCoreDataLoading = isLoadingProfile || isLoadingCycleStatusService;


  console.log("🏠 HOME FINAL UI DATA:", {
    onPeriodDisplay, periodDayNumberDisplay, daysUntilPeriodDisplay,
    nextPeriodStartDateDisplay, currentPhaseDisplay, cycleDayDisplay, fertilityStatusDisplay,
    homePageDisplayDataPeriodLength: homePageDisplayData.periodLength,
    isLoadingCycleStatusService,
    currentCycleStatusFromService,
  });

  return (
    <ScrollView 
        style={{ flex: 1 }}
        // refreshControl={ // Uncomment and configure if pull-to-refresh is desired
        //   <RefreshControl refreshing={isRefreshing} onRefresh={refreshData} colors={["#E1699D"]} tintColor={"#E1699D"}/>
        // }
    >
      <StatusBar translucent backgroundColor="transparent" style="light" />
      <View style={styles.container}>
        <View style={styles.backgroundContainer}>
          <GradientBg />
        </View>
        <View style={styles.header}>
          <TouchableOpacity style={styles.bellContainer} onPress={navigateToNotifications}>
            <FontAwesome5 name="bell" size={20} color="#fff" />
            {hasUnreadNotifications && <View style={styles.notificationDot} />}
          </TouchableOpacity>
          <Text style={styles.dateText}>{currentDate}</Text>
        </View>

<View style={styles.countdownContainer}>
  <WaterOutline />
  {isCoreDataLoading ? (
    <View style={styles.countdownLoadingContainer}>
      <ActivityIndicator size="large" color="#E1699D" />
      <Text style={styles.loadingText}>Loading cycle data...</Text>
    </View>
  ) : lastCycle ? (
    <>
      <Text style={styles.periodText}>
        {currentPhase === "Menstrual" ? "Period day" : "Period in"}
      </Text>
      <Text style={styles.daysText}>
        {currentPhase === "Menstrual"
          ? Math.floor((new Date().getTime() - new Date(lastPeriodStart).getTime()) / (1000 * 60 * 60 * 24)) + 1
          : nextPeriodDate
            ? Math.max(0, Math.ceil((nextPeriodDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))
            : "N/A"}
      </Text>
      <TouchableOpacity style={styles.periodButton} onPress={handleStartPeriod} disabled={isRefreshing || isCoreDataLoading}>
        <Text style={styles.periodButtonText}>Period Starts</Text>
      </TouchableOpacity>
    </>
  ) : (
    <>
      <Text style={styles.periodText}>No period data yet</Text>
      <TouchableOpacity style={styles.periodButton} onPress={handleStartPeriod} disabled={isRefreshing || isCoreDataLoading}>
        <Text style={styles.periodButtonText}>Period Starts</Text>
      </TouchableOpacity>
    </>
  )}
</View>

<View style={styles.summaryCard}>
  <View style={styles.cardRow}>
    <Baby />
    <Text style={styles.cardText}>Chance of Ovulation</Text>
    <Text style={styles.cardValue}>
      {ovulationDate
        ? (Math.abs((new Date().getTime() - ovulationDate.getTime()) / (1000 * 60 * 60 * 24)) <= 1
            ? "Peak"
            : (currentPhase === "Ovulatory" ? "High" : "Low"))
        : "N/A"}
    </Text>
  </View>
  <View style={styles.cardRow}>
    <WaterOutline />
    <Text style={styles.cardText}>Period starts on</Text>
    <Text style={styles.cardValue}>
      {nextPeriodDate ? formatDateToMonthDay(nextPeriodDate) : "N/A"}
    </Text>
  </View>
  <View style={styles.cardRow}>
    <MaterialSymbol />
    <Text style={styles.cardText}>Current Phase</Text>
    <Text style={[
      styles.cardValue,
      (currentPhase === "Ovulatory" ? styles.fertilePhase : null)
    ]}>
      {currentPhase}
    </Text>
  </View>
</View>

        <View style={styles.buttonsContainer}>
          <TouchableOpacity style={[styles.actionButton, { backgroundColor: "#E0C9E9" }]}>
            <Text style={styles.buttonText}>
            <Text style={{ fontSize: 16}}>Cycle Day{" "}</Text>
              <Text style={{ fontSize: 24, fontWeight: "bold" }}>{cycleDayDisplay}</Text>
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionButton, { backgroundColor: "#E1699DA6" }]} onPress={navigateToFollicularLuteal}>
            <Text style={styles.buttonText}>Follicular/Luteal Phase</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.actionButton,
              {
                backgroundColor: "#fff",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 6,
                elevation: 6,
                borderRadius: 15,
              },
            ]}
            onPress={() => router.push("/(app)/(home)/pcos-info")}
          >
            <Text style={[styles.buttonText, { color: "#000" }]}>PCOS Symptoms</Text>
          </TouchableOpacity>
        </View>
      </View>
     
<PeriodConfirmationModal
  visible={showConfirmationModal}
  predictedDate={currentOverdueDay ? currentOverdueDay.date : ""}
  onConfirm={handlePeriodConfirmation}
  onClose={handleCloseModal}
/>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  loaderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  countdownLoadingContainer: { // Style for loading state within the countdown circle
    alignItems: "center",
    justifyContent: "center",
    width: 250, // Match countdownContainer
    height: 250, // Match countdownContainer
    alignSelf: "center",
    marginBottom: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#333",
  },
  container: { flex: 1, paddingHorizontal: 20, paddingVertical: 50, position: "relative" },
  backgroundContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    zIndex: -1,
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginVertical: 20 },
  bellContainer: { position: "relative" },
  notificationDot: { 
    position: "absolute", 
    top: -2, 
    right: -2, 
    backgroundColor: "#ff4d4d", 
    width: 10, 
    height: 10, 
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "#fff" 
  },
  dateText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  countdownContainer: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    borderRadius: 999,
    padding: 30,
    width: 250,
    height: 250,
    alignSelf: "center",
    marginBottom: 20,
    shadowColor: "#000", 
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  periodText: { fontSize: 18, color: "#333" },
  daysText: { fontSize: 32, fontWeight: "bold", color: "#333", marginVertical: 5 },
  periodButton: { backgroundColor: "#EF84B2", paddingVertical: 12, paddingHorizontal: 20, borderRadius: 20, marginTop: 15 },
  periodEndButton: { backgroundColor: "#d9534f", paddingVertical: 12, paddingHorizontal: 20, borderRadius: 20, marginTop: 15 },
  periodButtonText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  periodEndButtonText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  summaryCard: {
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
    borderRadius: 15,
    padding: 15,
    marginVertical: 20,
  },
  cardRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginVertical: 15 },
  cardText: { flex: 1, marginLeft: 10, fontSize: 16, color: "#333" },
  cardValue: { fontWeight: "bold", fontSize: 16, color: "#333" },
  fertilePhase: { color: "#E1699D" },
  buttonsContainer: { flexDirection: "row", justifyContent: "space-between", marginTop: 15, marginBottom: 20 },
  actionButton: { 
    flex: 1, 
    paddingHorizontal: 10, 
    paddingVertical: 19, 
    borderRadius: 10, 
    alignItems: "center", 
    marginHorizontal: 5 
  },
  buttonText: { fontSize: 14, fontWeight: "600", textAlign: "center", color: "#fff" },
});

export default HomePage;