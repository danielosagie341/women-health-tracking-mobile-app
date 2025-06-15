/**
 * Simplified Monthly Period Service
 * This handles all core period tracking functionality including:
 * - Data persistence
 * - Period calculations
 * - Predictions
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { formatDateToLocalYMD, parseDateStringToUTCDate, addDays as calendarAddDays, getDatesBetween as getDatesInRange, parseDateString as utilParseDateString } from "@/utils/calendar-utils";

// ====================================================================
// CORE INTERFACES
// ====================================================================

export interface DailyCycleData {
  date: string;           // ISO date string
  isPeriodDay: boolean;   // Whether this day is a period day
  symptoms?: string[];    // Optional symptoms
  mood?: string;          // Optional mood
  notes?: string;         // Optional notes
  isManualEntry?: boolean; // Whether this was manually entered
  numberOfPads?: number;  // Optional number of pads used
}

export interface MonthlyPeriodRecord {
  _id?: string;           // Backend ID
  userId: string;         // User ID
  year: number;           // Year
  month: number;          // Month (1-12)
  cycleLength: number;    // Cycle length in days
  periodLength: number;   // Period length in days
  actualPeriodStartDate?: string; // First day of period this month
  actualPeriodEndDate?: string;   // Last day of period this month
  dailyRecords: DailyCycleData[]; // Daily tracking data
  isHistorical: boolean;  // Whether this is historical data
  isManuallyStarted?: boolean; // Manually started period
  isManuallyEnded?: boolean;   // Manually ended period
  manualStartDate?: string;    // Manual start date if isManuallyStarted is true
  manualEndDate?: string;      // Manual end date if isManuallyEnded is true
  createdAt?: string;     // Creation timestamp
  updatedAt?: string;     // Last update timestamp
}

export interface PeriodPrediction {
  nextPeriodStartDate: string;
  nextPeriodEndDate: string;
  fertileWindowStartDate: string;
  fertileWindowEndDate: string;
  ovulationDate: string;
  predictedPeriodDays: string[]; // Added to hold all predicted period days
}

// ====================================================================
// API UTILITIES
// ====================================================================

const API_URL = "https://woost-backend-server.onrender.com/api/v1";

// Get valid token from storage
export const getValidatedToken = async (operation: string): Promise<string> => {
  const token = await AsyncStorage.getItem("userToken");
  if (!token) throw new Error(`No auth token available for ${operation}`);
  return token;
};

// Log user ID for debugging
export const logUserIdDebug = (userId: string, operation: string): void => {
  console.log(`👤 ${operation} called with userId: ${userId.substring(0, 5)}...`);
};

// ====================================================================
// CORE PERIOD DATA OPERATIONS
// ====================================================================

/**
 * Get a monthly period record for a specific month
 */
export const getMonthlyPeriodRecord = async (
  userId: string,
  year: number,
  month: number
): Promise<MonthlyPeriodRecord | null> => {
  try {
    // Log debug info
    logUserIdDebug(userId, "getMonthlyPeriodRecord");
    
    // Get token
    const token = await getValidatedToken("getMonthlyPeriodRecord");

    // Make API request
    const response = await fetch(
      `${API_URL}/period/${userId}/monthly?year=${year}&month=${month}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    // Handle response
    if (!response.ok) {
      if (response.status === 404) {
        // No record found is not an error
        return null;
      }
      throw new Error(`API error: ${response.status}`);
    }

    // Parse response
    const data = await response.json();
    if (!data || !data.data) return null;

    // Convert backend record format to our format
    const record = data.data;
    return processBackendRecord(record);
  } catch (error: any) {
    console.error("Error fetching monthly period record:", error.message);
    return null;
  }
};

/**
 * Get all monthly period records for a user
 */
export const getMonthlyPeriodRecords = async (
  userId: string
): Promise<MonthlyPeriodRecord[]> => {
  try {
    logUserIdDebug(userId, "getMonthlyPeriodRecords");
    const token = await getValidatedToken("getMonthlyPeriodRecords");

    const response = await fetch(`${API_URL}/period/${userId}/history`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();
    if (!data || !data.data || !Array.isArray(data.data)) return [];

    // Map backend records to our format
    return data.data.map(processBackendRecord);
  } catch (error: any) {
    console.error("Error fetching monthly period records:", error.message);
    return [];
  }
};

/**
 * Create a new monthly period record
 */
export const createMonthlyPeriodRecord = async (
  userId: string, 
  monthlyData: Omit<MonthlyPeriodRecord, '_id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<MonthlyPeriodRecord | null> => {
  try {
    logUserIdDebug(userId, "createMonthlyPeriodRecord");
    const token = await getValidatedToken("createMonthlyPeriodRecord");

    // Ensure period days are properly flagged
    monthlyData.dailyRecords = monthlyData.dailyRecords.map(normalizePeriodDayField);

    // Create the record to send to backend
    const backendRecord = {
      userId,
      year: monthlyData.year,
      month: monthlyData.month,
      cycleLength: monthlyData.cycleLength,
      periodLength: monthlyData.periodLength,
      periodStartDate: monthlyData.actualPeriodStartDate,
      periodEndDate: monthlyData.actualPeriodEndDate,
      dailyRecords: monthlyData.dailyRecords.map(record => ({
        date: record.date,
        isPeriodDay: record.isPeriodDay,
        symptoms: record.symptoms || [],
        mood: record.mood || "neutral",
        notes: record.notes || "",
        numberOfPads: record.numberOfPads === undefined ? null : record.numberOfPads, // Send null if undefined
        isManualEntry: record.isManualEntry || false
      })),
      isHistorical: monthlyData.isHistorical,
      isManuallyStarted: monthlyData.isManuallyStarted,
      isManuallyEnded: monthlyData.isManuallyEnded,
      manualStartDate: monthlyData.manualStartDate,
      manualEndDate: monthlyData.manualEndDate,
    };

    // Send to backend
    const response = await fetch(`${API_URL}/period/${userId}/monthly`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(backendRecord)
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();
    return processBackendRecord(data.data);
  } catch (error: any) {
    console.error("Error creating monthly period record:", error.message);
    return null;
  }
};

/**
 * Update an existing monthly period record
 */
export const updateMonthlyPeriodRecord = async (
  userId: string,
  recordId: string,
  updates: Partial<MonthlyPeriodRecord>,
  onCacheInvalidationNeeded?: (year: number, month: number) => void
): Promise<MonthlyPeriodRecord | null> => {
  try {
    logUserIdDebug(userId, "updateMonthlyPeriodRecord");
    const token = await getValidatedToken("updateMonthlyPeriodRecord");

    // Normalize period day fields if dailyRecords provided
    if (updates.dailyRecords) {
      updates.dailyRecords = updates.dailyRecords.map(normalizePeriodDayField);
    }

    // Create the update payload
    const updatePayload: any = {};
    
    // Only include fields that are actually being updated
    if (updates.cycleLength !== undefined) updatePayload.cycleLength = updates.cycleLength;
    if (updates.periodLength !== undefined) updatePayload.periodLength = updates.periodLength;
    if (updates.actualPeriodStartDate !== undefined) updatePayload.periodStartDate = updates.actualPeriodStartDate;
    if (updates.actualPeriodEndDate !== undefined) updatePayload.periodEndDate = updates.actualPeriodEndDate;
    if (updates.isHistorical !== undefined) updatePayload.isHistorical = updates.isHistorical;
    if (updates.isManuallyStarted !== undefined) updatePayload.isManuallyStarted = updates.isManuallyStarted;
    if (updates.isManuallyEnded !== undefined) updatePayload.isManuallyEnded = updates.isManuallyEnded;
    if (updates.manualStartDate !== undefined) updatePayload.manualStartDate = updates.manualStartDate;
    if (updates.manualEndDate !== undefined) updatePayload.manualEndDate = updates.manualEndDate;

    if (updates.dailyRecords !== undefined) {
      updatePayload.dailyRecords = updates.dailyRecords.map((record: DailyCycleData) => ({
        date: record.date,
        isPeriodDay: record.isPeriodDay,
        symptoms: record.symptoms || [],
        mood: record.mood || "neutral",
        notes: record.notes || "",
        numberOfPads: record.numberOfPads === undefined ? null : record.numberOfPads, // Send null if undefined
        isManualEntry: record.isManualEntry || false
      }));
    }

    // Send to backend
    const response = await fetch(`${API_URL}/period/${userId}/monthly/${recordId}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updatePayload)
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();
    const processedRecord = processBackendRecord(data.data);
    
    // Invalidate cache if callback provided
    if (onCacheInvalidationNeeded && processedRecord) {
      onCacheInvalidationNeeded(processedRecord.year, processedRecord.month);
    }
    
    return processedRecord;
  } catch (error: any) {
    console.error("Error updating monthly period record:", error.message);
    return null;
  }
};

// ====================================================================
// CORE CALCULATORS & HELPERS
// ====================================================================

/**
 * Process backend record format into our frontend format
 */
const processBackendRecord = (record: any): MonthlyPeriodRecord => {
  if (!record) return null as any;
  
  // Map backend dailyRecords to our format
  const processedDailyRecords = (record.dailyRecords || []).map((item: any) => ({
    date: item.date,
    isPeriodDay: item.isPeriodDay === true,
    symptoms: item.symptoms || [],
    mood: item.mood || "neutral",
    notes: item.notes || "",
    numberOfPads: item.numberOfPads, // Directly map, backend might send null or number
    isManualEntry: item.isManualEntry === true
  }));

  return {
    _id: record._id,
    userId: record.userId,
    year: record.year,
    month: record.month,
    cycleLength: record.cycleLength || 28,
    periodLength: record.periodLength || 5,
    actualPeriodStartDate: record.periodStartDate || record.actualPeriodStartDate,
    actualPeriodEndDate: record.periodEndDate || record.actualPeriodEndDate,
    dailyRecords: processedDailyRecords.map(normalizePeriodDayField),
    isHistorical: record.isHistorical || false,
    isManuallyStarted: record.isManuallyStarted,
    isManuallyEnded: record.isManuallyEnded,
    manualStartDate: record.manualStartDate,
    manualEndDate: record.manualEndDate,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
};

/**
 * Normalize the period day field to ensure consistency
 */
export const normalizePeriodDayField = (dailyRecord: any): DailyCycleData => {
  if (!dailyRecord) return dailyRecord;
  
  // Collect all possible period day indicators
  const isPeriodIndicators = [
    dailyRecord.isPeriodDay === true,
    String(dailyRecord.isPeriodDay) === "true",
    dailyRecord.actualIsPeriodDay === true,
    dailyRecord.storedPeriodDay === true
  ];
  
  // If any indicator is true, the record is a period day
  const finalIsPeriodDay = isPeriodIndicators.some(indicator => indicator);
  
  return {
    ...dailyRecord,
    isPeriodDay: finalIsPeriodDay,
    actualIsPeriodDay: undefined,
    storedPeriodDay: undefined
  };
};

/**
 * Find the most recent historical date from records
 */
export const findMostRecentHistoricalDate = (records: MonthlyPeriodRecord[]): string | null => {
  if (!records || records.length === 0) return null;

  // Filter for historical records with actual period start dates
  const historicalRecords = records
    .filter(record => record.isHistorical && record.actualPeriodStartDate)
    .sort((a, b) => 
      new Date(b.actualPeriodStartDate!).getTime() - 
      new Date(a.actualPeriodStartDate!).getTime()
    );
  
  if (historicalRecords.length === 0) return null;
  
  // Return the start date of the most recent historical record
  return historicalRecords[0].actualPeriodStartDate!;
};

/**
 * Calculate if a date is a period day
 */
export const isPeriodDay = (
  date: Date,
  periodStartDate: Date | string | null | undefined,
  periodLength: number
): boolean => {
  if (!periodStartDate) return false;
  
  const checkDate = new Date(date);
  checkDate.setHours(0, 0, 0, 0);
  
  const startDate = typeof periodStartDate === 'string' 
    ? new Date(periodStartDate) 
    : new Date(periodStartDate);
  startDate.setHours(0, 0, 0, 0);
  
  // If check date is before start date, not a period day
  if (checkDate < startDate) return false;
  
  // Calculate days since period start
  const daysSinceStart = Math.floor(
    (checkDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  // It's a period day if it's within the period length
  return daysSinceStart < periodLength;
};

/**
 * Calculates future period predictions based on the user's average cycle length and period length.
 * Generates a specified number of future predictions.
 *
 * @param lastPeriodStartDate The start date of the last known period (YYYY-MM-DD).
 * @param cycleLength The user's average cycle length in days.
 * @param periodLength The user's average period length in days.
 * @param numberOfPredictions The number of future prediction cycles to generate. Defaults to 2.
 * @returns An array of PeriodPrediction objects or null if inputs are invalid.
 */
export const calculatePrediction = (
  lastPeriodStartDate: string,
  cycleLength: number,
  periodLength: number,
  numberOfPredictions: number = 2 // Added parameter with default
): PeriodPrediction[] | null => {
  console.log("🔮 calculatePrediction: Inputs - lastPeriodStartDate:", lastPeriodStartDate, "cycleLength:", cycleLength, "periodLength:", periodLength, "numberOfPredictions:", numberOfPredictions);

  if (!lastPeriodStartDate || !cycleLength || !periodLength || cycleLength <= 0 || periodLength <= 0) {
    console.warn("Invalid input for prediction calculation:", { lastPeriodStartDate, cycleLength, periodLength });
    return null;
  }

  try {
    const lastStartDate = utilParseDateString(lastPeriodStartDate);
    console.log("🔮 calculatePrediction: Parsed lastStartDate:", lastStartDate);

    if (isNaN(lastStartDate.getTime())) {
      console.warn("Invalid lastPeriodStartDate format for prediction:", lastPeriodStartDate);
      return null;
    }

    const predictions: PeriodPrediction[] = [];
    let currentStartDate = lastStartDate;

    for (let i = 0; i < numberOfPredictions; i++) {
      console.log(`🔮 calculatePrediction: Iteration ${i + 1} - currentStartDate:`, currentStartDate);
      // Calculate next period start date
      const nextPeriodStart = calendarAddDays(currentStartDate, cycleLength);
      // Calculate next period end date
      const nextPeriodEnd = calendarAddDays(nextPeriodStart, periodLength - 1);
      const nextPeriodStartDateStr = formatDateToLocalYMD(nextPeriodStart);
      const nextPeriodEndDateStr = formatDateToLocalYMD(nextPeriodEnd);
      console.log(`🔮 calculatePrediction: Iteration ${i + 1} - nextPeriodStart:`, nextPeriodStart, "nextPeriodEnd:", nextPeriodEnd);
      
      // Populate predictedPeriodDays
      const predictedDays: string[] = [];
      for (let day = 0; day < periodLength; day++) {
        predictedDays.push(formatDateToLocalYMD(calendarAddDays(nextPeriodStart, day)));
      }
      console.log(`🔮 calculatePrediction: Iteration ${i + 1} - predictedDays:`, predictedDays);

      // Calculate fertile window (simplified example: 5 days before ovulation to ovulation day)
      // Ovulation is typically ~14 days before the NEXT period, or mid-cycle.
      // For simplicity, let's estimate ovulation as cycleLength / 2 from the start of *this* predicted cycle.
      // A more common approach is to subtract 14 days from the *next* period's start date.
      // Let's use: Ovulation = Next Period Start Date - 14 days (or mid-cycle if more robust logic is needed)
      
      // Estimate ovulation day relative to the start of the *predicted* cycle
      // This is a common estimation: ovulation occurs around 14 days before the *next* cycle begins.
      // So, for the *current* predicted cycle, ovulation is cycleLength - 14 days from its start.
      // Or, if we consider the nextPeriodStart as P, ovulation is P - 14 + cycleLength (if P is start of current cycle)
      // Let's use a simpler mid-point for now, or a fixed offset.
      // Ovulation day: typically 12-16 days BEFORE the next period starts.
      // If nextPeriodStart is the start of the *current* predicted period:
      const ovulationOffset = Math.round(cycleLength - 14); // Common luteal phase length
      const ovulationDate = calendarAddDays(nextPeriodStart, ovulationOffset); 
      // Ensure ovulationDate isn't after periodEnd, adjust if cycle is very short.
      // This estimation is basic. A more advanced one would be better.
      // For this example, let's assume ovulation is roughly mid-cycle relative to the predicted period.
      // A common estimate: ovulation is cycleLength / 2 days from the start of the period.
      // Or, more accurately, 14 days before the *next* period.
      // Let's use: ovulationDate = nextPeriodStart + (cycleLength / 2) - (periodLength / 2) - this is not standard.

      // Standard estimation: Ovulation is ~14 days before the start of the *next* menstrual cycle.
      // So, for the cycle starting on `nextPeriodStart`, ovulation is `nextPeriodStart` + `cycleLength` - 14.
      // This is the ovulation for the *next* cycle.
      // For the *current* predicted cycle (starting `nextPeriodStart`):
      // Ovulation day is estimated as `nextPeriodStart` + (`cycleLength` - 14)
      // This seems off. Let's use a simpler: ovulation is `cycleLength` days / 2 from `nextPeriodStart`
      // Or, more commonly: ovulation is 14 days before the *next* period.
      // So, if `nextPeriodStart` is the start of the *current* predicted period,
      // the ovulation for *this* cycle is `nextPeriodStart` + (`cycleLength` - 14).
      // This is complex. Let's use a common simplified fertile window:
      // Fertile window: ovulationDay - 5 days to ovulationDay + 1 day
      // Ovulation: cycleLength - 14 days from start of cycle.
      
      const estimatedOvulationDayInCycle = cycleLength - 14; // Day of cycle (1-indexed)
      let ovulationDateObj = calendarAddDays(nextPeriodStart, estimatedOvulationDayInCycle -1); // -1 because calendarAddDays is 0-indexed for day addition
      
      // Adjust if ovulation day is before period starts or too early (e.g. cycleLength < 20)
      if (estimatedOvulationDayInCycle < periodLength + 2) { // If ovulation is too close to period
          ovulationDateObj = calendarAddDays(nextPeriodStart, Math.floor(cycleLength / 2)); // Fallback to mid-cycle
      }

      const ovulationDateStr = formatDateToLocalYMD(ovulationDateObj);
      const fertileWindowStartDateStr = formatDateToLocalYMD(calendarAddDays(ovulationDateObj, -5));
      const fertileWindowEndDateStr = formatDateToLocalYMD(calendarAddDays(ovulationDateObj, 1)); // Ovulation day + 1
      console.log(`🔮 calculatePrediction: Iteration ${i + 1} - ovulationDate:`, ovulationDateStr, "fertileStart:", fertileWindowStartDateStr, "fertileEnd:", fertileWindowEndDateStr);

      predictions.push({
        nextPeriodStartDate: nextPeriodStartDateStr,
        nextPeriodEndDate: nextPeriodEndDateStr,
        fertileWindowStartDate: fertileWindowStartDateStr,
        fertileWindowEndDate: fertileWindowEndDateStr,
        ovulationDate: ovulationDateStr,
        predictedPeriodDays: predictedDays,
      });

      // Update currentStartDate for the next iteration
      currentStartDate = nextPeriodStart;
    }

    console.log("🔮 calculatePrediction: Final predictionsArray:", predictions);
    return predictions;

  } catch (error) {
    console.error("Error calculating prediction:", error);
    return null;
  }
};