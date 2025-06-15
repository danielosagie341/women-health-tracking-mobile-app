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
import { generateSynchronizedPeriodData } from '@/utils/period-data-sync';
import { formatDateToLocalYMD } from '@/utils/calendar-utils'; // Import the utility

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
  isOvulation: boolean;
}

// Constants for calendar rendering
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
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
  // Debug: Log what we're checking for each day
  // console.log(`🎨 Day ${day.day} (${day.date}):`, {
  //   isPeriod: day.isPeriod,
  //   isHistoricalPeriod: day.isHistoricalPeriod,
  //   isPredictivePeriod: day.isPredictivePeriod,
  //   isOvulation: day.isOvulation,
  //   isHighFertility: day.isHighFertility
  // });
  
  // Check period days first - isPeriod should be true if historical or predictive is true.
  if (day.isPeriod) {
    if (day.isHistoricalPeriod) {
      return { backgroundColor: `${PHASE_COLORS.menstrual}CC` };  // Pink with 80% opacity
    } else if (day.isPredictivePeriod) {
      return { backgroundColor: `${PHASE_COLORS.menstrual}99` };  // Pink with 60% opacity
    }
    // If isPeriod is true, but neither historical nor predictive (which should be avoided by correct flag setting),
    // you might want a default period color here. For now, assuming one of the specific flags will be true if isPeriod is true.
  }
  
  if (day.isOvulation) {
    return { backgroundColor: `${PHASE_COLORS.ovulation}CC` };  // Teal with 80% opacity
  }
  
  if (day.isHighFertility) {
    return { backgroundColor: `${PHASE_COLORS.follicular}CC` };  // Purple with 80% opacity
  }
  
  return {};
};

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
    // getCompletePeriodDataAsync, // REMOVED
    // calculateFertilityStatus, // REMOVED
    setSelectedMonth,
    monthlyData,
    loadMonthlyData,
    isHistoricalMonth,
    getMonthlyDataFromCache,
    cacheVersion,
    getMostRecentHistoricalDateForPredictions,
    isPeriodActive, // ADDED
    getPrediction   // ADDED
  } = useUserProfile();

  // Get predictions setting from global context
  const isPredictionsEnabled = userProfile.isPredictionsEnabled ?? true;

  // State for calendar navigation and view mode
  const [viewMode, setViewMode] = useState<'month' | 'year'>(initialViewMode);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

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

  // Load period data asynchronously
  const loadPeriodData = useCallback(async () => {
    setPeriodData(prev => ({ ...prev, isLoading: true }));
    try {
      const active = isPeriodActive(); 
      let currentDayNumber = 1;
      let daysToNextPeriod = 0;

      if (active && userProfile.startDate) {
        const today = new Date();
        const currentPeriodStartDate = new Date(userProfile.startDate);
        today.setHours(0, 0, 0, 0);
        currentPeriodStartDate.setHours(0, 0, 0, 0);
        
        const diffTime = today.getTime() - currentPeriodStartDate.getTime();
        currentDayNumber = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
      }

      const predictionResult = await getPrediction(); 
      if (predictionResult && Array.isArray(predictionResult) && predictionResult.length > 0 && predictionResult[0].nextPeriodStartDate) {
        const today = new Date();
        const nextStartDate = new Date(predictionResult[0].nextPeriodStartDate);
        today.setHours(0, 0, 0, 0);
        nextStartDate.setHours(0, 0, 0, 0);

        if (nextStartDate >= today) {
          const diffTime = nextStartDate.getTime() - today.getTime();
          daysToNextPeriod = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        } else {
          daysToNextPeriod = 0; 
        }
      }

      setPeriodData({
        isActive: active,
        dayNumber: currentDayNumber,
        daysUntilNext: daysToNextPeriod,
        isLoading: false
      });

    } catch (error) {
      console.error("Error loading period data in CycleCalendarView:", error);
      setPeriodData({
        isActive: false,
        dayNumber: 1,
        daysUntilNext: 0,
        isLoading: false
      });
    }
  }, [isPeriodActive, getPrediction, userProfile.startDate, userProfile.periodLength, userProfile.cycleLength]);

  // Load period data when component mounts or when userProfile changes
  useEffect(() => {
    loadPeriodData();
  }, [loadPeriodData]);

  // Load the most recent historical date for predictions
  useEffect(() => {
    const loadMostRecentDate = async () => {
      try {
        const date = await getMostRecentHistoricalDateForPredictions();
        setMostRecentHistoricalDate(date);
      } catch (error) {
        console.error("❌ CycleCalendarView error loading most recent historical date:", error);
        setMostRecentHistoricalDate(null);
      }
    };

    loadMostRecentDate();
  }, [getMostRecentHistoricalDateForPredictions]);

  // Update context when currentDate changes
  useEffect(() => {
    setSelectedMonth(currentDate);
  }, [currentDate, setSelectedMonth]);

  // Load historical data when viewing past months
  useEffect(() => {
    const viewingYear = currentDate.getFullYear();
    const viewingMonth = currentDate.getMonth() + 1;
    
    if (isHistoricalMonth(currentDate)) {
      loadMonthlyData(viewingYear, viewingMonth);
    }
  }, [currentDate, isHistoricalMonth, loadMonthlyData, cacheVersion]);

  // Extract cycle data from user profile or monthly data (for any month with data)
  const viewingYear = currentDate.getFullYear();
  const viewingMonth = currentDate.getMonth() + 1;
  const isViewingHistorical = isHistoricalMonth(currentDate);
  
  // Use monthly data if available (regardless of whether it's historical or current month)
  const cachedMonthlyData = getMonthlyDataFromCache(viewingYear, viewingMonth);
  const hasMonthlyData = cachedMonthlyData !== null;
  
  let cycleData;
  if (hasMonthlyData && cachedMonthlyData) {
    cycleData = {
      cycleLength: cachedMonthlyData.cycleLength,
      periodLength: cachedMonthlyData.periodLength,
      // Remove reference to non-existent averageCycleStartDate property
      startDate: cachedMonthlyData.actualPeriodStartDate 
    };
  } else {
    cycleData = {
      // Fix type issue by ensuring we're working with strings
      cycleLength: typeof userProfile.cycleLength === 'number' 
        ? userProfile.cycleLength 
        : parseInt(String(userProfile.cycleLength).replace(" days", "") || "28", 10),
      periodLength: typeof userProfile.periodLength === 'number'
        ? userProfile.periodLength
        : parseInt(String(userProfile.periodLength).replace(" days", "") || "5", 10),
      startDate: userProfile.startDate
    };
  }

  const cycleLength = cycleData.cycleLength;
  const periodLength = cycleData.periodLength;
  const cycleStartDate = cycleData.startDate ? new Date(cycleData.startDate) : null;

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

    // Re-fetch cached data after potential loading
    const refreshedCachedData = getMonthlyDataFromCache(viewingYear, viewingMonth);
    const refreshedHasData = refreshedCachedData !== null;

    console.log("📊 After refresh attempt:", {
      refreshedHasData,
      refreshedDailyRecordsCount: refreshedCachedData?.dailyRecords?.length || 0,
      originalHasData: hasMonthlyData
    });

    // First, get actual historical period days from daily records
    const historicalPeriodDays: string[] = [];
    
    if (refreshedHasData && refreshedCachedData?.dailyRecords) {
      console.log("📅 Processing daily records for period days...");
      console.log("🔍 Raw daily records structure (first 3 records):", 
        refreshedCachedData.dailyRecords.slice(0, 3).map(record => ({
          date: record.date,
          isPeriodDay: record.isPeriodDay,
          actualIsPeriodDay: (record as any).actualIsPeriodDay,
          storedIsPeriodDay: (record as any).storedIsPeriodDay,
          allFields: Object.keys(record)
        }))
      );
      
      // Enhanced debugging and period day detection with multiple field name support
      console.log("🔍 FULL DAILY RECORDS ANALYSIS:");
      refreshedCachedData.dailyRecords.forEach((record, index) => {
        const recordDate = new Date(record.date);
        // Check multiple possible field names for period day status with comprehensive type checking
        const isPeriodByField = record.isPeriodDay === true || String(record.isPeriodDay) === "true";
        const isActualPeriodDay = (record as any).actualIsPeriodDay === true || String((record as any).actualIsPeriodDay) === "true";
        const isStoredPeriodDay = (record as any).storedIsPeriodDay === true || String((record as any).storedIsPeriodDay) === "true";
        const isPeriodDayAlt = (record as any).period_day === true || String((record as any).period_day) === "true";
        const isPeriodDayAlt2 = (record as any).periodDay === true || String((record as any).periodDay) === "true";
        
        // Combined period check with better type safety
        const isPeriod = isPeriodByField || isActualPeriodDay || isStoredPeriodDay || isPeriodDayAlt || isPeriodDayAlt2;
        
        if (isPeriod) {
          const formattedDate = formatDateToLocalYMD(new Date(record.date));
          historicalPeriodDays.push(formattedDate);
          console.log("✅ Found historical period day:", formattedDate, "from record:", {
            date: record.date,
            isPeriodDay: record.isPeriodDay,
            actualIsPeriodDay: (record as any).actualIsPeriodDay,
            storedIsPeriodDay: (record as any).storedIsPeriodDay,
            // cycleDay: record.cycleDay, // REMOVED to fix TypeScript error
            isManualEntry: record.isManualEntry,
            index: index,
            detectionMethod: isPeriodByField ? 'isPeriodDay' : 
                           isActualPeriodDay ? 'actualIsPeriodDay' :
                           isStoredPeriodDay ? 'storedIsPeriodDay' :
                           isPeriodDayAlt ? 'period_day' : 'periodDay'
          });
        }
      });

      console.log(`🗓️ Daily records validation sample (first 5):`, 
      refreshedCachedData.dailyRecords.slice(0, 5).map(record => ({
        date: new Date(record.date).toDateString(),
        isPeriodDay: record.isPeriodDay,
        isPeriodDayType: typeof record.isPeriodDay,
        isManualEntry: record.isManualEntry,
        allFields: Object.keys(record)
      }))
    );
      
      console.log("📊 Historical period days found:", historicalPeriodDays);
      console.log("🗓️ Period days for June 2025:", historicalPeriodDays.filter(date => date.startsWith('2025-06')));
    } else {
      console.log("❌ No monthly data or daily records available after refresh");
      console.log("🔍 Debugging cache state:", {
        totalCacheEntries: Object.keys(getMonthlyDataFromCache).length || 'unknown',
        requestedKey: `${viewingYear}-${viewingMonth}`,
        availableMonths: 'Check profile context for cached months'
      });
    }

    // Then generate predictions using the centralized utility
    const predictivePeriodData = generateSynchronizedPeriodData({
      cachedMonthlyData: refreshedCachedData,
      hasMonthlyData: refreshedHasData,
      cycleLength,
      periodLength,
      cycleStartDate,
      viewingYear,
      viewingMonth,
      isViewingHistorical,
      isPredictionsEnabled,
      mostRecentHistoricalDate,
      getMonthlyDataFromCache,
      formatDateToLocalYMD
    });

    console.log("🔮 Generated period data:", {
      historical: historicalPeriodDays,
      predictive: predictivePeriodData.predictive,
      totalPeriodDays: historicalPeriodDays.length + predictivePeriodData.predictive.length
    });

    return {
      historical: historicalPeriodDays, // Use actual daily records, not utility
      predictive: predictivePeriodData.predictive // Use utility for predictions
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

  // State to store period dates
  const [periodDatesData, setPeriodDatesData] = useState<{
    historical: string[];
    predictive: string[];
  }>({ historical: [], predictive: [] });

  // Effect to generate period dates when dependencies change
  useEffect(() => {
    const updatePeriodDates = async () => {
      try {
        const data = await generatePeriodDates();
        setPeriodDatesData(data);
      } catch (error) {
        console.error("❌ Error generating period dates:", error);
        setPeriodDatesData({ historical: [], predictive: [] });
      }
    };

    updatePeriodDates();
  }, [generatePeriodDates]);

  const historicalPeriodDates = periodDatesData.historical;
  const predictivePeriodDates = isPredictionsEnabled ? periodDatesData.predictive : [];
  const allPeriodDates = [...historicalPeriodDates, ...predictivePeriodDates];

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
        const ovulationDay = Math.max(cycleLength - 14, periodLength + 1);
        
        // Calculate fertility window (5 days before to 1 day after ovulation)
        const fertileStart = ovulationDay - 5;
        const fertileEnd = ovulationDay + 1;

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

  // Combine historical and predictive fertility dates based on prediction settings
  const allFertilityDates = useMemo(() => 
    [...fertilityWindows.historical, ...(isPredictionsEnabled ? fertilityWindows.predictive : [])],
    [fertilityWindows, isPredictionsEnabled]
  );

  // Apply predictions setting to fertility data (only show for future dates when predictions are enabled)
  const filteredHighFertility = isPredictionsEnabled ? allFertilityDates : fertilityWindows.historical;

  // Month view navigation handlers
  const goToPreviousMonth = () => {
    const prevMonth = new Date(currentDate);
    prevMonth.setMonth(prevMonth.getMonth() - 1);
    console.log(`🚨 NAVIGATION: goToPreviousMonth - setting date to:`, {
      from: currentDate.toDateString(),
      to: prevMonth.toDateString(),
      fromMonth: currentDate.getMonth(),
      toMonth: prevMonth.getMonth(),
      fromMonthName: ['January', 'February', 'March', 'April', 'May', 'June', 
                     'July', 'August', 'September', 'October', 'November', 'December'][currentDate.getMonth()],
      toMonthName: ['January', 'February', 'March', 'April', 'May', 'June', 
                   'July', 'August', 'September', 'October', 'November', 'December'][prevMonth.getMonth()]
    });
    setCurrentDate(prevMonth);
  };

  const goToNextMonth = () => {
    const nextMonth = new Date(currentDate);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    console.log(`🚨 NAVIGATION: goToNextMonth - setting date to:`, {
      from: currentDate.toDateString(),
      to: nextMonth.toDateString(),
      fromMonth: currentDate.getMonth(),
      toMonth: nextMonth.getMonth(),
      fromMonthName: ['January', 'February', 'March', 'April', 'May', 'June', 
                     'July', 'August', 'September', 'October', 'November', 'December'][currentDate.getMonth()],
      toMonthName: ['January', 'February', 'March', 'April', 'May', 'June', 
                   'July', 'August', 'September', 'October', 'November', 'December'][nextMonth.getMonth()]
    });
    setCurrentDate(nextMonth);
  };

  // Year view navigation handlers
  const goToPreviousYear = () => {
    setSelectedYear(selectedYear - 1);
  };

  const goToNextYear = () => {
    setSelectedYear(selectedYear + 1);
  };

  // Handle month selection in year view
  const handleMonthSelect = (monthIndex: number) => {
    const newDate = new Date(selectedYear, monthIndex, 1);
    setCurrentDate(newDate);
    setViewMode('month');
  };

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
    for (let i = startingDay - 1; i >= 0; i--) {
      const day = prevMonthLastDay - i;
      const date = new Date(year, month - 1, day);
      const dateStr = formatDateToLocalYMD(date);
      days.push({
        day,
        isCurrentMonth: false,
        date: dateStr,
        isPeriod: historicalPeriodDates.includes(dateStr) || 
                  (isPredictionsEnabled && predictivePeriodDates.includes(dateStr)),
        isHistoricalPeriod: historicalPeriodDates.includes(dateStr),
        isPredictivePeriod: isPredictionsEnabled && predictivePeriodDates.includes(dateStr),
        isToday: dateStr === todayStr,
        isHighFertility: filteredHighFertility.includes(dateStr),
        isOvulation: false,
      });
    }
    
    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const dateStr = formatDateToLocalYMD(date);
      days.push({
        day,
        isCurrentMonth: true,
        date: dateStr,
        isPeriod: historicalPeriodDates.includes(dateStr) || 
                  (isPredictionsEnabled && predictivePeriodDates.includes(dateStr)),
        isHistoricalPeriod: historicalPeriodDates.includes(dateStr),
        isPredictivePeriod: isPredictionsEnabled && predictivePeriodDates.includes(dateStr),
        isToday: dateStr === todayStr,
        isHighFertility: filteredHighFertility.includes(dateStr),
        isOvulation: false,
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
                  (isPredictionsEnabled && predictivePeriodDates.includes(dateStr)),
        isHistoricalPeriod: historicalPeriodDates.includes(dateStr),
        isPredictivePeriod: isPredictionsEnabled && predictivePeriodDates.includes(dateStr),
        isToday: dateStr === todayStr,
        isHighFertility: filteredHighFertility.includes(dateStr),
        isOvulation: false,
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

  const renderMonthView = () => {
    const days = generateMonthDays();
    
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
                  {(day.isPeriod || day.isHighFertility) && (
                    <View 
                      style={[
                        styles.indicatorDot, 
                        { backgroundColor: getIndicatorColor(day.date) } 
                      ]} 
                    />
                  )}
                  
                  <Text style={[
                    styles.dayText,
                    !day.isCurrentMonth && styles.inactiveDayText,
                    day.isToday && styles.todayText,
                    day.isPeriod && styles.periodDayText
                  ]}>
                    {day.day}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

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
        {viewMode === 'month' ? renderMonthView() : renderYearView()}
      </View>

      {/* Legend showing period and fertility information */}
      <View style={styles.legendContainer}>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: PHASE_COLORS.menstrual }]} />
          <Text style={styles.legendText}>Historical Periods</Text>
        </View>
        
        {isPredictionsEnabled && predictivePeriodDates.length > 0 && (
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: `rgba(255, 0, 0, 0.175)` }]} />
            <Text style={styles.legendText}>Predicted Periods</Text>
          </View>
        )}

        {allFertilityDates.length > 0 && (
          <>
            <View style={styles.legendItem}>
              <View style={[styles.legendColor, { backgroundColor: PHASE_COLORS.ovulation }]} />
              <Text style={styles.legendText}>Ovulation</Text>
            </View>
          </>
        )}

        {!isViewingHistorical && (
          <View style={styles.legendInfo}>
            <Text style={styles.legendSubtext}>
              {isPredictionsEnabled ? 
                "Predictions based on your cycle history" :
                "Enable predictions in settings to see future dates"
              }
            </Text>
          </View>
        )}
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
    top: 2,
    right: 2,
    width: 6,
    height: 6,
    borderRadius: 3,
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