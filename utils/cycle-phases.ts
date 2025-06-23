export interface CyclePhase {
  name: 'menstrual' | 'follicular' | 'ovulatory' | 'luteal';
  days: number;
}

export const calculateCyclePhases = (cycleLength: number, periodLength: number): CyclePhase[] => {
  // Ensure reasonable values
  const validCycleLength = Math.min(Math.max(cycleLength, 21), 45);
  const validPeriodLength = Math.min(Math.max(periodLength, 2), 8);
  
  // Calculate luteal phase (typically ~14 days)
  const lutealPhaseDays = 14;
  
  // Calculate ovulatory phase (typically 5 days)
  const ovulatoryPhaseDays = 5;
  
  // Follicular phase is the remainder after accounting for menstrual and luteal phases
  const follicularPhaseDays = validCycleLength - validPeriodLength - ovulatoryPhaseDays - lutealPhaseDays;
  
  // Adjust if follicular phase is too short
  const adjustedFollicularPhaseDays = Math.max(follicularPhaseDays, 3);
  
  return [
    {
      name: 'menstrual',
      days: validPeriodLength
    },
    {
      name: 'follicular',
      days: adjustedFollicularPhaseDays
    },
    {
      name: 'ovulatory',
      days: ovulatoryPhaseDays
    },
    {
      name: 'luteal',
      days: lutealPhaseDays
    }
  ];
};

export const calculateTotalCycleDays = (phases: CyclePhase[]): number => {
  return phases.reduce((sum, phase) => sum + phase.days, 0);
};