/**
 * Device Communication Manager
 * Handles reliable communication, queuing, and retry logic for all protocols
 */

import { EventEmitter } from 'events';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { protocolTranslationLayer, UnifiedCommand } from './translationLayer';

export interface CommunicationRequest {
  id: string;
  deviceId: string;
  protocol: string;
  command: UnifiedCommand;
  priority: 'low' | 'normal' | 'high' | 'critical';
  timeout: number;
  retryCount: number;
  maxRetries: number;
  createdAt: Date;
  scheduledAt?: Date;
  attempts: CommunicationAttempt[];
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  metadata: Record<string, any>;
}

export interface CommunicationAttempt {
  attemptNumber: number;
  timestamp: Date;
  duration: number;
  success: boolean;
  error?: string;
  response?: any;
}

export interface CommunicationResult {
  requestId: string;
  success: boolean;
  response?: any;
  error?: string;
  duration: number;
  attempts: number;
}

export interface QueueStatistics {
  totalRequests: number;
  pendingRequests: number;
  processingRequests: number;
  completedRequests: number;
  failedRequests: number;
  averageProcessingTime: number;
  successRate: number;
  queuedByProtocol: Record<string, number>;
  queuedByPriority: Record<string, number>;
}

export interface CommunicationConfig {
  maxConcurrentRequests: number;
  defaultTimeout: number;
  defaultMaxRetries: number;
  retryDelayMs: number;
  retryBackoffMultiplier: number;
  maxRetryDelay: number;
  enableRequestBatching: boolean;
  batchTimeout: number;
  priorityLevels: Record<string, number>;
  protocolTimeouts: Record<string, number>;
  deadLetterQueueEnabled: boolean;
}

export interface RequestBatch {
  id: string;
  deviceId: string;
  protocol: string;
  requests: CommunicationRequest[];
  createdAt: Date;
  timeout: number;
}

class DeviceCommunicationManager extends EventEmitter {
  private config: CommunicationConfig;
  private requestQueue: Map<string, CommunicationRequest> = new Map();
  private processingQueue: Map<string, CommunicationRequest> = new Map();
  private completedQueue: Map<string, CommunicationRequest> = new Map();
  private deadLetterQueue: Map<string, CommunicationRequest> = new Map();
  private batchQueue: Map<string, RequestBatch> = new Map();
  
  private isProcessing: boolean = false;
  private processingInterval: NodeJS.Timeout | null = null;
  private batchInterval: NodeJS.Timeout | null = null;
  private cleanupInterval: NodeJS.Timeout | null = null;
  
  private statistics: QueueStatistics = {
    totalRequests: 0,
    pendingRequests: 0,
    processingRequests: 0,
    completedRequests: 0,
    failedRequests: 0,
    averageProcessingTime: 0,
    successRate: 0,
    queuedByProtocol: {},
    queuedByPriority: {},
  };

  constructor() {
    super();
    this.initializeConfig();
    this.loadCachedData();
    this.startProcessing();
  }

  /**
   * Initialize default configuration
   */
  private initializeConfig(): void {
    this.config = {
      maxConcurrentRequests: 10,
      defaultTimeout: 30000,
      defaultMaxRetries: 3,
      retryDelayMs: 1000,
      retryBackoffMultiplier: 2,
      maxRetryDelay: 30000,
      enableRequestBatching: true,
      batchTimeout: 100,
      priorityLevels: {
        low: 1,
        normal: 2,
        high: 3,
        critical: 4,
      },
      protocolTimeouts: {
        matter: 15000,
        hue: 10000,
        nest: 30000,
        ring: 25000,
        sonos: 15000,
        zigbee: 20000,
        zwave: 25000,
        wifi: 15000,
      },
      deadLetterQueueEnabled: true,
    };
  }

  /**
   * Update communication configuration
   */
  public updateConfig(newConfig: Partial<CommunicationConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.saveCachedData();
  }

  /**
   * Queue a communication request
   */
  public async queueRequest(
    deviceId: string,
    protocol: string,
    command: UnifiedCommand,
    options: {
      priority?: CommunicationRequest['priority'];
      timeout?: number;
      maxRetries?: number;
      scheduledAt?: Date;
      metadata?: Record<string, any>;
    } = {}
  ): Promise<string> {
    try {
      const requestId = this.generateRequestId();
      const now = new Date();

      const request: CommunicationRequest = {
        id: requestId,
        deviceId,
        protocol,
        command,
        priority: options.priority || 'normal',
        timeout: options.timeout || this.config.protocolTimeouts[protocol] || this.config.defaultTimeout,
        retryCount: 0,
        maxRetries: options.maxRetries || this.config.defaultMaxRetries,
        createdAt: now,
        scheduledAt: options.scheduledAt,
        attempts: [],
        status: 'pending',
        metadata: options.metadata || {},
      };

      // Check if request should be batched
      if (this.config.enableRequestBatching && !options.scheduledAt) {
        const batched = await this.tryBatchRequest(request);
        if (batched) {
          this.updateStatistics();
          return requestId;
        }
      }

      this.requestQueue.set(requestId, request);
      this.updateStatistics();
      
      this.emit('requestQueued', request);
      await this.saveCachedData();

      return requestId;
    } catch (error) {
      console.error('Failed to queue request:', error);
      throw error;
    }
  }

  /**
   * Execute request immediately (bypass queue)
   */
  public async executeImmediate(
    deviceId: string,
    protocol: string,
    command: UnifiedCommand,
    timeout: number = 15000
  ): Promise<CommunicationResult> {
    const requestId = this.generateRequestId();
    const startTime = Date.now();

    try {
      const success = await this.executeWithTimeout(
        () => protocolTranslationLayer.executeCommand(deviceId, command, protocol),
        timeout
      );

      const duration = Date.now() - startTime;
      
      const result: CommunicationResult = {
        requestId,
        success,
        duration,
        attempts: 1,
      };

      this.emit('requestCompleted', result);
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      
      const result: CommunicationResult = {
        requestId,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        duration,
        attempts: 1,
      };

      this.emit('requestFailed', result);
      return result;
    }
  }

  /**
   * Cancel a queued request
   */
  public async cancelRequest(requestId: string): Promise<boolean> {
    try {
      // Check if request is in queue
      const request = this.requestQueue.get(requestId) || this.processingQueue.get(requestId);
      
      if (request) {
        request.status = 'cancelled';
        
        // Remove from queues
        this.requestQueue.delete(requestId);
        this.processingQueue.delete(requestId);
        
        // Add to completed queue for tracking
        this.completedQueue.set(requestId, request);
        
        this.updateStatistics();
        this.emit('requestCancelled', request);
        await this.saveCachedData();
        
        return true;
      }

      return false;
    } catch (error) {
      console.error('Failed to cancel request:', error);
      return false;
    }
  }

  /**
   * Get request status
   */
  public getRequestStatus(requestId: string): CommunicationRequest | null {
    return (
      this.requestQueue.get(requestId) ||
      this.processingQueue.get(requestId) ||
      this.completedQueue.get(requestId) ||
      this.deadLetterQueue.get(requestId) ||
      null
    );
  }

  /**
   * Get queue statistics
   */
  public getStatistics(): QueueStatistics {
    return { ...this.statistics };
  }

  /**
   * Clear completed requests
   */
  public clearCompleted(): number {
    const count = this.completedQueue.size;
    this.completedQueue.clear();
    this.updateStatistics();
    this.saveCachedData();
    return count;
  }

  /**
   * Retry failed request
   */
  public async retryRequest(requestId: string): Promise<boolean> {
    try {
      const request = this.deadLetterQueue.get(requestId) || this.completedQueue.get(requestId);
      
      if (request && request.status === 'failed') {
        // Reset request for retry
        request.status = 'pending';
        request.retryCount = 0;
        request.attempts = [];
        request.createdAt = new Date();
        
        // Move back to request queue
        this.deadLetterQueue.delete(requestId);
        this.completedQueue.delete(requestId);
        this.requestQueue.set(requestId, request);
        
        this.updateStatistics();
        this.emit('requestRetried', request);
        await this.saveCachedData();
        
        return true;
      }

      return false;
    } catch (error) {
      console.error('Failed to retry request:', error);
      return false;
    }
  }

  /**
   * Start processing requests
   */
  private startProcessing(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
    }

    this.processingInterval = setInterval(() => {
      this.processQueue();
    }, 100);

    // Start batching processor
    if (this.config.enableRequestBatching) {
      this.batchInterval = setInterval(() => {
        this.processBatches();
      }, this.config.batchTimeout);
    }

    // Start cleanup processor
    this.cleanupInterval = setInterval(() => {
      this.cleanupOldRequests();
    }, 60000); // Run every minute
  }

  /**
   * Process the request queue
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.processingQueue.size >= this.config.maxConcurrentRequests) {
      return;
    }

    this.isProcessing = true;

    try {
      // Get next request by priority and schedule
      const nextRequest = this.getNextRequest();
      
      if (nextRequest) {
        // Move to processing queue
        this.requestQueue.delete(nextRequest.id);
        this.processingQueue.set(nextRequest.id, nextRequest);
        nextRequest.status = 'processing';
        
        this.updateStatistics();
        
        // Process request asynchronously
        this.processRequest(nextRequest).catch(error => {
          console.error('Error processing request:', error);
        });
      }
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Get next request based on priority and schedule
   */
  private getNextRequest(): CommunicationRequest | null {
    const now = new Date();
    const pendingRequests = Array.from(this.requestQueue.values())
      .filter(request => 
        request.status === 'pending' && 
        (!request.scheduledAt || request.scheduledAt <= now)
      )
      .sort((a, b) => {
        // Sort by priority first, then by creation time
        const priorityA = this.config.priorityLevels[a.priority];
        const priorityB = this.config.priorityLevels[b.priority];
        
        if (priorityA !== priorityB) {
          return priorityB - priorityA; // Higher priority first
        }
        
        return a.createdAt.getTime() - b.createdAt.getTime(); // FIFO for same priority
      });

    return pendingRequests[0] || null;
  }

  /**
   * Process individual request
   */
  private async processRequest(request: CommunicationRequest): Promise<void> {
    const startTime = Date.now();
    let success = false;
    let error: string | undefined;
    let response: any;

    try {
      // Execute the command with timeout
      response = await this.executeWithTimeout(
        () => protocolTranslationLayer.executeCommand(request.deviceId, request.command, request.protocol),
        request.timeout
      );
      
      success = response === true || (response && !response.error);
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }

    const duration = Date.now() - startTime;
    
    // Record attempt
    const attempt: CommunicationAttempt = {
      attemptNumber: request.retryCount + 1,
      timestamp: new Date(),
      duration,
      success,
      error,
      response,
    };
    
    request.attempts.push(attempt);

    if (success) {
      // Request completed successfully
      request.status = 'completed';
      this.processingQueue.delete(request.id);
      this.completedQueue.set(request.id, request);
      
      const result: CommunicationResult = {
        requestId: request.id,
        success: true,
        response,
        duration,
        attempts: request.attempts.length,
      };
      
      this.emit('requestCompleted', result);
    } else {
      // Request failed
      request.retryCount++;
      
      if (request.retryCount < request.maxRetries) {
        // Schedule retry
        const retryDelay = Math.min(
          this.config.retryDelayMs * Math.pow(this.config.retryBackoffMultiplier, request.retryCount - 1),
          this.config.maxRetryDelay
        );
        
        request.scheduledAt = new Date(Date.now() + retryDelay);
        request.status = 'pending';
        
        // Move back to request queue
        this.processingQueue.delete(request.id);
        this.requestQueue.set(request.id, request);
        
        this.emit('requestRetrying', { request, retryDelay });
      } else {
        // Max retries reached
        request.status = 'failed';
        this.processingQueue.delete(request.id);
        
        if (this.config.deadLetterQueueEnabled) {
          this.deadLetterQueue.set(request.id, request);
        } else {
          this.completedQueue.set(request.id, request);
        }
        
        const result: CommunicationResult = {
          requestId: request.id,
          success: false,
          error: error || 'Max retries exceeded',
          duration,
          attempts: request.attempts.length,
        };
        
        this.emit('requestFailed', result);
      }
    }

    this.updateStatistics();
    await this.saveCachedData();
  }

  /**
   * Try to batch request with similar requests
   */
  private async tryBatchRequest(request: CommunicationRequest): Promise<boolean> {
    const batchKey = `${request.deviceId}:${request.protocol}`;
    let batch = this.batchQueue.get(batchKey);

    if (!batch) {
      batch = {
        id: this.generateRequestId(),
        deviceId: request.deviceId,
        protocol: request.protocol,
        requests: [],
        createdAt: new Date(),
        timeout: this.config.batchTimeout,
      };
      this.batchQueue.set(batchKey, batch);
    }

    batch.requests.push(request);
    
    // If batch is full or contains high priority requests, process immediately
    if (batch.requests.length >= 5 || request.priority === 'critical' || request.priority === 'high') {
      this.processBatch(batch);
      this.batchQueue.delete(batchKey);
    }

    return true;
  }

  /**
   * Process batches
   */
  private async processBatches(): Promise<void> {
    const now = new Date();
    const expiredBatches = Array.from(this.batchQueue.entries())
      .filter(([_, batch]) => now.getTime() - batch.createdAt.getTime() >= batch.timeout);

    for (const [batchKey, batch] of expiredBatches) {
      this.processBatch(batch);
      this.batchQueue.delete(batchKey);
    }
  }

  /**
   * Process a batch of requests
   */
  private async processBatch(batch: RequestBatch): Promise<void> {
    // For now, add all requests to the regular queue
    // In the future, this could optimize similar commands
    for (const request of batch.requests) {
      this.requestQueue.set(request.id, request);
    }
    
    this.emit('batchProcessed', batch);
  }

  /**
   * Execute function with timeout
   */
  private async executeWithTimeout<T>(
    fn: () => Promise<T>,
    timeoutMs: number
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Operation timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      fn()
        .then(result => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timer);
          reject(error);
        });
    });
  }

  /**
   * Generate unique request ID
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Update statistics
   */
  private updateStatistics(): void {
    const total = this.requestQueue.size + this.processingQueue.size + this.completedQueue.size + this.deadLetterQueue.size;
    const completed = Array.from(this.completedQueue.values()).filter(r => r.status === 'completed').length;
    const failed = Array.from(this.completedQueue.values()).filter(r => r.status === 'failed').length + this.deadLetterQueue.size;
    
    this.statistics = {
      totalRequests: total,
      pendingRequests: this.requestQueue.size,
      processingRequests: this.processingQueue.size,
      completedRequests: completed,
      failedRequests: failed,
      averageProcessingTime: this.calculateAverageProcessingTime(),
      successRate: total > 0 ? (completed / total) * 100 : 0,
      queuedByProtocol: this.calculateQueuedByProtocol(),
      queuedByPriority: this.calculateQueuedByPriority(),
    };
  }

  /**
   * Calculate average processing time
   */
  private calculateAverageProcessingTime(): number {
    const allRequests = [
      ...Array.from(this.completedQueue.values()),
      ...Array.from(this.deadLetterQueue.values()),
    ];

    if (allRequests.length === 0) return 0;

    const totalTime = allRequests.reduce((sum, request) => {
      const totalDuration = request.attempts.reduce((attemptSum, attempt) => attemptSum + attempt.duration, 0);
      return sum + totalDuration;
    }, 0);

    return totalTime / allRequests.length;
  }

  /**
   * Calculate requests queued by protocol
   */
  private calculateQueuedByProtocol(): Record<string, number> {
    const counts: Record<string, number> = {};
    
    const allRequests = [
      ...Array.from(this.requestQueue.values()),
      ...Array.from(this.processingQueue.values()),
    ];

    allRequests.forEach(request => {
      counts[request.protocol] = (counts[request.protocol] || 0) + 1;
    });

    return counts;
  }

  /**
   * Calculate requests queued by priority
   */
  private calculateQueuedByPriority(): Record<string, number> {
    const counts: Record<string, number> = {};
    
    const allRequests = [
      ...Array.from(this.requestQueue.values()),
      ...Array.from(this.processingQueue.values()),
    ];

    allRequests.forEach(request => {
      counts[request.priority] = (counts[request.priority] || 0) + 1;
    });

    return counts;
  }

  /**
   * Clean up old completed requests
   */
  private cleanupOldRequests(): void {
    const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
    
    // Clean completed requests
    for (const [id, request] of this.completedQueue.entries()) {
      if (request.createdAt < cutoffTime) {
        this.completedQueue.delete(id);
      }
    }

    // Clean dead letter queue (keep for longer)
    const dlqCutoffTime = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
    for (const [id, request] of this.deadLetterQueue.entries()) {
      if (request.createdAt < dlqCutoffTime) {
        this.deadLetterQueue.delete(id);
      }
    }

    this.updateStatistics();
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        config: this.config,
        requestQueue: Array.from(this.requestQueue.entries()),
        completedQueue: Array.from(this.completedQueue.entries()),
        deadLetterQueue: Array.from(this.deadLetterQueue.entries()),
        statistics: this.statistics,
      };
      await AsyncStorage.setItem('communication_manager_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save communication manager data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('communication_manager_data');
      if (cached) {
        const data = JSON.parse(cached);
        
        if (data.config) {
          this.config = { ...this.config, ...data.config };
        }
        
        if (data.requestQueue) {
          this.requestQueue = new Map(data.requestQueue);
        }
        
        if (data.completedQueue) {
          this.completedQueue = new Map(data.completedQueue);
        }
        
        if (data.deadLetterQueue) {
          this.deadLetterQueue = new Map(data.deadLetterQueue);
        }
        
        if (data.statistics) {
          this.statistics = data.statistics;
        }
      }
    } catch (error) {
      console.error('Failed to load communication manager data:', error);
    }
  }

  /**
   * Get pending requests
   */
  public getPendingRequests(): CommunicationRequest[] {
    return Array.from(this.requestQueue.values());
  }

  /**
   * Get processing requests
   */
  public getProcessingRequests(): CommunicationRequest[] {
    return Array.from(this.processingQueue.values());
  }

  /**
   * Get completed requests
   */
  public getCompletedRequests(): CommunicationRequest[] {
    return Array.from(this.completedQueue.values());
  }

  /**
   * Get failed requests
   */
  public getFailedRequests(): CommunicationRequest[] {
    return Array.from(this.deadLetterQueue.values());
  }

  /**
   * Pause processing
   */
  public pauseProcessing(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
    }
    this.emit('processingPaused');
  }

  /**
   * Resume processing
   */
  public resumeProcessing(): void {
    if (!this.processingInterval) {
      this.startProcessing();
      this.emit('processingResumed');
    }
  }

  /**
   * Cleanup and destroy
   */
  public destroy(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
    }
    if (this.batchInterval) {
      clearInterval(this.batchInterval);
    }
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    this.requestQueue.clear();
    this.processingQueue.clear();
    this.completedQueue.clear();
    this.deadLetterQueue.clear();
    this.batchQueue.clear();
    
    this.removeAllListeners();
  }
}

// Export singleton instance
export const deviceCommunicationManager = new DeviceCommunicationManager();
export default deviceCommunicationManager;