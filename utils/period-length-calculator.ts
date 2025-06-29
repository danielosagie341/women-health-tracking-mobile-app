/**
 * Shared utility for calculating actual period length across month boundaries
 * This ensures consistent period length calculations throughout the app
 */

export interface MonthlyData {
  periodLength?: number;
  dailyRecords?: Array<{
    date: string;
    isPeriodDay: boolean;
  }>;
  actualPeriodStartDate?: string;
}

export interface PeriodLengthCalculatorParams {
  getMonthlyDataFromCache: (year: number, month: number) => MonthlyData | null;
  userProfilePeriodLength: string;
}

/**
 * Calculate actual period length from historical data, handling cross-month periods
 * Updated to align with enhanced period combining logic
 */
export const calculateActualPeriodLength = ({
  getMonthlyDataFromCache,
  userProfilePeriodLength
}: PeriodLengthCalculatorParams): string => {
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth() + 1;
  
  // First, check if current monthly data has a calculated period length
  const currentMonthlyData = getMonthlyDataFromCache(currentYear, currentMonth);
  
  if (currentMonthlyData?.periodLength) {
    console.log("✅ Using period length from current monthly data:", currentMonthlyData.periodLength);
    return `${currentMonthlyData.periodLength} days`;
  }
  
  // Enhanced logic: Find the longest period cycle across multiple months
  // This aligns with the enhanced period combining logic in profile context
  const monthsToCheck = [
    { year: currentYear, month: currentMonth },
    { year: currentMonth === 1 ? currentYear - 1 : currentYear, month: currentMonth === 1 ? 12 : currentMonth - 1 },
    { year: currentMonth <= 2 ? currentYear - 1 : currentYear, month: currentMonth <= 2 ? (currentMonth === 1 ? 11 : 12) : currentMonth - 2 }
  ];
  
  // Collect all period days from the last 3 months
  const allPeriodDays: Date[] = [];
  
  for (const { year, month } of monthsToCheck) {
    const monthData = getMonthlyDataFromCache(year, month);
    if (monthData?.dailyRecords) {
      const periodDaysInMonth = monthData.dailyRecords
        .filter(record => record.isPeriodDay)
        .map(record => new Date(record.date));
      
      allPeriodDays.push(...periodDaysInMonth);
    }
  }
  
  if (allPeriodDays.length === 0) {
    console.log("⚠️ No period days found, falling back to user profile period length:", userProfilePeriodLength);
    return userProfilePeriodLength || '5 days';
  }
  
  // Sort period days by date (ascending)
  allPeriodDays.sort((a, b) => a.getTime() - b.getTime());
  
  console.log("🔍 All period days found across months:", {
    totalDays: allPeriodDays.length,
    periodDaysAsStrings: allPeriodDays.map(d => d.toISOString().split('T')[0])
  });
  
  // Enhanced period cycle detection logic (matches profile context logic)
  const periodCycles: Array<{startDate: Date, endDate: Date, length: number}> = [];
  
  if (allPeriodDays.length === 1) {
    // Single period day
    periodCycles.push({
      startDate: allPeriodDays[0],
      endDate: allPeriodDays[0],
      length: 1
    });
  } else {
    // Group consecutive period days into cycles
    let currentCycle = [allPeriodDays[0]];

    for (let i = 1; i < allPeriodDays.length; i++) {
      const prevDay = allPeriodDays[i - 1];
      const currentDay = allPeriodDays[i];
      const dayDifference = (currentDay.getTime() - prevDay.getTime()) / (1000 * 60 * 60 * 24);

      if (dayDifference <= 1.5) { // Allow for small time differences (consecutive days)
        currentCycle.push(currentDay);
      } else {
        // Gap found - finish current cycle and start new one
        if (currentCycle.length > 0) {
          periodCycles.push({
            startDate: currentCycle[0],
            endDate: currentCycle[currentCycle.length - 1],
            length: currentCycle.length
          });
        }
        currentCycle = [currentDay];
      }
    }

    // Add the last cycle
    if (currentCycle.length > 0) {
      periodCycles.push({
        startDate: currentCycle[0],
        endDate: currentCycle[currentCycle.length - 1],
        length: currentCycle.length
      });
    }
  }
  
  console.log("🔗 Period cycles identified:", periodCycles.map(cycle => ({
    startDate: cycle.startDate.toISOString().split('T')[0],
    endDate: cycle.endDate.toISOString().split('T')[0],
    length: cycle.length
  })));
  
  // Select the longest cycle as primary (or earliest if same length)
  // This matches the enhanced period combining logic
  let primaryCycle;
  
  if (periodCycles.length === 1) {
    primaryCycle = periodCycles[0];
    console.log("📅 Single period cycle found - using as primary");
  } else {
    primaryCycle = periodCycles.reduce((longest, current) => {
      if (current.length > longest.length) {
        return current;
      } else if (current.length === longest.length) {
        // Same length - use the earlier one
        return current.startDate < longest.startDate ? current : longest;
      }
      return longest;
    });
    
    console.log("🔧 Multiple period cycles found - selected primary cycle:", {
      selectedStart: primaryCycle.startDate.toISOString().split('T')[0],
      selectedLength: primaryCycle.length,
      reason: "longest cycle (or earliest if tied)",
      allCycles: periodCycles.map(c => ({
        start: c.startDate.toISOString().split('T')[0],
        length: c.length
      }))
    });
  }
  
  console.log("✅ Calculated period length from primary cycle:", primaryCycle.length);
  return `${primaryCycle.length} days`;
};

/**
 * Group period days into cycles based on gaps (default: >1.5 days = new cycle)
 * Returns an array of { startDate, endDate, length, days: Date[] }
 */
export function groupPeriodDaysIntoCycles(periodDays: Date[], maxGapDays: number = 1) {
  if (periodDays.length === 0) return [];
  // Sort ascending
  const sorted = [...periodDays].sort((a, b) => a.getTime() - b.getTime());
  const cycles: Array<{ startDate: Date, endDate: Date, length: number, days: Date[] }> = [];
  let currentCycle: Date[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const gap = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24);
    if (gap <= maxGapDays) {
      currentCycle.push(curr);
    } else {
      cycles.push({
        startDate: currentCycle[0],
        endDate: currentCycle[currentCycle.length - 1],
        length: currentCycle.length,
        days: [...currentCycle],
      });
      currentCycle = [curr];
    }
  }
  // Push the last cycle
  if (currentCycle.length > 0) {
    cycles.push({
      startDate: currentCycle[0],
      endDate: currentCycle[currentCycle.length - 1],
      length: currentCycle.length,
      days: [...currentCycle],
    });
  }
  return cycles;
}

/**
 * Calculate actual period length and cycle length using grouped cycles
 * Returns { periodLength, cycleLength, lastPeriodStart, prevPeriodStart }
 */
export function getCurrentPeriodAndCycleInfo(allPeriodDays: Date[]): {
  periodLength: number;
  cycleLength: number | null;
  lastPeriodStart: Date | null;
  prevPeriodStart: Date | null;
} {
  const cycles = groupPeriodDaysIntoCycles(allPeriodDays);
  if (cycles.length === 0) {
    return { periodLength: 0, cycleLength: null, lastPeriodStart: null, prevPeriodStart: null };
  }
  const last = cycles[cycles.length - 1];
  const prev = cycles.length > 1 ? cycles[cycles.length - 2] : null;
  const cycleLength = prev ? Math.round((last.startDate.getTime() - prev.startDate.getTime()) / (1000 * 60 * 60 * 24)) : null;
  return {
    periodLength: last.length,
    cycleLength,
    lastPeriodStart: last.startDate,
    prevPeriodStart: prev ? prev.startDate : null,
  };
}
