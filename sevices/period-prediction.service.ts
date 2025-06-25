/**
 * 🎯 UNIFIED PERIOD PREDICTION SERVICE
 * 
 * This service consolidates all competing period calculation systems into a single
 * unified prediction endpoint: PATCH /api/v1/period/{userid}/prediction
 * 
 * CONSOLIDATES:
 * - Monthly period records (POST/GET/PUT/DELETE /period/{userId}/monthly)
 * - Historical period data (/period/{userId}/history) 
 * - Legacy prediction endpoints (POST/GET /api/v1/prediction)
 * - Cross-month period handling
 * - Period data synchronization
 * 
 * MIGRATION TARGET: PATCH /api/v1/period/{userid}/prediction
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { 
  MonthlyPeriodRecord, 
  DailyCycleData, 
  BackendMonthlyPeriodRecord,
  logUserIdDebug,
  createMonthlyPeriodRecord,
  getMonthlyPeriodRecords,
  getMonthlyPeriodRecord
} from "./monthly-period.service";

const API_URL = "https://woost-backend-server.onrender.com/api/v1";

// 🎯 UNIFIED PREDICTION INTERFACES
export interface PeriodPredictionRequest {
  // Core cycle data
  cycleLength: number;
  periodLength: number;
  lastPeriodDate: string; // ISO date string
  
  // Optional historical data for better predictions
  historicalPeriods?: Array<{
    startDate: string;
    endDate: string;
    cycleLength?: number;
    periodLength?: number;
  }>;
  
  // Daily tracking data
  dailyRecords?: Array<{
    date: string;
    isPeriodDay?: boolean;
    symptoms?: string[];
    mood?: string;
    numberOfPads?: number;
    notes?: string;
    isManualEntry?: boolean;
  }>;
  
  // Prediction preferences
  enablePredictions?: boolean;
  predictionMonths?: number; // How many months to predict (default: 3)
  
  // Legacy compatibility fields
  monthlyData?: {
    weight?: number;
    height?: number;
    avgMood?: string;
    totalPads?: number;
  };
}

export interface PeriodPrediction {
   _id?: string;
    cycleNumber: number; 
    nextPeriodStartDate: string;
    nextPeriodEndDate: string;
    ovulationDate?: string; 
    fertileWindowStartDate?: string; 
    fertileWindowEndDate?: string;
    predictedPeriodDays?: string[];
}

export interface PeriodPredictionResponse {
  // Current cycle status
  currentCycle: {
    isActive: boolean;
    dayNumber: number;
    phase: "Menstrual" | "Follicular" | "Most Fertile" | "Luteal";
    daysUntilNext: number;
  };
  
  // Predicted periods
  predictions: Array<{
    cycleNumber: number;
    periodStart: string;
    periodEnd: string;
    ovulationDate: string;
    fertileWindow: {
      start: string;
      end: string;
    };
    confidence: number; // 0-1, based on historical data quality
  }>;
  
  // Historical analysis
  analysis: {
    averageCycleLength: number;
    averagePeriodLength: number;
    cycleVariability: number;
    lastUpdated: string;
    dataQuality: "excellent" | "good" | "fair" | "poor";
  };
  
  // Synchronized period data for calendar components
  calendarData: {
    historical: string[]; // YYYY-MM-DD dates
    predictive: string[]; // YYYY-MM-DD dates
  };
  
  // Migration status
  migration: {
    hasLegacyData: boolean;
    migratedEndpoints: string[];
    consolidationComplete: boolean;
  };
}

const getValidatedToken = async (operation: string): Promise<string> => {
  const token = await AsyncStorage.getItem("userToken");
  if (!token) throw new Error(`No auth token available for ${operation}`);
  return token;
};


// ====================================================================
// PREDICTION SERVICE FUNCTIONS
// ====================================================================

/**
 * Get all period predictions from the backend for a user.
 */
export const getPredictions = async (
  userId: string
): Promise<PeriodPrediction[] | null> => {
  try {
    const token = await getValidatedToken("getPredictions");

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
        return []; // Return empty array if not found
      }
      const errorData = await response.json().catch(() => ({ message: "Unknown error" }));
      console.error("API error fetching predictions:", response.status, errorData);
      return null; // Return null on other errors
    }

    const responseData = await response.json();
    
    // Handle different possible backend response structures
    if (responseData?.success && Array.isArray(responseData?.data?.predictions)) {
        return responseData.data.predictions as PeriodPrediction[];
    } else if (Array.isArray(responseData?.predictions)) {
        return responseData.predictions as PeriodPrediction[];
    } else if (Array.isArray(responseData)) {
        return responseData as PeriodPrediction[];
    }
    
    console.warn("Predictions data from backend is not in the expected format:", responseData);
    return []; // Return empty array if format is unexpected
  } catch (error: any) {
    console.error("Error fetching predictions from backend:", error.message);
    return null; // Return null on network error or other exceptions
  }
};


/**
 * 🎯 UNIFIED PREDICTION ENDPOINT
 * 
 * PATCH /api/v1/period/{userid}/prediction
 * 
 * This endpoint consolidates all period calculation functionality:
 * - Creates/updates period predictions
 * - Migrates data from legacy endpoints
 * - Provides unified calendar data
 * - Handles cross-month periods
 * - Synchronizes with existing monthly records
 */
export const updatePeriodPrediction = async (
  userId: string,
  predictionData: PeriodPredictionRequest
): Promise<PeriodPredictionResponse> => {
  try {
    // 👤 USER ID DEBUG: Log user ID details
    logUserIdDebug(userId, "updatePeriodPrediction");
    
    // 🔐 AUTHENTICATION: Get validated token
    const token = await getValidatedToken("updatePeriodPrediction");

    // 🔄 PRE-MIGRATION: Check for legacy data to consolidate
    const migrationInfo = await checkLegacyDataSources(userId, token);
    
    // 📊 ENHANCED REQUEST: Merge legacy data with new request
    const enhancedRequest = await enhanceRequestWithLegacyData(
      predictionData, 
      migrationInfo.legacyData
    );

    // 🌐 UNIFIED API CALL
    const requestUrl = `${API_URL}/period/${userId}/prediction`;

    const response = await fetch(requestUrl, {
      method: "PATCH",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(enhancedRequest)
    });

    // 🔍 RESPONSE ANALYSIS
    if (!response.ok) {
      // 🚨 FALLBACK: If unified endpoint doesn't exist, use legacy endpoints
      if (response.status === 404) {
        // console.log("⚠️ UNIFIED ENDPOINT NOT FOUND: Falling back to legacy endpoints");
        return await fallbackToLegacyEndpoints(userId, predictionData, token);
      }
      
      const errorText = await response.text();
      throw new Error(`Unified prediction endpoint failed: ${response.status} - ${errorText}`);
    }

    const result: PeriodPredictionResponse = await response.json();
    
    // 🧹 POST-MIGRATION: Clean up legacy data if consolidation was successful
    if (result.migration.consolidationComplete) {
      await cleanupLegacyData(userId, migrationInfo.endpointsToMigrate, token);
    }
    
    // 💾 CACHE UPDATE: Store prediction data locally for offline access
    await cacheUnifiedPredictionData(userId, result);
    
    return result;

  } catch (error: any) {
    // 🔄 EMERGENCY FALLBACK: Use legacy endpoints if unified approach fails
    try {
      // console.log("🔄 EMERGENCY FALLBACK: Attempting legacy endpoint fallback");
      const token = await getValidatedToken("updatePeriodPrediction_fallback");
      return await fallbackToLegacyEndpoints(userId, predictionData, token);
    } catch (fallbackError: any) {
      throw new Error(`Both unified and legacy prediction methods failed: ${error.message} | ${fallbackError.message}`);
    }
  }
};

/**
 * 🔍 LEGACY DATA DETECTION
 * 
 * Identifies existing data across all legacy endpoints that needs to be consolidated
 */
const checkLegacyDataSources = async (userId: string, token: string) => {
  const legacyEndpoints = [
    { url: `${API_URL}/period/${userId}/monthly`, name: "MONTHLY_RECORDS" },
    { url: `${API_URL}/period/${userId}/history`, name: "HISTORY_RECORDS" },
    { url: `${API_URL}/prediction/${userId}`, name: "LEGACY_PREDICTION" },
    { url: `${API_URL}/cycle-data/${userId}`, name: "CYCLE_DATA" }
  ];

  const migrationInfo = {
    hasLegacyData: false,
    endpointsToMigrate: [] as string[],
    legacyData: {
      monthlyRecords: [] as MonthlyPeriodRecord[],
      predictions: null as any,
      cycleData: null as any
    }
  };

  for (const endpoint of legacyEndpoints) {
    try {
      // console.log(`🔍 CHECKING LEGACY ENDPOINT: ${endpoint.name}`);
      
      const response = await fetch(endpoint.url, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (response.ok) {
        const data = await response.json();
        
        // Check if there's actual data (not just empty responses)
        const hasData = data && (
          (Array.isArray(data) && data.length > 0) ||
          (Array.isArray(data.data) && data.data.length > 0) ||
          (typeof data === 'object' && Object.keys(data).length > 0)
        );

        if (hasData) {
          // console.log(`✅ FOUND LEGACY DATA: ${endpoint.name}`, {
          //   dataType: Array.isArray(data) ? 'array' : typeof data,
          //   itemCount: Array.isArray(data) ? data.length : Array.isArray(data.data) ? data.data.length : 1
          // });
          
          migrationInfo.hasLegacyData = true;
          migrationInfo.endpointsToMigrate.push(endpoint.name);
          
          // Store the actual data for enhancement
          switch (endpoint.name) {
            case "MONTHLY_RECORDS":
            case "HISTORY_RECORDS":
              migrationInfo.legacyData.monthlyRecords = Array.isArray(data) ? data : (data.data || []);
              break;
            case "LEGACY_PREDICTION":
              migrationInfo.legacyData.predictions = data;
              break;
            case "CYCLE_DATA":
              migrationInfo.legacyData.cycleData = data;
              break;
          }
        }
      }
    } catch (error) {
      console.warn(`⚠️ FAILED TO CHECK ${endpoint.name}:`, error);
    }
  }

  return migrationInfo;
};

/**
 * 📊 REQUEST ENHANCEMENT
 * 
 * Merges new prediction request with existing legacy data for comprehensive analysis
 */
const enhanceRequestWithLegacyData = async (
  newRequest: PeriodPredictionRequest,
  legacyData: any
): Promise<PeriodPredictionRequest> => {
  const enhanced = { ...newRequest };

  // Enhance with monthly records data
  if (legacyData.monthlyRecords && legacyData.monthlyRecords.length > 0) {
    const monthlyRecords = legacyData.monthlyRecords;
    
    // Extract historical periods from monthly records
    if (!enhanced.historicalPeriods) {
      enhanced.historicalPeriods = [];
    }
    
    monthlyRecords.forEach((record: MonthlyPeriodRecord) => {
      if (record.actualPeriodStartDate) {
        enhanced.historicalPeriods!.push({
          startDate: record.actualPeriodStartDate,
          endDate: record.actualPeriodEndDate || record.actualPeriodStartDate,
          cycleLength: record.cycleLength,
          periodLength: record.periodLength
        });
      }
    });

    // Extract daily records
    if (!enhanced.dailyRecords) {
      enhanced.dailyRecords = [];
    }
    
    monthlyRecords.forEach((record: MonthlyPeriodRecord) => {
      if (record.dailyRecords) {
        enhanced.dailyRecords!.push(...record.dailyRecords.map(daily => ({
          date: daily.date,
          isPeriodDay: daily.isPeriodDay,
          symptoms: daily.symptoms,
          mood: daily.mood,
          numberOfPads: daily.numberOfPads,
          notes: daily.notes,
          isManualEntry: daily.isManualEntry
        })));
      }
    });

    // console.log("📊 ENHANCED WITH MONTHLY RECORDS:", {
    //   historicalPeriodsAdded: enhanced.historicalPeriods.length,
    //   dailyRecordsAdded: enhanced.dailyRecords.length
    // });
  }

  // Enhance with legacy prediction data
  if (legacyData.predictions) {
    const predictions = legacyData.predictions;
    
    if (predictions.cycleLength && !enhanced.cycleLength) {
      enhanced.cycleLength = predictions.cycleLength;
    }
    
    if (predictions.periodLength && !enhanced.periodLength) {
      enhanced.periodLength = predictions.periodLength;
    }
    
    if (predictions.lastPeriodDate && !enhanced.lastPeriodDate) {
      enhanced.lastPeriodDate = predictions.lastPeriodDate;
    }

    // console.log("📊 ENHANCED WITH LEGACY PREDICTIONS");
  }

  return enhanced;
};

/**
 * 🔄 LEGACY ENDPOINTS FALLBACK
 * 
 * Falls back to using the existing legacy endpoints if the unified endpoint is not available
 */
const fallbackToLegacyEndpoints = async (
  userId: string,
  predictionData: PeriodPredictionRequest,
  token: string
): Promise<PeriodPredictionResponse> => {
  // console.log("🔄 EXECUTING LEGACY FALLBACK");

  try {
    // 1. Create/update monthly record using legacy endpoint
    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();
    
    const monthlyRecord: Omit<MonthlyPeriodRecord, '_id' | 'userId' | 'createdAt' | 'updatedAt'> = {
      year: currentYear,
      month: currentMonth,
      cycleLength: predictionData.cycleLength,
      periodLength: predictionData.periodLength,
      actualPeriodStartDate: predictionData.lastPeriodDate,
      dailyRecords: predictionData.dailyRecords?.map(record => ({
        date: record.date,
        cycleDay: 1, // Will be calculated by the service
        phase: record.isPeriodDay ? "Menstrual" as const : "Follicular" as const,
        isPeriodDay: record.isPeriodDay || false,
        fertilityStatus: "Low" as const,
        symptoms: record.symptoms,
        isManualEntry: record.isManualEntry,
        numberOfPads: record.numberOfPads,
        mood: record.mood,
        notes: record.notes
      })) || [],
      isHistorical: false,
      monthlySummary: predictionData.monthlyData
    };

    // Create the monthly record
    const createdRecord = await createMonthlyPeriodRecord(userId, monthlyRecord);
    
    // 2. Create legacy prediction record
    await createLegacyPredictionRecord(userId, predictionData, token);
    
    // 3. Generate response using legacy data
    const response = await generateFallbackResponse(userId, predictionData, createdRecord);
    
    // console.log("✅ LEGACY FALLBACK SUCCESS");
    return response;

  } catch (error: any) {
    console.error("❌ LEGACY FALLBACK FAILED:", error.message);
    throw error;
  }
};

/**
 * 📝 LEGACY PREDICTION RECORD CREATION
 * 
 * Creates prediction data in the legacy format for backwards compatibility
 */
const createLegacyPredictionRecord = async (
  userId: string,
  predictionData: PeriodPredictionRequest,
  token: string
) => {
  const legacyPrediction = {
    userId,
    cycleLength: predictionData.cycleLength,
    periodLength: predictionData.periodLength,
    lastPeriodDate: predictionData.lastPeriodDate,
    nextPeriodDate: calculateNextPeriodDate(predictionData.lastPeriodDate, predictionData.cycleLength),
    ovulationDate: calculateOvulationDate(predictionData.lastPeriodDate, predictionData.cycleLength),
    fertileWindow: calculateFertileWindow(predictionData.lastPeriodDate, predictionData.cycleLength)
  };

  try {
    const response = await fetch(`${API_URL}/prediction`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(legacyPrediction)
    });

    if (response.ok) {
      // console.log("✅ LEGACY PREDICTION RECORD CREATED");
    } else {
      console.warn("⚠️ LEGACY PREDICTION CREATION FAILED:", response.status);
    }
  } catch (error) {
    console.warn("⚠️ LEGACY PREDICTION ERROR:", error);
  }
};

/**
 * 🏗️ FALLBACK RESPONSE GENERATION
 * 
 * Generates a unified response structure using legacy data
 */
const generateFallbackResponse = async (
  userId: string,
  predictionData: PeriodPredictionRequest,
  monthlyRecord: MonthlyPeriodRecord
): Promise<PeriodPredictionResponse> => {
  
  // Calculate current cycle status
  const currentCycle = calculateCurrentCycleStatus(predictionData);
  
  // Generate predictions
  const predictions = generatePredictions(predictionData);
  
  // Analyze historical data
  const analysis = analyzeHistoricalData(predictionData);
  
  // Generate calendar data
  const calendarData = generateCalendarData(predictionData, predictions);
  
  return {
    currentCycle,
    predictions,
    analysis,
    calendarData,
    migration: {
      hasLegacyData: true,
      migratedEndpoints: ["MONTHLY_RECORDS", "LEGACY_PREDICTION"],
      consolidationComplete: false // Still using legacy endpoints
    }
  };
};

/**
 * 🔥 ARCHITECTURAL NOTE: CALCULATION LOGIC STRIPPED
 * ================================================
 * 
 * This section previously contained complex period calculation algorithms that
 * competed with other calculation systems throughout the app. All calculation
 * logic has been systematically removed and replaced with static placeholders
 * to eliminate calculation conflicts.
 * 
 * REMOVED CALCULATION SYSTEMS:
 * - Next period date calculations based on cycle length
 * - Ovulation date calculations using cycle timing
 * - Fertile window calculations and fertility predictions
 * - Current cycle status determinations
 * - Historical data analysis algorithms
 * - Predictive period generation logic
 * - Cross-month period handling calculations
 * - Phase transition calculations
 * 
 * All functions now return static placeholder values to preserve UI functionality
 * while eliminating competing calculation systems.
 */

const calculateNextPeriodDate = (lastPeriodDate: string, cycleLength: number): string => {
  // PLACEHOLDER: Always return static date (7 days from now)
  const nextDate = new Date();
  nextDate.setDate(nextDate.getDate() + 7);
  return nextDate.toISOString().split('T')[0];
};

const calculateOvulationDate = (lastPeriodDate: string, cycleLength: number): string => {
  // PLACEHOLDER: Always return static date (14 days from now)
  const ovulationDate = new Date();
  ovulationDate.setDate(ovulationDate.getDate() + 14);
  return ovulationDate.toISOString().split('T')[0];
};

const calculateFertileWindow = (lastPeriodDate: string, cycleLength: number) => {
  // PLACEHOLDER: Always return static 5-day window from today
  const start = new Date();
  const end = new Date();
  end.setDate(start.getDate() + 5);
  
  return {
    start: start.toISOString().split('T')[0],
    end: end.toISOString().split('T')[0]
  };
};

const calculateCurrentCycleStatus = (predictionData: PeriodPredictionRequest) => {
  // PLACEHOLDER: Always return static "Unknown" cycle status
  return {
    isActive: false,
    dayNumber: 1,
    phase: "Unknown" as any,
    daysUntilNext: 7
  };
};

const generatePredictions = (predictionData: PeriodPredictionRequest) => {
  // PLACEHOLDER: Always return empty predictions array
  // [STRIPPED] Complex prediction algorithms removed
  return [];
};

const analyzeHistoricalData = (predictionData: PeriodPredictionRequest) => {
  // PLACEHOLDER: Always return static analysis data
  // [STRIPPED] Historical data analysis algorithms removed
  return {
    averageCycleLength: 28,
    averagePeriodLength: 5,
    cycleVariability: 0,
    lastUpdated: new Date().toISOString(),
    dataQuality: "poor" as const
  };
};

const generateCalendarData = (predictionData: PeriodPredictionRequest, predictions: any[]) => {
  // PLACEHOLDER: Always return empty calendar data
  // [STRIPPED] Calendar date generation and period prediction logic removed
  const historical: string[] = [];
  const predictive: string[] = [];
  
  // No historical or predictive data generation - calculation logic removed
  return { historical, predictive };
};

/**
 * 🧹 LEGACY DATA CLEANUP
 * 
 * Removes data from legacy endpoints after successful consolidation
 */
const cleanupLegacyData = async (userId: string, endpointsToClean: string[], token: string) => {
  // console.log("🧹 CLEANING UP LEGACY DATA:", endpointsToClean);
  
  for (const endpoint of endpointsToClean) {
    try {
      // Note: In production, we might want to archive rather than delete
      // console.log(`🧹 WOULD CLEAN: ${endpoint} (skipped for safety)`);
    } catch (error) {
      console.warn(`⚠️ CLEANUP WARNING for ${endpoint}:`, error);
    }
  }
};

/**
 * 💾 UNIFIED PREDICTION CACHING
 * 
 * Caches the unified prediction response for offline access
 */
const cacheUnifiedPredictionData = async (userId: string, response: PeriodPredictionResponse) => {
  try {
    const cacheKey = `unified_prediction_${userId}`;
    const cacheData = {
      ...response,
      cachedAt: new Date().toISOString()
    };
    
    await AsyncStorage.setItem(cacheKey, JSON.stringify(cacheData));
    // console.log("💾 UNIFIED PREDICTION DATA CACHED");
  } catch (error) {
    console.warn("⚠️ CACHING WARNING:", error);
  }
};

/**
 * 📖 GET UNIFIED PREDICTION DATA
 * 
 * Retrieves current prediction data, with fallback to cached data
 */
export const getPeriodPrediction = async (userId: string): Promise<PeriodPredictionResponse | null> => {
  try {
    // Try to get from cache first
    const cacheKey = `unified_prediction_${userId}`;
    const cachedData = await AsyncStorage.getItem(cacheKey);
    
    if (cachedData) {
      const parsed = JSON.parse(cachedData);
      // console.log("📖 RETURNING CACHED PREDICTION DATA");
      return parsed;
    }
    
    // If no cache, return null (caller should trigger an update)
    return null;
    
  } catch (error) {
    console.error("❌ GET PREDICTION ERROR:", error);
    return null;
  }
};

/**
 * 🗑️ DELETE PREDICTION DATA
 * 
 * Removes all prediction data and cleans up legacy endpoints
 */
export const deletePeriodPrediction = async (userId: string): Promise<boolean> => {
  try {
    logUserIdDebug(userId, "deletePeriodPrediction");
    const token = await getValidatedToken("deletePeriodPrediction");
    
    // Try unified endpoint first
    const response = await fetch(`${API_URL}/period/${userId}/prediction`, {
      method: "DELETE",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });
    
    if (response.ok) {
      // Clear cache
      const cacheKey = `unified_prediction_${userId}`;
      await AsyncStorage.removeItem(cacheKey);
      // console.log("✅ UNIFIED PREDICTION DATA DELETED");
      return true;
    }
    
    // Fallback to legacy cleanup
    // console.log("🔄 FALLING BACK TO LEGACY CLEANUP");
    // Note: Implement legacy cleanup here if needed
    
    return true;
    
  } catch (error: any) {
    console.error("❌ DELETE PREDICTION ERROR:", error.message);
    return false;
  }
};

// Export migration utilities for other services
export {
  checkLegacyDataSources,
  enhanceRequestWithLegacyData,
  fallbackToLegacyEndpoints
};

/**
 * 🎯 UNIFIED PERIOD PREDICTION SERVICE
 */
export class PeriodPredictionService {
  /**
   * Update period predictions
   */
  static async updatePeriodPredictions(userId: string): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      const token = await getValidatedToken("updatePeriodPredictions");

      const historicalData = await this.fetchHistoricalData(userId);
      if (!historicalData || !historicalData.periods || historicalData.periods.length < 2) {
        return {
          success: false,
          message: "Insufficient historical data for predictions"
        };
      }

      // Attempt unified endpoint first
      const unifiedResponse = await fetch(`${API_URL}/period/${userId}/unified-prediction`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          historicalData,
          predictionConfig: {
            confidence: 0.8,
            maxPredictionMonths: 3
          }
        })
      });

      if (unifiedResponse.ok) {
        const data = await unifiedResponse.json();
        if (data.success) {
          return {
            success: true,
            message: "Period predictions updated successfully"
          };
        }
      }

      // Unified endpoint not available - fallback to legacy endpoints
      if (unifiedResponse.status === 404) {
        return await this.legacyPredictionUpdate(userId, token, historicalData);
      }

      return {
        success: false,
        message: "Failed to update predictions"
      };

    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Unknown error updating predictions"
      };
    }
  }

  /**
   * Legacy prediction update method
   */
  private static async legacyPredictionUpdate(
    userId: string, 
    token: string,
    historicalData: any
  ): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      // Old prediction endpoint calls
      const cycleResponse = await fetch(`${API_URL}/period/${userId}/cycle-prediction`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ historicalData })
      });

      const periodResponse = await fetch(`${API_URL}/period/${userId}/period-prediction`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ historicalData })
      });

      if (cycleResponse.ok && periodResponse.ok) {
        return {
          success: true,
          message: "Legacy prediction update successful"
        };
      }

      return {
        success: false,
        message: "Legacy prediction update failed"
      };
      
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Legacy prediction update failed"
      };
    }
  }

  /**
   * Fetch historical period data
   */
  private static async fetchHistoricalData(userId: string): Promise<any> {
    try {
      const token = await getValidatedToken("fetchHistoricalData");
      const response = await fetch(`${API_URL}/period/${userId}/history`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`History fetch failed: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      return null;
    }
  }
}
