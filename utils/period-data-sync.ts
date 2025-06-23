/**
 * Period Data Synchronization Utility
 * 
 * This utility provides a centralized way to generate period data that can be shared
 * between different calendar components to ensure perfect synchronization.
 * 
 * Based on the generatePeriodDates logic from CycleCalendarView.tsx
 */

import { DailyCycleData } from '@/sevices/monthly-period.service';

interface PeriodDataResult {
  historical: string[];
  predictive: string[];
}

interface GeneratePeriodDataOptions {
  // Monthly data from cache
  cachedMonthlyData?: any;
  hasMonthlyData?: boolean;
  
  // Cycle parameters
  cycleLength: number;
  periodLength: number;
  cycleStartDate?: Date | null;
  
  // Viewing context
  viewingYear: number;
  viewingMonth: number;
  isViewingHistorical: boolean;
  
  // Profile settings
  isPredictionsEnabled: boolean;
  mostRecentHistoricalDate?: string | null;
  
  // Utility functions
  getMonthlyDataFromCache: (year: number, month: number) => any;
  formatDateToLocalYMD: (date: Date) => string;
}

/**
 * Generate period data for calendar synchronization
 * [RESTORED] Prediction logic restored to fix calendar display
 */
export const generateSynchronizedPeriodData = (options: GeneratePeriodDataOptions): PeriodDataResult => {
  const {
    cachedMonthlyData,
    hasMonthlyData,
    cycleLength,
    periodLength,
    cycleStartDate,
    viewingYear,
    viewingMonth,
    isViewingHistorical,
    isPredictionsEnabled,
    mostRecentHistoricalDate,
    getMonthlyDataFromCache,
    formatDateToLocalYMD
  } = options;

  const result = {
    historical: [] as string[],
    predictive: [] as string[]
  };

  // Extract historical data from cached monthly data
  if (hasMonthlyData && cachedMonthlyData && cachedMonthlyData.dailyRecords) {
    // Get all historical period days first
    const allHistoricalDays = cachedMonthlyData.dailyRecords
      .filter((record: DailyCycleData) => record.isPeriodDay)
      .map((record: DailyCycleData) => {
        // Convert from T12Z format to YYYY-MM-DD for calendar display
        const date = new Date(record.date);
        return formatDateToLocalYMD(date);
      });
      
    // Filter for current viewing month
    const monthStart = new Date(viewingYear, viewingMonth - 1, 1);
    const monthEnd = new Date(viewingYear, viewingMonth, 0);
    
    result.historical = allHistoricalDays.filter((dateStr: string) => {
      const date = new Date(dateStr);
      return date >= monthStart && date <= monthEnd;
    });
  }

  // Generate predictive data if predictions are enabled
  if (isPredictionsEnabled) {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Set to start of day for accurate comparison
    
    // Always base calculations on most recent historical date if available
    let predictionStartDate: Date | null = null;
    let predictionCycleLength = cycleLength;
    let predictionPeriodLength = periodLength;

    if (mostRecentHistoricalDate) {
      // Use most recent historical date as our primary reference point
      const mostRecentDate = new Date(mostRecentHistoricalDate);
      predictionStartDate = new Date(mostRecentDate);
      
      // Calculate the next period start date from the most recent historical date
      predictionStartDate.setDate(mostRecentDate.getDate() + cycleLength);
    } else if (cycleStartDate) {
      // Fallback to cycleStartDate only if no historical date is available
      predictionStartDate = new Date(cycleStartDate);
    }

    // If we have a valid start date for predictions, generate the next cycles
    if (predictionStartDate) {
      const monthStart = new Date(viewingYear, viewingMonth - 1, 1);
      const monthEnd = new Date(viewingYear, viewingMonth, 0);

      // Generate predictions for next 3 cycles
      for (let cycle = 0; cycle <= 3; cycle++) {
        const cycleStart = new Date(predictionStartDate);
        cycleStart.setDate(predictionStartDate.getDate() + (cycle * predictionCycleLength));
        
        for (let day = 0; day < predictionPeriodLength; day++) {
          const periodDate = new Date(cycleStart);
          periodDate.setDate(cycleStart.getDate() + day);
          
          // UPDATED: Only include dates that:
          // 1. Fall within the viewing month
          // 2. Aren't already in historical data
          // 3. Are TODAY or FUTURE dates (not in the past)
          if (periodDate >= monthStart && 
              periodDate <= monthEnd && 
              !result.historical.includes(formatDateToLocalYMD(periodDate)) &&
              periodDate >= today) { // <-- NEW CONDITION: only future dates
            result.predictive.push(formatDateToLocalYMD(periodDate));
          }
        }
      }
    }
  }
  
  return result;
};

/**
 * Helper function to format date to local YYYY-MM-DD string
 * Replicates the formatDateToLocalYMD function used in calendar components
 */
export const formatDateToLocalYMD = (date: Date): string => {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
};
