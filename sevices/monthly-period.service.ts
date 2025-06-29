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
  periodStartDate?: string;
  periodEndDate?: string;
  actualPeriodStartDate?: string;
  actualPeriodEndDate?: string;
  dailyRecords: DailyCycleData[]; // Daily tracking data
  isHistorical: boolean;  // Whether this is historical data
  isManuallyStarted?: boolean; // Manually started period
  isManuallyEnded?: boolean;   // Manually ended period
  manualStartDate?: string;    // Manual start date if isManuallyStarted is true
  manualEndDate?: string;      // Manual end date if isManuallyEnded is true
  createdAt?: string;     // Creation timestamp
  updatedAt?: string;     // Last update timestamp
  follicularPhase?: {
    startDate?: string;
    endDate?: string;
  };
  ovulatoryPhase?: {
    startDate?: string;
    endDate?: string;
  };
  lutealPhase?: {
    startDate?: string;
    endDate?: string;
  };
}

export interface PeriodPrediction {
   _id?: string; // Optional, if it comes from the backend
    cycleNumber: number; 
    nextPeriodStartDate: string;
    nextPeriodEndDate: string;
    ovulationDate?: string; 
    fertileWindowStartDate?: string; 
    fertileWindowEndDate?: string;
    predictedPeriodDays?: string[];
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
  const API_BASE_URL = "https://woost-backend-server.onrender.com/api/v1";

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
    periodStartDate: record.periodStartDate || record.actualPeriodStartDate,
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
  export const findMostRecentHistoricalDate = (records: any[]): string | null => {
    if (!records || records.length === 0) return null;
    
    // Sort records by actualPeriodStartDate in descending order
    const sortedRecords = [...records].sort((a, b) => {
      const dateA = a.actualPeriodStartDate ? new Date(a.actualPeriodStartDate) : new Date(0);
      const dateB = b.actualPeriodStartDate ? new Date(b.actualPeriodStartDate) : new Date(0);
      return dateB.getTime() - dateA.getTime(); // Descending order (most recent first)
    });
    
    // Return the first valid historical date
    for (const record of sortedRecords) {
      if (record.actualPeriodStartDate) {
        return record.actualPeriodStartDate;
      }
    }
    
    return null;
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
  numberOfPredictions: number
): PeriodPrediction[] | null => {
  if (!lastPeriodStartDate || !cycleLength || cycleLength <= 0 || !periodLength || periodLength <= 0 || !numberOfPredictions || numberOfPredictions <= 0) {
    console.warn("Invalid parameters for calculatePrediction", { lastPeriodStartDate, cycleLength, periodLength, numberOfPredictions });
    return null;
  }

  // FIX: Properly parse the date to ensure it's valid
  const parsedDate = new Date(lastPeriodStartDate);
  if (isNaN(parsedDate.getTime())) {
    console.error(`❌ Invalid lastPeriodStartDate: "${lastPeriodStartDate}"`);
    return null;
  }
  
  console.log(`📆 Calculating predictions starting from ${lastPeriodStartDate} (parsed as ${parsedDate.toISOString()})`);

  const predictions: PeriodPrediction[] = [];

  let currentStartDate = new Date(parsedDate);
  currentStartDate.setUTCHours(0, 0, 0, 0);

  for (let i = 0; i < numberOfPredictions; i++) {
    const nextPeriodStartDate = new Date(currentStartDate);
    nextPeriodStartDate.setUTCDate(currentStartDate.getUTCDate() + (i === 0 ? 0 : cycleLength)); // For the first prediction, use the current start date, then add cycleLength

    const nextPeriodEndDate = new Date(nextPeriodStartDate);
    nextPeriodEndDate.setUTCDate(nextPeriodStartDate.getUTCDate() + periodLength - 1);

    // Ovulation is typically mid-cycle, around 14 days before the next period, or cycleLength/2 from start
    // This is a simplified estimation
    const ovulationOffset = Math.round(cycleLength / 2); // Or cycleLength - 14 for luteal phase assumption
    const ovulationDate = new Date(nextPeriodStartDate);
    ovulationDate.setUTCDate(nextPeriodStartDate.getUTCDate() + ovulationOffset -1); // -1 if ovulationOffset is 1-based day

    const fertileWindowStartDate = new Date(ovulationDate);
    fertileWindowStartDate.setUTCDate(ovulationDate.getUTCDate() - 5); // Example: 5 days before ovulation

    const fertileWindowEndDate = new Date(ovulationDate);
    fertileWindowEndDate.setUTCDate(ovulationDate.getUTCDate() + 1); // Example: 1 day after ovulation

    // With this adjusted calculation:
    const predictedPeriodDays: string[] = [];
    // Use one day less than the periodLength as requested
    const displayPeriodLength = Math.max(1, periodLength - 1); 
    for (let d = 0; d < displayPeriodLength; d++) {
      const day = new Date(nextPeriodStartDate);
      day.setUTCDate(nextPeriodStartDate.getUTCDate() + d);
      predictedPeriodDays.push(formatDateToYMD(day));
    }

    predictions.push({
      cycleNumber: i + 1, // <--- ADD cycleNumber HERE (1-based index)
      nextPeriodStartDate: formatDateToYMD(nextPeriodStartDate),
      nextPeriodEndDate: formatDateToYMD(nextPeriodEndDate),
      ovulationDate: formatDateToYMD(ovulationDate),
      fertileWindowStartDate: formatDateToYMD(fertileWindowStartDate),
      fertileWindowEndDate: formatDateToYMD(fertileWindowEndDate),
      predictedPeriodDays: predictedPeriodDays,
    });

    // For the next iteration, the start date is the start of the current predicted period
    // This logic might need adjustment if `currentStartDate` should advance differently.
    // If predictions are sequential from the *last actual period*, then:
    // currentStartDate = new Date(nextPeriodStartDate); // This was causing issues if i=0 wasn't handled.
    // Let's adjust currentStartDate for the *next* loop iteration based on the *current* prediction's start.
    if (i === 0) { // After the first prediction (based on lastPeriodStartDate)
        currentStartDate = new Date(nextPeriodStartDate); // Set base for next cycle calculation
    } else { // For subsequent predictions
        currentStartDate.setUTCDate(currentStartDate.getUTCDate() + cycleLength);
    }
    // A simpler way to manage currentStartDate for the *next* prediction:
    // After pushing, set currentStartDate for the *next* iteration.
    // currentStartDate = new Date(nextPeriodStartDate); // This would make each prediction start immediately after the previous one's period.
    // The logic for advancing currentStartDate should be:
    // currentStartDate for prediction `i` is `lastPeriodStartDate + i * cycleLength`
    // So, for the object being pushed, its start date is `nextPeriodStartDate`.
    // The `currentStartDate` for the *next loop* should be `nextPeriodStartDate` if we want predictions to chain directly.
    // Or, if `lastPeriodStartDate` is the absolute anchor:
    // currentStartDate for loop i: new Date(lastPeriodStartDate); currentStartDate.setUTCDate(currentStartDate.getUTCDate() + i * cycleLength);
  }

  return predictions;
};

// Update the filterPredictions function around line 496

export const filterPredictions = (predictions: PeriodPrediction[], includeCurrent: boolean = false): PeriodPrediction[] => {
  if (!predictions?.length) return [];
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  // Calculate date 2 months from today
  const twoMonthsFromNow = new Date(today);
  twoMonthsFromNow.setMonth(today.getMonth() + 2);
  
  console.log(`🔍 Filtering predictions: Today: ${formatDateToYMD(today)}, Two months ahead: ${formatDateToYMD(twoMonthsFromNow)}, Including current: ${includeCurrent}`);
  
  // Keep only predictions where:
  // 1. Period start date is on or after today (if includeCurrent is true)
  // 2. Period start date is after today (if includeCurrent is false)
  // 3. Period start date is not after two months from now
  return predictions.filter(prediction => {
    const predictionDate = utilParseDateString(prediction.nextPeriodStartDate);
    
    // Modified condition to optionally include today's date
    const isInFutureOrToday = includeCurrent ? 
      predictionDate >= today :        // Include today and future
      predictionDate > today;          // Only future (after today)
      
    const isWithinTwoMonths = predictionDate <= twoMonthsFromNow;
    
    return isInFutureOrToday && isWithinTwoMonths;
  });
};


// Helper function to format date to YYYY-MM-DD
export const formatDateToYMD = (date: Date): string => {
  const year = date.getUTCFullYear();
  const month = (date.getUTCMonth() + 1).toString().padStart(2, '0');
  const day = date.getUTCDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// ====================================================================
// PREDICTION DATA OPERATIONS (NEW)
// ====================================================================

// ...existing code...
// Ensure MonthlyPeriodRecord and API_BASE_URL (if used directly) are defined/imported
// import { MonthlyPeriodRecord } from '../types'; // Adjust path as needed
// import { API_BASE_URL } from '../constants/api'; // Adjust path as needed

// ...existing code...

export const createOrUpdateMonthlyRecord = async (
  userId: string,
  recordData: MonthlyPeriodRecord, // recordData is of type MonthlyPeriodRecord
  token: string
): Promise<MonthlyPeriodRecord | null> => {
  console.log(`🚀 SERVICE: createOrUpdateMonthlyRecord - ENTRY. Received userId: '${userId}' (type: ${typeof userId}), token: '${token ? token.substring(0, 10) + "..." : "N/A"}' (type: ${typeof token}, length: ${token ? token.length : 'N/A'}) for month ${recordData.year}-${recordData.month}`);

  if (!userId || typeof userId !== 'string' || userId.trim() === '' || 
      !token || typeof token !== 'string' || token.trim() === '') {
    const errorMessage = "Cannot save monthly record: Missing or invalid auth token or user ID.";
    let failureReason = "";
    if (!userId || typeof userId !== 'string' || userId.trim() === '') {
        failureReason += `userId is invalid (value: '${userId}', type: ${typeof userId}). `;
    }
    if (!token || typeof token !== 'string' || token.trim() === '') {
        failureReason += `token is invalid (value: '${token ? token.substring(0,10)+"..." : "N/A"}', type: ${typeof token}, length: ${token ? token.length : 'N/A'}).`;
    }
    console.error(`❌ SERVICE: createOrUpdateMonthlyRecord - CHECK FAILED. ${failureReason} Error: ${errorMessage}`);
    return null;
  }

  // Destructure only the properties that exist on MonthlyPeriodRecord
  const { 
    year, 
    month, 
    dailyRecords, 
    cycleLength, 
    periodLength, 
    actualPeriodStartDate, 
    actualPeriodEndDate, 
    isHistorical, 
    isManuallyStarted, 
    isManuallyEnded, 
    manualStartDate, 
    manualEndDate 
  } = recordData;

  // If 'cycleAnalysis' and 'predictions' are intended for the payload 
  // but are NOT part of the MonthlyPeriodRecord type, you would define them here.
  // For example, if they come from another source or are computed:
  // const cycleAnalysis: any = undefined; // Or some actual value
  // const predictions: any = undefined;   // Or some actual value
  // If you declare them as above, the payload construction below will work.
  // If they are not needed for this specific endpoint, you can remove them from the payload.

  const payload = {
    year,
    month,
    dailyRecords: dailyRecords || [], // Ensure dailyRecords is an array
    cycleLength,
    periodLength,
    // Map frontend names to backend names if necessary, e.g.,
    // periodStartDate: actualPeriodStartDate, 
    // periodEndDate: actualPeriodEndDate,
    // Assuming backend names match for now:
    actualPeriodStartDate,
    actualPeriodEndDate,
    isHistorical,
    isManuallyStarted,
    isManuallyEnded,
    manualStartDate,
    manualEndDate,
    // The following lines will attempt to add cycleAnalysis and predictions to the payload
    // if variables with these names are defined in this scope and are truthy.
    // If you haven't defined `cycleAnalysis` and `predictions` variables in this function's scope
    // after correcting the destructuring, these lines would cause a reference error.
    // To include them, ensure they are defined. For example:
    // ...(typeof cycleAnalysis !== 'undefined' && cycleAnalysis && { cycleAnalysis }),
    // ...(typeof predictions !== 'undefined' && predictions && { predictions }),
    // Or, if you are sure they will be defined (e.g. as `const cycleAnalysis = ...`), then:
    // ...(cycleAnalysis && { cycleAnalysis }),
    // ...(predictions && { predictions }),
  };

  try {
    console.log(`🚀 SERVICE: createOrUpdateMonthlyRecord - Attempting to POST to ${API_BASE_URL}/api/v1/period/${userId}/monthly with payload for ${year}-${month}:`, JSON.stringify(payload, null, 2).substring(0, 500) + "...");
    const response = await fetch(`${API_BASE_URL}/api/v1/period/${userId}/monthly`, {
      method: "POST", // Or PUT if updating an existing one based on some logic
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const responseData = await response.json();

    if (response.ok) {
      console.log(`✅ SERVICE: createOrUpdateMonthlyRecord - Successfully saved/updated for ${year}-${month}. Response:`, responseData.data);
      return responseData.data as MonthlyPeriodRecord;
    } else {
      console.error(`❌ SERVICE: createOrUpdateMonthlyRecord - Failed to save/update for ${year}-${month}. Status: ${response.status}. Response:`, responseData);
      return null;
    }
  } catch (error: any) {
    console.error(`❌ SERVICE: createOrUpdateMonthlyRecord - Network or other error for ${year}-${month}:`, error.message, error.stack ? error.stack.substring(0,300) : '');
    return null;
  }
};
// ...existing code...
// ...existing code...

/**
 * Save period predictions to the backend.
 * Assumes the backend will replace existing predictions for the user.
 */
export const savePredictionsToBackend = async (
  userId: string,
  predictions: PeriodPrediction[]
): Promise<void> => {
  try {
    logUserIdDebug(userId, "savePredictionsToBackend");
    const token = await getValidatedToken("savePredictionsToBackend");

    // The backend expects an object with a predictions field, which is an array
    const payload = { predictions }; 

    const response = await fetch(`${API_URL}/period/${userId}/predictions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload), // Send the payload object
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: "Unknown error" }));
      console.error("API error saving predictions:", response.status, errorData);
      throw new Error(`API error: ${response.status} - ${errorData.message || "Failed to save predictions"}`);
    }
    console.log("🔮 Predictions saved to backend successfully for user:", userId);
  } catch (error: any) {
    console.error("Error saving predictions to backend:", error.message);
    // Do not throw here to allow generateAndSavePredictions to continue with UI updates
    // throw error; // Or re-throw if the caller should handle it
  }
};

/**
 * Get period predictions from the backend.
 */
export const getPredictionsFromBackend = async (
  userId: string
): Promise<PeriodPrediction[] | null> => {
  try {
    logUserIdDebug(userId, "getPredictionsFromBackend");
    const token = await getValidatedToken("getPredictionsFromBackend");

    const response = await fetch(`${API_URL}/period/${userId}/predictions`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      if (response.status === 404) {
        console.log("No predictions found on backend for user:", userId);
        return null; // No predictions found is not an error
      }
      const errorData = await response.json().catch(() => ({ message: "Unknown error" }));
      console.error("API error fetching predictions:", response.status, errorData);
      throw new Error(`API error: ${response.status} - ${errorData.message || "Failed to fetch predictions"}`);
    }

    const data = await response.json();
    // Assuming the backend returns { success: true, data: PeriodPrediction[] } or similar
    // Or if it directly returns an array: data.predictions or just data
    if (data && data.data && Array.isArray(data.data.predictions)) {
        return data.data.predictions as PeriodPrediction[];
    } else if (data && Array.isArray(data.predictions)) { // If backend sends { predictions: [] }
        return data.predictions as PeriodPrediction[];
    } else if (Array.isArray(data)) { // If backend sends predictions array directly
        return data as PeriodPrediction[];
    }
    console.warn("Predictions data from backend is not in expected format:", data);
    return null;
  } catch (error: any) {
    console.error("Error fetching predictions from backend:", error.message);
    return null;
  }
};

// ====================================================================
// USER CYCLE SETTINGS (NEW)
// ====================================================================

interface UserCycleSettings {
    cycleLength?: number;
    periodLength?: number;
    startDate?: string; // Last period start date (YYYY-MM-DD)
}

/**
 * Update user's core cycle settings (cycleLength, periodLength, startDate)
 * This interacts with the /api/v1/cycle-data/:userId endpoint
 */
export const updateUserCycleSettings = async (
  userId: string,
  settings: UserCycleSettings
): Promise<any | null> => {
  try {
    logUserIdDebug(userId, "updateUserCycleSettings");
    const token = await getValidatedToken("updateUserCycleSettings");

    // Construct payload with only the fields present in settings
    const payload: any = {};
    if (settings.cycleLength !== undefined) payload.cycleLength = settings.cycleLength;
    if (settings.periodLength !== undefined) payload.periodLength = settings.periodLength;
    if (settings.startDate !== undefined) payload.cycleStartDate = settings.startDate;
    
    // Add userId to the payload as seen in the Postman examples
    payload.userId = userId;

    if (Object.keys(payload).length === 0) {
        console.log("No settings to update for updateUserCycleSettings.");
        return null;
    }

    console.log(`🔄 Updating cycle data for user ${userId} with payload:`, payload);
    
    const response = await fetch(`${API_URL}/cycle-data/${userId}`, {
      method: "PATCH", // Use PATCH as shown in your Postman example
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: "Unknown error" }));
      console.error("API error updating user cycle settings:", response.status, errorData);
      throw new Error(`API error: ${response.status} - ${errorData.message || "Failed to update cycle settings"}`);
    }

    const responseData = await response.json();
    console.log("✅ User cycle settings updated successfully:", responseData);
    
    // After PATCH, fetch the latest data to ensure we have the most current values
    const getResponse = await fetch(`${API_URL}/cycle-data/${userId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      }
    });
    
    if (getResponse.ok) {
      const freshData = await getResponse.json();
      console.log("✅ Fetched latest cycle data after update:", freshData);
      return freshData.data;
    }
    
    return responseData.data;
  } catch (error) {
    console.error("Error updating user cycle settings:", error);
    return null;
  }
};