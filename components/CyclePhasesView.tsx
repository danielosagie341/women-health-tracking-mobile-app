import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useUserProfile } from '@/context/profile_context';
import { PeriodCalculationService } from '@/sevices/period-calculation.service';

// Get screen width for responsive sizing
const { width } = Dimensions.get('window');

interface CyclePhase {
  name: string;
  days: number;
  color: string;
  startDate: string; // Will now store calendar dates like "May 5"
  endDate: string;  // Will now store calendar dates like "May 14"
}

interface PhaseInfo {
  name: string;
  color: string;
}

// Helper function to format date to "MMM D" format (e.g. "May 5")
const formatDate = (date: Date): string => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[date.getMonth()]} ${date.getDate()}`;
};

// Get start date for specified cycle day
const getDateForCycleDay = (baseDate: Date, cycleDay: number): Date => {
  const result = new Date(baseDate);
  result.setDate(result.getDate() + cycleDay - 1);
  return result;
};

// Circular Progress Component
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

// Constants for phase colors
const PHASE_COLORS = {
  menstrual: '#E091E0', // Pink
  follicular: '#9976A7', // Purple
  ovulation: '#70C1B3', // Teal
  luteal: '#F9C74F' // Yellow
};

const CyclePhasesView = () => {
  const { userProfile, getMostRecentHistoricalDateForPredictions, getMonthlyDataFromCache } = useUserProfile();
  interface CurrentCycleStatus {
    isOnPeriod: boolean;
    cycleDay: number;
    phase: string;
    daysUntilNextPeriod: number;
    fertilityStatus: 'Low' | 'High' | 'Peak';
    confidence: 'low' | 'medium' | 'high';
    cycleStartDate: Date;
  }

  const [currentCycleStatus, setCurrentCycleStatus] = useState<CurrentCycleStatus>({
    isOnPeriod: false,
    cycleDay: 1,
    phase: 'Menstrual',
    daysUntilNextPeriod: 0,
    fertilityStatus: 'Low',
    confidence: 'low',
    cycleStartDate: new Date() // Will be updated with the actual cycle start date
  });
  
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Load real cycle status from PeriodCalculationService
  const loadCycleStatus = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    
    try {
      // First get the cycle start date using the same reliable source as cycle details
      const currentDate = new Date();
      const currentYear = currentDate.getFullYear();
      const currentMonth = currentDate.getMonth() + 1;
      const currentMonthlyData = getMonthlyDataFromCache(currentYear, currentMonth);
      
      // Use the same start date source as cycle details: actualPeriodStartDate from monthly data
      // This ensures consistency between cycle phases and cycle details sections
      let cycleStartDate = null;
      if (currentMonthlyData?.actualPeriodStartDate) {
        cycleStartDate = new Date(currentMonthlyData.actualPeriodStartDate);
        console.log("✅ CyclePhasesView - Using reliable start date from monthly data:", cycleStartDate.toISOString());
      } else {
        // Fallback to getMostRecentHistoricalDateForPredictions if monthly data unavailable
        const mostRecentDate = await getMostRecentHistoricalDateForPredictions();
        if (mostRecentDate) {
          cycleStartDate = new Date(mostRecentDate);
          console.log("🔄 CyclePhasesView - Fallback to historical date:", cycleStartDate.toISOString());
        }
      }
      
      console.log("🔍 CyclePhasesView - Cycle start date for phase calculations:", {
        fromMonthlyData: currentMonthlyData?.actualPeriodStartDate,
        finalStartDate: cycleStartDate?.toISOString(),
        hasMonthlyData: !!currentMonthlyData
      });
      
      if (!userProfile || !userProfile._id) {
        const today = new Date();
        setCurrentCycleStatus({
          isOnPeriod: false,
          cycleDay: 1,
          phase: 'Menstrual',
          daysUntilNextPeriod: 0,
          fertilityStatus: 'Low',
          confidence: 'low',
          cycleStartDate: cycleStartDate || today // Use historical date if available
        });
      } else {
        try {
          // Get cycle status from service
          const cycleStatus = await PeriodCalculationService.getCurrentCycleStatus(userProfile._id);
          
          if (!cycleStatus) throw new Error("No cycle status returned from service");
          
          // Prioritize using the historical date from context over service-provided date
          // This ensures we use June 4th instead of today (June 9th)
          if (cycleStartDate) {
            console.log("ℹ️ Using historical date for cycle phases:", cycleStartDate);
          } else {
            // If no historical date, calculate from service data
            const today = new Date();
            cycleStartDate = new Date();
            cycleStartDate.setDate(today.getDate() - (cycleStatus.cycleDay - 1));
            console.log("ℹ️ No historical date available, calculated cycle start date:", cycleStartDate);
          }
          
          setCurrentCycleStatus({
            isOnPeriod: cycleStatus.isOnPeriod,
            cycleDay: cycleStatus.cycleDay,
            phase: cycleStatus.phase,
            daysUntilNextPeriod: cycleStatus.daysUntilNextPeriod,
            fertilityStatus: cycleStatus.fertilityStatus,
            confidence: cycleStatus.confidence || 'low',
            cycleStartDate: cycleStartDate // Always use historical date when available
          });
          
          console.log("✅ CyclePhasesView: Cycle status loaded:", {
            phase: cycleStatus.phase,
            cycleDay: cycleStatus.cycleDay,
            isOnPeriod: cycleStatus.isOnPeriod,
            confidence: cycleStatus.confidence,
            cycleStartDate: cycleStartDate.toISOString()
          });
        } catch (error) {
          console.error("Error getting cycle status:", error);
          throw error;
        }
      }
    } catch (error) {
      console.error("Error in loadCycleStatus:", error);
      setLoadError(error instanceof Error ? error.message : "Failed to load cycle data");
    } finally {
      setIsLoading(false);
    }
  }, [userProfile, getMostRecentHistoricalDateForPredictions, getMonthlyDataFromCache]);

  // Add this check before the existing loadCycleStatus function
  if (!userProfile) {
    return (
      <View style={[styles.container, { minHeight: 200 }]}>
        <Text style={styles.title}>Cycle Phases</Text>
        <View style={styles.loadingContainer}>
          <Text style={styles.errorText}>
            No user profile available. Please set up your cycle information first.
          </Text>
        </View>
      </View>
    );
  }

  // Load cycle status when component mounts or user profile changes
  useEffect(() => {
    loadCycleStatus();
  }, [loadCycleStatus]);

  // Get cycle configuration from user profile with defaults
  const cycleLength = userProfile.cycleLength ?? 28; // Directly use as number
  const periodLength = userProfile.periodLength ?? 5; // Directly use as number

  // Calculate phase lengths based on cycle length
  const follicularDays = Math.round((cycleLength - periodLength) * 0.4); // ~40% of non-period days
  const ovulationDays = 5; // Standard ovulation window
  const lutealDays = cycleLength - periodLength - follicularDays - ovulationDays;
  
  // Use the same cycle start date that was already calculated and stored in currentCycleStatus
  // This ensures consistency between phase calculations and progress calculations
  const cycleStartDate = currentCycleStatus.cycleStartDate;
  
  // 🚫 FIXED: Removed duplicate getReliableCycleStartDate() function to fix cycle phases progression issue
  // Both phase date calculations and progress calculations now use the same source: currentCycleStatus.cycleStartDate
  // This ensures consistency and allows progress circles to update correctly as days pass
  
  // Define phases with actual calendar dates using the consistent cycle start date
  const phases: CyclePhase[] = [
    {
      name: 'Menstrual',
      days: periodLength,
      color: PHASE_COLORS.menstrual,
      startDate: formatDate(cycleStartDate),
      endDate: formatDate(new Date(cycleStartDate.getTime() + (periodLength - 1) * 24 * 60 * 60 * 1000))
    },
    {
      name: 'Follicular',
      days: follicularDays,
      color: PHASE_COLORS.follicular,
      startDate: formatDate(new Date(cycleStartDate.getTime() + periodLength * 24 * 60 * 60 * 1000)),
      endDate: formatDate(new Date(cycleStartDate.getTime() + (periodLength + follicularDays - 1) * 24 * 60 * 60 * 1000))
    },
    {
      name: 'Ovulation',
      days: ovulationDays,
      color: PHASE_COLORS.ovulation,
      startDate: formatDate(new Date(cycleStartDate.getTime() + (periodLength + follicularDays) * 24 * 60 * 60 * 1000)),
      endDate: formatDate(new Date(cycleStartDate.getTime() + (periodLength + follicularDays + ovulationDays - 1) * 24 * 60 * 60 * 1000))
    },
    {
      name: 'Luteal',
      days: lutealDays,
      color: PHASE_COLORS.luteal,
      startDate: formatDate(new Date(cycleStartDate.getTime() + (periodLength + follicularDays + ovulationDays) * 24 * 60 * 60 * 1000)),
      endDate: formatDate(new Date(cycleStartDate.getTime() + (cycleLength - 1) * 24 * 60 * 60 * 1000))
    }
  ];

  // Calculate progress for each phase
  const calculatePhaseProgress = (phaseName: string): number => {
    // 🚫 FIXED: Calculate actual current cycle day based on today vs cycle start date
    const today = new Date();
    const cycleStart = new Date(currentCycleStatus.cycleStartDate);
    
    // Calculate days between cycle start and today (1-based)
    const timeDiff = today.getTime() - cycleStart.getTime();
    const actualCurrentDay = Math.floor(timeDiff / (1000 * 60 * 60 * 24)) + 1;
    
    console.log(`🔍 Progress calculation - Cycle start: ${cycleStart.toDateString()}, Today: ${today.toDateString()}, Actual current day: ${actualCurrentDay}, Service reported day: ${currentCycleStatus.cycleDay}`);
    
    // Find the phase object
    const phase = phases.find(p => p.name === phaseName);
    if (!phase) return 0;
    
    // Calculate what cycle day this phase starts and ends
    let phaseStartDay = 1;
    let accumulatedDays = 0;
    
    for (const p of phases) {
      if (p.name === phaseName) {
        phaseStartDay = accumulatedDays + 1;
        break;
      }
      accumulatedDays += p.days;
    }
    
    const phaseEndDay = phaseStartDay + phase.days - 1;
    
    console.log(`🔍 Phase ${phaseName}: days ${phaseStartDay}-${phaseEndDay}, actualCurrentDay: ${actualCurrentDay}`);
    
    // Check if we're currently in this phase
    const isCurrentPhase = actualCurrentDay >= phaseStartDay && actualCurrentDay <= phaseEndDay;
    
    if (isCurrentPhase) {
      // Calculate progress within the current phase
      const dayWithinPhase = actualCurrentDay - phaseStartDay + 1;
      const progress = Math.min(1, dayWithinPhase / phase.days);
      console.log(`✅ In phase ${phaseName}: day ${dayWithinPhase}/${phase.days}, progress: ${progress.toFixed(2)}`);
      return progress;
    } else if (actualCurrentDay > phaseEndDay) {
      // Phase is completed
      console.log(`✅ Phase ${phaseName} completed (day ${actualCurrentDay} > ${phaseEndDay})`);
      return 1;
    } else {
      // Phase hasn't started yet
      console.log(`⏳ Phase ${phaseName} not started yet (day ${actualCurrentDay} < ${phaseStartDay})`);
      return 0;
    }
  };

  const phaseProgresses = phases.map(phase => ({
    name: phase.name,
    progress: calculatePhaseProgress(phase.name)
  }));

  // Get current phase name and color based on actual cycle day calculation
  const getCurrentPhaseName = (): PhaseInfo => {
    // 🚫 FIXED: Calculate actual current cycle day to determine correct phase
    const today = new Date();
    const cycleStart = new Date(currentCycleStatus.cycleStartDate);
    const timeDiff = today.getTime() - cycleStart.getTime();
    const actualCurrentDay = Math.floor(timeDiff / (1000 * 60 * 60 * 24)) + 1;
    
    console.log(`🔍 Current phase detection - Actual day: ${actualCurrentDay}, Service phase: ${currentCycleStatus.phase}`);
    
    // Determine phase based on actual cycle day
    if (actualCurrentDay <= periodLength) {
      console.log(`✅ In Menstrual phase (day ${actualCurrentDay}/${periodLength})`);
      return { name: 'Menstrual', color: PHASE_COLORS.menstrual };
    } else if (actualCurrentDay <= periodLength + follicularDays) {
      console.log(`✅ In Follicular phase (day ${actualCurrentDay} of ${periodLength + follicularDays})`);
      return { name: 'Follicular', color: PHASE_COLORS.follicular };
    } else if (actualCurrentDay <= periodLength + follicularDays + ovulationDays) {
      console.log(`✅ In Ovulation phase (day ${actualCurrentDay} of ${periodLength + follicularDays + ovulationDays})`);
      return { name: 'Ovulation', color: PHASE_COLORS.ovulation };
    } else {
      console.log(`✅ In Luteal phase (day ${actualCurrentDay})`);
      return { name: 'Luteal', color: PHASE_COLORS.luteal };
    }
  };

  const currentPhaseInfo = getCurrentPhaseName();
  const currentPhase = currentPhaseInfo.name;
  const currentPhaseColor = currentPhaseInfo.color;

  // Loading state
  if (isLoading) {
    return (
      <View style={[styles.container, { minHeight: 200 }]}>
        <Text style={styles.title}>Cycle Phases</Text>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading cycle phase data...</Text>
        </View>
      </View>
    );
  }

  // Error state
  if (loadError) {
    return (
      <View style={[styles.container, { minHeight: 200 }]}>
        <Text style={styles.title}>Cycle Phases</Text>
        <View style={styles.loadingContainer}>
          <Text style={styles.errorText}>{loadError}</Text>
        </View>
      </View>
    );
  }

  // Main render with phases visualization
  return (
    <View style={[styles.container, { minHeight: 200 }]}>
      <Text style={styles.title}>
        Cycle Phases
        {currentCycleStatus.confidence && (
          <Text style={styles.confidence}>
            {' '}(Confidence: {currentCycleStatus.confidence})
          </Text>
        )}
      </Text>
      <View style={styles.phasesContainer}>
        {phases.map((phase, index) => {
          const phaseProgress = phaseProgresses.find(p => p.name === phase.name)?.progress || 0;
          const isCurrentPhase = phase.name === currentPhase;
          
          return (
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
                  
                  {/* Active Phase Dot */}
                  {isCurrentPhase && (
                    <View style={[styles.currentPhaseIndicator, { backgroundColor: phase.color }]} />
                  )}
                </View>
              </View>
              
              {/* Phase Name and Date Range */}
              <Text style={[
                styles.phaseName,
                isCurrentPhase && { 
                  fontWeight: 'bold',
                  color: phase.color
                }
              ]}>
                {phase.name}
              </Text>
              <Text style={styles.phaseDates}>
                {phase.startDate} - {phase.endDate}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F7F2FA',
    borderRadius: 10,
    padding: 15,
    paddingBottom: 20,
    marginBottom: 24,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
    paddingHorizontal: 5,
  },
  phasesContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginHorizontal: -12,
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
  currentPhaseIndicator: {
    position: 'absolute',
    bottom: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 30,
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  errorText: {
    fontSize: 16,
    color: '#d32f2f',
    textAlign: 'center',
  },
  confidence: {
    fontSize: 12,
    color: '#666',
    fontWeight: 'normal'
  },
});

export default CyclePhasesView;