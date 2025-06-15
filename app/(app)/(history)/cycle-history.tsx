import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Dimensions } from 'react-native';
import { useUserProfile } from '@/context/profile_context';
import { Calendar } from 'react-native-calendars';
import { format, isSameMonth, isSameYear, parseISO } from 'date-fns';
import { FontAwesome } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

/**
 * CycleHistoryScreen component displays historical cycle data,
 * including a calendar view of past periods and analytics about cycle patterns.
 * 
 * Features:
 * - Calendar visualization of historical period days
 * - Chronological list of past cycles
 * - Analytics on average cycle length, period length, and more
 * - Empty states for users with no history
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
    isDateHistorical,
    getDailyCycleData,
    formatDateToMonthDay,
    userProfile
  } = useUserProfile();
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
    // Update marked dates when selectedDate changes
  useEffect(() => {
    if (!isLoading) {
      generateMarkedDates();
    }
  }, [selectedDate]);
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
            startDate: data.actualPeriodStartDate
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
  // Generate marked dates for the calendar based on period days
  const generateMarkedDates = () => {
    if (!selectedDate) return;
    
    const marked: Record<string, any> = {};
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth() + 1; // 1-based
    
    // Get monthly data for selected month
    const monthData = getMonthlyDataFromCache(year, month);
    
    // Mark period days in the calendar using enhanced period detection
    if (monthData?.dailyRecords) {
      const uniquePeriodDates = new Set<string>();
      
      monthData.dailyRecords.forEach(record => {
        const isPeriodDay = record.isPeriodDay === true || 
                           (record as any).actualIsPeriodDay === true || 
                           (record as any).storedIsPeriodDay === true ||
                           (record as any).period_day === true ||
                           (record as any).periodDay === true;
        
        if (isPeriodDay && record.date) {
          try {
            const dateObj = parseISO(record.date);
            const dateStr = format(dateObj, 'yyyy-MM-dd');
            
            // Only mark unique dates to avoid duplicates
            if (!uniquePeriodDates.has(dateStr)) {
              uniquePeriodDates.add(dateStr);
              marked[dateStr] = {
                selected: true,
                selectedColor: '#9976A7', // Primary purple
                marked: true,
                dotColor: '#9976A7'
              };
            }
          } catch (e) {
            console.warn("Invalid date format:", record.date);
          }
        }
      });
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

  // Handle month press in the history list
  const handleMonthPress = async (year: number, month: number) => {
    try {
      setIsLoading(true);
      await loadMonthlyData(year, month);
      const newDate = new Date(year, month-1, 1);
      setSelectedDate(newDate);
    } catch (error) {
      console.error("Failed to load month data:", error);
    } finally {
      setIsLoading(false);
    }
  };  // Calculate analytics based on historical data (optimized)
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

  // Render analytics section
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
            {/* Calendar View */}            <View style={styles.calendarContainer}>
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
            
            {/* Analytics Section */}
            {renderAnalytics()}
            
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
    marginBottom: 20,
    color: '#333',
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
    fontSize: 24,
    fontFamily: 'Poppins-Bold',
    color: '#9976A7',
  },
  analyticsLabel: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  historyList: {
    marginTop: 8,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Poppins-Medium',
    marginBottom: 12,
    color: '#333',
  },
  historyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    marginBottom: 12,
  },
  historyItemContent: {
    flex: 1,
  },
  historyMonth: {
    fontSize: 16,
    fontFamily: 'Poppins-Medium',
    color: '#333',
  },
  periodDates: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: '#666',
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
    paddingHorizontal: 20,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loaderText: {
    marginTop: 16,
    fontSize: 16,
    fontFamily: 'Poppins-Regular',
    color: '#666',
  }
});

export default CycleHistoryScreen;
