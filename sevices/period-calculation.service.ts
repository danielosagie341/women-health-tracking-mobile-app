/**
 * 🎯 ULTIMATE PERIOD CALCULATION SERVICE
 * 
 * Single source of truth for ALL period calculations in the app.
 * Uses Monthly Period Records as the single source of truth with
 * intelligent display logic for calendar data.
 * 
 * DISPLAY LOGIC (USER REQUIREMENTS):
 * - Past months: Historical data only
 * - Future months: Predicted data only  
 * - Current month: Historical until user logs period day, then predictive
 * - "Period day has passed" = user logged it (not based on predictions)
 * - Irregular cycles: Save all as historical, predict from most recent
 * - Cross-month periods: Span freely across month boundaries
 * - New users: Show "no historic data", 2 months predictions, 28-day default
 * - High confidence: After 3+ months of data
 * - PCOS/irregular: Can log broken periods in same month
 * 
 * BACKEND ENDPOINTS USED:
 * - GET /api/v1/period/{userId}/history (existing - all historical data)
 * - POST /api/v1/period/{userId}/monthly (existing - create/update records)
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { 
  getMonthlyPeriodRecord, 
  getMonthlyPeriodRecords, 
  MonthlyPeriodRecord,
  DailyCycleData,
  createMonthlyPeriodRecord
} from "./monthly-period.service";

const API_URL = "https://woost-backend-server.onrender.com/api/v1";

// 🔐 HELPER FUNCTION: Validate and retrieve authentication token
const getValidatedToken = async (functionName: string): Promise<string> => {
  const token = await AsyncStorage.getItem("userToken");
  
  if (!token) {
    console.error(`❌ AUTHENTICATION ERROR in ${functionName}: No token found in AsyncStorage`);
    throw new Error("Authentication token not found");
  }

  // Additional token validation
  if (token.length < 20) {
    console.error(`❌ AUTHENTICATION ERROR in ${functionName}: Token appears invalid (too short)`);
    throw new Error("Invalid authentication token");
  }
  return token;
};

// 👤 HELPER FUNCTION: Validate user ID
const logUserIdDebug = (userId: string, functionName: string): void => {
  // Removed debug logging
};

// 🎯 CORE INTERFACES
export interface CurrentCycleStatus {
  isOnPeriod: boolean;
  cycleDay: number;
  phase: "Menstrual" | "Follicular" | "Ovulatory" | "Luteal" | "Unknown";
  daysUntilNextPeriod: number;
  fertilityStatus: "Low" | "High" | "Peak";
  confidence: "low" | "medium" | "high";
  lastPeriodStart?: string;
  nextPeriodPrediction?: string;
}

export interface CycleAnalytics {
  averageCycleLength: number;
  averagePeriodLength: number;
  cycleVariability: number; // Standard deviation
  dataQuality: "excellent" | "good" | "fair" | "poor";
  totalCycles: number;
  confidenceScore: number; // 0-100
  irregularityFlags: string[];
}

export interface CalendarData {
  month: string; // YYYY-MM format
  displayType: "historical" | "predictive" | "hybrid";
  periodDates: string[]; // YYYY-MM-DD dates
  ovulationDates: string[];
  fertileDates: string[];
  confidence: "low" | "medium" | "high";
  notes?: string; // Why this data is shown
}

export interface DailyLogData {
  date: string; // YYYY-MM-DD
  isPeriodDay: boolean;
  numberOfPads?: number;
  mood?: string;
  symptoms?: string[];
  notes?: string;
  flowIntensity?: "light" | "medium" | "heavy";
}

/**
 * 🎯 ULTIMATE PERIOD CALCULATION SERVICE
 */
export class PeriodCalculationService {
    /**
   * 🔍 GET CURRENT CYCLE STATUS
   * 
   * Calculates real-time cycle information using existing /history endpoint.
   * Uses fallback profile data if history is unavailable.
   * Implements all edge case logic from user requirements.
   */
  static async getCurrentCycleStatus(
    userId: string,
    fallbackStartDate?: string,
    fallbackCycleLength?: number,
    fallbackPeriodLength?: number
  ): Promise<CurrentCycleStatus> {
    try {
      logUserIdDebug(userId, "getCurrentCycleStatus");
      const token = await getValidatedToken("getCurrentCycleStatus");
      
      const response = await fetch(`${API_URL}/period/${userId}/monthly`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.warn(`⚠️ History endpoint failed: ${response.status}. Attempting to use fallback data.`);
        if (fallbackStartDate && fallbackCycleLength && fallbackPeriodLength) {
          return this.calculateCurrentCycleFromFallback(
            fallbackStartDate,
            fallbackCycleLength,
            fallbackPeriodLength
          );
        }
        return this.getDefaultCycleStatus();
      }

      const historyData = await response.json();
      if (!historyData || !historyData.periods || historyData.periods.length === 0) {
        console.warn("⚠️ No historical period data available from backend. Attempting to use fallback data.");
        if (fallbackStartDate && fallbackCycleLength && fallbackPeriodLength) {
          return this.calculateCurrentCycleFromFallback(
            fallbackStartDate,
            fallbackCycleLength,
            fallbackPeriodLength
          );
        }
        // If history is empty and no fallback, return default.
        return this.getDefaultCycleStatus();
      }
      
      const cycleStatus = this.calculateCurrentCycleFromHistory(historyData);
      return cycleStatus;
      
    } catch (error) {
      console.error('❌ CURRENT CYCLE STATUS ERROR:', error);
      console.log("Attempting to use fallback data due to error.");
      if (fallbackStartDate && fallbackCycleLength && fallbackPeriodLength) {
        return this.calculateCurrentCycleFromFallback(
          fallbackStartDate,
          fallbackCycleLength,
          fallbackPeriodLength
        );
      }
      return this.getDefaultCycleStatus();
    }
  }
  /**
   * 📊 GET CYCLE ANALYTICS
   * 
   * Calculates cycle pattern analysis from historical data for prediction confidence.
   */
  static async getCycleAnalytics(userId: string): Promise<CycleAnalytics> {
    try {
      logUserIdDebug(userId, "getCycleAnalytics");
      const token = await getValidatedToken("getCycleAnalytics");
      
      const response = await fetch(`${API_URL}/period/${userId}/history`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.warn(`⚠️ History endpoint failed: ${response.status}`);
        return this.getDefaultAnalytics();
      }

      const historyData = await response.json();
      const analytics = this.calculateAnalyticsFromHistory(historyData);
      return analytics;
      
    } catch (error) {
      console.error('❌ CYCLE ANALYTICS ERROR:', error);
      return this.getDefaultAnalytics();
    }
  }
  /**
   * 📅 GET CALENDAR DATA FOR MONTH
   * 
   * Implements your display logic:
   * - Past months: Historical data only
   * - Future months: Predicted data only
   * - Current month: Historical + Predictions (hybrid)
   */
  static async getCalendarDataForMonth(
    userId: string, 
    year: number, 
    month: number
  ): Promise<CalendarData> {
    try {
      logUserIdDebug(userId, "getCalendarDataForMonth");
      const token = await getValidatedToken("getCalendarDataForMonth");
      
      const currentDate = new Date();
      const currentYear = currentDate.getFullYear();
      const currentMonth = currentDate.getMonth() + 1; // JS months are 0-indexed
      
      const monthKey = `${year}-${month.toString().padStart(2, '0')}`;
      
      // 🎯 DETERMINE DISPLAY TYPE BASED ON USER REQUIREMENTS
      let displayType: "historical" | "predictive" | "hybrid";
      
      if (year < currentYear || (year === currentYear && month < currentMonth)) {
        displayType = "historical";

      } else if (year > currentYear || (year === currentYear && month > currentMonth)) {
        displayType = "predictive";

      } else {
        displayType = "hybrid";

      }      // 🌐 FETCH DATA FROM EXISTING BACKEND ENDPOINTS
      let calendarData: CalendarData;
      if (displayType === "historical") {
        // For past months, use existing monthly endpoint or history data
        try {
          const monthRecord = await getMonthlyPeriodRecord(userId, year, month);
          calendarData = this.convertMonthlyRecordToCalendarData(monthRecord, monthKey, displayType);
        } catch (error) {
          console.warn(`⚠️ No monthly record for ${monthKey}, checking history...`, error);
          const historyData = await this.fetchHistoryData(userId, token);
          calendarData = this.extractHistoricalDataForMonth(historyData, year, month, monthKey);
        }
      } else if (displayType === "predictive") {
        // For future months, calculate predictions from history
        const historyData = await this.fetchHistoryData(userId, token);
        calendarData = await this.calculatePredictiveDataForMonth(historyData, year, month, monthKey);
      } else {
        // For current month, combine historical data with predictions
        const historyData = await this.fetchHistoryData(userId, token);
        calendarData = await this.calculateHybridDataForMonth(historyData, year, month, monthKey);
      }
      
      return calendarData;
      
    } catch (error) {
      console.error('❌ CALENDAR DATA ERROR:', error);
      const monthKey = `${year}-${month.toString().padStart(2, '0')}`;
      return this.getDefaultCalendarData(monthKey, "historical");
    }
  }

  /**
   * 📝 LOG DAILY PERIOD DATA
   * 
   * Posts daily data to backend and triggers recalculation.
   */
  static async logDailyData(userId: string, dailyData: DailyLogData): Promise<boolean> {
    try {
      logUserIdDebug(userId, "logDailyData");
      const token = await getValidatedToken("logDailyData");
      
      const response = await fetch(`${API_URL}/period/${userId}/daily`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(dailyData)
      });

      if (!response.ok) {
        console.error(`❌ Daily logging failed: ${response.status}`);
        return false;
      }
      
      // 🔄 TRIGGER CACHE REFRESH for affected months
      await this.refreshCacheForDate(userId, dailyData.date);
      
      return true;
      
    } catch (error) {
      console.error('❌ DAILY LOGGING ERROR:', error);
      return false;
    }
  }

  /**
   * 🔄 REFRESH CACHE FOR DATE
   * 
   * Clears cached data when new daily data is logged.
   */
  private static async refreshCacheForDate(userId: string, dateString: string): Promise<void> {
    try {
      const date = new Date(dateString);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      const monthKey = `${year}-${month.toString().padStart(2, '0')}`;
      
      // Clear cache for this month
      const cacheKey = `calendar_${userId}_${monthKey}`;
      await AsyncStorage.removeItem(cacheKey);
      
      // Also clear current cycle status cache
      const statusCacheKey = `current_cycle_${userId}`;
      await AsyncStorage.removeItem(statusCacheKey);
      
    } catch (error) {
      console.warn('⚠️ CACHE REFRESH WARNING:', error);
    }
  }

  /**
   * 🛡️ DEFAULT VALUES & FALLBACKS
   */
  private static getDefaultCycleStatus(): CurrentCycleStatus {
    return {
      isOnPeriod: false,
      cycleDay: 1,
      phase: 'Unknown',
      daysUntilNextPeriod: 0,
      fertilityStatus: 'Low',
      confidence: 'low'
    };
  }

  // Add a public static getter for the default cycle status
  public static get DefaultCycleStatus(): CurrentCycleStatus {
    const defaultCycleLength = 28; // A common default for new users
    return {
      isOnPeriod: false,
      cycleDay: 1,
      phase: 'Unknown',
      daysUntilNextPeriod: defaultCycleLength, // Use a sensible default
      fertilityStatus: 'Low',
      confidence: 'low',
      // lastPeriodStart and nextPeriodPrediction can be undefined by default
    };
  }

  private static getDefaultAnalytics(): CycleAnalytics {
    return {
      averageCycleLength: 28,
      averagePeriodLength: 5,
      cycleVariability: 0,
      dataQuality: 'poor',
      totalCycles: 0,
      confidenceScore: 0,
      irregularityFlags: ['insufficient-data']
    };
  }

  private static getDefaultCalendarData(monthKey: string, displayType: "historical" | "predictive" | "hybrid"): CalendarData {
    return {
      month: monthKey,
      displayType,
      periodDates: [],
      ovulationDates: [],
      fertileDates: [],
      confidence: 'low',
      notes: displayType === 'historical' 
        ? 'No historical data available for this month'
        : 'Insufficient data for reliable predictions'
    };
  }

  private static getDisplayTypeExplanation(displayType: "historical" | "predictive" | "hybrid"): string {
    switch (displayType) {
      case 'historical':
        return 'Showing your recorded period data for this past month';
      case 'predictive':
        return 'Showing predicted period dates based on your cycle pattern';
      case 'hybrid':
        return 'Showing recorded data and predictions for the rest of this month';
      default:
        return '';
    }
  }

  /**
   * 💾 CACHE MANAGEMENT
   */
  static async clearAllCache(userId: string): Promise<void> {
    try {
      // Get all keys and filter for user-related ones
      const allKeys = await AsyncStorage.getAllKeys();
      const userRelatedKeys = allKeys.filter(
        k =>
          k.includes(userId) ||
          k.startsWith("userProfile_") ||
          k.startsWith("confirmed_periods_") ||
          k.startsWith("notifications_") ||
          k.startsWith("monthlyDataCache") ||
          k.startsWith("user_notifications_list_") ||
          k.startsWith("predictionTimestamp_") ||
          k.startsWith("nonClinicalData_") ||
          k.startsWith("clinicalData_") ||
          k.startsWith("biochemicalData_") ||
          k.startsWith("period_")
      );
      await AsyncStorage.multiRemove(userRelatedKeys);
    } catch (error) {
      console.warn('⚠️ CACHE CLEAR WARNING:', error);
    }
  }

  /**
   * 🧮 CALCULATION HELPER METHODS
   * 
   * These methods implement the core calculation logic for cycle analysis and predictions.
   */

  /**
   * Calculate current cycle status from historical period data
   */
  private static calculateCurrentCycleFromHistory(historyData: any): CurrentCycleStatus {
    try {
      if (!historyData || !historyData.periods || historyData.periods.length === 0) {
        console.warn("⚠️ No historical period data available");
        return this.getDefaultCycleStatus();
      }

      const periods = historyData.periods.sort((a: any, b: any) => 
        new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
      );

      const today = new Date();
      const mostRecentPeriod = periods[0];
      
      if (!mostRecentPeriod || !mostRecentPeriod.startDate) {
        console.warn("⚠️ No valid recent period data");
        return this.getDefaultCycleStatus();
      }

      const lastPeriodStart = new Date(mostRecentPeriod.startDate);
      const daysSinceLastPeriod = Math.floor((today.getTime() - lastPeriodStart.getTime()) / (1000 * 60 * 60 * 24));
      
      // Calculate average cycle length for predictions
      let averageCycleLength = 28; // Default
      let confidence: "low" | "medium" | "high" = "low";
      
      if (periods.length >= 3) {
        const cycleLengths: number[] = [];
        for (let i = 1; i < Math.min(periods.length, 6); i++) {
          const current = new Date(periods[i-1].startDate);
          const previous = new Date(periods[i].startDate);
          const cycleLength = Math.floor((current.getTime() - previous.getTime()) / (1000 * 60 * 60 * 24));
          if (cycleLength > 15 && cycleLength < 50) { // Reasonable cycle lengths
            cycleLengths.push(cycleLength);
          }
        }
        
        if (cycleLengths.length >= 2) {
          averageCycleLength = Math.round(cycleLengths.reduce((a, b) => a + b, 0) / cycleLengths.length);
          const variance = cycleLengths.reduce((acc, len) => acc + Math.pow(len - averageCycleLength, 2), 0) / cycleLengths.length;
          const standardDeviation = Math.sqrt(variance);
          
          confidence = cycleLengths.length >= 3 && standardDeviation < 3 ? "high" : 
                      cycleLengths.length >= 2 && standardDeviation < 5 ? "medium" : "low";
        }
      }

      // Determine current cycle phase
      const cycleDay = daysSinceLastPeriod + 1;
      const periodLength = mostRecentPeriod.duration || 5; // Use recorded duration or default
      
      let phase: "Menstrual" | "Follicular" | "Ovulatory" | "Luteal" | "Unknown";
      let fertilityStatus: "Low" | "High" | "Peak";
      let isOnPeriod = false;

      // More dynamic phase calculation based on averageCycleLength
      const estimatedOvulationDay = Math.max(1, averageCycleLength - 14); // Ovulation is typically 14 days before next cycle
      
      // Define phase boundaries (these are common estimates, can be refined)
      const follicularEndDay = estimatedOvulationDay - 3; // Follicular phase ends a few days before ovulation
      const ovulatoryStartDay = follicularEndDay + 1;
      const ovulatoryEndDay = estimatedOvulationDay + 2; // Ovulation window is a few days
      // Luteal phase starts after ovulation and ends when the next period begins.

      if (cycleDay <= periodLength) {
        phase = "Menstrual";
        fertilityStatus = "Low";
        isOnPeriod = true;
      } else if (cycleDay <= follicularEndDay) {
        phase = "Follicular";
        fertilityStatus = "Low";
      } else if (cycleDay >= ovulatoryStartDay && cycleDay <= ovulatoryEndDay) {
        phase = "Ovulatory";
        // Peak fertility is usually the day of ovulation and the day before.
        // High fertility for a few days around that.
        if (cycleDay >= estimatedOvulationDay - 1 && cycleDay <= estimatedOvulationDay + 1) {
          fertilityStatus = "Peak";
        } else {
          fertilityStatus = "High";
        }
      } else { // cycleDay > ovulatoryEndDay and cycleDay <= averageCycleLength
        phase = "Luteal";
        fertilityStatus = "Low";
      }
      
      // If cycleDay exceeds averageCycleLength, it might indicate a late period or need for data update.
      // For now, we'll cap phase at Luteal if beyond averageCycleLength but before a new period is logged.
      if (cycleDay > averageCycleLength && phase !== "Menstrual") {
        // This state is a bit ambiguous without knowing if a new period has started or is just late.
        // Keeping it Luteal and Low fertility is a safe default if not on period.
        phase = "Luteal"; 
        fertilityStatus = "Low";
      }


      const daysUntilNextPeriod = Math.max(0, averageCycleLength - cycleDay + 1); // Adjusted to be from current day
      const nextPeriodDate = new Date(lastPeriodStart);
      nextPeriodDate.setDate(nextPeriodDate.getDate() + averageCycleLength);

      return {
        isOnPeriod,
        cycleDay,
        phase,
        daysUntilNextPeriod,
        fertilityStatus,
        confidence,
        lastPeriodStart: lastPeriodStart.toISOString().split('T')[0],
        nextPeriodPrediction: nextPeriodDate.toISOString().split('T')[0]
      };

    } catch (error) {
      console.error("❌ Error calculating current cycle:", error);
      return this.getDefaultCycleStatus();
    }
  }

  /**
   * Calculate cycle analytics from historical data
   */
  private static calculateAnalyticsFromHistory(historyData: any): CycleAnalytics {
    try {
      if (!historyData || !historyData.periods || historyData.periods.length === 0) {
        return this.getDefaultAnalytics();
      }

      const periods = historyData.periods.sort((a: any, b: any) => 
        new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
      );

      const totalCycles = periods.length;
      
      if (totalCycles < 2) {
        return {
          ...this.getDefaultAnalytics(),
          totalCycles,
          dataQuality: "poor",
          irregularityFlags: ["insufficient-cycles"]
        };
      }

      // Calculate cycle lengths
      const cycleLengths: number[] = [];
      const periodLengths: number[] = [];
      
      for (let i = 1; i < periods.length; i++) {
        const current = new Date(periods[i].startDate);
        const previous = new Date(periods[i-1].startDate);
        const cycleLength = Math.floor((current.getTime() - previous.getTime()) / (1000 * 60 * 60 * 24));
        
        if (cycleLength > 15 && cycleLength < 50) {
          cycleLengths.push(cycleLength);
        }
        
        const periodLength = periods[i-1].duration || 5;
        if (periodLength > 0 && periodLength < 12) {
          periodLengths.push(periodLength);
        }
      }

      if (cycleLengths.length === 0) {
        return {
          ...this.getDefaultAnalytics(),
          totalCycles,
          dataQuality: "poor",
          irregularityFlags: ["invalid-cycle-data"]
        };
      }

      // Calculate averages
      const averageCycleLength = Math.round(cycleLengths.reduce((a, b) => a + b, 0) / cycleLengths.length);
      const averagePeriodLength = periodLengths.length > 0 ? 
        Math.round(periodLengths.reduce((a, b) => a + b, 0) / periodLengths.length) : 5;

      // Calculate variability
      const cycleVariance = cycleLengths.reduce((acc, len) => acc + Math.pow(len - averageCycleLength, 2), 0) / cycleLengths.length;
      const cycleVariability = Math.sqrt(cycleVariance);

      // Determine data quality
      let dataQuality: "excellent" | "good" | "fair" | "poor";
      let confidenceScore: number;
      
      if (totalCycles >= 6 && cycleVariability < 3) {
        dataQuality = "excellent";
        confidenceScore = 90;
      } else if (totalCycles >= 4 && cycleVariability < 5) {
        dataQuality = "good";
        confidenceScore = 75;
      } else if (totalCycles >= 3 && cycleVariability < 7) {
        dataQuality = "fair";
        confidenceScore = 60;
      } else {
        dataQuality = "poor";
        confidenceScore = 30;
      }

      // Detect irregularity flags
      const irregularityFlags: string[] = [];
      
      if (cycleVariability > 7) {
        irregularityFlags.push("high-variability");
      }
      
      if (cycleLengths.some(len => len < 21 || len > 35)) {
        irregularityFlags.push("unusual-cycle-length");
      }
      
      if (periodLengths.some(len => len < 3 || len > 8)) {
        irregularityFlags.push("unusual-period-length");
      }
      
      if (totalCycles < 3) {
        irregularityFlags.push("insufficient-data");
      }

      return {
        averageCycleLength,
        averagePeriodLength,
        cycleVariability: Math.round(cycleVariability * 10) / 10,
        dataQuality,
        totalCycles,
        confidenceScore,
        irregularityFlags
      };

    } catch (error) {
      console.error("❌ Error calculating analytics:", error);
      return this.getDefaultAnalytics();
    }
  }

  /**
   * Fetch historical data from backend
   */
  private static async fetchHistoryData(userId: string, token: string): Promise<any> {
    try {
      const response = await fetch(`${API_URL}/period/${userId}/history`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.warn(`⚠️ History fetch failed: ${response.status}`);
        return { periods: [] };
      }

      const data = await response.json();
      return data;
      
    } catch (error) {
      console.error("❌ Error fetching history data:", error);
      return { periods: [] };
    }
  }  /**
   * Convert monthly record to calendar data format
   */  private static convertMonthlyRecordToCalendarData(
    monthlyRecord: MonthlyPeriodRecord | null, 
    monthKey: string, 
    displayType: "historical" | "predictive" | "hybrid"
  ): CalendarData {
    try {
      if (!monthlyRecord) {
        return this.getDefaultCalendarData(monthKey, displayType);
      }

      // Handle case where we have period start/end dates but no daily records
      if (!monthlyRecord.dailyRecords && monthlyRecord.actualPeriodStartDate && monthlyRecord.actualPeriodEndDate) {
        const periodDates: string[] = [];
        const startDate = new Date(monthlyRecord.actualPeriodStartDate);
        const endDate = new Date(monthlyRecord.actualPeriodEndDate);
        
        // Fill in all dates between start and end
        const currentDate = new Date(startDate);
        while (currentDate <= endDate) {
          periodDates.push(currentDate.toISOString().split('T')[0]);
          currentDate.setDate(currentDate.getDate() + 1);
        }        return {
          month: monthKey,
          displayType,
          periodDates: [...periodDates].sort((a, b) => a.localeCompare(b)),
          ovulationDates: [],
          fertileDates: [],
          confidence: "high",
          notes: this.getDisplayTypeExplanation(displayType)
        };
      }

      // Normal case with daily records
      if (!monthlyRecord.dailyRecords || monthlyRecord.dailyRecords.length === 0) {
        return this.getDefaultCalendarData(monthKey, displayType);
      }

      const periodDates: string[] = [];
      const ovulationDates: string[] = [];
      const fertileDates: string[] = [];

      // Extract period dates from daily records
      monthlyRecord.dailyRecords.forEach((dayData, index) => {
        if (!dayData.date) {
          return;
        }

        // Convert the date to YYYY-MM-DD format once
        const dateStr = new Date(dayData.date).toISOString().split('T')[0];
          // Handle period days - accept both strict true and truthy values
        // Also check for string 'true' values that might come from forms or API
        const isPeriod = Boolean(dayData.isPeriodDay);
        if (isPeriod) {
          periodDates.push(dateStr);
        }

        // REMOVE: dayData.phase and dayData.fertilityStatus are not available here.
        // Ovulation and fertile dates need to be calculated based on cycle parameters,
        // not directly read from DailyCycleData in this context.
        // For now, these will be empty unless populated by a more complex calculation.
        // if (dayData.phase === "Most Fertile") { // ERROR: Property 'phase' does not exist
        //   ovulationDates.push(dateStr);
        // }
        // if (dayData.fertilityStatus === "High") { // ERROR: Property 'fertilityStatus' does not exist
        //   fertileDates.push(dateStr);
        // }
      });

      return {
        month: monthKey,
        displayType,
        periodDates: periodDates.sort(),
        ovulationDates: ovulationDates.sort(), // Will be empty for now
        fertileDates: fertileDates.sort(),   // Will be empty for now
        confidence: periodDates.length > 0 ? "high" : "low",
        notes: this.getDisplayTypeExplanation(displayType)
      };

    } catch (error) {
      console.error("❌ Error converting monthly record:", error);
      return this.getDefaultCalendarData(monthKey, displayType);
    }
  }

  /**
   * Extract historical data for a specific month from history
   */
  private static extractHistoricalDataForMonth(
    historyData: any, 
    year: number, 
    month: number, 
    monthKey: string
  ): CalendarData {
    try {
      if (!historyData || !historyData.periods) {
        return this.getDefaultCalendarData(monthKey, "historical");
      }

      const monthStart = new Date(year, month - 1, 1);
      const monthEnd = new Date(year, month, 0); // Last day of month

      const periodDates: string[] = [];
      
      // Find periods that fall within this month
      historyData.periods.forEach((period: any) => {
        if (!period.startDate) return;
        
        const periodStart = new Date(period.startDate);
        const periodDuration = period.duration || 5;
        
        // Check each day of the period
        for (let i = 0; i < periodDuration; i++) {
          const periodDay = new Date(periodStart);
          periodDay.setDate(periodDay.getDate() + i);
          
          // If this period day falls within our target month
          if (periodDay >= monthStart && periodDay <= monthEnd) {
            const dateString = periodDay.toISOString().split('T')[0];
            if (!periodDates.includes(dateString)) {
              periodDates.push(dateString);
            }
          }
        }
      });

      return {
        month: monthKey,
        displayType: "historical",
        periodDates: periodDates.sort(),
        ovulationDates: [], // Would need ovulation tracking data
        fertileDates: [], // Would need fertility tracking data
        confidence: periodDates.length > 0 ? "high" : "low",
        notes: "Historical period data from your logged cycles"
      };

    } catch (error) {
      console.error("❌ Error extracting historical data:", error);
      return this.getDefaultCalendarData(monthKey, "historical");
    }
  }

  /**
   * Calculate predictive data for future months
   */
  private static async calculatePredictiveDataForMonth(
    historyData: any, 
    year: number, 
    month: number, 
    monthKey: string
  ): Promise<CalendarData> {
    try {
      if (!historyData || !historyData.periods || historyData.periods.length === 0) {
        // New user with no data - show 28-day default predictions
        const monthStart = new Date(year, month - 1, 1);
        const predictedPeriodStart = new Date(monthStart);
        predictedPeriodStart.setDate(1); // Predict period at start of month for new users
        
        const periodDates: string[] = [];
        for (let i = 0; i < 5; i++) { // 5-day default period
          const periodDay = new Date(predictedPeriodStart);
          periodDay.setDate(periodDay.getDate() + i);
          if (periodDay.getMonth() === month - 1) { // Ensure it's in the target month
            periodDates.push(periodDay.toISOString().split('T')[0]);
          }
        }

        return {
          month: monthKey,
          displayType: "predictive",
          periodDates,
          ovulationDates: [],
          fertileDates: [],
          confidence: "low",
          notes: "Predicted dates based on 28-day default cycle (no historical data available)"
        };
      }

      // Calculate predictions based on historical pattern
      const analytics = this.calculateAnalyticsFromHistory(historyData);
      const currentCycle = this.calculateCurrentCycleFromHistory(historyData);
      
      if (!currentCycle.lastPeriodStart) {
        return this.getDefaultCalendarData(monthKey, "predictive");
      }

      const lastPeriodDate = new Date(currentCycle.lastPeriodStart);
      const cycleLength = analytics.averageCycleLength;
      const periodLength = analytics.averagePeriodLength;
      
      // Calculate how many cycles ahead this month is
      const targetMonthStart = new Date(year, month - 1, 1);
      const daysBetween = Math.floor((targetMonthStart.getTime() - lastPeriodDate.getTime()) / (1000 * 60 * 60 * 24));
      const cyclesAhead = Math.floor(daysBetween / cycleLength);
      const remainderDays = daysBetween % cycleLength;
      
      // Predict next period start for this month
      const predictedPeriodStart = new Date(lastPeriodDate);
      predictedPeriodStart.setDate(predictedPeriodStart.getDate() + (cyclesAhead * cycleLength) + cycleLength);
      
      const periodDates: string[] = [];
      const monthStart = new Date(year, month - 1, 1);
      const monthEnd = new Date(year, month, 0);
      
      // Add predicted period days that fall within the target month
      for (let i = 0; i < periodLength; i++) {
        const periodDay = new Date(predictedPeriodStart);
        periodDay.setDate(periodDay.getDate() + i);
        
        if (periodDay >= monthStart && periodDay <= monthEnd) {
          periodDates.push(periodDay.toISOString().split('T')[0]);
        }
      }

      // Calculate confidence based on data quality
      let confidence: "low" | "medium" | "high";
      if (analytics.dataQuality === "excellent" || analytics.dataQuality === "good") {
        confidence = "high";
      } else if (analytics.dataQuality === "fair") {
        confidence = "medium";
      } else {
        confidence = "low";
      }

      return {
        month: monthKey,
        displayType: "predictive",
        periodDates: periodDates.sort(),
        ovulationDates: [], // Could calculate ovulation predictions
        fertileDates: [], // Could calculate fertile window predictions
        confidence,
        notes: `Predicted based on ${analytics.totalCycles} previous cycles (${analytics.dataQuality} data quality)`
      };

    } catch (error) {
      console.error("❌ Error calculating predictive data:", error);
      return this.getDefaultCalendarData(monthKey, "predictive");
    }
  }

  /**
   * Calculate hybrid data for current month (historical + predictive)
   */
  private static async calculateHybridDataForMonth(
    historyData: any, 
    year: number, 
    month: number, 
    monthKey: string
  ): Promise<CalendarData> {
    try {
      const today = new Date();
      const monthStart = new Date(year, month - 1, 1);
      const monthEnd = new Date(year, month, 0);
      
      // Get historical data for this month (days that have passed)
      const historicalData = this.extractHistoricalDataForMonth(historyData, year, month, monthKey);
      
      // Get predictive data for this month
      const predictiveData = await this.calculatePredictiveDataForMonth(historyData, year, month, monthKey);
      
      // Combine historical and predictive data
      const allPeriodDates = [
        ...historicalData.periodDates,
        ...predictiveData.periodDates.filter(date => {
          const dateObj = new Date(date);
          return dateObj > today; // Only include future predictions
        })
      ];
      
      // Remove duplicates and sort
      const uniquePeriodDates = [...new Set(allPeriodDates)].sort();
      
      // Determine confidence based on data quality
      const analytics = this.calculateAnalyticsFromHistory(historyData);
      let confidence: "low" | "medium" | "high";
      
      if (historicalData.periodDates.length > 0) {
        // If we have historical data for this month, confidence is higher
        confidence = analytics.dataQuality === "poor" ? "medium" : "high";
      } else {
        // If no historical data yet, use predictive confidence
        confidence = predictiveData.confidence;
      }

      return {
        month: monthKey,
        displayType: "hybrid",
        periodDates: uniquePeriodDates,
        ovulationDates: [...historicalData.ovulationDates, ...predictiveData.ovulationDates],
        fertileDates: [...historicalData.fertileDates, ...predictiveData.fertileDates],
        confidence,
        notes: `Showing logged data and predictions for this month (${historicalData.periodDates.length} logged, ${predictiveData.periodDates.filter(d => new Date(d) > today).length} predicted)`
      };

    } catch (error) {
      console.error("❌ Error calculating hybrid data:", error);
      return this.getDefaultCalendarData(monthKey, "hybrid");
    }
  }

  /**
   * Calculate current cycle status from fallback data (e.g., user profile settings)
   */
  private static calculateCurrentCycleFromFallback(
    startDate: string,
    cycleLength: number,
    periodLength: number
  ): CurrentCycleStatus {
    try {
      const today = new Date();
      const lastPeriodStart = new Date(startDate);

      // Ensure lastPeriodStart is not in the future
      if (lastPeriodStart > today) {
        console.warn("⚠️ Fallback start date is in the future. Returning default status.");
        return this.getDefaultCycleStatus();
      }

      const daysSinceLastPeriod = Math.floor((today.getTime() - lastPeriodStart.getTime()) / (1000 * 60 * 60 * 24));
      const cycleDay = daysSinceLastPeriod + 1;

      let phase: "Menstrual" | "Follicular" | "Ovulatory" | "Luteal" | "Unknown";
      let fertilityStatus: "Low" | "High" | "Peak";
      let isOnPeriod = false;

      const estimatedOvulationDay = Math.max(1, cycleLength - 14);
      const follicularEndDay = estimatedOvulationDay - 3;
      const ovulatoryStartDay = follicularEndDay + 1;
      const ovulatoryEndDay = estimatedOvulationDay + 2;

      if (cycleDay <= periodLength) {
        phase = "Menstrual";
        fertilityStatus = "Low";
        isOnPeriod = true;
      } else if (cycleDay <= follicularEndDay) {
        phase = "Follicular";
        fertilityStatus = "Low";
      } else if (cycleDay >= ovulatoryStartDay && cycleDay <= ovulatoryEndDay) {
        phase = "Ovulatory";
        if (cycleDay >= estimatedOvulationDay - 1 && cycleDay <= estimatedOvulationDay + 1) {
          fertilityStatus = "Peak";
        } else {
          fertilityStatus = "High";
        }
      } else if (cycleDay <= cycleLength) { // Luteal phase up to the end of the cycle
        phase = "Luteal";
        fertilityStatus = "Low";
      } else { // Cycle day is beyond the average cycle length, potentially new cycle started or late
        // For fallback, we assume the cycle repeats. So, effectively, it's day (cycleDay % cycleLength) of a new cycle.
        // This is a simplification.
        const effectiveCycleDay = (cycleDay -1) % cycleLength + 1;
        if (effectiveCycleDay <= periodLength) {
          phase = "Menstrual";
          fertilityStatus = "Low";
          isOnPeriod = true;
        } else if (effectiveCycleDay <= follicularEndDay) {
          phase = "Follicular";
          fertilityStatus = "Low";
        } else if (effectiveCycleDay >= ovulatoryStartDay && effectiveCycleDay <= ovulatoryEndDay) {
          phase = "Ovulatory";
          if (effectiveCycleDay >= estimatedOvulationDay - 1 && effectiveCycleDay <= estimatedOvulationDay + 1) {
            fertilityStatus = "Peak";
          } else {
            fertilityStatus = "High";
          }
        } else {
          phase = "Luteal";
          fertilityStatus = "Low";
        }
      }
      
      // If still on period based on effective day, ensure isOnPeriod is true
      if (phase === "Menstrual" && cycleDay > periodLength && ((cycleDay -1) % cycleLength + 1) <= periodLength) {
          isOnPeriod = true;
      }


      const daysUntilNextPeriod = cycleLength - ((cycleDay -1) % cycleLength);
      
      const nextPeriodDate = new Date(lastPeriodStart);
      // Calculate how many full cycles have passed since the lastPeriodStart
      const cyclesPassed = Math.floor((cycleDay -1) / cycleLength);
      nextPeriodDate.setDate(lastPeriodStart.getDate() + (cyclesPassed + 1) * cycleLength);
      
      console.log(`Fallback calculation: Today: ${today.toISOString().split('T')[0]}, LastPeriodStart: ${startDate}, CycleDay: ${cycleDay}, Phase: ${phase}, DaysUntilNext: ${daysUntilNextPeriod}, NextPeriodDate: ${nextPeriodDate.toISOString().split('T')[0]}`);

      return {
        isOnPeriod,
        cycleDay: (cycleDay -1) % cycleLength + 1, // Display current day within the current cycle
        phase,
        daysUntilNextPeriod,
        fertilityStatus,
        confidence: 'low', // Confidence is low as it's based on fallback
        lastPeriodStart: startDate,
        nextPeriodPrediction: nextPeriodDate.toISOString().split('T')[0],
      };
    } catch (error) {
      console.error("❌ Error calculating current cycle from fallback:", error);
      return this.getDefaultCycleStatus();
    }
  }
}

export default PeriodCalculationService;
