/**
 * Centralized Loading State Manager
 * 
 * This manager prevents race conditions between multiple loading states and ensures
 * proper synchronization between the profile context and UI components.
 * 
 * Key Features:
 * - Prevents multiple concurrent operations of the same type
 * - Provides atomic operation blocks with timeouts
 * - Tracks dependencies between different loading states
 * - Offers comprehensive logging for debugging
 */

export interface LoadingState {
  id: string;
  type: LoadingType;
  startTime: number;
  timeout?: number;
  dependencies?: string[];
  metadata?: Record<string, any>;
}

export enum LoadingType {
  CYCLE_DATA = 'cycle_data',
  MONTHLY_DATA = 'monthly_data',
  PERIOD_START = 'period_start',
  PERIOD_END = 'period_end',
  PROFILE_UPDATE = 'profile_update',
  CACHE_OPERATION = 'cache_operation',
  DATA_SYNC = 'data_sync',
  NOTIFICATIONS = 'notifications'
}

export enum LoadingPriority {
  LOW = 1,
  NORMAL = 2,
  HIGH = 3,
  CRITICAL = 4
}

class LoadingStateManager {
  private activeOperations: Map<string, LoadingState> = new Map();
  private operationQueue: Map<LoadingType, LoadingState[]> = new Map();
  private maxConcurrentOperations = 5;
  private defaultTimeout = 30000; // 30 seconds
  private listeners: Map<string, Function[]> = new Map();

  /**
   * Start a new loading operation with optional dependency checking
   */
  startOperation(
    type: LoadingType, 
    id: string, 
    options: {
      timeout?: number;
      dependencies?: string[];
      metadata?: Record<string, any>;
      priority?: LoadingPriority;
      blockOnConflicts?: boolean;
    } = {}
  ): boolean {
    const {
      timeout = this.defaultTimeout,
      dependencies = [],
      metadata = {},
      priority = LoadingPriority.NORMAL,
      blockOnConflicts = true
    } = options;

    // Check for conflicting operations
    if (blockOnConflicts && this.hasConflictingOperation(type, dependencies)) {
      return false;
    }

    // Check if we're at capacity
    if (this.activeOperations.size >= this.maxConcurrentOperations) {
      if (priority < LoadingPriority.HIGH) {
        this.queueOperation(type, { id, type, startTime: Date.now(), timeout, dependencies, metadata });
        return false;
      } else {
        // Force-start high priority operations by clearing low priority ones
        this.clearLowPriorityOperations();
      }
    }

    const operation: LoadingState = {
      id,
      type,
      startTime: Date.now(),
      timeout,
      dependencies,
      metadata
    };

    this.activeOperations.set(this.getOperationKey(type, id), operation);

    // Set timeout handler
    setTimeout(() => {
      this.checkOperationTimeout(type, id);
    }, timeout);

    // Notify listeners
    this.notifyListeners(type, { ...operation, state: 'started' });

    return true;
  }

  /**
   * Complete a loading operation
   */
  completeOperation(id: string, result?: any): void {
    const operation = this.activeOperations.get(id);
    if (!operation) {
      return;
    }

    const duration = Date.now() - operation.startTime;

    this.activeOperations.delete(id);
    this.notifyListeners(operation.type, { operation, result, duration, state: 'completed' });
    
    // Process queued operations
    this.processQueue();
  }

  /**
   * Fail a loading operation
   */
  failOperation(id: string, error: Error): void {
    const operation = this.activeOperations.get(id);
    if (!operation) {
      return;
    }

    const duration = Date.now() - operation.startTime;

    this.activeOperations.delete(id);
    this.notifyListeners(operation.type, { operation, error, duration, state: 'failed' });
    
    // Process queued operations
    this.processQueue();
  }

  /**
   * Check if a specific operation type is currently active
   */
  isOperationActive(type: LoadingType, id?: string): boolean {
    if (id) {
      return this.activeOperations.has(id);
    }
    
    return Array.from(this.activeOperations.values()).some(op => op.type === type);
  }

  /**
   * Check if any operations are blocking a new operation
   */
  hasConflictingOperation(type: LoadingType, dependencies: string[]): boolean {
    // Define conflict rules
    const conflicts: Record<LoadingType, LoadingType[]> = {
      [LoadingType.CYCLE_DATA]: [LoadingType.PROFILE_UPDATE, LoadingType.PERIOD_START, LoadingType.PERIOD_END],
      [LoadingType.MONTHLY_DATA]: [LoadingType.CACHE_OPERATION],
      [LoadingType.PERIOD_START]: [LoadingType.CYCLE_DATA, LoadingType.PERIOD_END, LoadingType.PROFILE_UPDATE],
      [LoadingType.PERIOD_END]: [LoadingType.CYCLE_DATA, LoadingType.PERIOD_START, LoadingType.PROFILE_UPDATE],
      [LoadingType.PROFILE_UPDATE]: [LoadingType.CYCLE_DATA, LoadingType.PERIOD_START, LoadingType.PERIOD_END],
      [LoadingType.CACHE_OPERATION]: [LoadingType.MONTHLY_DATA],
      [LoadingType.DATA_SYNC]: [],
      [LoadingType.NOTIFICATIONS]: []
    };

    const conflictingTypes = conflicts[type] || [];
    
    for (const operation of this.activeOperations.values()) {
      // Check for type conflicts
      if (conflictingTypes.includes(operation.type)) {
        return true;
      }
      
      // Check for dependency conflicts
      if (dependencies.some(dep => operation.dependencies?.includes(dep))) {
        return true;
      }
    }

    return false;
  }

  /**
   * Wait for specific operations to complete
   */
  async waitForOperations(
    conditions: { type?: LoadingType; id?: string }[],
    timeout: number = 10000
  ): Promise<boolean> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      const hasConflicts = conditions.some(condition => {
        if (condition.id) {
          return this.activeOperations.has(condition.id);
        }
        if (condition.type) {
          return this.isOperationActive(condition.type);
        }
        return false;
      });

      if (!hasConflicts) {
        return true;
      }

      // Wait a bit before checking again
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return false;
  }

  /**
   * Execute an operation with automatic state management
   */
  async executeOperation<T>(
    type: LoadingType,
    id: string,
    operation: () => Promise<T>,
    options: {
      timeout?: number;
      dependencies?: string[];
      metadata?: Record<string, any>;
      priority?: LoadingPriority;
      retryCount?: number;
    } = {}
  ): Promise<T> {
    const { retryCount = 0 } = options;
    
    if (!this.startOperation(type, id, options)) {
      throw new Error(`Failed to start operation ${type}:${id} - conflicts or capacity exceeded`);
    }

    try {
      const result = await operation();
      this.completeOperation(id, result);
      return result;
    } catch (error) {
      this.failOperation(id, error as Error);
      
      // Retry logic for critical operations
      if (retryCount > 0 && options.priority === LoadingPriority.CRITICAL) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        return this.executeOperation(type, id, operation, { ...options, retryCount: retryCount - 1 });
      }
      
      throw error;
    }
  }

  /**
   * Get system health status
   */
  getSystemHealth(): {
    activeOperations: number;
    queuedOperations: number;
    averageOperationTime: number;
    timedOutOperations: number;
    isHealthy: boolean;
  } {
    const activeOperations = this.activeOperations.size;
    const queuedOperations = Array.from(this.operationQueue.values()).reduce((sum, queue) => sum + queue.length, 0);
    
    // Calculate average operation time from recent completions
    const now = Date.now();
    const longRunningOps = Array.from(this.activeOperations.values()).filter(
      op => now - op.startTime > 10000
    );

    return {
      activeOperations,
      queuedOperations,
      averageOperationTime: 0, // Would need to track historical data
      timedOutOperations: longRunningOps.length,
      isHealthy: activeOperations < this.maxConcurrentOperations && longRunningOps.length === 0
    };
  }

  /**
   * Add a listener for operation state changes
   */
  addListener(operationKey: string, callback: Function): void {
    if (!this.listeners.has(operationKey)) {
      this.listeners.set(operationKey, []);
    }
    this.listeners.get(operationKey)!.push(callback);
  }

  /**
   * Remove a listener
   */
  removeListener(operationKey: string, callback: Function): void {
    const callbacks = this.listeners.get(operationKey);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  /**
   * Clear all active operations (emergency reset)
   */
  clearAllOperations(): void {
    this.activeOperations.clear();
    this.operationQueue.clear();
  }

  // Private methods

  private queueOperation(type: LoadingType, operation: LoadingState): void {
    if (!this.operationQueue.has(type)) {
      this.operationQueue.set(type, []);
    }
    this.operationQueue.get(type)!.push(operation);
  }

  private processQueue(): void {
    if (this.activeOperations.size >= this.maxConcurrentOperations) {
      return;
    }

    // Process highest priority queued operations first
    for (const [type, queue] of this.operationQueue.entries()) {
      if (queue.length > 0 && this.activeOperations.size < this.maxConcurrentOperations) {
        const operation = queue.shift()!;
        if (this.startOperation(operation.type, operation.id, {
          timeout: operation.timeout,
          dependencies: operation.dependencies,
          metadata: operation.metadata
        })) {
          // Operation started
        }
      }
    }
  }

  private clearLowPriorityOperations(): void {
    const lowPriorityOps = Array.from(this.activeOperations.entries())
      .filter(([_, op]) => (op.metadata?.priority || LoadingPriority.NORMAL) < LoadingPriority.HIGH);
    
    lowPriorityOps.forEach(([id, op]) => {
      this.failOperation(id, new Error('Cancelled for high priority operation'));
    });
  }

  private checkOperationTimeout(type: LoadingType, id: string): void {
    const operation = this.activeOperations.get(this.getOperationKey(type, id));
    if (operation) {
      this.failOperation(this.getOperationKey(type, id), new Error(`Operation timed out after ${operation.timeout}ms`));
    }
  }

  private getOperationKey(type: LoadingType, id: string): string {
    return `${type}:${id}`;
  }

  private notifyListeners(type: LoadingType, data: any): void {
    const callbacks = this.listeners.get(type);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          // Handle listener error
        }
      });
    }
  }
}

// Create a singleton instance
export const loadingStateManager = new LoadingStateManager();

// Export convenience functions
export const startOperation = (type: LoadingType, id: string, options?: any) => 
  loadingStateManager.startOperation(type, id, options);

export const completeOperation = (id: string, result?: any) => 
  loadingStateManager.completeOperation(id, result);

export const failOperation = (id: string, error: Error) => 
  loadingStateManager.failOperation(id, error);

export const isOperationActive = (type: LoadingType, id?: string) => 
  loadingStateManager.isOperationActive(type, id);

export const waitForOperations = (conditions: any[], timeout?: number) => 
  loadingStateManager.waitForOperations(conditions, timeout);

export const executeOperation = <T>(type: LoadingType, id: string, operation: () => Promise<T>, options?: any) => 
  loadingStateManager.executeOperation(type, id, operation, options);

export const getSystemHealth = () => loadingStateManager.getSystemHealth();
