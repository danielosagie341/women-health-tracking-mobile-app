import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Dimensions } from 'react-native';
import { useUserProfile } from '@/context/profile_context';
import { Calendar } from 'react-native-calendars';
import { format, isSameMonth, isSameYear, parseISO, addDays } from 'date-fns'; // Added addDays
import { FontAwesome } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import type { MonthlyPeriodRecord } from '@/sevices/monthly-period.service'; // For type clarity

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
  const [isLoading, setIsLoading] = useState(true);
  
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
      const prevDate = new Date(currentYear, currentMonth - 1 - i, 1);
      const prevMonthNum = prevDate.getMonth() + 1; // 1-based
      const prevYearNum = prevDate.getFullYear();
      
      try {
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
          const prevDate = new Date(currentYear, currentMonth - 1 - i, 1);
          const prevMonthNum = prevDate.getMonth() + 1; // 1-based
          const prevYearNum = prevDate.getFullYear();
          
          try {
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
    
    // Then replace your phasesDisplay calculation with:
    // Inside renderSelectedMonthHistoricalAnalysis function where phasesDisplay is defined:

    // Define phase colors
    const PHASE_COLORS = {
      menstrual: '#E091E0', // Pink
      follicular: '#9976A7', // Purple
      ovulation: '#70C1B3', // Teal
      luteal: '#F9C74F' // Yellow
    };



    // Simplified phase calculation for the selected historical record
    let phasesDisplay: React.JSX.Element | null = null;
    if (selectedRecord.periodStartDate && selectedRecord.periodLength && selectedRecord.cycleLength) {
      try {
        const startDate = parseISO(selectedRecord.periodStartDate); // YYYY-MM-DD
        const periodLength = selectedRecord.periodLength;
        const cycleLength = selectedRecord.cycleLength;

        const menstrualPhaseEnd = addDays(startDate, periodLength - 1);
        
        // Ovulation estimation (e.g., 14 days before cycle ends)
        // Ensure ovulationDayInCycle is at least periodLength + 1
        const ovulationDayInCycle = Math.max(periodLength + 1, cycleLength - 14 > 0 ? cycleLength - 14 : Math.floor(cycleLength / 2));
        const ovulationDate = addDays(startDate, ovulationDayInCycle - 1);

        const follicularPhaseStart = addDays(menstrualPhaseEnd, 1);
        // Follicular ends day before simplified ovulation start (e.g. ovulationDate - 2 days)
        const follicularPhaseEnd = addDays(ovulationDate, -3); 

        const ovulatoryPhaseStart = addDays(ovulationDate, -2); 
        const ovulatoryPhaseEnd = addDays(ovulationDate, 2);

        const lutealPhaseStart = addDays(ovulatoryPhaseEnd, 1);
        const lutealPhaseEnd = addDays(startDate, cycleLength - 1);

        const formatDateRange = (d1: Date, d2: Date) => {
          if (d1 > d2) return "Invalid date range"; // Basic check
          return `${format(d1, 'MMM d')} - ${format(d2, 'MMM d')}`;
        }

        // Create phases array from the existing calculations
        const phases = [
          {
            name: 'Menstrual',
            days: periodLength,
            color: PHASE_COLORS.menstrual,
            startDate: format(startDate, 'MMM d'),
            endDate: format(menstrualPhaseEnd, 'MMM d'),
          },
          {
            name: 'Follicular',
            days: Math.round((addDays(follicularPhaseEnd, 1).getTime() - follicularPhaseStart.getTime()) / (1000 * 60 * 60 * 24)),
            color: PHASE_COLORS.follicular,
            startDate: format(follicularPhaseStart, 'MMM d'),
            endDate: format(follicularPhaseEnd, 'MMM d'),
          },
          {
            name: 'Ovulatory',
            days: Math.round((addDays(ovulatoryPhaseEnd, 1).getTime() - ovulatoryPhaseStart.getTime()) / (1000 * 60 * 60 * 24)),
            color: PHASE_COLORS.ovulation,
            startDate: format(ovulatoryPhaseStart, 'MMM d'),
            endDate: format(ovulatoryPhaseEnd, 'MMM d'),
          },
          {
            name: 'Luteal',
            days: Math.round((addDays(lutealPhaseEnd, 1).getTime() - lutealPhaseStart.getTime()) / (1000 * 60 * 60 * 24)),
            color: PHASE_COLORS.luteal,
            startDate: format(lutealPhaseStart, 'MMM d'),
            endDate: format(lutealPhaseEnd, 'MMM d'),
          }
        ];

                
        // This is a historical view, so all phases have 100% progress
        const phaseProgress = 1.0;

        // Get screen width for responsive sizing
        const { width } = Dimensions.get('window');

        phasesDisplay = (
          <View style={styles.phasesContainer}>
            {phases.map((phase, index) => (
              <View key={index} style={[
                styles.phaseItem,
                { width: (width - 80) / phases.length }
              ]}>
                <View style={styles.phaseCircleContainer}>
                  {/* Background and Progress Circles */}
                  <CircularProgress
                    progress={phaseProgress}
                    color={phase.color}
                    size={70}
                    strokeWidth={4}
                  />
                  
                  {/* Center Text */}
                  <View style={styles.phaseTextContainer}>
                    <Text style={styles.phaseDays}>{phase.days}</Text>
                    <Text style={styles.phaseLabel}>days</Text>
                  </View>
                </View>
                
                {/* Phase Name and Date Range */}
                <Text style={styles.phaseName}>
                  {phase.name}
                </Text>
                <Text style={styles.phaseDates}>
                  {phase.startDate} - {phase.endDate}
                </Text>
              </View>
            ))}
          </View>
        );
      } catch (e) {
        console.error("Error calculating phases for historical record:", e);
        phasesDisplay = <Text style={styles.errorText}>Could not calculate phase data.</Text>;
      }
    } else {
      phasesDisplay = <Text style={styles.infoText}>Detailed phase data not available for this record (missing cycle/period length or start date).</Text>;
      console.log("CycleHistoryScreen: Phase display - Detailed phase data not available because periodStartDate, periodLength, or cycleLength is missing/invalid in selectedRecord:", {
        periodStartDate: selectedRecord.periodStartDate,
        periodLength: selectedRecord.periodLength,
        cycleLength: selectedRecord.cycleLength
      });
    }

    return (
      <View style={styles.historicalAnalysisContainer}>
        <Text style={styles.sectionTitle}>
          Insights for {format(new Date(selectedRecord.year, selectedRecord.month - 1, 1), 'MMMM yyyy')}
        </Text>
        <View style={styles.analyticsGrid}>
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{cyclesTrackedUpToSelected}</Text>
            <Text style={styles.analyticsLabel}>Cycles Tracked (Up to this)</Text>
          </View>
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{averageCycleLengthUpToSelected}</Text>
            <Text style={styles.analyticsLabel}>Avg. Cycle (Up to this)</Text>
          </View>
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{averagePeriodLengthUpToSelected}</Text>
            <Text style={styles.analyticsLabel}>Avg. Period (Up to this)</Text>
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
        
        <Text style={styles.title}>Cycle History</Text>
        
        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#9976A7" />
            <Text style={styles.loaderText}>Loading cycle history...</Text>
          </View>
        ) : (
          <ScrollView 
            style={styles.scrollContainer}
            showsVerticalScrollIndicator={false}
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
                historyMonths.map((item, index) => (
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
                    </View>
                    <FontAwesome name="chevron-right" size={16} color="#9976A7" />
                  </TouchableOpacity>
                ))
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
  justifyContent: 'space-between',
  paddingHorizontal: 4,
  marginTop: 16,
  marginBottom: 8,
},
phaseItem: {
  alignItems: 'center',
  marginHorizontal: 4,
  flex: 1,
  minWidth: 70,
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
  width: 70,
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
