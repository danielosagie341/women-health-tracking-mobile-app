import React from 'react';
import { View, Text, StyleSheet, Dimensions, ScrollView } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { groupPeriodDaysIntoCycles } from '../utils/period-length-calculator';
import { useUserProfile } from '@/context/profile_context';

const { width } = Dimensions.get('window');

const PHASE_COLORS = {
  Menstrual: '#E091E0',
  Follicular: '#9976A7',
  Ovulatory: 'blue',
  MostFertile: '#70C1B3',
  Luteal: '#F9C74F',
};

const formatDate = (date: string | Date | undefined): string => {
  if (!date) return '?';
  const d = typeof date === "string" ? new Date(date) : date;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}`;
};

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
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={color}
        strokeWidth={strokeWidth}
        fill="transparent"
        opacity={0.2}
      />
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

const CyclePhasesView = () => {
  const { monthlyDataCache, userProfile } = useUserProfile();

  // Gather all period days from all months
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

  if (!periodLength || !lastPeriodStart) {
    return (
      <View style={[styles.container, { minHeight: 200 }]}> </View>
    );
  }

  // Calculate phase dates
  const periodStart = new Date(lastPeriodStart);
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
      name: 'Predicted Ovulation',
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

  // Calculate progress for each phase (today's date)
  const today = new Date();
  const phaseProgresses = phases.map(phase => {
    if (today < phase.startDate) return { name: phase.name, progress: 0 };
    if (today > phase.endDate) return { name: phase.name, progress: 1 };
    const total = (phase.endDate.getTime() - phase.startDate.getTime()) / (1000 * 60 * 60 * 24) + 1;
    const elapsed = (today.getTime() - phase.startDate.getTime()) / (1000 * 60 * 60 * 24) + 1;
    return { name: phase.name, progress: Math.min(1, Math.max(0, elapsed / total)) };
  });

  // Determine current phase(s) (can be multiple due to overlaps)
  const currentPhases = phases.filter(
    phase => today >= phase.startDate && today <= phase.endDate
  ).map(phase => phase.name);


return (
  <View style={[styles.container, { minHeight: 200 }]}>
    <Text style={styles.title}>Cycle Phases</Text>
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.phasesScrollContainer}
    >
      <View style={styles.phasesContainer}>
        {phases.map((phase, index) => {
          const phaseProgress = phaseProgresses.find(p => p.name === phase.name)?.progress || 0;
          const isCurrentPhase = currentPhases.includes(phase.name);
          return (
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
                  {isCurrentPhase && (
                    <View style={[styles.currentPhaseIndicator, { backgroundColor: phase.color }]} />
                  )}
                </View>
              </View>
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
                {formatDate(phase.startDate) === formatDate(phase.endDate)
                  ? formatDate(phase.startDate)
                  : `${formatDate(phase.startDate)} - ${formatDate(phase.endDate)}`}
              </Text>
            </View>
          );
        })}
      </View>
    </ScrollView>
    {currentPhases.length > 0 && (
      <Text style={{ textAlign: 'center', marginTop: 8, color: '#9976A7' }}>
        Current phase{currentPhases.length > 1 ? 's' : ''}: {currentPhases.join(', ')}
      </Text>
    )}
  </View>
);
};

const styles = StyleSheet.create({
  // ...same as before...
  container: {
    backgroundColor: '#F7F2FA',
    borderRadius: 10,
    paddingVertical: 10,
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
    paddingHorizontal: 1,
    marginHorizontal: 0,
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
  },phasesScrollContainer: {
  paddingLeft: 4,
  paddingRight: 4,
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