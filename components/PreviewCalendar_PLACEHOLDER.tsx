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
    while (weekCounter < 2) {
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

    return weeks;
  }, [currentDate, currentDateString]);

  // [REMOVED] Complex period data calculation - Using placeholder
  const periodData = useMemo(() => {
    // Return minimal placeholder data to prevent UI breaks
    return {
      historical: [] as string[], // No historical period data
      predictive: [] as string[]  // No predictive period data
    };
  }, []); // No dependencies - static placeholder data

  // [REMOVED] Complex period status calculation - Using placeholder
  const currentPeriodStatus = useMemo(() => {
    return {
      isActive: false,     // No active period
      dayNumber: 1,        // Default day number
      daysUntilNext: 7     // Default days until next
    };
  }, []);
  
  // Call the callback to update parent with period information
  useEffect(() => {
    if (onPeriodDataUpdate) {
      onPeriodDataUpdate(currentPeriodStatus);
    }
  }, [currentPeriodStatus, onPeriodDataUpdate]);

  // [REMOVED] All calculation functions - Using placeholders
  const isWithinPeriod = useCallback((dateStr: string) => {
    return false; // No period days calculated
  }, []);

  const getPeriodDayNumber = useCallback((dateStr: string) => {
    return null; // No period day numbers calculated
  }, []);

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
            const isPeriodDay = isWithinPeriod(item.date); // Always false now
            const periodDayNumber = getPeriodDayNumber(item.date); // Always null now
            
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

export default PreviewCalendar;
