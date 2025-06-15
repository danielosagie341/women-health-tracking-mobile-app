import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  SafeAreaView,
  ScrollView,
  Text,
  View,
  StyleSheet,
  Alert,
  ActivityIndicator,
  TouchableOpacity
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { FontAwesome5 } from '@expo/vector-icons';
import BackButton from '@/components/BackButton';
import { useUserProfile } from '@/context/profile_context';
import CycleCalendarView from '@/components/CycleCalendarView';
import { useRouter } from 'expo-router';
import CyclePhasesView from '@/components/CyclePhasesView';
import { PeriodCalculationService } from '@/sevices/period-calculation.service';
import { calculateActualPeriodLength, type MonthlyData } from '@/utils/period-length-calculator'; // Added MonthlyData type import

const CycleCalendarScreen = () => {
  const {
    userProfile,
    formatDateToMonthDay,
    monthlyData,
    selectedMonth,
    isHistoricalMonth,
    getMonthlyDataFromCache,
    cacheVersion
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

  // Load period data when component mounts or when userProfile changes
  useEffect(() => {
    loadPeriodData();
  }, [loadPeriodData]);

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

  // Real cycle details calculation using PeriodCalculationService data
  const displayData = useMemo(() => {
    // Get current monthly data for actual cycle/period lengths
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;
    const currentMonthlyData = getMonthlyDataFromCache(currentYear, currentMonth);
    
    console.log("🔍 DEBUG: Display data calculation in cycle calendar:", {
      currentYear,
      currentMonth,
      hasCurrentMonthlyData: !!currentMonthlyData,
      currentMonthlyDataKeys: currentMonthlyData ? Object.keys(currentMonthlyData) : [],
      currentCycleStatus
    });
    
    // Calculate next period date from current cycle status
    let nextPeriodDate = null;
    
    // Use the actual last period start date, not today's date
    const lastPeriodStart = currentMonthlyData?.actualPeriodStartDate || userProfile.startDate;
    
    if (lastPeriodStart) {
      const lastPeriodDate = new Date(lastPeriodStart);
      const cycleLength = currentMonthlyData?.cycleLength || userProfile.cycleLength || 28;
      
      const nextPeriodCalculated = new Date(lastPeriodDate);
      nextPeriodCalculated.setDate(lastPeriodDate.getDate() + cycleLength);
      nextPeriodDate = nextPeriodCalculated.toISOString().split('T')[0];
    } else if (currentCycleStatus.daysUntilNextPeriod > 0) {
      // Fallback: use today + days until next (but this can be inaccurate)
      const nextDate = new Date();
      nextDate.setDate(nextDate.getDate() + currentCycleStatus.daysUntilNextPeriod);
      nextPeriodDate = nextDate.toISOString().split('T')[0];
    }
    
    // Use actual data if available, otherwise fall back to profile
    const actualCycleLength = currentMonthlyData?.cycleLength 
      ? `${currentMonthlyData.cycleLength} days`
      : `${userProfile.cycleLength || 28} days`;
      
    // Adapter for getMonthlyDataFromCache to match MonthlyData type
    const adaptedGetMonthlyDataFromCache = (year: number, month: number): MonthlyData | null => {
      const record = getMonthlyDataFromCache(year, month); // Original function from useUserProfile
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
      
    // Copy exact period length calculation logic from home page using shared utility
    const actualPeriodLength = calculateActualPeriodLength({
      getMonthlyDataFromCache: adaptedGetMonthlyDataFromCache, // Use the adapter
      userProfilePeriodLength: String(userProfile.periodLength || 5) 
    });
    
    // Enhanced debugging for period length calculation
    console.log("🔍 DEBUG: Cycle Calendar period length calculation:", {
      currentYear,
      currentMonth,
      hasCurrentMonthlyData: !!currentMonthlyData,
      currentMonthlyDataPeriodLength: currentMonthlyData?.periodLength,
      userProfilePeriodLength: userProfile.periodLength,
      calculatedActualPeriodLength: actualPeriodLength,
      calculationSource: currentMonthlyData?.periodLength ? 'monthly_data' : 'calculated_from_history'
    });
    
    return {
      cycleLength: actualCycleLength,
      periodLength: actualPeriodLength,
      lastPeriodStart,
      lastPeriodEnd: null,
      isHistorical: false,
      monthYear: null,
      nextPeriodDate,
      currentPhase: currentCycleStatus.phase,
      confidence: currentCycleStatus.confidence,
      source: 'period_calculation_service'
    };
  }, [userProfile.cycleLength, userProfile.periodLength, userProfile.startDate, currentCycleStatus, getMonthlyDataFromCache]);

  const useServiceData = !periodData.isLoading;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>Cycle Calendar</Text>
        <View style={styles.placeholder} />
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
                {displayData.nextPeriodDate ? formatDateToMonthDay(displayData.nextPeriodDate) : 'N/A'}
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



        <CyclePhasesView />
        
        {/* Cycle Details */}
        <View style={styles.detailsContainer}>
          <Text style={styles.detailsTitle}>
            Your Cycle Details
            {displayData.confidence && (
              <Text style={{ fontSize: 14, color: '#666', fontWeight: 'normal' }}>
                {' '}(Confidence: {displayData.confidence})
              </Text>
            )}
          </Text>
          
          <View style={styles.detailsRow}>
            <View style={styles.detailsItem}>
              <Text style={styles.detailsLabel}>Cycle Length:</Text>
              <Text style={styles.detailsValue}>{displayData.cycleLength}</Text>
            </View>

            
           <View style={styles.detailsItem}>
                         <Text style={styles.detailsLabel}>Period Length:</Text>
                         <Text style={styles.detailsValue}>
                           {displayData.periodLength}
                         </Text>
                       </View>
          </View>
          
          <View style={styles.detailsRow}>
            <View style={styles.detailsItem}>
              <Text style={styles.detailsLabel}>Last Period:</Text>
              <Text style={styles.detailsValue}>
                {displayData.lastPeriodStart 
                  ? formatDateToMonthDay(displayData.lastPeriodStart)
                  : 'N/A'
                }
              </Text>
            </View>
            
            <View style={styles.detailsItem}>
              <Text style={styles.detailsLabel}>Next Period (Predicted):</Text>
              <Text style={styles.detailsValue}>
                {(() => {
                  // Use calculated next period date from display data (now corrected)
                  if (displayData.nextPeriodDate) {
                    return formatDateToMonthDay(displayData.nextPeriodDate);
                  }
                  
                  // Fallback: calculate from last period start + cycle length (not today + days until)
                  if (displayData.lastPeriodStart && userProfile.cycleLength) {
                    const lastPeriod = new Date(displayData.lastPeriodStart);
                    const cycleLength = userProfile.cycleLength; // Already a number
                    const nextPeriod = new Date(lastPeriod);
                    nextPeriod.setDate(lastPeriod.getDate() + cycleLength);
                    return formatDateToMonthDay(nextPeriod.toISOString().split('T')[0]);
                  }
                  
                  return 'N/A';
                })()}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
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
    paddingHorizontal: 20,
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