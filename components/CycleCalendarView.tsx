import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet,
  ScrollView,
  Dimensions
} from 'react-native';
import { useUserProfile } from "@/context/profile_context";
import { FontAwesome } from '@expo/vector-icons';
import type { DailyCycleData } from '@/sevices/monthly-period.service';
import { formatDateToLocalYMD } from '@/utils/calendar-utils'; // Import the utility
import { groupPeriodDaysIntoCycles } from '@/utils/period-length-calculator';

/**
 * Safe parsing of cycle length values that could be either numbers or strings
 */
const parseCycleValue = (value: any, defaultValue: number): number => {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return parseInt(value.replace(" days", "") || String(defaultValue), 10);
  return defaultValue;
};

interface CalendarDay {
  day: number;
  isCurrentMonth: boolean;
  date: string;
  isPeriod: boolean;
  isHistoricalPeriod: boolean;
  isPredictivePeriod: boolean;
  isToday: boolean;
  isHighFertility: boolean;
  isLuteal: boolean; 
  isOvulation: boolean;
}

// Constants for calendar rendering
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'
];

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Get screen width for responsive sizing
const { width } = Dimensions.get('window');

// Constants for cycle phase colors
const PHASE_COLORS = {
  menstrual: '#E091E0', // Pink
  follicular: '#9976A7', // Purple 
  ovulation: '#70C1B3', // Teal
  luteal: '#F9C74F' // Yellow
};

// Calendar styling functions with visual indicators
const getDayBackgroundStyle = (day: CalendarDay) => {
  if (day.isPeriod) {
    if (day.isHistoricalPeriod) {
      return { backgroundColor: `${PHASE_COLORS.menstrual}CC` };
    } else if (day.isPredictivePeriod) {
      return { backgroundColor: `${PHASE_COLORS.menstrual}99` };
    }
  }
  if (day.isOvulation) {
    return { backgroundColor: 'blue' }; // Ovulatory phase (priority)
  }
  if (day.isHighFertility) {
    return { backgroundColor: `${PHASE_COLORS.ovulation}CC` }; // Most Fertile (teal)
  }
  if (day.isLuteal) {
    return { backgroundColor: `${PHASE_COLORS.luteal}CC` }; // Luteal (yellow)
  }
  return {};
};


function getMostRecentHistoricalRecord(monthlyDataCache: Map<any, any>) {
  let latestDate: Date | null = null;
  let latestRecord: any = null;
  monthlyDataCache.forEach((month: any) => {
    if (month && month.periodStartDate) {
      const d = new Date(month.periodStartDate);
      if (!latestDate || d > latestDate) {
        latestDate = d;
        latestRecord = month;
      }
    }
  });
  return latestRecord;
}

const getIndicatorColor = (day: CalendarDay) => {
  if (day.isHistoricalPeriod) return PHASE_COLORS.menstrual; // Corrected: Was ovulation
  if (day.isPredictivePeriod) return PHASE_COLORS.menstrual;
  if (day.isOvulation) return PHASE_COLORS.ovulation;
  if (day.isHighFertility) return PHASE_COLORS.follicular;
  return 'transparent';
};

interface CycleCalendarViewProps {
  initialViewMode?: 'month' | 'year';
  onDatePress?: (date: string) => void;
  themeColors?: {
    primary?: string;
    secondary?: string;
    highlight?: string;
  };
}

function getPrevMonth(year: number, month: number) {
  let newMonth = month - 1;
  let newYear = year;
  if (newMonth <= 0) {
    newMonth = 12;
    newYear -= 1;
  }
  return { year: newYear, month: newMonth };
}

function isDateInFutureOrToday(dateStr: string): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const date = new Date(dateStr);
  date.setHours(0, 0, 0, 0);
  return date >= today;
}

  // --- 1. Helpers for cross-month predictions
  function getPredictedPeriodDatesForMonth(
    viewingYear: number,
    viewingMonth: number,
    lastPeriodStart: Date | null,
    cycleLength: number,
    periodLength: number
  ): string[] {
    if (!lastPeriodStart || !cycleLength || !periodLength) return [];
    const result: string[] = [];
    // Go back one cycle to cover cross-month predictions
    for (let offset = -1; offset <= 1; offset++) {
      const predictedStart = new Date(lastPeriodStart);
      predictedStart.setDate(predictedStart.getDate() + (cycleLength * offset));
      for (let i = 0; i < periodLength; i++) {
        const date = new Date(predictedStart);
        date.setDate(predictedStart.getDate() + i);
        // Only include dates in the current viewing month
        if (date.getFullYear() === viewingYear && date.getMonth() + 1 === viewingMonth) {
          result.push(date.toISOString().split('T')[0]);
        }
      }
    }
    return result;
  }
  

// Helper function to format date to YYYY-MM-DD using local components
// const formatDateToLocalYMD = (date: Date): string => {
//   const year = date.getFullYear();
//   const month = (date.getMonth() + 1).toString().padStart(2, '0'); // Months are 0-indexed
//   const day = date.getDate().toString().padStart(2, '0');
//   return `${year}-${month}-${day}`;
// };

const CycleCalendarView: React.FC<CycleCalendarViewProps> = ({
  initialViewMode = 'month',
  onDatePress,
  themeColors = {
    primary: "red",
    secondary: "#9976A7",
    highlight: "#70C1B3"
  }
}) => {
  // Access cycle data from context
  const {
    userProfile,
    setSelectedMonth,
    monthlyData,
    loadMonthlyData,
    isHistoricalMonth,
    getMonthlyDataFromCache,
    currentCycleDetails,
    getHistoricalCycleData,
    cacheVersion,
    monthlyDataCache
  } = useUserProfile();

    let allPeriodDays: Date[] = [];
  if (typeof monthlyDataCache === "object" && monthlyDataCache.size > 0) {
    allPeriodDays = Array.from(monthlyDataCache.values())
      .flatMap((month: any) => (month && month.dailyRecords ? month.dailyRecords : []))
      .filter((r: any) => r.isPeriodDay)
      .map((r: any) => new Date(r.date));
  }

  // State for calendar navigation and view mode
  const [viewMode, setViewMode] = useState<'month' | 'year'>(initialViewMode);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const isPredictionsEnabled = userProfile.isPredictionsEnabled ?? true;
  const nextPredictedPeriodStart = currentCycleDetails?.predictedNextPeriodStartDate;
  const cycles = groupPeriodDaysIntoCycles(allPeriodDays);
  const lastCycle = cycles.length > 0 ? cycles[cycles.length - 1] : null;
  const prevCycle = cycles.length > 1 ? cycles[cycles.length - 2] : null;

  const cycleLength = (lastCycle && prevCycle)
    ? Math.round((lastCycle.startDate.getTime() - prevCycle.startDate.getTime()) / (1000 * 60 * 60 * 24))
    : userProfile.cycleLength || 28;
  const periodLength = lastCycle ? lastCycle.length : userProfile.periodLength || 5;
  const lastPeriodStart = lastCycle ? lastCycle.startDate : (userProfile.startDate ? new Date(userProfile.startDate) : null);
  const viewingYear = currentDate.getFullYear();
  const viewingMonth = currentDate.getMonth() + 1;
  const ovulationDayIndex = cycleLength - 14; // Standard model
const fertileStartOffset = ovulationDayIndex - 5;
const fertileEndOffset = ovulationDayIndex;

// Gather all period start dates from monthlyDataCache
let periodStartDates: Date[] = [];
if (typeof monthlyDataCache === "object" && monthlyDataCache.size > 0) {
  periodStartDates = Array.from(monthlyDataCache.values())
    .map((month: any) => month && month.periodStartDate ? new Date(month.periodStartDate) : null)
    .filter((d: Date | null) => d && !isNaN(d.getTime())) as Date[];
}

// Sort in descending order (latest first)
periodStartDates.sort((a, b) => b.getTime() - a.getTime());

let actualCycleLength = userProfile.cycleLength || 28;
if (periodStartDates.length >= 2) {
  actualCycleLength = Math.round((periodStartDates[0].getTime() - periodStartDates[1].getTime()) / (1000 * 60 * 60 * 24));
}
const baseStartDate = periodStartDates[0] || null;

function generateYearlyPredictions(
  baseStartDate: Date,
  cycleLength: number,
  periodLength: number
) {
  const predictions: string[] = [];
  let predictedStart = new Date(baseStartDate);

  // Go until the end of the year
  const endOfYear = new Date(baseStartDate.getFullYear(), 11, 31);

  while (predictedStart <= endOfYear) {
    for (let i = 0; i < periodLength; i++) {
      const date = new Date(predictedStart);
      date.setDate(predictedStart.getDate() + i);
      if (date > baseStartDate && date <= endOfYear) {
        predictions.push(date.toISOString().split('T')[0]);
      }
    }
    predictedStart.setDate(predictedStart.getDate() + cycleLength);
  }
  return predictions;
}

const mostRecentRecord = useMemo(() => getMostRecentHistoricalRecord(monthlyDataCache), [monthlyDataCache]);
const baseCycleLength =
  typeof mostRecentRecord?.cycleLength === 'number' && mostRecentRecord.cycleLength > 0
    && mostRecentRecord.cycleLength
const basePeriodLength = mostRecentRecord?.periodLength;

const yearlyPredictedPeriodDates = useMemo(() => {
  if (!baseStartDate) return [];
  return generateYearlyPredictions(baseStartDate, actualCycleLength, basePeriodLength);
}, [baseStartDate, actualCycleLength, basePeriodLength]);

const predictiveFertilityDates = useMemo(() => {
  return getPredictedFertilityDatesForMonth(
    viewingYear,
    viewingMonth,
    lastPeriodStart,
    cycleLength,
    fertileStartOffset,
    fertileEndOffset
  );
}, [viewingYear, viewingMonth, lastPeriodStart, cycleLength]);

  const predictivePeriodDates = useMemo(() => {
    return getPredictedPeriodDatesForMonth(
      viewingYear,
      viewingMonth,
      lastPeriodStart,
      cycleLength,
      periodLength
    );
  }, [viewingYear, viewingMonth, lastPeriodStart, cycleLength, periodLength]);

  console.log("Predicted next period start:", nextPredictedPeriodStart);
  console.log("Predictive period dates:", predictivePeriodDates);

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
  
  // State for the most recent historical date for predictions
  const [mostRecentHistoricalDate, setMostRecentHistoricalDate] = useState<string | null>(null);
  
  // State for fertility calculation
  const [fertilityWindows, setFertilityWindows] = useState<{historical: string[], predictive: string[]}>({
    historical: [],
    predictive: []
  });

  useEffect(() => {
    const viewingYear = currentDate.getFullYear();
    const viewingMonth = currentDate.getMonth() + 1;

    // Always load the currently viewed month if it's historical
    if (isHistoricalMonth(currentDate)) {
      loadMonthlyData(viewingYear, viewingMonth);
    }

    // Always load the previous month (even if not viewing it)
    const { year: prevYear, month: prevMonth } = getPrevMonth(viewingYear, viewingMonth);
    loadMonthlyData(prevYear, prevMonth);

  }, [
    currentDate.getMonth(),
    currentDate.getFullYear(),
    isHistoricalMonth,
    loadMonthlyData,
    cacheVersion
  ]);

  function getPredictedFertilityDatesForMonth(
    viewingYear: number,
    viewingMonth: number,
    lastPeriodStart: Date | null,
    cycleLength: number,
    fertileStartOffset: number, // e.g. ovulationDayIndex - 5
    fertileEndOffset: number    // e.g. ovulationDayIndex
  ): string[] {
    if (!lastPeriodStart || !cycleLength) return [];
    const result: string[] = [];
    for (let offset = -1; offset <= 1; offset++) {
      const predictedStart = new Date(lastPeriodStart);
      predictedStart.setDate(predictedStart.getDate() + (cycleLength * offset));
      for (let i = fertileStartOffset; i <= fertileEndOffset; i++) {
        const date = new Date(predictedStart);
        date.setDate(predictedStart.getDate() + i );
        if (date.getFullYear() === viewingYear && date.getMonth() + 1 === viewingMonth) {
          result.push(date.toISOString().split('T')[0]);
        }
      }
    }
    return result;
  }

  // Extract cycle data from user profile or monthly data (for any month with data)
  const isViewingHistorical = isHistoricalMonth(currentDate);
  
  // Use monthly data if available (regardless of whether it's historical or current month)
  const cachedMonthlyData = getMonthlyDataFromCache(viewingYear, viewingMonth);
  const hasMonthlyData = cachedMonthlyData !== null;
  
  let cycleData;
  if (hasMonthlyData && cachedMonthlyData) {
    cycleData = {
      cycleLength: cachedMonthlyData.cycleLength,
      periodLength: cachedMonthlyData.periodLength,
      startDate: cachedMonthlyData.actualPeriodStartDate 
    };
  } else {
  // Use the historical data calculation
  const { cycleLength: historicalCycleLength, periodLength: historicalPeriodLength } = getHistoricalCycleData();
  cycleData = {
    cycleLength: historicalCycleLength,
    periodLength: historicalPeriodLength,
    startDate: userProfile.startDate
  };
  }

  const cycleStartDate = cycleData.startDate ? new Date(cycleData.startDate) : null;
  // Re-fetch cached data after potential loading
  const refreshedCachedData = getMonthlyDataFromCache(viewingYear, viewingMonth);
  const refreshedHasData = refreshedCachedData !== null;

  // Generate dates for period highlighting based on cycle data
  const generatePeriodDates = useCallback(async () => {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;
    const isViewingCurrentMonth = viewingYear === currentYear && viewingMonth === currentMonth;

    console.log("🔍 generatePeriodDates - Enhanced Debug info:", {
      hasMonthlyData,
      cachedMonthlyDataExists: !!cachedMonthlyData,
      dailyRecordsCount: cachedMonthlyData?.dailyRecords?.length || 0,
      viewingYear,
      viewingMonth,
      isViewingCurrentMonth,
      isViewingHistorical,
      currentYear,
      currentMonth,
      cacheVersion
    });

    // For current month, ensure we have the latest data
    if (isViewingCurrentMonth && !hasMonthlyData) {
      console.log("🔄 Current month has no cached data, attempting to load...");
      try {
        await loadMonthlyData(viewingYear, viewingMonth);
        console.log("✅ Successfully loaded current month data");
      } catch (error) {
        console.error("❌ Failed to load current month data:", error);
      }
    }

  
    // First, get actual historical period days from daily records
    const historicalPeriodDays: string[] = [];
    
    if (refreshedHasData && refreshedCachedData?.dailyRecords) {
      console.log("📅 Processing daily records for period days...");
      
      refreshedCachedData.dailyRecords.forEach((record, index) => {
        // Properly handle various isPeriodDay formats
        const isPeriod = typeof record.isPeriodDay === 'boolean' ? 
          record.isPeriodDay : 
          typeof record.isPeriodDay === 'object' ?
            (record.isPeriodDay as any)?.isPeriodDay === true :
            String(record.isPeriodDay) === "true";
        
        if (isPeriod || record.isManualEntry) {
          // FIX: Avoid timezone conversion. Extract date part directly from the UTC string.
          // The stored record.date is a UTC string like "2025-06-08T12:00:00.000Z"
          const formattedDate = record.date.split('T')[0]; // This gives "2025-06-08"
          
          if (!historicalPeriodDays.includes(formattedDate)) {
              historicalPeriodDays.push(formattedDate);
          }
        }
      });
      
      console.log("📊 Historical period days found:", historicalPeriodDays);
    } else {
      console.log("❌ No monthly data or daily records available after refresh");
    }

    console.log("🔮 Generated period data:", {
      historical: historicalPeriodDays,
      totalPeriodDays: historicalPeriodDays.length
    });

    return {
      historical: historicalPeriodDays,
    };
  }, [
    hasMonthlyData,
    cachedMonthlyData,
    viewingYear,
    viewingMonth,
    isViewingHistorical,
    cycleLength,
    periodLength,
    cycleStartDate,
    isPredictionsEnabled,
    mostRecentHistoricalDate,
    getMonthlyDataFromCache,
    loadMonthlyData,
    cacheVersion
  ]);

  // Create a memoized version of periodDatesData instead of using useState and useEffect
  // With this memoized approach:
  const periodDatesData = useMemo(() => {
    // A synchronous version for memoization
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;
    const isViewingCurrentMonth = viewingYear === currentYear && viewingMonth === currentMonth;
    
    // Default empty result
    const result = { historical: [] as string[], predictive: [] as string[] };
    
    // Process historical data from records
    if (refreshedCachedData?.dailyRecords) {
      refreshedCachedData.dailyRecords.forEach(record => {
        const isPeriod = typeof record.isPeriodDay === 'boolean' ? 
          record.isPeriodDay : 
          typeof record.isPeriodDay === 'object' ?
            (record.isPeriodDay as any)?.isPeriodDay === true :
            String(record.isPeriodDay) === "true";

        if (isPeriod || record.isManualEntry) {
          const recordDate = new Date(record.date);
          const formattedDate = formatDateToLocalYMD(recordDate);
          result.historical.push(formattedDate);
        }

        if (isViewingCurrentMonth ? isPeriod || record.isManualEntry : isPeriod) {
          const recordDate = new Date(record.date);
          const formattedDate = formatDateToLocalYMD(recordDate);
          result.historical.push(formattedDate);
          console.log(isViewingCurrentMonth);
        }
      });
    }

    
    return result;
  }, [
    refreshedCachedData, 
    isPredictionsEnabled,
    cycleLength,
    periodLength,
    cycleStartDate,
    viewingYear,
    viewingMonth,
    isViewingHistorical,
    mostRecentHistoricalDate
  ]);

  const historicalPeriodDates = periodDatesData.historical;
 
  const allPeriodDates = [...historicalPeriodDates, ...predictivePeriodDates];


  const generateMarkedDates = useCallback(() => {
    const marked: Record<string, any> = {};
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1; // 1-based

    // Get monthly data for selected month
    const monthData = getMonthlyDataFromCache(year, month);

    if (monthData && monthData.dailyRecords) {
      monthData.dailyRecords.forEach(record => {
        if (record.isPeriodDay === true) {
          const dateStr = record.date.split('T')[0];
          marked[dateStr] = {
            selected: true,
            selectedColor: '#9976A7',
            marked: true,
            dotColor: '#9976A7'
          };
        }
      });
    }

    return marked;
  }, [currentDate, getMonthlyDataFromCache]);


  // Calculate fertility windows
  useEffect(() => {
    const calculateFertilityWindows = () => {
      const result = {
        historical: [] as string[],
        predictive: [] as string[]
      };

      if (hasMonthlyData && cachedMonthlyData && cachedMonthlyData.dailyRecords) {
        // Calculate phase lengths based on cycle data
        const cycleLength = typeof userProfile.cycleLength === 'number' 
          ? userProfile.cycleLength 
          : parseInt(String(userProfile.cycleLength).replace(" days", "") || "28", 10);
        const periodLength = typeof userProfile.periodLength === 'number'
          ? userProfile.periodLength
          : parseInt(String(userProfile.periodLength).replace(" days", "") || "5", 10);
        
        // Ovulation typically occurs 14 days before the next period
        // Correct, matches phases and history
        const ovulationDay = cycleLength - 14;
        const fertileStart = ovulationDay - 5;
        const fertileEnd = ovulationDay;

        // Find most recent period start by looking for first period day in a sequence
        const periodDays = [...cachedMonthlyData.dailyRecords]
          .filter(record => record.isPeriodDay)
          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        let recentPeriodStart: Date | null = null;
        for (let i = 0; i < periodDays.length; i++) {
          const currentDate = new Date(periodDays[i].date);
          const prevDate = i > 0 ? new Date(periodDays[i - 1].date) : null;
          
          if (!prevDate || (prevDate.getTime() - currentDate.getTime()) > (24 * 60 * 60 * 1000)) {
            recentPeriodStart = currentDate;
            break;
          }
        }

        if (recentPeriodStart) {
          // Calculate historical fertility windows based on cycle day
          cachedMonthlyData.dailyRecords.forEach(record => {
            const recordDate = new Date(record.date);
            const dayInCycle = Math.floor((recordDate.getTime() - recentPeriodStart!.getTime()) / (1000 * 60 * 60 * 24)) + 1;
            
            if (dayInCycle >= fertileStart && dayInCycle <= fertileEnd) {
              const dateStr = formatDateToLocalYMD(recordDate);
              result.historical.push(dateStr);
            }
          });

          // Generate fertility predictions for future cycles
          if (!isViewingHistorical) {
            for (let cycle = 0; cycle <= 2; cycle++) {
              const cycleStartDate = new Date(recentPeriodStart);
              cycleStartDate.setDate(recentPeriodStart.getDate() + (cycle * cycleLength));

              for (let day = fertileStart; day <= fertileEnd; day++) {
                const fertileDate = new Date(cycleStartDate);
                fertileDate.setDate(cycleStartDate.getDate() + day - 1);

                const dateStr = formatDateToLocalYMD(fertileDate);
                if (!result.historical.includes(dateStr)) {
                  result.predictive.push(dateStr);
                }
              }
            }
          }
        }
      }

      setFertilityWindows(result);
    };

    calculateFertilityWindows();
  }, [hasMonthlyData, cachedMonthlyData, cycleLength, isViewingHistorical, userProfile.cycleLength]);

  // Only for the current cycle (not historical months)
  const isCurrentCycle = (date: Date) => {
    if (!lastPeriodStart || !cycleLength) return false;
    const nextPeriodStart = new Date(lastPeriodStart.getTime() + cycleLength * 24 * 60 * 60 * 1000);
    return date >= lastPeriodStart && date < nextPeriodStart;
  };

  const ovulationDate = lastPeriodStart && cycleLength
    ? new Date(lastPeriodStart.getTime() + (cycleLength - 14) * 24 * 60 * 60 * 1000)
    : null;

  const mostFertileStart = ovulationDate
    ? new Date(ovulationDate.getTime() - 5 * 24 * 60 * 60 * 1000)
    : null;
  const mostFertileEnd = ovulationDate;

  const lutealStart = ovulationDate
    ? new Date(ovulationDate.getTime() + 1 * 24 * 60 * 60 * 1000)
    : null;
  const lutealEnd = lastPeriodStart && cycleLength
    ? new Date(lastPeriodStart.getTime() + cycleLength * 24 * 60 * 60 * 1000 - 1 * 24 * 60 * 60 * 1000)
    : null;

  // Helper to get YYYY-MM-DD
  const toYMD = (date: Date) => date.toISOString().split('T')[0];

  // Generate sets for fast lookup
  const ovulationDayStr = ovulationDate ? toYMD(ovulationDate) : null;
  const mostFertileDaysSet = new Set<string>();
  if (mostFertileStart && mostFertileEnd) {
    for (let d = new Date(mostFertileStart); d <= mostFertileEnd; d.setDate(d.getDate() + 1)) {
      mostFertileDaysSet.add(toYMD(new Date(d)));
    }
  }
  const lutealDaysSet = new Set<string>();
  if (lutealStart && lutealEnd) {
    for (let d = new Date(lutealStart); d <= lutealEnd; d.setDate(d.getDate() + 1)) {
      lutealDaysSet.add(toYMD(new Date(d)));
    }
  }


  // Combine historical and predictive fertility dates based on prediction settings
  const allFertilityDates = useMemo(() => 
    [...fertilityWindows.historical, ...(isPredictionsEnabled ? fertilityWindows.predictive : [])],
    [fertilityWindows, isPredictionsEnabled]
  );

  const filteredPredictivePeriodDates = useMemo(() => {
    return yearlyPredictedPeriodDates.filter(dateStr => {
      const date = new Date(dateStr);
      // Only show predictions for this month and NOT if it's already a historical period day
      return (
        date.getFullYear() === viewingYear &&
        date.getMonth() + 1 === viewingMonth &&
        !historicalPeriodDates.includes(dateStr)
      );
    });
  }, [yearlyPredictedPeriodDates, viewingYear, viewingMonth, historicalPeriodDates]);

  // Filter predictive fertility dates to only today or future
  const filteredPredictiveFertilityDates = useMemo(() => {
    return predictiveFertilityDates.filter(isDateInFutureOrToday);
  }, [predictiveFertilityDates]);

  // Use these filtered arrays in your calendar rendering logic:
  const filteredHighFertility = isPredictionsEnabled ? filteredPredictiveFertilityDates : [];

  
  // Helper function to generate month days using the centralized utility
  const generateMonthDays = (): CalendarDay[] => {
    // Get first day of the month and number of days
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Get today's date string for comparison
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = formatDateToLocalYMD(today);

    // Console log fertility data for debugging
    console.log("🌟 Fertility days data:", {
      totalRecords: cachedMonthlyData?.dailyRecords?.length || 0,
      fertilityWindowDates: allFertilityDates.length,
      historicalFertilityDays: fertilityWindows.historical.length,
      predictiveFertilityDays: fertilityWindows.predictive.length,
      days: allFertilityDates
    });

    // Fill grid with previous month days if needed
    const days: CalendarDay[] = [];
    const startingDay = firstDay.getDay();
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    
    // Previous month days
    for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day);
    const dateStr = formatDateToLocalYMD(date);

    // Only mark ovulation, most fertile, luteal for current cycle
    const isCurrent = isCurrentCycle(date);

    const isOvulation = isCurrent && ovulationDayStr === dateStr;
    const isMostFertile = isCurrent && mostFertileDaysSet.has(dateStr) && !isOvulation;
    const isLuteal = isCurrent && lutealDaysSet.has(dateStr);

    days.push({
      day,
      isCurrentMonth: true,
      date: dateStr,
      isPeriod: historicalPeriodDates.includes(dateStr) || 
                (isPredictionsEnabled && filteredPredictivePeriodDates.includes(dateStr)),
      isHistoricalPeriod: historicalPeriodDates.includes(dateStr),
      isPredictivePeriod: isPredictionsEnabled && filteredPredictivePeriodDates.includes(dateStr),
      isToday: dateStr === todayStr,
      isHighFertility: isMostFertile,
      isOvulation: isOvulation,
      isLuteal: isLuteal,
    });
  }

    
    // Fill remaining slots with next month days
    const totalSlots = days.length > 35 ? 42 : 35;
    const remainingSlots = totalSlots - days.length;
    
    for (let day = 1; day <= remainingSlots; day++) {
      const date = new Date(year, month + 1, day);
      const dateStr = formatDateToLocalYMD(date);
      days.push({
        day,
        isCurrentMonth: false,
        date: dateStr,
        isPeriod: historicalPeriodDates.includes(dateStr) || 
                  (isPredictionsEnabled && filteredPredictivePeriodDates.includes(dateStr)),
        isHistoricalPeriod: historicalPeriodDates.includes(dateStr),
        isPredictivePeriod: isPredictionsEnabled && filteredPredictivePeriodDates.includes(dateStr),
        isToday: dateStr === todayStr,
        isHighFertility: filteredHighFertility.includes(dateStr),
        isOvulation: false,
        isLuteal: false
      });
    }

    return days;
  };

  // Helper function to get indicator color for periods/fertility
  const getIndicatorColor = (dateStr: string) => {
    if (historicalPeriodDates.includes(dateStr)) {
      return themeColors.secondary; // Purple for historical period dates
    }
    if (isPredictionsEnabled && predictivePeriodDates.includes(dateStr)) {
      return themeColors.primary; // Red for predictive period dates (only if predictions enabled)
    }
    if (filteredHighFertility?.includes(dateStr)) {
      return themeColors.highlight; // Highlight color for high fertility (already filtered by predictions setting)
    }
    return 'transparent'; // No indicator otherwise
  };

  const days = useMemo(() => generateMonthDays(), [
    currentDate, 
    historicalPeriodDates, 
    predictivePeriodDates, 
    filteredHighFertility, 
    isPredictionsEnabled
  ]);

  // Month view navigation handlers
  const goToPreviousMonth = useCallback(() => {
    const prevMonth = new Date(currentDate);
    prevMonth.setMonth(prevMonth.getMonth() - 1);
    setCurrentDate(prevMonth);
    setSelectedMonth(prevMonth); // <-- Add this line
  }, [currentDate, setSelectedMonth]);

  const goToNextMonth = useCallback(() => {
    const nextMonth = new Date(currentDate);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    setCurrentDate(nextMonth);
    setSelectedMonth(nextMonth); // <-- Add this line
  }, [currentDate, setSelectedMonth]);

  const handleMonthSelect = useCallback((monthIndex: number) => {
    const newDate = new Date(selectedYear, monthIndex, 1);
    setCurrentDate(newDate);
    setSelectedMonth(newDate); // <-- Add this line
    setViewMode('month');
  }, [selectedYear, setSelectedMonth]);


  const goToPreviousYear = useCallback(() => {
    setSelectedYear(selectedYear - 1);
  }, [selectedYear]);

  const goToNextYear = useCallback(() => {
    setSelectedYear(selectedYear + 1);
  }, [selectedYear]);

  
  const renderYearView = () => {
    return (
      <View style={styles.yearContainer}>
        {MONTHS.map((month, index) => {
          const date = new Date(selectedYear, index, 1);
          const monthHasPeriod = allPeriodDates.some(periodDate => {
            const periodMonth = new Date(periodDate).getMonth();
            const periodYear = new Date(periodDate).getFullYear();
            return periodMonth === index && periodYear === selectedYear;
          });

          return (
            <TouchableOpacity
              key={index}
              style={[
                styles.monthCell,
                monthHasPeriod && styles.periodMonth
              ]}
              onPress={() => handleMonthSelect(index)}
            >
              <Text style={[
                styles.monthText,
                monthHasPeriod && styles.periodMonthText
              ]}>
                {month}
              </Text>
              
              <View style={styles.miniCalendar}>
                {monthHasPeriod && (
                  <FontAwesome name="circle" size={8} color={themeColors.primary} style={styles.miniCalendarDot} />
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const renderMonthView = () => {
    const days = generateMonthDays();
    
    const getPhaseDotColor = (day: CalendarDay) => {
      if (day.isOvulation) return 'blue'; // Ovulation (priority)
      if (day.isLuteal) return PHASE_COLORS.luteal; // Luteal (yellow)
      if (day.isHighFertility) return PHASE_COLORS.ovulation; // Most Fertile (teal)
      if (day.isPredictivePeriod) return 'red'; // Predicted period
      if (day.isHistoricalPeriod) return PHASE_COLORS.menstrual; // Historical period
      return 'transparent';
    };

    // Define background fill colors for different period types
    const historicalPeriodFillColor = 'rgba(153, 118, 167, 0.175)'; // Purple with ~17.5% opacity
    const predictivePeriodFillColor = 'rgba(255, 0, 0, 0.175)'; // Red with ~17.5% opacity

    return (
      <View style={styles.calendarContainer}>
        <View style={styles.weekdayHeader}>
          {DAYS.map((day, index) => (
            <Text key={index} style={styles.weekdayText}>{day}</Text>
          ))}
        </View>
        
        <View style={styles.daysGrid}>
        {days.map((day, index) => {
          // Determine background color based on period type
          let backgroundColor = 'transparent';
          if (day.isHistoricalPeriod) {
            backgroundColor = historicalPeriodFillColor;
          } else if (day.isPredictivePeriod) {
            backgroundColor = predictivePeriodFillColor;
          }

          return (
            <TouchableOpacity
              key={index}
              style={[
                styles.dayCell,
                !day.isCurrentMonth && styles.inactiveDay,
                day.isToday && styles.todayCell
              ]}
              onPress={() => onDatePress && onDatePress(day.date)}
            >
              <View style={[
                styles.dayContent,
                { backgroundColor }
              ]}>
                <Text style={[
                  styles.dayText,
                  !day.isCurrentMonth && styles.inactiveDayText,
                  day.isToday && styles.todayText,
                  day.isPeriod && styles.periodDayText
                ]}>
                  {day.day}
                </Text>
                {(day.isPredictivePeriod || day.isOvulation || day.isLuteal || day.isHighFertility || day.isHistoricalPeriod) && (
                  <View style={[styles.indicatorDot, { backgroundColor: getPhaseDotColor(day) }]} />
                )}
              </View>
            </TouchableOpacity>
          );
        })}
        </View>
      </View>
    );
  };

  // This JSX is built ONLY when dependencies change
  const monthView = useMemo(() => renderMonthView(), [
    days,
    historicalPeriodDates,
    predictivePeriodDates,
    onDatePress,
    themeColors
  ]);

  const yearView = useMemo(() => renderYearView(), [
    MONTHS,
    selectedYear,
    allPeriodDates,
    handleMonthSelect,
    themeColors
  ]);

  const formattedMonthYear = `${MONTHS[currentDate.getMonth()]} ${currentDate.getFullYear()}`;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {viewMode === 'month' ? (
          <>
            <TouchableOpacity onPress={goToPreviousMonth} style={styles.navButton}>
              <FontAwesome name="chevron-left" size={18} color="#333" />
            </TouchableOpacity>
            
            <TouchableOpacity 
              onPress={() => setViewMode('year')} 
              style={styles.headerTextContainer}
            >
              <Text style={styles.headerText}>{formattedMonthYear}</Text>
              <FontAwesome name="angle-down" size={16} color="#333" style={styles.downArrow} />
            </TouchableOpacity>
            
            <TouchableOpacity onPress={goToNextMonth} style={styles.navButton}>
              <FontAwesome name="chevron-right" size={18} color="#333" />
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity onPress={goToPreviousYear} style={styles.navButton}>
              <FontAwesome name="chevron-left" size={18} color="#333" />
            </TouchableOpacity>
            
            <Text style={styles.headerText}>{selectedYear}</Text>
            
            <TouchableOpacity onPress={goToNextYear} style={styles.navButton}>
              <FontAwesome name="chevron-right" size={18} color="#333" />
            </TouchableOpacity>
          </>
        )}
      </View>
      
      <View style={styles.calendarBody}>
        {viewMode === 'month' ? monthView : yearView}
      </View>

      {/* Legend showing period and fertility information */}
      <View style={styles.legendContainer}>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: PHASE_COLORS.menstrual }]} />
          <Text style={styles.legendText}>Period</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: 'red' }]} />
          <Text style={styles.legendText}>Predicted Period</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: 'blue' }]} />
          <Text style={styles.legendText}>Ovulation</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: PHASE_COLORS.luteal }]} />
          <Text style={styles.legendText}>Luteal Phase</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: PHASE_COLORS.ovulation }]} />
          <Text style={styles.legendText}>Most Fertile</Text>
        </View>

        {!isViewingHistorical && (
          <View style={[styles.legendInfo, { backgroundColor: '#f8f4ff', borderRadius: 8, padding: 10, marginTop: 12, shadowColor: '#9976A7', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }]}> 
            <Text style={[styles.legendSubtext, { color: '#6c4f8d', fontWeight: '600', fontSize: 13, letterSpacing: 0.2, textAlign: 'center' }]}> 
              {isPredictionsEnabled ? (
                <>
                  <FontAwesome name="magic" size={13} color="#9976A7" /> Predictions based on your <Text style={{ fontWeight: 'bold', color: '#9976A7' }}>cycle history</Text>
                </>
              ) : (
                <>
                  <FontAwesome name="exclamation-circle" size={13} color="#d32f2f" /> Enable predictions in <Text style={{ fontWeight: 'bold', color: '#d32f2f' }}>settings</Text> to see future dates
                </>
              )}
            </Text>
          </View>
        )}

        <View style={[styles.legendInfo, { backgroundColor: '#f8f4ff', borderRadius: 8, padding: 10, marginTop: 12, shadowColor: '#9976A7', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }]}> 
            <Text style={[styles.legendSubtext, { color: '#6c4f8d', fontWeight: '600', fontSize: 13, letterSpacing: 0.2, textAlign: 'center' }]}>
                  <FontAwesome name="sticky-note" size={13} color="#9976A7" /> NOTE: users must always log monthly period
            </Text>
          </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
  },
  headerTextContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginRight: 5,
  },
  downArrow: {
    marginLeft: 4,
  },
  navButton: {
    padding: 10,
  },
  calendarBody: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  weekdayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
  },
  weekdayText: {
    width: 40,
    textAlign: 'center',
    fontWeight: '500',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayContent: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
  },
  dayText: {
    fontSize: 16,
  },
  inactiveDay: {
    opacity: 0.3,
  },
  inactiveDayText: {
    color: '#999',
  },
  todayCell: {
    borderWidth: 1,
    borderColor: '#000',
    borderRadius: 18,
  },
  todayText: {
    fontWeight: 'bold',
  },
  indicator: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  indicatorDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  periodText: {
    color: '#fff',
  },
  periodDayText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  fertilityText: {
    color: '#fff',
  },
  periodIndicator: {
    position: 'absolute',
    width: '80%',
    height: '80%',
    borderRadius: 18,
    backgroundColor: '#FF0000',
  },
  yearContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 10,
  },
  monthCell: {
    width: '25%',
    padding: 10,
    alignItems: 'center',
  },
  monthText: {
    fontSize: 16,
  },
  periodMonth: {
    backgroundColor: 'rgba(255, 0, 0, 0.2)',
    borderRadius: 5,
  },
  periodMonthText: {
    color: '#d32f2f',
    fontWeight: 'bold',
  },
  miniCalendar: {
    padding: 5,
    borderRadius: 5,
    backgroundColor: '#f5f5f5',
  },
  miniCalendarDot: {
    position: 'absolute',
    top: 1,
    right: 1,
  },
  legendContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 8,
    marginVertical: 4,
  },
  legendColor: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 6,
  },
  legendIndicator: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 6,
  },
  legendText: {
    fontSize: 12,
    color: '#666',
  },
  legendInfo: {
    marginTop: 8,
    alignItems: 'center',
  },
  legendSubtext: {
    fontSize: 11,
    color: '#888',
    textAlign: 'center',
    marginTop: 4,
  },
  calendarContainer: {
    flex: 1,
    padding: 10,
  },
  loadingText: {
    textAlign: 'center',
    fontSize: 16,
    color: '#666',
    marginTop: 50,
  }
});

// Interfaces for raw backend data structure
interface DailyRecord {
  date: string;
  numberOfPads: number;
  mood: string;
  symptoms: string[];
  notes: string;
  isPeriodDay: boolean;
  isManualEntry: boolean;
  cycleDay?: number;
  phase?: "Menstrual" | "Follicular" | "Most Fertile" | "Luteal";
  fertilityStatus?: "Low" | "High";
  _id: string;
}

interface PhaseDate {
  startDate: string;
  endDate: string;
}

// Use the actual MonthlyPeriodRecord interface from the service
// Remove local interface definition to use the imported one from monthly-period.service

export default CycleCalendarView;