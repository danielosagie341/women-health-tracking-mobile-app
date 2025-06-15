import React, { useMemo, useCallback, useEffect, useState } from "react";
import { View, Text, FlatList, TouchableOpacity } from "react-native";
import { DailyCycleData } from "@/sevices/monthly-period.service";
import { useUserProfile } from "@/context/profile_context";

const themeColors = {
  primary: "#9976A7",
  secondary: "#fff",
  highlight: "red",
  periodBackground: "rgba(225, 105, 157, 0.2)", // Light pink for period days
};

// Move cache outside component scope to prevent recreation on every render
const monthlyDataCache = new Map<string, any>();
const cacheStats = { hits: 0, misses: 0 };

interface PreviewCalendarPickerProps {
  selectedDate?: string; 
  periodStartDate?: string;
  startDate?: string; // For backward compatibility
  endDate?: string; 
  periodLength?: number;
  cycleLength?: number; // Add cycle length parameter
  dailyRecords?: DailyCycleData[]; // Add daily records to check actual saved data
  // NEW: Accept the main calendar's period data to ensure perfect synchronization
  mainCalendarPeriodData?: {
    historical: string[];
    predictive: string[];
  };
  onPeriodDataUpdate?: (periodInfo: {
    isActive: boolean;
    dayNumber: number;
    daysUntilNext: number;
  }) => void; // Callback to update parent with period information
}

const PreviewCalendar: React.FC<PreviewCalendarPickerProps> = ({ 
  selectedDate, 
  periodStartDate,
  startDate,
  endDate,
  periodLength = 5, // Default period length
  cycleLength = 28, // Default cycle length
  dailyRecords = [], // Default to empty array
  mainCalendarPeriodData, // NEW: Main calendar's period data for synchronization
  onPeriodDataUpdate // Callback to update parent with period information
}) => {
  
  // Access global user profile context for predictions setting and period data
  const { userProfile, getMonthlyDataFromCache, isHistoricalMonth } = useUserProfile();
  const isPredictionsEnabled = userProfile.isPredictionsEnabled ?? true;
  
  // Create a truly stable reference by memoizing the result of the cache function
  const stableGetMonthlyDataFromCache = useMemo(() => {
    // Return a function that maintains its own cache to prevent excessive calls
    const localCache = new Map<string, any>();
    return (year: number, month: number) => {
      const key = `${year}-${month}`;
      if (!localCache.has(key)) {
        const data = getMonthlyDataFromCache(year, month);
        localCache.set(key, data);
      }
      return localCache.get(key);
    };
  }, [getMonthlyDataFromCache]);
  
  // State for triggering recalculations without page reload
  const [recalculationTrigger, setRecalculationTrigger] = useState(0);
  
  // Create current date in local timezone to avoid UTC conversion issues
  const now = new Date();
  // Format as YYYY-MM-DD string to match other date formats in the app
  const currentDateString = now.getFullYear() + '-' + 
    String(now.getMonth() + 1).padStart(2, '0') + '-' + 
    String(now.getDate()).padStart(2, '0');
  const currentDate = new Date(currentDateString + 'T00:00:00');

  // Throttled console logging to prevent spam - more aggressive throttling
  const logThrottled = useMemo(() => {
    let lastLogTime = 0;
    return (message: string) => {
      const now = Date.now();
      // Only log once every 5 seconds to drastically reduce console spam
      if (now - lastLogTime > 5000) {
        console.log(message);
        lastLogTime = now;
      }
    };
  }, []);

  // Force recalculation function (can be called manually for debugging)
  const forceRecalculation = useCallback(() => {
    console.log('🔄 [PreviewCalendar] FORCE RECALCULATION triggered manually');
    setRecalculationTrigger(prev => prev + 1);
  }, []);

  // Expose forceRecalculation for React Native debugging via DevMenu
  useEffect(() => {
    if (__DEV__) {
      // In React Native, we can expose debugging functions via global
      (global as any).forcePreviewCalendarRecalc = forceRecalculation;
      console.log('🔧 [PreviewCalendar] Debug function exposed: global.forcePreviewCalendarRecalc()');
    }
  }, [forceRecalculation]);

  // Safely parse the selected date
  let selectedDateObj = null;
  try {
    selectedDateObj = selectedDate ? new Date(selectedDate) : null;
    if (selectedDateObj && isNaN(selectedDateObj.getTime())) {
      console.warn("Invalid selectedDate format:", selectedDate);
      selectedDateObj = null;  
    }
  } catch (e) {
    console.error("Error parsing selectedDate:", e);
    selectedDateObj = null;
  }
  // Remove the selectedDate adjustment - use actual date without shifting
  // This was causing inconsistencies with the main calendar
  
  // Use either periodStartDate or startDate (for backward compatibility)
  const effectiveStartDate = periodStartDate || startDate;
  let periodStartDateObj = null;
  
  try {
    periodStartDateObj = effectiveStartDate ? new Date(effectiveStartDate) : null;
    if (periodStartDateObj && isNaN(periodStartDateObj.getTime())) {
      console.warn("Invalid periodStartDate format:", effectiveStartDate);
      periodStartDateObj = null;
    }
  } catch (e) {
    console.error("Error parsing periodStartDate:", e);
    periodStartDateObj = null;
  }
  
  // No date adjustment needed - use the actual period start date as provided
  
  // Safely parse end date
  let endDateObj = null;
  try {
    endDateObj = endDate ? new Date(endDate) : null;
    if (endDateObj && isNaN(endDateObj.getTime())) {
      console.warn("Invalid endDate format:", endDate);
      endDateObj = null;
    }
  } catch (e) {
    console.error("Error parsing endDate:", e);
    endDateObj = null;
  }
  
  // No date adjustment needed - use the actual end date as provided

  // Memoize visible weeks to prevent recalculation on every render
  const visibleWeeks = useMemo(() => {
    // Generate weeks from today onward
    const weeks = [];
    let startOfWeek = new Date(currentDate);
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());

    // Always generate at least 2 weeks regardless of selected date
    let weekCounter = 0;
    const MAX_WEEKS = 8;

    // Force at least 2 weeks of calendar data
    while (weekCounter < 1 || (selectedDateObj && 
          startOfWeek.getTime() <= selectedDateObj.getTime() && 
          weekCounter < MAX_WEEKS)) {
      const weekDays = Array.from({ length: 7 }, (_, index) => {
        const day = new Date(startOfWeek);
        day.setDate(startOfWeek.getDate() + index);
        return {
          date: day.toISOString().split("T")[0],
          dayName: day.toLocaleDateString("en-US", { weekday: "short" }),
          dayNumber: day.getDate(),
        };
      });

      weeks.push(weekDays);
      startOfWeek.setDate(startOfWeek.getDate() + 7);
      weekCounter++;
    }

    // Find the index of the week that contains the selected date
    const highlightIndex = selectedDate
      ? weeks.findIndex((week) => week.some((day) => day.date === selectedDate))
      : -1;

    // Only show rows from today up to the highlighted date
    // If no highlight, show at least 2 weeks
    return highlightIndex !== -1 
      ? weeks.slice(0, highlightIndex + 1) 
      : weeks.slice(0, Math.min(2, weeks.length));
  }, [selectedDate, selectedDateObj, currentDate, currentDateString]);

  // Helper function to format date to YYYY-MM-DD using local components (consistent with CycleCalendarView)
  const formatDateToLocalYMD = useCallback((date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  // Function to consolidate overlapping/consecutive period days into continuous periods
  const consolidatePeriodDays = useCallback((periodDays: Array<{date: string, originalDate: Date}>) => {
    if (periodDays.length === 0) return [];
    
    // Sort by date
    const sortedDays = [...periodDays].sort((a, b) => a.originalDate.getTime() - b.originalDate.getTime());
    
    const consolidatedPeriods: Array<{
      startDate: string;
      endDate: string;
      days: Array<{date: string, originalDate: Date, dayNumber: number}>;
      length: number;
    }> = [];
    
    let currentPeriod = {
      startDate: sortedDays[0].date,
      endDate: sortedDays[0].date,
      days: [{...sortedDays[0], dayNumber: 1}],
      length: 1
    };
    
    for (let i = 1; i < sortedDays.length; i++) {
      const currentDay = sortedDays[i];
      const lastDay = sortedDays[i - 1];
      
      // Calculate days difference
      const daysDiff = Math.floor(
        (currentDay.originalDate.getTime() - lastDay.originalDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      
      // If consecutive or overlapping (gap <= 1 day), add to current period
      if (daysDiff <= 1) {
        currentPeriod.endDate = currentDay.date;
        currentPeriod.days.push({...currentDay, dayNumber: currentPeriod.days.length + 1});
        currentPeriod.length = currentPeriod.days.length;
      } else {
        // Start new period
        consolidatedPeriods.push(currentPeriod);
        currentPeriod = {
          startDate: currentDay.date,
          endDate: currentDay.date,
          days: [{...currentDay, dayNumber: 1}],
          length: 1
        };
      }
    }
    
    // Add the last period
    consolidatedPeriods.push(currentPeriod);
    
    logThrottled(`🔗 [PreviewCalendar] Consolidated ${periodDays.length} period days into ${consolidatedPeriods.length} periods`);
    return consolidatedPeriods;
  }, [logThrottled]);

  // Memoize visible weeks date strings to create stable dependency
  const visibleWeeksDateStrings = useMemo(() => {
    return visibleWeeks.flatMap(week => week.map(day => day.date)).join(',');
  }, [visibleWeeks]);

  // Create a persistent cache for monthly data across renders to prevent excessive API calls
  // Cache is now moved outside component scope to prevent recreation
  
  // Helper function to get cached monthly data with optimized caching - completely stable with early return
  const getCachedMonthlyData = useMemo(() => {
    // Create a function that uses the stable cache reference
    return (year: number, month: number) => {
      const key = `${year}-${month}`;
      
      // Early return if we already have data cached
      if (monthlyDataCache.has(key)) {
        cacheStats.hits++;
        // Only log occasionally to prevent spam
        if (cacheStats.hits % 100 === 0) {
          console.log(`✅ [PreviewCalendar] Using cached monthly data for ${year}-${month} (cache hit #${cacheStats.hits})`);
        }
        return monthlyDataCache.get(key);
      }
      
      // Only fetch if not cached
      cacheStats.misses++;
      console.log(`🔍 [PreviewCalendar] Getting monthly data for ${year}-${month} (cache miss #${cacheStats.misses})`);
      const data = stableGetMonthlyDataFromCache(year, month);
      monthlyDataCache.set(key, data);
      return data;
    };
  }, [stableGetMonthlyDataFromCache]); // Use stable reference

  // Force cache invalidation function for debugging
  const invalidateCache = useCallback(() => {
    console.log(`🗑️ [PreviewCalendar] Clearing cache - had ${monthlyDataCache.size} entries, ${cacheStats.hits} hits, ${cacheStats.misses} misses`);
    monthlyDataCache.clear();
    cacheStats.hits = 0;
    cacheStats.misses = 0;
    setRecalculationTrigger(prev => prev + 1);
  }, []);

  // Expose cache invalidation for React Native debugging
  useEffect(() => {
    if (__DEV__) {
      (global as any).invalidatePreviewCalendarCache = invalidateCache;
      console.log('🔧 [PreviewCalendar] Debug function exposed: global.invalidatePreviewCalendarCache()');
    }
  }, [invalidateCache]);

  // Memoize current month's historical cycle data to enhance prioritization (with reduced calls and consolidation)
  const currentMonthHistoricalData = useMemo(() => {
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;
    
    const cachedData = getCachedMonthlyData(currentYear, currentMonth);
    
    if (cachedData && cachedData.dailyRecords) {
      const periodDays = cachedData.dailyRecords
        .filter((record: any) => record.isPeriodDay)
        .map((record: any) => ({
          date: formatDateToLocalYMD(new Date(record.date)),
          originalDate: new Date(record.date)
        }));
      
      // Consolidate overlapping/consecutive period days
      const consolidatedPeriods = consolidatePeriodDays(periodDays);
      
      logThrottled(`📅 [PreviewCalendar] Found ${periodDays.length} raw period days consolidated into ${consolidatedPeriods.length} periods for current month`);
      
      // Return flattened list of consolidated period days for compatibility
      return consolidatedPeriods.flatMap(period => period.days);
    }
    
    return [];
  }, [currentDateString, formatDateToLocalYMD, getCachedMonthlyData, consolidatePeriodDays, logThrottled, recalculationTrigger]);

  // Helper function to determine if current month has sufficient historical data for cycle calculation (optimized)
  const hasCurrentMonthCycleData = useMemo(() => {
    if (currentMonthHistoricalData.length === 0) return false;
    
    // Check if we have a complete period cycle in current month historical data
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;
    
    // Also check previous month to establish cycle pattern (use cached call)
    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
    
    const prevMonthData = getCachedMonthlyData(prevYear, prevMonth);
    
    let hasPreviousCycleInfo = false;
    if (prevMonthData && prevMonthData.dailyRecords) {
      const prevPeriodDays = prevMonthData.dailyRecords.filter((record: any) => record.isPeriodDay);
      hasPreviousCycleInfo = prevPeriodDays.length > 0;
    }
    
    // Consider historical data sufficient if:
    // 1. Current month has period data AND we have previous month data for cycle context
    // 2. OR current month has at least 3 period days (likely a complete period)
    return (currentMonthHistoricalData.length > 0 && hasPreviousCycleInfo) || 
           currentMonthHistoricalData.length >= 3;
  }, [currentMonthHistoricalData, currentDateString, getCachedMonthlyData, recalculationTrigger]);

  // Use main calendar period data if provided, otherwise fallback to independent calculation
  const periodData = useMemo(() => {
    // 🎯 PRIORITY 1: Use main calendar data if available for perfect synchronization
    if (mainCalendarPeriodData) {
      console.log('✅ [PreviewCalendar] Using main calendar period data for perfect synchronization');
      return {
        historical: mainCalendarPeriodData.historical || [],
        predictive: mainCalendarPeriodData.predictive || []
      };
    }

    // 🔄 FALLBACK: Independent calculation when main calendar data is not provided
    logThrottled('⚠️ [PreviewCalendar] Falling back to independent period calculation - may cause sync issues');
    
    const result = {
      historical: [] as string[],
      predictive: [] as string[]
    };

    // Pre-compute all unique months we need to check to batch cache calls
    const monthsToCheck = new Set<string>();
    for (const week of visibleWeeks) {
      for (const day of week) {
        const date = new Date(day.date);
        const monthKey = `${date.getFullYear()}-${date.getMonth() + 1}`;
        monthsToCheck.add(monthKey);
      }
    }

    // Batch fetch all monthly data at once
    const monthlyDataBatch = new Map<string, any>();
    for (const monthKey of monthsToCheck) {
      const [year, month] = monthKey.split('-').map(Number);
      monthlyDataBatch.set(monthKey, getCachedMonthlyData(year, month));
    }

    // First priority: Check each visible week's dates for historical data using batched data
    for (const week of visibleWeeks) {
      for (const day of week) {
        const date = new Date(day.date);
        const monthKey = `${date.getFullYear()}-${date.getMonth() + 1}`;
        const cachedMonthlyData = monthlyDataBatch.get(monthKey);
        
        if (cachedMonthlyData && cachedMonthlyData.dailyRecords) {
          // Check if this date has actual recorded period data
          const actualRecord = cachedMonthlyData.dailyRecords.find((record: any) => {
            const recordDate = new Date(record.date);
            const recordDateStr = formatDateToLocalYMD(recordDate);
            return recordDateStr === day.date;
          });
          
          if (actualRecord && actualRecord.isPeriodDay) {
            result.historical.push(day.date);
          }
        }
      }
    }

    // Second priority: Generate predictions only if enabled and for dates without historical data
    if (isPredictionsEnabled && effectiveStartDate && periodLength) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const periodStart = new Date(effectiveStartDate);
      periodStart.setHours(0, 0, 0, 0);
      
      // For current month, prioritize historical data for cycle calculations
      const currentYear = currentDate.getFullYear();
      const currentMonth = currentDate.getMonth() + 1;
      const isCurrentMonth = (dateToCheck: Date) => {
        return dateToCheck.getFullYear() === currentYear && 
               dateToCheck.getMonth() + 1 === currentMonth;
      };
      
      // Check if we have sufficient current month historical data
      const hasSufficientCurrentMonthData = hasCurrentMonthCycleData;
      
      // Generate predictions for next 3 cycles from today onwards
      for (let cycle = 0; cycle <= 3; cycle++) {
        const cycleStart = new Date(periodStart);
        cycleStart.setDate(periodStart.getDate() + (cycle * cycleLength));
        
        // Skip cycles that are entirely in the past
        if (cycleStart <= today) continue;
        
        for (let day = 0; day < periodLength; day++) {
          const periodDate = new Date(cycleStart);
          periodDate.setDate(cycleStart.getDate() + day);
          
          // For current month dates, prioritize historical data over predictions
          if (isCurrentMonth(periodDate)) {
            const dateStr = formatDateToLocalYMD(periodDate);
            const hasHistoricalData = currentMonthHistoricalData.some(
              (histData: any) => histData.date === dateStr
            );
            
            // Skip prediction if historical data exists for current month
            if (hasHistoricalData) continue;
            
            // If we have sufficient current month historical data, be more conservative with predictions
            if (hasSufficientCurrentMonthData) {
              // Only add predictions for dates very close to today or far future cycles
              const daysDiff = Math.floor((periodDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
              // Skip predictions for current month unless it's within 3 days or for future cycles
              if (daysDiff > 3 && cycle === 0) continue;
            }
          }
          
          // Only include dates that are in the future and in our visible weeks
          if (periodDate > today) {
            const dateStr = formatDateToLocalYMD(periodDate);
            const isInVisibleWeeks = visibleWeeks.some((week: any) => 
              week.some((weekDay: any) => weekDay.date === dateStr)
            );
            
            if (isInVisibleWeeks && !result.historical.includes(dateStr)) {
              result.predictive.push(dateStr);
            }
          }
        }
      }
    }

    logThrottled(`📊 [PreviewCalendar] Period data calculated: ${result.historical.length} historical, ${result.predictive.length} predictive`);
    return result;
  }, [
    mainCalendarPeriodData, // NEW: Main calendar data takes priority
    visibleWeeksDateStrings, 
    isPredictionsEnabled, 
    effectiveStartDate, 
    periodLength, 
    cycleLength,
    formatDateToLocalYMD, 
    currentMonthHistoricalData,
    getCachedMonthlyData,
    hasCurrentMonthCycleData,
    logThrottled,
    recalculationTrigger
  ]);

  // Memoize all period dates to prevent recalculation on every render
  const allPeriodDates = useMemo(() => [
    ...periodData.historical, 
    ...periodData.predictive
  ], [periodData.historical, periodData.predictive]);

  // Memoize function to check if a date is within the period using main calendar data
  const isWithinPeriod = useCallback((dateStr: string) => {
    return allPeriodDates.includes(dateStr);
  }, [allPeriodDates]);

  // Memoize function to get period day number using main calendar data with optimized caching and consolidation
  const getPeriodDayNumber = useMemo(() => {
    // Pre-compute period day numbers for all visible dates to prevent render-time calculations
    const dayNumberMap = new Map<string, number | null>();
    
    // Build the map once during memoization
    for (const dateStr of allPeriodDates) {
      if (periodData.historical.includes(dateStr)) {
        // For historical data, try to get from monthly records using cached data
        const date = new Date(dateStr);
        const viewingYear = date.getFullYear();
        const viewingMonth = date.getMonth() + 1;
        const cachedMonthlyData = getCachedMonthlyData(viewingYear, viewingMonth);
        
        if (cachedMonthlyData && cachedMonthlyData.dailyRecords) {
          const actualRecord = cachedMonthlyData.dailyRecords.find((record: any) => {
            const recordDate = new Date(record.date);
            const recordDateStr = formatDateToLocalYMD(recordDate);
            return recordDateStr === dateStr;
          });
          
          if (actualRecord && actualRecord.isPeriodDay) {
            // Get all period records for consolidation
            const allPeriodRecords = cachedMonthlyData.dailyRecords
              .filter((record: any) => record.isPeriodDay)
              .map((record: any) => ({
                date: formatDateToLocalYMD(new Date(record.date)),
                originalDate: new Date(record.date)
              }));
            
            // Consolidate overlapping/consecutive periods
            const consolidatedPeriods = consolidatePeriodDays(allPeriodRecords);
            
            // Find which consolidated period this date belongs to
            for (const period of consolidatedPeriods) {
              const dayInPeriod = period.days.find(day => day.date === dateStr);
              if (dayInPeriod) {
                dayNumberMap.set(dateStr, dayInPeriod.dayNumber);
                break;
              }
            }
          }
        }
      } else if (periodData.predictive.includes(dateStr) && effectiveStartDate && periodLength) {
        // For predictive data, calculate based on cycle position
        const date = new Date(dateStr);
        date.setHours(0, 0, 0, 0);
        const periodStartDateObj = new Date(effectiveStartDate);
        periodStartDateObj.setHours(0, 0, 0, 0);
        
        // Find which cycle this date belongs to
        const totalDays = Math.floor((date.getTime() - periodStartDateObj.getTime()) / (1000 * 60 * 60 * 24));
        const cycleNumber = Math.floor(totalDays / cycleLength);
        
        // Calculate the start of this specific cycle
        const thisCycleStart = new Date(periodStartDateObj);
        thisCycleStart.setDate(periodStartDateObj.getDate() + (cycleNumber * cycleLength));
        thisCycleStart.setHours(0, 0, 0, 0);
        
        // Calculate days since this cycle's start (0-indexed)
        const daysSinceThisCycleStart = Math.floor((date.getTime() - thisCycleStart.getTime()) / (1000 * 60 * 60 * 24));
        
        // If within period days, return which day of period (1-indexed)
        if (daysSinceThisCycleStart >= 0 && daysSinceThisCycleStart < periodLength) {
          dayNumberMap.set(dateStr, daysSinceThisCycleStart + 1);
        } else {
          // Alternative calculation: Simple approach based on position within all predicted period dates
          // Get all period dates for this cycle, sorted chronologically
          const thisCyclePeriodDates = periodData.predictive
            .map(d => new Date(d))
            .filter(d => {
              const daysFromStart = Math.floor((d.getTime() - periodStartDateObj.getTime()) / (1000 * 60 * 60 * 24));
              const dCycleNumber = Math.floor(daysFromStart / cycleLength);
              return dCycleNumber === cycleNumber;
            })
            .sort((a, b) => a.getTime() - b.getTime());
          
          // Find the position of current date in this cycle's period dates
          const currentDateIndex = thisCyclePeriodDates.findIndex(d => 
            formatDateToLocalYMD(d) === dateStr
          );
          
          if (currentDateIndex !== -1) {
            dayNumberMap.set(dateStr, currentDateIndex + 1);
          }
        }
      }
      
      // If no number was set, set null
      if (!dayNumberMap.has(dateStr)) {
        dayNumberMap.set(dateStr, null);
      }
    }
    
    // Return a function that looks up from the pre-computed map
    return (dateStr: string) => {
      return dayNumberMap.get(dateStr) || null;
    };
  }, [allPeriodDates, periodData.historical, periodData.predictive, effectiveStartDate, periodLength, cycleLength, formatDateToLocalYMD, getCachedMonthlyData, consolidatePeriodDays]);

  // Enhanced current period status calculation with current month historical data prioritization
  const currentPeriodStatus = useMemo(() => {
    const today = formatDateToLocalYMD(new Date());
    const todayIsPeriodDay = allPeriodDates.includes(today);
    
    if (todayIsPeriodDay) {
      // Today is a period day, get the period day number
      const periodDayNumber = getPeriodDayNumber(today);
      return {
        isActive: true,
        dayNumber: periodDayNumber || 1,
        daysUntilNext: 0
      };
    } else {
      // Calculate days until next period with enhanced current month logic
      let daysUntilNext = 0;
      const today_date = new Date();
      today_date.setHours(0, 0, 0, 0);
      
      // First, check if we have current month historical data to determine next period
      if (currentMonthHistoricalData.length > 0) {
        // Find the next period start based on historical cycle patterns
        const currentYear = currentDate.getFullYear();
        const currentMonth = currentDate.getMonth() + 1;
        
        // Pre-fetch the months we need to avoid multiple cache calls during calculation
        const monthsToCheck = [];
        for (let monthOffset = 0; monthOffset <= 3; monthOffset++) {
          const checkDate = new Date(currentYear, currentMonth - 1 - monthOffset, 1);
          monthsToCheck.push({
            year: checkDate.getFullYear(),
            month: checkDate.getMonth() + 1,
            data: getCachedMonthlyData(checkDate.getFullYear(), checkDate.getMonth() + 1)
          });
        }
        
        // Look for the most recent historical cycle to predict next cycle
        const historicalPeriodStarts = [];
        for (const monthInfo of monthsToCheck) {
          if (monthInfo.data && monthInfo.data.dailyRecords) {
            const periodDays = monthInfo.data.dailyRecords
              .filter((record: any) => record.isPeriodDay)
              .map((record: any) => new Date(record.date))
              .sort((a: Date, b: Date) => a.getTime() - b.getTime());
            
            if (periodDays.length > 0) {
              historicalPeriodStarts.push(periodDays[0]);
            }
          }
        }
        
        if (historicalPeriodStarts.length >= 2) {
          // Calculate average cycle length from historical data
          historicalPeriodStarts.sort((a: Date, b: Date) => a.getTime() - b.getTime());
          const cycleDiffs = [];
          for (let i = 1; i < historicalPeriodStarts.length; i++) {
            const diffDays = Math.round(
              (historicalPeriodStarts[i].getTime() - historicalPeriodStarts[i-1].getTime()) / (1000 * 60 * 60 * 24)
            );
            cycleDiffs.push(diffDays);
          }
          
          const avgCycleLength = Math.round(
            cycleDiffs.reduce((sum, diff) => sum + diff, 0) / cycleDiffs.length
          );
          
          // Predict next period start using historical pattern
          const lastPeriodStart = historicalPeriodStarts[historicalPeriodStarts.length - 1];
          const nextPeriodStart = new Date(lastPeriodStart);
          nextPeriodStart.setDate(lastPeriodStart.getDate() + avgCycleLength);
          
          if (nextPeriodStart > today_date) {
            daysUntilNext = Math.ceil((nextPeriodStart.getTime() - today_date.getTime()) / (1000 * 60 * 60 * 24));
          }
        }
      }
      
      // Fallback: Use prediction data if no historical cycle pattern found
      if (daysUntilNext === 0) {
        const futurePeriodDates = periodData.predictive
          .map(dateStr => new Date(dateStr))
          .filter(date => date > today_date)
          .sort((a, b) => a.getTime() - b.getTime());
        
        if (futurePeriodDates.length > 0) {
          const nextPeriodDate = futurePeriodDates[0];
          daysUntilNext = Math.ceil((nextPeriodDate.getTime() - today_date.getTime()) / (1000 * 60 * 60 * 24));
        } else if (effectiveStartDate && cycleLength) {
          // Final fallback: calculate using cycle math similar to the main context
          const startDate = new Date(effectiveStartDate);
          startDate.setHours(0, 0, 0, 0);
          
          // Find the current cycle that contains today's date
          let currentCycleStart = new Date(startDate);
          
          // If today is before the start date, use the start date
          if (today_date < startDate) {
            daysUntilNext = Math.ceil((startDate.getTime() - today_date.getTime()) / (1000 * 60 * 60 * 24));
          } else {
            // Advance the cycle start date until we find the cycle that contains today
            // or the next cycle if today is past all current cycles
            let safetyCounter = 0;
            while (safetyCounter < 20) { // Safety check to prevent infinite loop
              const nextCycleStart = new Date(currentCycleStart);
              nextCycleStart.setDate(currentCycleStart.getDate() + cycleLength);
              
              // If today is within this cycle (>= start and < next cycle start)
              if (today_date >= currentCycleStart && today_date < nextCycleStart) {
                // Today is within this cycle, so next period starts at nextCycleStart
                daysUntilNext = Math.ceil((nextCycleStart.getTime() - today_date.getTime()) / (1000 * 60 * 60 * 24));
                break;
              }
              
              // Move to the next cycle
              currentCycleStart = nextCycleStart;
              safetyCounter++;
            }
          }
        }
      }
      
      return {
        isActive: false,
        dayNumber: 1,
        daysUntilNext
      };
    }
  }, [
    allPeriodDates, 
    periodData.predictive, 
    getPeriodDayNumber, 
    currentMonthHistoricalData,
    currentDate,
    effectiveStartDate,
    cycleLength,
    getCachedMonthlyData,
    formatDateToLocalYMD,
    recalculationTrigger
  ]);
  
  // Call the callback to update parent with period information using useEffect with stable dependencies
  useEffect(() => {
    if (onPeriodDataUpdate) {
      onPeriodDataUpdate(currentPeriodStatus);
    }
  }, [currentPeriodStatus, onPeriodDataUpdate]);

  // Enable performance monitoring in development
  useEffect(() => {
    if (__DEV__ && cacheStats && monthlyDataCache) {
      const hitRate = cacheStats.hits + cacheStats.misses > 0 
        ? (cacheStats.hits / (cacheStats.hits + cacheStats.misses) * 100).toFixed(1)
        : '0.0';
      
      if ((cacheStats.hits + cacheStats.misses) % 10 === 0 && (cacheStats.hits + cacheStats.misses) > 0) {
        console.log(`📈 [PreviewCalendar] Cache Performance: ${hitRate}% hit rate (${cacheStats.hits} hits, ${cacheStats.misses} misses)`);
      }
    }
  }, [cacheStats.hits, cacheStats.misses]);

  // Consolidated useEffect for intelligent recalculation
  useEffect(() => {
    // Only trigger recalculation if meaningful data has actually changed
    const shouldRecalculate = 
      userProfile.isPredictionsEnabled !== undefined ||
      effectiveStartDate ||
      periodLength > 0 ||
      cycleLength > 0;
    
    if (shouldRecalculate) {
      logThrottled('🔄 [PreviewCalendar] Triggering recalculation due to profile/parameter changes');
      setRecalculationTrigger(prev => prev + 1);
    }
  }, [
    userProfile.isPredictionsEnabled, 
    userProfile.cycleLength, 
    userProfile.periodLength,
    effectiveStartDate,
    periodLength,
    cycleLength
  ]);

  // Daily recalculation at midnight (simplified)
  useEffect(() => {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const msUntilMidnight = tomorrow.getTime() - now.getTime();

    const timeoutId = setTimeout(() => {
      logThrottled('🌅 [PreviewCalendar] Daily recalculation at midnight');
      setRecalculationTrigger(prev => prev + 1);
    }, msUntilMidnight);

    return () => clearTimeout(timeoutId);
  }, [currentDateString]); // Use stable currentDateString instead of currentDate.getDate()

  // Make sure we have weeks to display
  if (visibleWeeks.length === 0) {
    console.warn("No weeks to display");
    return (
      <View style={{ padding: 10, alignItems: 'center' }}>
        <Text style={{ color: "#fff" }}>Calendar data loading...</Text>
      </View>
    );
  }

  return (
    <View style={{ paddingVertical: 10, borderRadius: 10 }}>
      {visibleWeeks.map((week, rowIndex) => (
        <FlatList
          key={rowIndex}
          data={week}
          horizontal
          keyExtractor={(item) => item.date}
          renderItem={({ item }) => {
            // Use actual dates for data operations (no shifting for data integrity)
            const isToday = item.date === currentDate.toISOString().split("T")[0];
            const isPeriodDay = isWithinPeriod(item.date); // Use actual date for data
            const periodDayNumber = getPeriodDayNumber(item.date); // Use actual date for data
            
            // Apply +1 day shift ONLY for visual display to align with main calendar
            const displayDate = new Date(item.date);
            displayDate.setDate(displayDate.getDate() + 1);
            const displayDayNumber = displayDate.getDate();


            return (
              <TouchableOpacity
                style={{
                  padding: 10,
                  marginHorizontal: 5,
                  alignItems: "center",
                  borderRadius: 10,
                  backgroundColor: isPeriodDay 
                    ? themeColors.periodBackground 
                    : isToday 
                      ? themeColors.secondary 
                      : "transparent",
                }}
              >
                {isPeriodDay && (
                  <View className="w-5 h-0 flex flex-row justify-end">
                    <View
                      style={{
                        width: 5,
                        height: 5,
                        backgroundColor: themeColors.highlight,
                        borderRadius: 5,
                        marginTop: -5,
                        marginRight: -5,
                      }}
                    />
                  </View>
                )}
                <Text 
                  style={{ 
                    color: isToday ? "red" : "#fff",  
                    fontSize: 16, 
                    marginBottom: 10 
                  }}
                >
                  {item.dayName[0]}
                </Text>
                <Text 
                  style={{ 
                    color: isToday ? "red" : "#fff", 
                    fontSize: 18, 
                    fontWeight: isToday ? "bold" : "normal" 
                  }}
                >
                  {displayDayNumber}
                </Text>
                {periodDayNumber !== null && (
                  <Text 
                    style={{ 
                      color: isToday ? "red" : "#fff", 
                      fontSize: 12,
                      marginTop: 5
                    }}
                  >
                    {`Day ${periodDayNumber}`}
                  </Text>
                )}
              </TouchableOpacity>
            );
          }}
        />
      ))}
    </View>
  );
};

// Performance monitoring effect - log cache statistics periodically
const usePerformanceMonitoring = (cacheStats: { hits: number; misses: number }, monthlyDataCache: Map<string, any>) => {
  useEffect(() => {
    const interval = setInterval(() => {
      const totalCalls = cacheStats.hits + cacheStats.misses;
      const hitRate = totalCalls > 0 ? ((cacheStats.hits / totalCalls) * 100).toFixed(1) : '0';
      console.log(`📊 [PreviewCalendar] Cache Performance - Hit Rate: ${hitRate}% (${cacheStats.hits}/${totalCalls}), Cache Size: ${monthlyDataCache.size} entries`);
    }, 30000); // Log every 30 seconds

    return () => clearInterval(interval);
  }, [cacheStats, monthlyDataCache]);
};

export default PreviewCalendar;