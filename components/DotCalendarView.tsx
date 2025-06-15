// 🎨 31-DOT CALENDAR VIEW - A radical new approach to period visualization
// Maps real user data onto 31 dots representing a monthly cycle view

import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet,
  ScrollView,
  Dimensions,
  Animated
} from 'react-native';
import { useUserProfile } from "@/context/profile_context";
import { FontAwesome } from '@expo/vector-icons';
import { getMonthlyPeriodRecord, MonthlyPeriodRecord } from '@/sevices/monthly-period.service';
import { formatDateToLocalYMD } from '@/utils/calendar-utils';

interface DotData {
  dayNumber: number;
  date: string;
  isPeriod: boolean;
  isOvulation: boolean;
  isFertile: boolean;
  isToday: boolean;
  hasData: boolean;
  intensity: 'low' | 'medium' | 'high'; // For visual intensity
}

interface DotCalendarViewProps {
  onDatePress?: (date: string) => void;
  themeColors?: {
    primary?: string;
    secondary?: string;
    highlight?: string;
  };
}

const { width } = Dimensions.get('window');
const DOT_SIZE = (width - 80) / 8; // 8 dots per row with padding

const DotCalendarView: React.FC<DotCalendarViewProps> = ({
  onDatePress,
  themeColors = {
    primary: "#FF1744", // Bright red for period
    secondary: "#FF69B4", // Pink for ovulation
    highlight: "#4CAF50", // Green for fertility
  }
}) => {
  const { userProfile } = useUserProfile();
  
  // State for dot data
  const [dotData, setDotData] = useState<DotData[]>([]);
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [isLoading, setIsLoading] = useState(true);
  const [monthlyRecord, setMonthlyRecord] = useState<MonthlyPeriodRecord | null>(null);
  
  // Animation values for dot appearance
  const fadeAnim = new Animated.Value(0);
  // Load data for current month
  const loadDotData = useCallback(async () => {
    console.log(`🎨 DOT CALENDAR: loadDotData called - userProfile._id: ${userProfile._id}`);
    
    if (!userProfile._id) {
      console.log(`🎨 DOT CALENDAR: No userProfile._id available, setting loading to false`);
      setIsLoading(false);
      return;
    }
    
    setIsLoading(true);
    
    try {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth() + 1;
      
      console.log(`🎨 DOT CALENDAR: Loading data for ${year}-${month}`);
      
      // Get real data from backend
      const record = await getMonthlyPeriodRecord(userProfile._id, year, month);
      setMonthlyRecord(record);
      
      // Generate 31 dots regardless of month length
      const dots: DotData[] = [];
      const today = new Date();
      const todayStr = formatDateToLocalYMD(today);
      
      for (let day = 1; day <= 31; day++) {
        const date = new Date(year, month - 1, day);
        const dateStr = formatDateToLocalYMD(date);
        
        // Check if this day exists in the actual month
        const isValidDay = date.getMonth() === month - 1;
        
        let isPeriod = false;
        let isOvulation = false;
        let isFertile = false;
        let hasData = false;
        let intensity: 'low' | 'medium' | 'high' = 'low';
        
        if (isValidDay && record) {
          // Check real data from backend
          const dailyRecord = record.dailyRecords.find(dr => {
            const recordDate = formatDateToLocalYMD(new Date(dr.date));
            return recordDate === dateStr;
          });
            if (dailyRecord) {
            hasData = true;
            isPeriod = dailyRecord.isPeriodDay;
            intensity = dailyRecord.isManualEntry ? 'high' : 'medium';
            
            // Calculate ovulation (typically 14 days before next period)
            const cycleDay = dailyRecord.cycleDay || 1;
            isOvulation = cycleDay >= 12 && cycleDay <= 16; // Ovulation window
            isFertile = cycleDay >= 10 && cycleDay <= 18; // Fertility window
          }
        }
        
        dots.push({
          dayNumber: day,
          date: isValidDay ? dateStr : '',
          isPeriod,
          isOvulation,
          isFertile,
          isToday: isValidDay && dateStr === todayStr,
          hasData: isValidDay && hasData,
          intensity
        });
      }
      
      setDotData(dots);
      
      // Animate dots appearance
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start();
      
    } catch (error) {
      console.error('🎨 DOT CALENDAR: Error loading data:', error);
      // Create empty dots for visual consistency
      const emptyDots: DotData[] = Array.from({ length: 31 }, (_, index) => ({
        dayNumber: index + 1,
        date: '',
        isPeriod: false,
        isOvulation: false,
        isFertile: false,
        isToday: false,
        hasData: false,
        intensity: 'low'
      }));
      setDotData(emptyDots);
    } finally {
      setIsLoading(false);
    }
  }, [userProfile._id, currentDate, fadeAnim]);
  useEffect(() => {
    loadDotData();
  }, [loadDotData]);
  // 🎨 DEBUG: Monitor userProfile._id availability
  useEffect(() => {
    console.log(`🎨 DOT CALENDAR: userProfile._id changed: ${userProfile._id}`);
    if (!userProfile._id) {
      console.log(`🎨 DOT CALENDAR: userProfile._id not available, creating sample dots`);
      setIsLoading(false);
      
      // Create sample dots for demo purposes
      const sampleDots: DotData[] = Array.from({ length: 31 }, (_, index) => {
        const dayNumber = index + 1;
        const today = new Date();
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth() + 1;
        const date = new Date(year, month - 1, dayNumber);
        const isValidDay = date.getMonth() === month - 1;
        const dateStr = isValidDay ? formatDateToLocalYMD(date) : '';
        const todayStr = formatDateToLocalYMD(today);
        
        return {
          dayNumber,
          date: dateStr,
          isPeriod: false,
          isOvulation: false, 
          isFertile: false,
          isToday: isValidDay && dateStr === todayStr,
          hasData: false,
          intensity: 'low'
        };
      });
      
      setDotData(sampleDots);
        // Still show the animation
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    } else if (userProfile._id) {
      // User profile became available, load real data
      console.log(`🎨 DOT CALENDAR: userProfile._id became available, loading data`);
      loadDotData();
    }
  }, [userProfile._id, currentDate, fadeAnim, loadDotData]);
  // Get dot color based on data
  const getDotColor = (dot: DotData): string => {
    if (!dot.hasData && dot.date) {
      return '#E0E0E0'; // Light gray for days with no data
    }
    
    if (!dot.date) {
      return 'transparent'; // Invisible for invalid days
    }
    
    if (dot.isPeriod) {
      // Use different shades of red based on intensity
      if (dot.intensity === 'high') return themeColors.primary || '#FF1744';
      if (dot.intensity === 'medium') return '#FF5722';
      return '#FFAB91';
    }
    
    if (dot.isOvulation) {
      return themeColors.secondary || '#FF69B4';
    }
    
    if (dot.isFertile) {
      return '#81C784'; // Light green for fertility
    }
    
    if (dot.isToday) {
      return '#2196F3'; // Blue for today
    }
    
    return dot.hasData ? '#F5F5F5' : '#E0E0E0'; // Light colors for regular days
  };

  // Get dot size based on importance
  const getDotSize = (dot: DotData): number => {
    if (dot.isPeriod) return DOT_SIZE * 1.2;
    if (dot.isOvulation) return DOT_SIZE * 1.1;
    if (dot.isToday) return DOT_SIZE * 1.1;
    return DOT_SIZE * 0.9;
  };

  // Month navigation
  const goToPreviousMonth = () => {
    const prevMonth = new Date(currentDate);
    prevMonth.setMonth(prevMonth.getMonth() - 1);
    setCurrentDate(prevMonth);
    fadeAnim.setValue(0); // Reset animation
  };

  const goToNextMonth = () => {
    const nextMonth = new Date(currentDate);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    setCurrentDate(nextMonth);
    fadeAnim.setValue(0); // Reset animation
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const formattedMonthYear = `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`;

  // Create rows of dots (8 dots per row, ~4 rows)
  const dotRows: DotData[][] = [];
  for (let i = 0; i < dotData.length; i += 8) {
    dotRows.push(dotData.slice(i, i + 8));
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={goToPreviousMonth} style={styles.navButton}>
          <FontAwesome name="chevron-left" size={18} color="#333" />
        </TouchableOpacity>
        
        <Text style={styles.headerText}>{formattedMonthYear}</Text>
        
        <TouchableOpacity onPress={goToNextMonth} style={styles.navButton}>
          <FontAwesome name="chevron-right" size={18} color="#333" />
        </TouchableOpacity>
      </View>

      {/* Subtitle */}
      <Text style={styles.subtitle}>🎨 31-Dot Calendar View</Text>
      <Text style={styles.description}>Each dot represents a day with real cycle data</Text>      {/* Loading state */}
      {isLoading && userProfile._id && (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading cycle data...</Text>
        </View>
      )}
      
      {/* User profile not available state */}
      {!userProfile._id && (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Waiting for user profile...</Text>
          <Text style={styles.description}>Please ensure you're logged in</Text>
        </View>
      )}

      {/* Dot Grid */}
      {!isLoading && userProfile._id && (
        <Animated.View style={[styles.dotGrid, { opacity: fadeAnim }]}>
          {dotRows.map((row, rowIndex) => (
            <View key={rowIndex} style={styles.dotRow}>
              {row.map((dot, dotIndex) => {
                const globalIndex = rowIndex * 8 + dotIndex;
                return (
                  <TouchableOpacity
                    key={globalIndex}
                    style={[
                      styles.dotContainer,
                      { 
                        width: getDotSize(dot),
                        height: getDotSize(dot),
                      }
                    ]}
                    onPress={() => dot.date && onDatePress?.(dot.date)}
                    disabled={!dot.date}
                  >
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor: getDotColor(dot),
                          width: getDotSize(dot),
                          height: getDotSize(dot),
                          borderRadius: getDotSize(dot) / 2,
                          borderWidth: dot.isToday ? 2 : 0,
                          borderColor: dot.isToday ? '#2196F3' : 'transparent',
                        }
                      ]}
                    />
                    {/* Day number overlay for valid days */}
                    {dot.date && (
                      <Text style={[
                        styles.dayNumber,
                        {
                          color: dot.isPeriod ? '#fff' : 
                                 dot.isOvulation ? '#fff' :
                                 dot.isToday ? '#fff' : '#333',
                          fontSize: getDotSize(dot) * 0.25,
                        }
                      ]}>
                        {dot.dayNumber}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </Animated.View>
      )}

      {/* Legend */}
      <View style={styles.legend}>
        <Text style={styles.legendTitle}>Legend</Text>
        <View style={styles.legendGrid}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: themeColors.primary }]} />
            <Text style={styles.legendText}>Period Days</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: themeColors.secondary }]} />
            <Text style={styles.legendText}>Ovulation</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: `${themeColors.highlight}80` }]} />
            <Text style={styles.legendText}>Fertile Window</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#2196F3' }]} />
            <Text style={styles.legendText}>Today</Text>
          </View>
        </View>
        
        {/* Data summary */}
        {monthlyRecord && (
          <View style={styles.summary}>
            <Text style={styles.summaryText}>
              📊 {monthlyRecord.dailyRecords.filter(d => d.isPeriodDay).length} period days • 
              Cycle: {monthlyRecord.cycleLength} days • 
              Period: {monthlyRecord.periodLength} days
            </Text>
            <Text style={styles.summarySubtext}>
              Data from getMonthlyPeriodRecord • {monthlyRecord.dailyRecords.length} daily records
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
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  navButton: {
    padding: 10,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    color: '#666',
    marginBottom: 5,
  },
  description: {
    fontSize: 12,
    textAlign: 'center',
    color: '#999',
    marginBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  dotGrid: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 20,
  },
  dotRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginVertical: 8,
  },
  dotContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  dot: {
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  dayNumber: {
    position: 'absolute',
    fontWeight: 'bold',
    textAlign: 'center',
  },
  legend: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 15,
    marginTop: 20,
  },
  legendTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
    color: '#333',
  },
  legendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    marginBottom: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 5,
    minWidth: '45%',
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  legendText: {
    fontSize: 12,
    color: '#666',
  },
  summary: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  summaryText: {
    fontSize: 12,
    color: '#333',
    textAlign: 'center',
    marginBottom: 5,
  },
  summarySubtext: {
    fontSize: 10,
    color: '#999',
    textAlign: 'center',
  },
});

export default DotCalendarView;
