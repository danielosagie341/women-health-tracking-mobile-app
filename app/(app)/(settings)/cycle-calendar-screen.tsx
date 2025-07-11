import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  SafeAreaView,
  ScrollView,
  Text,
  View,
  StyleSheet,
  Alert,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { FontAwesome5 } from '@expo/vector-icons';
import { FontAwesome } from '@expo/vector-icons';
import BackButton from '@/components/BackButton';
import { useUserProfile } from '@/context/profile_context';
import { calculateCyclePhases, calculateTotalCycleDays } from '@/utils/cycle-phases';
import CycleCalendarView from '@/components/CycleCalendarView';
import { useRouter } from 'expo-router';
import CyclePhasesView from '@/components/CyclePhasesView';
import { PeriodCalculationService } from '@/sevices/period-calculation.service';
import { calculateActualPeriodLength, type MonthlyData, getCurrentPeriodAndCycleInfo } from '@/utils/period-length-calculator'; // Added MonthlyData type import
import { groupPeriodDaysIntoCycles } from '@/utils/period-length-calculator';


const CycleCalendarScreen = () => {
  const {
    userProfile,
    formatDateToMonthDay,
    monthlyData,
    selectedMonth,
    isHistoricalMonth,
    monthlyDataCache,
    getMonthlyDataFromCache,
    cacheVersion,
    getHistoricalCycleData,
    currentCycleDetails,
    getMonthlyData,
    loadMonthlyData
  } = useUserProfile();

  const router = useRouter();

  // Get predictions setting from user profile
  const isPredictionsEnabled = userProfile.isPredictionsEnabled ?? true;

  // State for real cycle data from PeriodCalculationService
  const [currentCycleStatus, setCurrentCycleStatus] = useState({
    isOnPeriod: false,
    cycleDay: 1,
    phase: 'Unknown' as string,
    daysUntilNextPeriod: 0,
    fertilityStatus: 'Low' as 'Low' | 'High' | 'Peak',
    confidence: 'low' as 'low' | 'medium' | 'high'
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
    fetchCycleDetails();
  }, [cacheVersion, userProfile._id]);


  // Load period data when component mounts or when userProfile changes
  useEffect(() => {
    loadPeriodData();
  }, [loadPeriodData]);

  // First add this helper function above your component
  const formatDate = (date: Date): string => {
    if (!date || isNaN(date.getTime())) return "N/A";
    
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const handleDatePress = (date: string) => {
    // Navigate to daily logging for the selected date
    const selectedDate = new Date(date);
    const today = new Date();
    
    // Only allow daily logging for today and past dates
    if (selectedDate <= today) {
      router.push({
        pathname: "/(app)/(daily)/daily-log",
        params: { selectedDate: date }
      });
    } else {
      Alert.alert(
        'Future Date', 
        'You can only log data for today and past dates.',
        [{ text: 'OK' }]
      );
    }
  };

  // Then use this combined displayData implementation
    const displayData = useMemo(() => {
    try {
      // PART 1: Keep your existing cycle/period length calculation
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

      const cycleLength = (lastCycle && prevCycle)
        ? Math.round((lastCycle.startDate.getTime() - prevCycle.startDate.getTime()) / (1000 * 60 * 60 * 24))
        : userProfile.cycleLength || 28;
      const lastPeriodStart = lastCycle ? lastCycle.startDate : (userProfile.startDate ? new Date(userProfile.startDate) : null);
      const nextPeriodDate = lastPeriodStart && cycleLength
        ? new Date(new Date(lastPeriodStart).getTime() + cycleLength * 24 * 60 * 60 * 1000)
        : null;

      const periodLength = currentCycleDetails?.currentPeriodLength || userProfile.periodLength || 5;
      
      // Format for display
      const actualCycleLength = `${cycleLength} days`;
      const actualPeriodLength = `${periodLength} days`;
      
      // PART 2: Store RAW date strings (not pre-formatted)
      const lastPeriodDate = currentCycleDetails?.currentCycleStartDate || userProfile.startDate;
      
      // Store raw date strings, don't format them yet
      let lastPeriodStartRaw = "N/A";
      if (lastPeriodDate) {
        const lastDate = new Date(lastPeriodDate);
        if (!isNaN(lastDate.getTime())) {
          lastPeriodStartRaw = formatDate(lastDate); // Just get YYYY-MM-DD, don't format to MMM D yet
        }
      }
      
      
      // Calculate next period date based on last period + cycle length
      let nextPeriodDateRaw = "N/A"; 
      if (lastPeriodDate) {
        const lastDate = new Date(lastPeriodDate);
        if (!isNaN(lastDate.getTime())) {
          const nextDate = new Date(lastDate);
          nextDate.setDate(lastDate.getDate() + cycleLength);
          nextPeriodDateRaw = formatDate(nextDate); // Just get YYYY-MM-DD, don't format to MMM D yet
        }
      }
      
      return {
        cycleLength: actualCycleLength,
        periodLength: actualPeriodLength,
        lastPeriodStart: lastPeriodStartRaw, // Store raw YYYY-MM-DD
        nextPeriodDate: nextPeriodDateRaw,   // Store raw YYYY-MM-DD
        confidence: currentCycleStatus.confidence || "medium",
        daysUntilNext: currentCycleStatus.daysUntilNextPeriod || periodData.daysUntilNext || "N/A"
      };
    } catch (error) {
      console.error("Error in displayData calculation:", error);
      return {
        cycleLength: "N/A",
        periodLength: "N/A",
        lastPeriodStart: "N/A",
        nextPeriodDate: "N/A",
        confidence: "low",
        daysUntilNext: "N/A"
      };
    }
  }, [currentCycleDetails, userProfile, currentCycleStatus, periodData.daysUntilNext]);

  const useServiceData = !periodData.isLoading;


    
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
  const [isRefreshing, setIsRefreshing] = useState(false);


  const viewingDate = selectedMonth || new Date();
  const viewingYear = viewingDate.getFullYear();
  const viewingMonth = viewingDate.getMonth() + 1;

  console.log("dates", { "viewingYear": viewingYear, "viewingMonth": viewingMonth, "lastCycle": lastCycle });
  console.log("selectedMonth", selectedMonth);


  function isViewingLatestCycleMonth(viewingYear: number, viewingMonth: number, lastCycle: any): boolean {
    if (!lastCycle || !lastCycle.startDate) return false;
    const cycleDate = new Date(lastCycle.startDate);
    return (
      cycleDate.getFullYear() === viewingYear &&
      cycleDate.getMonth() + 1 === viewingMonth
    );
  }

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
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
      // Optionally reload cycle details and period data
      await loadPeriodData();
      await fetchCycleDetails();
    } catch (error) {
      console.error("Manual refresh failed:", error);
    }
    setIsRefreshing(false);
  };



  return (
    <ScrollView
    style={styles.content}
    showsVerticalScrollIndicator={false}
    refreshControl={
    <RefreshControl
      refreshing={isRefreshing}
      onRefresh={handleManualRefresh}
      colors={["#9976A7"]}
      tintColor="#9976A7"
    />
    }
    >

      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        
        <View style={styles.header}>
          <BackButton />
          <Text style={styles.headerTitle}>Cycle Calendar</Text>
          <TouchableOpacity onPress={handleManualRefresh} style={{ padding: 8 }} accessibilityLabel="Refresh">
            <FontAwesome name="refresh" size={22} color="#9976A7" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          
          {/* Summary Section */}
          <View style={styles.summaryContainer}>
            <View style={styles.summaryInner}>
              <FontAwesome5 name="calendar-alt" size={24} color="#9976A7" />
              
              {periodData.isLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color="#9976A7" />
                  <Text style={styles.summaryText}>Loading period data...</Text>
                </View>
              ) : periodData.isActive ? (
                <Text style={styles.summaryText}>
                  <Text style={styles.highlight}>Period active: </Text>
                  Day {periodData.dayNumber} of {userProfile.periodLength}
                </Text>
              ) : isPredictionsEnabled ? (
                <Text style={styles.summaryText}>
                  <Text style={styles.highlight}>Next period: </Text>
                  {displayData.nextPeriodDate ? formatDateToMonthDay(new Date(new Date(lastPeriodStart).getTime() + cycleLength * 24 * 60 * 60 * 1000)) : 'N/A'}
                </Text>
              ) : (
                <Text style={styles.summaryText}>
                  <Text style={styles.highlight}>Cycle tracking: </Text>
                  Day {periodData.dayNumber} - Predictions disabled
                </Text>
              )}
            </View>
          </View>
          
          {/* Calendar Section - Comparison View */}
          <View style={styles.calendarContainer}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.sectionTitle}>Your Cycle Calendar</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity onPress={() => router.push('/(app)/(settings)/edit-dates')} style={styles.actionButton}>
                  <Text style={styles.actionButtonText}>Edit Period</Text>
                </TouchableOpacity>
              </View>
            </View>
            <Text style={styles.sectionDescription}>
              📊 Track your periods, fertility windows and cycle patterns
            </Text>
            
            {/* Real Data Calendar */}
            <View style={styles.calendarComparisonContainer}>
              <View style={styles.calendarColumn}>
                <View style={styles.calendarWrapper}>
                  <CycleCalendarView 
                    initialViewMode="month"
                    onDatePress={handleDatePress}
                  />
                </View>
              </View>
            </View>
            
            {/* Data source indicator */}
            <View style={{ alignItems: 'center', marginTop: 12 }}>
              <Text style={{ fontSize: 12, color: '#666', fontStyle: 'italic' }}>
                📊 {(() => {
                  const currentDate = new Date();
                  const currentYear = currentDate.getFullYear();
                  const currentMonth = currentDate.getMonth() + 1;
                  const monthlyData = getMonthlyDataFromCache(currentYear, currentMonth);
                  return monthlyData ? 'Real-time calculations from tracked data' : 'Based on your profile settings';
                })()}
              </Text>
            </View>
          </View>


    
          {isViewingLatestCycleMonth(viewingYear, viewingMonth, lastCycle) && <CyclePhasesView />}


          {/* Cycle Details */}
          <View style={styles.detailsContainer}>
            <Text style={styles.detailsTitle}>
            Your Cycle Details
            </Text>
            <View style={styles.detailsRow}>
            <View style={styles.detailsItem}>
              <Text style={styles.detailsLabel}>Cycle Length:</Text>
              <Text style={styles.detailsValue}>
                {cycleLength ? `${cycleLength} days` : 'N/A'}
              </Text>
            </View>
            <View style={styles.detailsItem}>
              <Text style={styles.detailsLabel}>Period Length:</Text>
              <Text style={styles.detailsValue}>
                {periodLength ? `${periodLength} days` : 'N/A'}
              </Text>
            </View>
            </View>
            <View style={styles.detailsRow}>
            <View style={styles.detailsItem}>
              <Text style={styles.detailsLabel}>Last Period:</Text>
              <Text style={styles.detailsValue}>
                {lastPeriodStart
                  ? formatDateToMonthDay(lastPeriodStart)
                  : 'N/A'}
              </Text>
            </View>
            <View style={styles.detailsItem}>
              <Text style={styles.detailsLabel}>Next Period (Predicted):</Text>
              <Text style={styles.detailsValue}>
                {lastPeriodStart && cycleLength
                  ? formatDateToMonthDay(new Date(new Date(lastPeriodStart).getTime() + cycleLength * 24 * 60 * 60 * 1000))
                  : 'N/A'}
              </Text>
            </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 20,
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  placeholder: {
    width: 30,
  },
  content: {
    flex: 1,
    paddingHorizontal: 10,
  },
  statusCard: {
    backgroundColor: '#f8f4ff',
    borderRadius: 12,
    padding: 20,
    marginVertical: 15,
    borderLeftWidth: 4,
    borderLeftColor: '#9976A7',
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginLeft: 10,
  },
  statusContent: {
    marginTop: 10,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  loadingText: {
    marginLeft: 10,
    fontSize: 14,
    color: '#666',
  },
  statusRow: {
    marginBottom: 10,
  },
  statusText: {
    fontSize: 16,
    color: '#333',
    lineHeight: 24,
  },
  highlight: {
    fontWeight: 'bold',
    color: '#9976A7',
  },
  confidenceText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 4,
  },
  calendarContainer: {
    marginVertical: 10,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  sectionTitle2: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#9976A7',
    textDecorationLine: 'underline',
  },
  sectionDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
  },
  detailsContainer: {
    backgroundColor: '#F7F2FA',
    borderRadius: 10,
    padding: 15,
    marginBottom: 24,
  },
  summaryContainer: {
    backgroundColor: '#F7F2FA',
    borderRadius: 10,
    marginBottom: 24,
    padding: 15,
  },
  summaryInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryText: {
    marginLeft: 12,
    fontSize: 16,
    color: '#333',
  },
  detailsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  detailsItem: {
    flex: 1,
  },
  detailsLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  detailsValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#9976A7',
  },
  noteContainer: {
    marginVertical: 20,
    padding: 15,
    backgroundColor: '#FFF8E1',
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#FFB74D',
  },
  noteText: {
    fontSize: 12,
    color: '#F57F17',
    fontStyle: 'italic',
    lineHeight: 18,
  },
  calendarComparisonContainer: {
    flexDirection: 'column',
    gap: 10,
    marginVertical: 10,
  },
  calendarColumn: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  calendarLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 5,
  },
  calendarSubLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginBottom: 10,
  },
  calendarWrapper: {
    flex: 1,
    minHeight: 400,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    padding: 8,
    paddingHorizontal: 12,
    backgroundColor: '#f8f4ff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#9976A7',
  },
  actionButtonText: {
    fontSize: 12,
    color: '#9976A7',
    fontWeight: '600',
  },
});

export default CycleCalendarScreen;