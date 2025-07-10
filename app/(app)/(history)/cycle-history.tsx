import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Dimensions, RefreshControl } from 'react-native';
import { useUserProfile } from '@/context/profile_context';
import type { UserProfile } from '@/context/profile_context';
import { Calendar } from 'react-native-calendars';
import { format, isSameMonth, isSameYear, parseISO, addDays, formatDate } from 'date-fns'; // Added addDays
import { FontAwesome } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import type { MonthlyPeriodRecord } from '@/sevices/monthly-period.service'; // For type clarity
import { groupPeriodDaysIntoCycles } from '@/utils/period-length-calculator';

// Add this helper function near the top of your file
function getPrevMonth(year: number, month: number, offset: number) {
  // month: 1-based (1=Jan)
  let newMonth = month - offset;
  let newYear = year;
  while (newMonth <= 0) {
    newMonth += 12;
    newYear -= 1;
  }
  return { year: newYear, month: newMonth };
}

function getCycleLengthForMonth(
  historyMonths: { year: number; month: number; startDate?: string }[],
  index: number,
  userProfile: UserProfile,
  monthRecord: MonthlyPeriodRecord | undefined,
  mostRecentActualCycleLength: number | null
): number {
  // Get this period's start date
  const periodStart = historyMonths[index]?.startDate
    ? new Date(historyMonths[index].startDate)
    : (monthRecord?.periodStartDate ? new Date(monthRecord.periodStartDate) : null);

  // Find the next cycle's start date (previous in the array, since sorted newest first)
  const nextCycleStartStr = index > 0 ? historyMonths[index - 1]?.startDate : null;
  const nextCycleStart = nextCycleStartStr ? new Date(nextCycleStartStr) : null;

  let cycleLength: number;
  if (periodStart && nextCycleStart) {
    cycleLength = Math.round((nextCycleStart.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24));
  } else if (index === historyMonths.length - 1) {
    // Oldest entry: try to find a forward entry (i.e., an earlier period start)
    const forwardCycleStartStr = historyMonths.length > 1 && historyMonths[index + 1]?.startDate ? historyMonths[index + 1].startDate : null;
    const forwardCycleStart = forwardCycleStartStr ? new Date(forwardCycleStartStr) : null;
    if (periodStart && forwardCycleStart) {
      cycleLength = Math.round((forwardCycleStart.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24));
    } else {
      cycleLength = userProfile.cycleLength;
    }
  } else if (index === 0 && mostRecentActualCycleLength) {
    cycleLength = mostRecentActualCycleLength;
  } else if (monthRecord && typeof monthRecord.cycleLength === "number" && monthRecord.cycleLength > 0) {
    cycleLength = monthRecord.cycleLength;
  } else {
    cycleLength = userProfile.cycleLength;
  }
  return cycleLength;
}

function getNextCycleStartDate(historyMonths: {year: number, month: number, startDate?: string}[], index: number): string | null {
  if (index === 0) return null; // Newest month, no "next" cycle
  const next = historyMonths[index - 1]; // Because months are sorted newest first
  return next?.startDate || null;
}

/**
 * CycleHistoryScreen component displays historical cycle data,
 * including a calendar view of past periods and analytics about cycle patterns.
 * 
 * Features:
 * - Calendar visualization of historical period days
 * - Chronological list of past cycles
 * - Analytics on average cycle length, period length, and more
 * - Detailed historical analysis for a selected month, including phase breakdown.
 */
const CycleHistoryScreen = () => {
  // State
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [markedDates, setMarkedDates] = useState({});
  const [historyMonths, setHistoryMonths] = useState<{year: number, month: number, startDate?: string}[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  
  // Get methods from UserProfile context
  const { 
    monthlyDataCache, 
    getMonthlyDataFromCache, 
    loadMonthlyData, 
    isHistoricalMonth,
    // isDateHistorical, // Not directly used in JSX, but logic is covered
    // getDailyCycleData, // Not directly used in JSX
    formatDateToMonthDay,
    userProfile,
    loadHistoricalCycleAnalysis, // New context function
    historicalCycleAnalysis,    // New context state
    isLoadingHistoricalAnalysis, // New context state
    testContextProp // Added for debugging
  } = useUserProfile();


  useEffect(() => {
    console.log("CycleHistoryScreen: testContextProp from context:", testContextProp);
  }, [testContextProp]);

  // Prepare calendar display parameters
  const screenWidth = Dimensions.get('window').width;
  const calendarWidth = screenWidth - 32; // Account for padding

  // Load additional historical data in background (non-blocking)
  const loadAdditionalHistoricalData = async (currentYear: number, currentMonth: number) => {
    // Load additional months 3-6 in background
    for (let i = 3; i <= 6; i++) {
      let prevYearNum, prevMonthNum;
      try {
        const result = getPrevMonth(currentYear, currentMonth, i);
        prevYearNum = result.year;
        prevMonthNum = result.month;
        await loadMonthlyData(prevYearNum, prevMonthNum);
        console.log(`📦 Background loaded: ${prevYearNum}-${prevMonthNum}`);
        
        // Update UI after each background load
        generateHistoryMonths();
        generateMarkedDates();
      } catch (error) {
        console.log(`❌ Background load failed for ${prevYearNum}-${prevMonthNum}`);
      }
      
      // Small delay to prevent blocking
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  };// On mount, load minimal data first, then load more incrementally
  useEffect(() => {
    const loadHistoricalData = async () => {
      setIsLoading(true);
      try {
        // Load only current month and past 2 months initially for faster loading
        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth() + 1; // 1-based
        
        // Load current month first
        await loadMonthlyData(currentYear, currentMonth);
        console.log(`✅ Loaded current month data for ${currentYear}-${currentMonth}`);
        
        // Load only past 2 months initially to speed up initial load
        for (let i = 1; i <= 2; i++) {
          let prevYearNum, prevMonthNum;
          try {
            const result = getPrevMonth(currentYear, currentMonth, i);
            prevYearNum = result.year;
            prevMonthNum = result.month;
            await loadMonthlyData(prevYearNum, prevMonthNum);
            console.log(`✅ Loaded historical data for ${prevYearNum}-${prevMonthNum}`);
          } catch (error) {
            console.log(`❌ Could not load data for ${prevYearNum}-${prevMonthNum}:`, error);
          }
        }
        
        // Generate initial display with what we have
        generateHistoryMonths();
        generateMarkedDates();
        setIsLoading(false);
        
        // Load additional months in the background (non-blocking)
        setTimeout(() => {
          loadAdditionalHistoricalData(currentYear, currentMonth);
        }, 100);
        
      } catch (error) {
        console.error("Failed to load historical data:", error);
        setIsLoading(false);
      }
    };
    
    loadHistoricalData();
  }, []);
    
  // Update useEffect dependency array to watch more relevant state:
  useEffect(() => {
    // Only generate marks when not loading AND we have a date
    if (!isLoading && selectedDate) {
      console.log("📅 Triggering generateMarkedDates from useEffect");
      generateMarkedDates();
    }
  }, [selectedDate, monthlyDataCache, isLoading]); // Add isLoading to dependencies

    // Generate history months based on cache data
  const generateHistoryMonths = () => {
    // Get unique months from cache
    const months: {year: number, month: number, startDate?: string}[] = [];
    const uniqueMonths = new Set<string>();
    
    // Extract all months from cache that have period data using enhanced period detection
    Array.from(monthlyDataCache.entries()).forEach(([key, data]) => {
      if (data && data.year && data.month && 
          Array.isArray(data.dailyRecords) && 
          data.dailyRecords.some(record => 
            record.isPeriodDay === true || 
            (record as any).actualIsPeriodDay === true || 
            (record as any).storedIsPeriodDay === true ||
            (record as any).period_day === true ||
            (record as any).periodDay === true
          )) {
        
        const monthKey = `${data.year}-${data.month}`;
        if (!uniqueMonths.has(monthKey) && isHistoricalMonth(new Date(data.year, data.month-1, 1))) {
          uniqueMonths.add(monthKey);
          months.push({
            year: data.year, 
            month: data.month,
            startDate: data.periodStartDate
          });
        }
      }
    });
    
    // Sort months chronologically (newest first)
    months.sort((a, b) => {
      if (a.year !== b.year) return b.year - a.year;
      return b.month - a.month;
    });
    
    console.log("🔍 DEBUG: Generated history months:", {
      count: months.length,
      months: months.map(m => `${m.year}-${m.month}`)
    });
    
    // If there are 0 months found, also log the cache for debugging
    if (months.length === 0) {
      console.log("⚠️ No history months found! Cache data:", 
        Array.from(monthlyDataCache.entries()).map(([key, data]) => ({
          key,
          dailyRecordCount: data?.dailyRecords?.length || 0,
          hasPeriodData: data?.dailyRecords?.some(r => r.isPeriodDay) || false
        }))
      );
    }
    
    setHistoryMonths(months);
  };

  // Update the generateMarkedDates function in your cycle-history.tsx file
  const generateMarkedDates = () => {
    if (!selectedDate) return;
    
    const marked: Record<string, any> = {};
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth() + 1; // 1-based
    
    // Get monthly data for selected month
    const monthData = getMonthlyDataFromCache(year, month);
    
    if (monthData) {
      console.log(`✅ Found month data for ${year}-${month}, has ${monthData.dailyRecords?.length || 0} daily records`);
      
      // IMPORTANT CHANGE: Only mark days that are EXPLICITLY marked as period days
      if (monthData.dailyRecords && monthData.dailyRecords.length > 0) {
        monthData.dailyRecords.forEach(record => {
          // Only mark this specific day if its isPeriodDay is true
          if (record.isPeriodDay === true) {
            try {
              const dateStr = record.date.split('T')[0]; // Extract YYYY-MM-DD part
              
              marked[dateStr] = {
                selected: true,
                selectedColor: '#9976A7', // Primary purple
                marked: true,
                dotColor: '#9976A7'
              };
              console.log(`📆 Marked period day: ${dateStr} from individual day status`);
            } catch (e) {
              console.warn("⚠️ Invalid date format in record:", record.date);
            }
          }
        });
      }
    } else {
      console.log(`❌ No month data found for ${year}-${month}`);
    }
    
    // Mark today
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    if (!marked[todayStr]) {
      marked[todayStr] = {
        selected: true,
        selectedColor: '#4B9CD3' // Blue for today
      };
    }
    
    setMarkedDates(marked);
  };

  // Update handleMonthPress function to explicitly call generateMarkedDates after loading
  const handleMonthPress = async (year: number, month: number) => {
    try {
      setIsLoading(true);
      
      // Ensure the data for the month is loaded first
      const monthCacheKey = `${year}-${month}`;
      let currentMonthRecord = getMonthlyDataFromCache(year, month);
      if (!currentMonthRecord) {
        console.log(`CycleHistoryScreen: Cache miss for ${monthCacheKey}, fetching...`);
        await loadMonthlyData(year, month); // Load it
        currentMonthRecord = getMonthlyDataFromCache(year, month); // Try getting from cache again
      } else {
        console.log(`CycleHistoryScreen: Cache hit for ${monthCacheKey}`);
      }

      const newDate = new Date(year, month-1, 1);
      setSelectedDate(newDate);

      if (currentMonthRecord) {
        await loadHistoricalCycleAnalysis(currentMonthRecord);
      }

      // IMPORTANT: Generate marked dates AFTER loading completes and BEFORE setting isLoading(false)
      setTimeout(() => {
        generateMarkedDates(); // Add this explicit call after data loading
      }, 100); // Brief delay to ensure data is fully processed
      
    } catch (error) {
      console.error("Failed to load month data:", error);
    } finally {
      setIsLoading(false);
    }
  };


  // Add this component inside CycleHistoryScreen before the return statement
  // Copy the CircularProgress component from CyclePhasesView
  const CircularProgress: React.FC<{
    progress: number;
    color: string;
    size: number;
    strokeWidth: number;
  }> = ({ progress, color, size, strokeWidth }) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDasharray = circumference;
    const strokeDashoffset = circumference - (progress * circumference);

    return (
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        {/* Background circle */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="transparent"
          opacity={0.2}
        />
        {/* Progress circle */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeDasharray={strokeDasharray}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
    );
  };

  const analyticsData = useMemo(() => {
    let totalCycles = 0;
    let totalPeriodDays = 0;
    let cycleLengths: number[] = [];
    let periodLengths: number[] = [];
    
    console.log("🔢 Calculating analytics from cache entries:", monthlyDataCache.size);
    
    // Process all historical data in cache (limit processing for performance)
    const cacheEntries = Array.from(monthlyDataCache.values()).slice(0, 12); // Limit to 12 months for performance
    
    cacheEntries.forEach(month => {
      if (!month || !month.dailyRecords) return;
      
      if (month.cycleLength && month.cycleLength > 0) {
        cycleLengths.push(month.cycleLength);
      }
      
      if (month.periodLength && month.periodLength > 0) {
        periodLengths.push(month.periodLength);
        totalCycles++;
      }
      
      // Count unique period days (avoid counting duplicates) - optimized
      const uniquePeriodDays = new Set<string>();
      month.dailyRecords.forEach(record => {
        const isPeriodDay = record.isPeriodDay === true || 
                           (record as any).actualIsPeriodDay === true || 
                           (record as any).storedIsPeriodDay === true ||
                           (record as any).period_day === true ||
                           (record as any).periodDay === true;
        
        if (isPeriodDay && record.date) {
          // Simplified date normalization for better performance
          try {
            const dateStr = record.date.split('T')[0]; // Extract YYYY-MM-DD part
            uniquePeriodDays.add(dateStr);
          } catch (e) {
            console.warn("Invalid date in record:", record.date);
          }
        }
      });
      totalPeriodDays += uniquePeriodDays.size;
    });
    
    // Calculate averages
    let averageCycleLength = 0;
    let averagePeriodLength = 0;
    
    if (cycleLengths.length > 0) {
      averageCycleLength = cycleLengths.reduce((sum, length) => sum + length, 0) / cycleLengths.length;
    } else if (userProfile.cycleLength) {
      // Fallback to user profile setting - userProfile.cycleLength is already a number
      averageCycleLength = userProfile.cycleLength;
    }
    
    if (periodLengths.length > 0) {
      averagePeriodLength = periodLengths.reduce((sum, length) => sum + length, 0) / periodLengths.length;
    } else if (userProfile.periodLength) {
      // Fallback to user profile setting - userProfile.periodLength is already a number
      averagePeriodLength = userProfile.periodLength;
    }
    
    const result = {
      totalCycles,
      totalPeriodDays,
      averageCycleLength: Math.round(averageCycleLength),
      averagePeriodLength: Math.round(averagePeriodLength * 10) / 10
    };
    
    console.log("📊 Analytics result:", result);
    return result;
  }, [monthlyDataCache.size, userProfile.cycleLength, userProfile.periodLength]); // Optimized dependencies

  // Render analytics section (Overall Insights)
  const renderAnalytics = () => {
    return (
      <View style={styles.analyticsContainer}>
        <Text style={styles.sectionTitle}>Your Cycle Insights</Text>
        
        <View style={styles.analyticsGrid}>
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{analyticsData.totalCycles || '-'}</Text>
            <Text style={styles.analyticsLabel}>Cycles Tracked</Text>
          </View>
          
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{analyticsData.averageCycleLength || '-'}</Text>
            <Text style={styles.analyticsLabel}>Avg. Cycle Length</Text>
          </View>
          
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{analyticsData.averagePeriodLength || '-'}</Text>
            <Text style={styles.analyticsLabel}>Avg. Period Length</Text>
          </View>
          
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{analyticsData.totalPeriodDays || '-'}</Text>
            <Text style={styles.analyticsLabel}>Total Period Days</Text>
          </View>
        </View>
      </View>
    );
  };

  

  // New: Render historical analysis for the selected month
  const renderSelectedMonthHistoricalAnalysis = () => {
    console.log("CycleHistoryScreen: renderSelectedMonthHistoricalAnalysis - isLoadingHistoricalAnalysis:", isLoadingHistoricalAnalysis);
    console.log("CycleHistoryScreen: renderSelectedMonthHistoricalAnalysis - historicalCycleAnalysis:", JSON.stringify(historicalCycleAnalysis, null, 2));

    if (isLoadingHistoricalAnalysis) {
      return (
        <View style={styles.historicalAnalysisContainer}>
          <ActivityIndicator size="small" color="#9976A7" />
          <Text style={styles.loaderText}>Loading historical insights...</Text>
        </View>
      );
    }

    if (!historicalCycleAnalysis || !historicalCycleAnalysis.selectedRecord) {
      return null; // Or some placeholder if a month was clicked but analysis is not ready/available
    }

    const { selectedRecord, cyclesTrackedUpToSelected, averageCycleLengthUpToSelected, averagePeriodLengthUpToSelected } = historicalCycleAnalysis;
    console.log("CycleHistoryScreen: renderSelectedMonthHistoricalAnalysis - selectedRecord for phases:", JSON.stringify(selectedRecord, null, 2));
    
    // Find the index of the selected month in historyMonths
    const selectedIndex = historyMonths.findIndex(
      m => m.year === selectedRecord.year && m.month === selectedRecord.month
    );

    // Get this period's start date
    const thisStart = selectedRecord.periodStartDate ? new Date(selectedRecord.periodStartDate) : null;

    // Find the next cycle's start date (previous in the array, since sorted newest first)
    const nextStartStr = selectedIndex > 0 ? historyMonths[selectedIndex - 1]?.startDate : null;
    const nextStart = nextStartStr ? new Date(nextStartStr) : null;

    // Calculate the correct cycle length for this month
    let actualCycleLength: string = '-';
    const monthRecord = getMonthlyDataFromCache(selectedRecord.year, selectedRecord.month);
    if (thisStart && nextStart) {
      // Use counted days between this and next period start (always, if possible)
      actualCycleLength = Math.round((nextStart.getTime() - thisStart.getTime()) / (1000 * 60 * 60 * 24)).toString();
    } else if (selectedIndex === historyMonths.length - 1) {
      // Oldest entry: try to find a forward entry (i.e., an earlier period start)
      const forwardCycleStartStr = historyMonths.length > 1 && historyMonths[selectedIndex + 1]?.startDate ? historyMonths[selectedIndex + 1].startDate : null;
      const forwardCycleStart = forwardCycleStartStr ? new Date(forwardCycleStartStr) : null;
      if (thisStart && forwardCycleStart) {
        actualCycleLength = Math.round((forwardCycleStart.getTime() - thisStart.getTime()) / (1000 * 60 * 60 * 24)).toString();
      } else {
        actualCycleLength = userProfile.cycleLength ? userProfile.cycleLength.toString() : '-';
      }
    } else if (selectedIndex === 0 && mostRecentActualCycleLength) {
      // Most recent entry: use the most recent actual cycle length (fallback)
      actualCycleLength = mostRecentActualCycleLength.toString();
    } else if (monthRecord && typeof monthRecord.cycleLength === "number" && monthRecord.cycleLength > 0) {
      actualCycleLength = monthRecord.cycleLength.toString();
    } else {
      actualCycleLength = userProfile.cycleLength ? userProfile.cycleLength.toString() : '-';
    }


    // Then replace your phasesDisplay calculation with:
    // Inside renderSelectedMonthHistoricalAnalysis function where phasesDisplay is defined:

    // Define phase colors (add Most Fertile)
    const PHASE_COLORS = {
      Menstrual: '#E091E0',
      Follicular: '#9976A7',
      Ovulatory: 'blue',
      MostFertile: '#70C1B3',
      Luteal: '#F9C74F',
    };

    let phasesDisplay: React.JSX.Element | null = null;
    if (selectedRecord.periodStartDate && selectedRecord.periodLength && selectedRecord.cycleLength) {
      try {
        const startDate = parseISO(selectedRecord.periodStartDate); // YYYY-MM-DD
        const periodLength = selectedRecord.periodLength;
        const cycleLength = actualCycleLength !== '-' ? Number(actualCycleLength) : userProfile.cycleLength;

        const periodStart = startDate;
        const periodEnd = new Date(periodStart.getTime() + (periodLength - 1) * 24 * 60 * 60 * 1000);
        const nextPeriodStart = new Date(periodStart.getTime() + cycleLength * 24 * 60 * 60 * 1000);

        // Ovulation day: cycleLength - 14 (counting from periodStart, day 1)
        const ovulationDayIndex = cycleLength - 14;
        const ovulationDate = new Date(periodStart.getTime() + (ovulationDayIndex) * 24 * 60 * 60 * 1000);

        // Follicular phase: periodStart to ovulationDate (inclusive)
        const follicularStart = periodStart;
        const follicularEnd = new Date(periodStart.getTime() + (ovulationDayIndex - 1) * 24 * 60 * 60 * 1000);;

        // Fertile window: ovulationDate - 5 days to ovulationDate (inclusive)
        const mostFertileStart = new Date(ovulationDate.getTime() - 5 * 24 * 60 * 60 * 1000);
        const mostFertileEnd = ovulationDate;

        // Luteal phase: ovulationDate + 1 day to day before next period
        const lutealStart = new Date(ovulationDate.getTime() + 1 * 24 * 60 * 60 * 1000);
        const lutealEnd = new Date(nextPeriodStart.getTime() - 1 * 24 * 60 * 60 * 1000);

        const phases = [
          {
            name: 'Menstrual',
            color: PHASE_COLORS.Menstrual,
            startDate: periodStart,
            endDate: periodEnd,
            days: Math.round((periodEnd.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24)) + 1,
          },
          {
            name: 'Follicular',
            color: PHASE_COLORS.Follicular,
            startDate: follicularStart,
            endDate: follicularEnd,
            days: Math.round((follicularEnd.getTime() - follicularStart.getTime()) / (1000 * 60 * 60 * 24)) + 1,
          },
          {
            name: 'Most Fertile',
            color: PHASE_COLORS.MostFertile,
            startDate: mostFertileStart,
            endDate: mostFertileEnd,
            days: Math.round((mostFertileEnd.getTime() - mostFertileStart.getTime()) / (1000 * 60 * 60 * 24)) + 1,
          },
          {
            name: 'Ovulatory',
            color: PHASE_COLORS.Ovulatory,
            startDate: ovulationDate,
            endDate: ovulationDate,
            days: 1,
          },
          {
            name: 'Luteal',
            color: PHASE_COLORS.Luteal,
            startDate: lutealStart,
            endDate: lutealEnd,
            days: Math.round((lutealEnd.getTime() - lutealStart.getTime()) / (1000 * 60 * 60 * 24)) + 1,
          }
        ];

        // All phases are 100% progress in history
        const phaseProgress = 1.0;
        const { width } = Dimensions.get('window');

        phasesDisplay = (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingLeft: 4, paddingRight: 4 }}
          >
            <View style={styles.phasesContainer}>
              {phases.map((phase, index) => (
                <View key={index} style={[
                  styles.phaseItem,
                  { width: 110, minWidth: 100, maxWidth: 130 }
                ]}>
                  <View style={styles.phaseCircleContainer}>
                    <CircularProgress
                      progress={phaseProgress}
                      color={phase.color}
                      size={70}
                      strokeWidth={4}
                    />
                    <View style={styles.phaseTextContainer}>
                      <Text style={styles.phaseDays}>{phase.days}</Text>
                      <Text style={styles.phaseLabel}>days</Text>
                    </View>
                  </View>
                  <Text style={[styles.phaseName, { color: phase.color, fontWeight: 'bold' }]}>
                    {phase.name}
                  </Text>
                  <Text style={styles.phaseDates}>
                    {format(phase.startDate, 'MMM d') === format(phase.endDate, 'MMM d')
                      ? format(phase.startDate, 'MMM d')
                      : `${format(phase.startDate, 'MMM d')} - ${format(phase.endDate, 'MMM d')}`}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        );
      } catch (e) {
        console.error("Error calculating phases for historical record:", e);
        phasesDisplay = <Text style={styles.errorText}>Could not calculate phase data.</Text>;
      }
    } else {
      phasesDisplay = <Text style={styles.infoText}>Detailed phase data not available for this record (missing cycle/period length or start date).</Text>;
    }


    return (
      <View style={styles.historicalAnalysisContainer}>
        <Text style={styles.sectionTitle}>
          Insights for {format(new Date(selectedRecord.year, selectedRecord.month - 1, 1), 'MMMM yyyy')}
        </Text>
        <View style={styles.analyticsGrid}>
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{cyclesTrackedUpToSelected}</Text>
            <Text style={styles.analyticsLabel}>Cycles Tracked</Text>
          </View>
        <View style={styles.analyticsCard}>
          <Text style={styles.analyticsValue}>
            {actualCycleLength}
          </Text>
          <Text style={styles.analyticsLabel}>Cycle Length (this month)</Text>
        </View>
        <View style={styles.analyticsCard}>
          <Text style={styles.analyticsValue}>
            {selectedRecord.periodLength || '-'}
          </Text>
          <Text style={styles.analyticsLabel}>Period Length (this month)</Text>
        </View>
        </View>
        {phasesDisplay}
      </View>
    );
  };

  // Render empty state when no historical data is available
  const renderEmptyState = () => {
    return (
      <View style={styles.emptyState}>
        <FontAwesome name="calendar" size={48} color="#9976A7" />
        <Text style={styles.emptyStateText}>No Historical Data Yet</Text>
        <Text style={styles.emptyStateSubtext}>
          Your cycle history will appear here after you've tracked your period for at least one cycle.
        </Text>
      </View>
    );
  };

  let allPeriodDays: Date[] = [];
  if (monthlyDataCache) {
    allPeriodDays = Object.values(monthlyDataCache)
      .flatMap((month: any) => (month && month.dailyRecords ? month.dailyRecords : []))
      .filter((r: any) => r.isPeriodDay)
      .map((r: any) => new Date(r.date));
  }
  const cycles = groupPeriodDaysIntoCycles(allPeriodDays);
  const lastCycle = cycles.length > 0 ? cycles[cycles.length - 1] : null;
  const prevCycle = cycles.length > 1 ? cycles[cycles.length - 2] : null;
  const periodLength = lastCycle ? lastCycle.length : null;
  const cycleLength = (lastCycle && prevCycle)
    ? Math.round((lastCycle.startDate.getTime() - prevCycle.startDate.getTime()) / (1000 * 60 * 60 * 24))
    : null;
  const lastPeriodStart = lastCycle ? lastCycle.startDate : null;

  const handleManualRefresh = async () => {
    setIsLoading(true);
    try {
      // Reload current and previous months (customize as needed)
      const today = new Date();
      const currentYear = today.getFullYear();
      const currentMonth = today.getMonth() + 1;
      await loadMonthlyData(currentYear, currentMonth);
      for (let i = 1; i <= 2; i++) {
        const prevDate = new Date(currentYear, currentMonth - 1 - i, 1);
        const prevMonthNum = prevDate.getMonth() + 1;
        const prevYearNum = prevDate.getFullYear();
        await loadMonthlyData(prevYearNum, prevMonthNum);
      }
      generateHistoryMonths();
      generateMarkedDates();
    } catch (error) {
      console.error("Manual refresh failed:", error);
    }
    setIsLoading(false);
  };

  // Find the most recent actual cycle length (from the two most recent entries with valid start dates)
  let mostRecentActualCycleLength: number | null = null;
  if (historyMonths.length > 1 && historyMonths[0].startDate && historyMonths[1].startDate) {
    const mostRecentStart = new Date(historyMonths[0].startDate);
    const nextMostRecentStart = new Date(historyMonths[1].startDate);
    mostRecentActualCycleLength = Math.round((mostRecentStart.getTime() - nextMostRecentStart.getTime()) / (1000 * 60 * 60 * 24));
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <FontAwesome name="arrow-left" size={24} color="#333" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        
        {/* Header with refresh icon */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12 }}>
          <Text style={styles.title}>Cycle History</Text>
          <TouchableOpacity onPress={handleManualRefresh} style={{ padding: 8 }} accessibilityLabel="Refresh">
            <FontAwesome name="refresh" size={22} color="#9976A7" />
          </TouchableOpacity>
        </View>
        
        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#9976A7" />
            <Text style={styles.loaderText}>Loading cycle history...</Text>
          </View>
        ) : (
          <ScrollView 
            style={styles.scrollContainer}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isLoading}
                onRefresh={handleManualRefresh}
                colors={["#9976A7"]}
                tintColor="#9976A7"
              />
            }
          >
            {/* Calendar View */}            
            <View style={styles.calendarContainer}>
              <Calendar
                current={format(selectedDate, 'yyyy-MM-dd')}
                markedDates={markedDates}
                onDayPress={(day: any) => {
                  const newDate = new Date(day.year, day.month-1, day.day);
                  setSelectedDate(newDate);
                }}
                style={{
                  width: calendarWidth,
                  borderRadius: 10,
                }}
                theme={{
                  todayTextColor: '#9976A7',
                  selectedDayBackgroundColor: '#9976A7',
                  textDayFontFamily: 'Poppins-Regular',
                  textMonthFontFamily: 'Poppins-Medium',
                  textDayHeaderFontFamily: 'Poppins-Medium',
                  arrowColor: '#9976A7',
                }}
              />
            </View>
            
            
            {/* Analytics Section (Overall) */}
            {renderAnalytics()}

            {/* New: Historical Analysis for Selected Month */}
            {renderSelectedMonthHistoricalAnalysis()}

             
            
            {/* Historical Cycles List */}
            <View style={styles.historyList}>
              <Text style={styles.sectionTitle}>Historical Cycles</Text>
              
              {historyMonths.length > 0 ? (
              historyMonths.map((item, index) => {
                // Get the monthly record for this month
                const monthRecord = getMonthlyDataFromCache(item.year, item.month);

                // Get this period's start date
                const periodStart = item.startDate
                  ? new Date(item.startDate)
                  : (monthRecord?.periodStartDate ? new Date(monthRecord.periodStartDate) : null);

                // Find the next cycle's start date (previous in the array, since sorted newest first)
                const nextCycleStartStr = index > 0 ? historyMonths[index - 1]?.startDate : null;
                const nextCycleStart = nextCycleStartStr ? new Date(nextCycleStartStr) : null;

                // Calculate cycle length as days between this period start and next period start
                let cycleLength = null;
                if (periodStart && nextCycleStart) {
                  // Use counted days between this and next period start (always, if possible)
                  cycleLength = Math.round((nextCycleStart.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24));
                } else if (index === historyMonths.length - 1) {
                  // Oldest entry: try to find a forward entry (i.e., an earlier period start)
                  const forwardCycleStartStr = historyMonths.length > 1 && historyMonths[historyMonths.length - 2]?.startDate ? historyMonths[historyMonths.length - 2].startDate : null;
                  const forwardCycleStartStr2 = historyMonths.length > 2 && historyMonths[historyMonths.length - 2]?.startDate ? historyMonths[historyMonths.length - 2].startDate : null;
                  const forwardCycleStart = forwardCycleStartStr ? new Date(forwardCycleStartStr) : null;
                  console.log("forwardCycleStartStr", forwardCycleStartStr, forwardCycleStart);
                  cycleLength = periodStart && forwardCycleStart && Math.round((forwardCycleStart.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24));
                } else if (index === 0 && mostRecentActualCycleLength) {
                  // Most recent entry: use the most recent actual cycle length (fallback)
                  cycleLength = mostRecentActualCycleLength;
                } else if (monthRecord && typeof monthRecord.cycleLength === "number" && monthRecord.cycleLength > 0) {
                  cycleLength = monthRecord.cycleLength;
                } else {
                  // Only use default if there is no next entry and no other info
                  cycleLength = userProfile.cycleLength;
                }

                // Use actual period length if available
                const periodLength =
                  monthRecord && typeof monthRecord.periodLength === "number" && monthRecord.periodLength > 0
                    ? monthRecord.periodLength
                    : userProfile.periodLength;

                // Predicted ovulation
                let ovulationDateStr = "";
                if (periodStart && cycleLength) {
                  const ovulationDayIndex = cycleLength - 14;
                  const ovulationDate = new Date(periodStart.getTime() + (ovulationDayIndex) * 24 * 60 * 60 * 1000);
                  ovulationDateStr = `Predicted Ovulation: ${format(ovulationDate, 'MMM d')}`;
                }

                return (
                  <TouchableOpacity 
                    key={`${item.year}-${item.month}`} 
                    style={styles.historyItem}
                    onPress={() => handleMonthPress(item.year, item.month)}
                  >
                    <View style={styles.historyItemContent}>
                      <Text style={styles.historyMonth}>
                        {new Date(item.year, item.month-1, 1).toLocaleString('default', { month: 'long' })} {item.year}
                      </Text>
                      
                      {item.startDate && (
                        <Text style={styles.periodDates}>
                          Period started: {formatDateToMonthDay(item.startDate)}
                        </Text>
                      )}

                      <Text style={styles.periodDate}>
                        Cycle Length: {cycleLength || '-'} days
                      </Text>
                      <Text style={styles.periodDate}>
                        Period Length: {periodLength || '-'} days
                      </Text>

                      {/* Predicted Ovulation */}
                      {ovulationDateStr && (
                        <Text style={styles.periodDates}>
                          {ovulationDateStr}
                        </Text>
                      )}
                    </View>
                    <FontAwesome name="chevron-right" size={16} color="#9976A7" />
                  </TouchableOpacity>
                );
              })
            ) : (
              renderEmptyState()
            )}
            </View>
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
  },
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
  },
  scrollContainer: {
    flex: 1,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  backText: {
    marginLeft: 8,
    fontSize: 16,
    fontFamily: 'Poppins-Medium',
    color: '#333',
  },
  title: {
    fontSize: 24,
    fontFamily: 'Poppins-Bold',
    marginBottom: 20, // Adjusted from 20
    color: '#333',
    textAlign: 'center', // Center title
  },
  calendarContainer: {
    alignItems: 'center',
    marginBottom: 20,
    borderRadius: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  analyticsContainer: {
    marginVertical: 16,
    display: 'none'
  },
  analyticsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  analyticsCard: {
    width: '48%',
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    padding: 16,
    marginBottom: 10,
    alignItems: 'center',
  },
  analyticsValue: {
    fontSize: 24, // Increased size
    fontFamily: 'Poppins-SemiBold', // Bolder font
    color: '#9976A7', // Theme color
  },
  analyticsLabel: {
    fontSize: 13, // Slightly smaller
    fontFamily: 'Poppins-Regular',
    color: '#555', // Darker gray
    marginTop: 4,
  },
  // Add these styles to your StyleSheet
phasesContainer: {
  flexDirection: 'row',
  justifyContent: 'center',
  marginTop: 16,
  marginBottom: 8,
},
phaseItem: {
  alignItems: 'center',
  flex: 1,
  minWidth: 10,
},
phaseCircleContainer: {
  width: 70,
  height: 70,
  marginBottom: 10,
  position: 'relative',
  justifyContent: 'center',
  alignItems: 'center',
},
phaseTextContainer: {
  position: 'absolute',
  justifyContent: 'center',
  alignItems: 'center',
  width: 50,
  height: 70,
  paddingBottom: 4,
},
phaseDays: {
  fontSize: 20,
  fontWeight: 'bold',
  color: '#333',
  marginTop: -2,
},
phaseLabel: {
  fontSize: 11,
  color: '#666',
  marginTop: -2,
},
phaseName: {
  fontSize: 13,
  fontWeight: '600',
  color: '#333',
  textAlign: 'center',
  marginBottom: 3,
},
phaseDates: {
  fontSize: 11,
  color: '#666',
  textAlign: 'center',
},
  sectionTitle: {
    fontSize: 18, // Consistent size
    fontFamily: 'Poppins-SemiBold', // Bolder
    color: '#333',
    marginBottom: 12, // Increased margin
    marginTop: 16, // Added top margin
  },
  historyList: {
    marginTop: 10, // Adjusted from 20
  },
  historyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    marginBottom: 12,
    paddingVertical: 16, // Increased padding
    borderBottomWidth: 1,
    borderBottomColor: '#eee', // Lighter border
  },
  historyItemContent: {
    flex: 1,
  },
  historyMonth: {
    fontSize: 16, // Consistent size
    fontFamily: 'Poppins-Medium',
    color: '#333',
  },
  periodDates: {
    fontSize: 13, // Slightly smaller
    fontFamily: 'Poppins-Regular',
    color: '#777', // Lighter gray
    marginTop: 4,
  },
  periodDate: {
    display: 'none'
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
  },
  emptyStateText: {
    fontSize: 18,
    fontFamily: 'Poppins-Medium',
    color: '#333',
    marginTop: 16,
    textAlign: 'center',
  },
  emptyStateSubtext: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20, // Improved readability
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20, // Added padding
  },
  loaderText: {
    marginTop: 10,
    fontSize: 14, // Consistent size
    fontFamily: 'Poppins-Regular',
    color: '#555',
  },
  historicalAnalysisContainer: {
    backgroundColor: '#f9f9f9', // Light background for the section
    borderRadius: 10,
    padding: 16,
    marginVertical: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  errorText: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: 'red',
    marginTop: 8,
  },
  infoText: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: '#666',
    marginTop: 8,
    fontStyle: 'italic',
  }
});

export default CycleHistoryScreen;
