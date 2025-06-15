import AsyncStorage from "@react-native-async-storage/async-storage";

// Enhanced debugging utilities for Period Starts button failures
export interface PeriodDebugInfo {
  timestamp: string;
  action: 'period_start_attempt' | 'period_start_success' | 'period_start_failure';
  operationId?: string;
  userState: {
    isAuthenticated: boolean;
    userId: string | null;
    hasProfile: boolean;
    cycleDataLoaded: boolean;
  };
  systemState: {
    isLoadingCycleData: boolean;
    networkConnected: boolean;
    backendReachable: boolean;
    loadingManagerHealth?: any;
  };
  error?: {
    message: string;
    stack?: string;
    code?: string;
  };
}

export class PeriodDebugger {
  private static instance: PeriodDebugger;
  private debugLogs: PeriodDebugInfo[] = [];

  static getInstance(): PeriodDebugger {
    if (!PeriodDebugger.instance) {
      PeriodDebugger.instance = new PeriodDebugger();
    }
    return PeriodDebugger.instance;
  }

  async logPeriodAction(info: PeriodDebugInfo): Promise<void> {
    try {
      this.debugLogs.push(info);
      
      // Keep only last 50 logs
      if (this.debugLogs.length > 50) {
        this.debugLogs = this.debugLogs.slice(-50);
      }

      // Store in AsyncStorage
      await AsyncStorage.setItem('period_debug_logs', JSON.stringify(this.debugLogs));
      

    } catch (error) {
      console.error('Failed to log period debug info:', error);
    }
  }

  async getDebugLogs(): Promise<PeriodDebugInfo[]> {
    try {
      const stored = await AsyncStorage.getItem('period_debug_logs');
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Failed to get debug logs:', error);
      return [];
    }
  }

  async clearDebugLogs(): Promise<void> {
    try {
      this.debugLogs = [];
      await AsyncStorage.removeItem('period_debug_logs');

    } catch (error) {
      console.error('Failed to clear debug logs:', error);
    }
  }

  // Utility to check system health before period operations
  async checkSystemHealth(userProfile: any, isLoadingCycleData: boolean): Promise<{
    canProceed: boolean;
    issues: string[];
  }> {
    const issues: string[] = [];

    // Check loading state
    if (isLoadingCycleData) {
      issues.push('Cycle data is still loading');
    }

    // Check user profile
    if (!userProfile.startDate) {
      issues.push('Missing period start date');
    }

    if (!userProfile.periodLength) {
      issues.push('Missing period length');
    }

    if (!userProfile.cycleLength) {
      issues.push('Missing cycle length');
    }

    // Check authentication
    try {
      const token = await AsyncStorage.getItem('userToken');
      if (!token) {
        issues.push('No authentication token');
      }
    } catch (error) {
      issues.push('Failed to check authentication');
    }

    return {
      canProceed: issues.length === 0,
      issues
    };
  }
}

// Network health check utility
export const checkNetworkHealth = async (): Promise<boolean> => {
  try {
    // Use AbortController for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch('https://www.google.com', {
      method: 'HEAD',
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    return response.ok;
  } catch (error) {
    return false;
  }
};

// Backend health check utility
export const checkBackendHealth = async (): Promise<boolean> => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) return false;

    // Use AbortController for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    // Replace with your actual backend health endpoint
    const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';
    const response = await fetch(`${API_URL}/health`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    return response.ok;
  } catch (error) {
    console.error('Backend health check failed:', error);
    return false;
  }
};
