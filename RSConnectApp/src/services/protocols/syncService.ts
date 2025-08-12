/**
 * Real-Time Device Synchronization Service
 * Maintains consistent device states across all protocols and clients
 */

import { EventEmitter } from 'events';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { protocolTranslationLayer, UniversalDevice, DeviceState } from './translationLayer';
import { deviceCommunicationManager } from './communicationManager';

export interface SyncEvent {
  id: string;
  type: 'state_change' | 'device_added' | 'device_removed' | 'device_updated' | 'connection_change';
  deviceId: string;
  protocol: string;
  timestamp: Date;
  data: any;
  source: 'local' | 'remote' | 'protocol';
  propagated: boolean;
}

export interface SyncConflict {
  id: string;
  deviceId: string;
  protocol: string;
  conflictType: 'state_mismatch' | 'timestamp_conflict' | 'version_conflict';
  localState: any;
  remoteState: any;
  localTimestamp: Date;
  remoteTimestamp: Date;
  resolution: 'local_wins' | 'remote_wins' | 'merge' | 'manual';
  resolvedAt?: Date;
}

export interface SyncStatistics {
  totalEvents: number;
  eventsPerSecond: number;
  conflictsDetected: number;
  conflictsResolved: number;
  syncErrors: number;
  averageSyncLatency: number;
  deviceSyncStatus: Record<string, {
    lastSync: Date;
    syncErrors: number;
    isOnline: boolean;
  }>;
  protocolSyncStatus: Record<string, {
    connectedDevices: number;
    syncErrors: number;
    averageLatency: number;
  }>;
}

export interface SyncConfig {
  enabled: boolean;
  syncInterval: number;
  conflictResolution: 'latest_wins' | 'protocol_priority' | 'manual';
  protocolPriority: string[];
  maxEventHistory: number;
  enableRealTimeSync: boolean;
  batchSyncThreshold: number;
  retryFailedSync: boolean;
  maxSyncRetries: number;
  syncTimeout: number;
  enableConflictLogging: boolean;
}

export interface DeviceSnapshot {
  deviceId: string;
  protocol: string;
  state: Record<string, any>;
  timestamp: Date;
  version: number;
  checksum: string;
}

class DeviceSyncService extends EventEmitter {
  private config: SyncConfig;
  private isInitialized: boolean = false;
  private isSyncing: boolean = false;
  
  private eventHistory: Map<string, SyncEvent> = new Map();
  private conflicts: Map<string, SyncConflict> = new Map();
  private deviceSnapshots: Map<string, DeviceSnapshot> = new Map();
  private syncQueue: Map<string, SyncEvent> = new Map();
  
  private syncInterval: NodeJS.Timeout | null = null;
  private eventProcessor: NodeJS.Timeout | null = null;
  private statistics: SyncStatistics;
  
  private eventSubscriptions: Map<string, any> = new Map();

  constructor() {
    super();
    this.initializeConfig();
    this.initializeStatistics();
    this.loadCachedData();
  }

  /**
   * Initialize default configuration
   */
  private initializeConfig(): void {
    this.config = {
      enabled: true,
      syncInterval: 5000, // 5 seconds
      conflictResolution: 'latest_wins',
      protocolPriority: ['matter', 'hue', 'nest', 'ring', 'sonos', 'zigbee', 'zwave', 'wifi'],
      maxEventHistory: 1000,
      enableRealTimeSync: true,
      batchSyncThreshold: 10,
      retryFailedSync: true,
      maxSyncRetries: 3,
      syncTimeout: 30000,
      enableConflictLogging: true,
    };
  }

  /**
   * Initialize statistics
   */
  private initializeStatistics(): void {
    this.statistics = {
      totalEvents: 0,
      eventsPerSecond: 0,
      conflictsDetected: 0,
      conflictsResolved: 0,
      syncErrors: 0,
      averageSyncLatency: 0,
      deviceSyncStatus: {},
      protocolSyncStatus: {},
    };
  }

  /**
   * Initialize sync service
   */
  public async initialize(): Promise<boolean> {
    try {
      if (this.isInitialized) {
        return true;
      }

      // Subscribe to protocol translation layer events
      this.subscribeToProtocolEvents();
      
      // Start sync processes
      if (this.config.enabled) {
        this.startPeriodicSync();
        this.startEventProcessor();
      }

      this.isInitialized = true;
      await this.saveCachedData();
      
      this.emit('initialized');
      return true;
    } catch (error) {
      console.error('Failed to initialize sync service:', error);
      return false;
    }
  }

  /**
   * Update sync configuration
   */
  public updateConfig(newConfig: Partial<SyncConfig>): void {
    const wasEnabled = this.config.enabled;
    this.config = { ...this.config, ...newConfig };
    
    if (this.config.enabled && !wasEnabled) {
      this.startPeriodicSync();
      this.startEventProcessor();
    } else if (!this.config.enabled && wasEnabled) {
      this.stopPeriodicSync();
      this.stopEventProcessor();
    }
    
    this.saveCachedData();
    this.emit('configUpdated', this.config);
  }

  /**
   * Trigger immediate full sync
   */
  public async triggerFullSync(): Promise<boolean> {
    try {
      if (this.isSyncing) {
        console.warn('Sync already in progress');
        return false;
      }

      this.isSyncing = true;
      this.emit('syncStarted', { type: 'full' });

      const startTime = Date.now();
      
      // Get all devices from translation layer
      const devices = protocolTranslationLayer.getAllDevices();
      
      // Create snapshots for all devices
      const snapshotPromises = devices.map(device => this.createDeviceSnapshot(device));
      const snapshots = await Promise.allSettled(snapshotPromises);
      
      // Process snapshot results
      const successfulSnapshots = snapshots
        .filter((result): result is PromiseFulfilledResult<DeviceSnapshot> => result.status === 'fulfilled')
        .map(result => result.value);
      
      // Update device snapshots
      successfulSnapshots.forEach(snapshot => {
        this.deviceSnapshots.set(`${snapshot.protocol}:${snapshot.deviceId}`, snapshot);
      });

      // Detect and resolve conflicts
      await this.detectAndResolveConflicts();
      
      const duration = Date.now() - startTime;
      this.statistics.averageSyncLatency = (this.statistics.averageSyncLatency + duration) / 2;

      this.isSyncing = false;
      this.emit('syncCompleted', { 
        type: 'full', 
        duration, 
        devicesProcessed: successfulSnapshots.length,
        errors: snapshots.length - successfulSnapshots.length
      });

      await this.saveCachedData();
      return true;
    } catch (error) {
      this.isSyncing = false;
      console.error('Full sync failed:', error);
      this.statistics.syncErrors++;
      this.emit('syncError', { type: 'full', error });
      return false;
    }
  }

  /**
   * Sync specific device
   */
  public async syncDevice(deviceId: string, protocol?: string): Promise<boolean> {
    try {
      const device = protocolTranslationLayer.getDevice(deviceId, protocol);
      if (!device) {
        throw new Error(`Device ${deviceId} not found`);
      }

      const snapshot = await this.createDeviceSnapshot(device);
      const deviceKey = `${device.protocol}:${device.id}`;
      
      // Check for conflicts with existing snapshot
      const existingSnapshot = this.deviceSnapshots.get(deviceKey);
      if (existingSnapshot && this.hasConflict(existingSnapshot, snapshot)) {
        await this.handleConflict(existingSnapshot, snapshot);
      }
      
      this.deviceSnapshots.set(deviceKey, snapshot);
      
      // Update device sync status
      this.updateDeviceSyncStatus(deviceKey, true);
      
      this.emit('deviceSynced', { deviceId, protocol: device.protocol });
      await this.saveCachedData();
      
      return true;
    } catch (error) {
      console.error(`Failed to sync device ${deviceId}:`, error);
      
      const deviceKey = protocol ? `${protocol}:${deviceId}` : deviceId;
      this.updateDeviceSyncStatus(deviceKey, false);
      
      return false;
    }
  }

  /**
   * Handle incoming sync event
   */
  public async handleSyncEvent(event: Omit<SyncEvent, 'id' | 'timestamp' | 'propagated'>): Promise<void> {
    try {
      const syncEvent: SyncEvent = {
        id: this.generateEventId(),
        timestamp: new Date(),
        propagated: false,
        ...event,
      };

      // Add to event history
      this.eventHistory.set(syncEvent.id, syncEvent);
      
      // Add to sync queue for processing
      this.syncQueue.set(syncEvent.id, syncEvent);
      
      this.statistics.totalEvents++;
      
      if (this.config.enableRealTimeSync) {
        await this.processEvent(syncEvent);
      }
      
      this.emit('eventReceived', syncEvent);
    } catch (error) {
      console.error('Failed to handle sync event:', error);
      this.statistics.syncErrors++;
    }
  }

  /**
   * Get sync statistics
   */
  public getStatistics(): SyncStatistics {
    return { ...this.statistics };
  }

  /**
   * Get sync conflicts
   */
  public getConflicts(): SyncConflict[] {
    return Array.from(this.conflicts.values());
  }

  /**
   * Resolve conflict manually
   */
  public async resolveConflict(conflictId: string, resolution: 'local' | 'remote' | 'merge'): Promise<boolean> {
    try {
      const conflict = this.conflicts.get(conflictId);
      if (!conflict) {
        throw new Error(`Conflict ${conflictId} not found`);
      }

      let resolvedState: any;
      
      switch (resolution) {
        case 'local':
          resolvedState = conflict.localState;
          conflict.resolution = 'local_wins';
          break;
        case 'remote':
          resolvedState = conflict.remoteState;
          conflict.resolution = 'remote_wins';
          break;
        case 'merge':
          resolvedState = this.mergeStates(conflict.localState, conflict.remoteState);
          conflict.resolution = 'merge';
          break;
        default:
          throw new Error(`Invalid resolution: ${resolution}`);
      }

      // Apply resolved state
      await this.applyDeviceState(conflict.deviceId, conflict.protocol, resolvedState);
      
      conflict.resolvedAt = new Date();
      this.statistics.conflictsResolved++;
      
      this.emit('conflictResolved', conflict);
      await this.saveCachedData();
      
      return true;
    } catch (error) {
      console.error('Failed to resolve conflict:', error);
      return false;
    }
  }

  /**
   * Clear resolved conflicts
   */
  public clearResolvedConflicts(): number {
    const resolvedConflicts = Array.from(this.conflicts.entries())
      .filter(([_, conflict]) => conflict.resolvedAt);
    
    resolvedConflicts.forEach(([id, _]) => {
      this.conflicts.delete(id);
    });
    
    return resolvedConflicts.length;
  }

  // Private methods

  /**
   * Subscribe to protocol events
   */
  private subscribeToProtocolEvents(): void {
    const onDevicesUpdated = (devices: UniversalDevice[]) => {
      devices.forEach(device => {
        this.handleSyncEvent({
          type: 'device_updated',
          deviceId: device.id,
          protocol: device.protocol,
          data: device,
          source: 'protocol',
        });
      });
    };

    const onDeviceStateChanged = (state: DeviceState) => {
      this.handleSyncEvent({
        type: 'state_change',
        deviceId: state.deviceId,
        protocol: state.protocol,
        data: state,
        source: 'protocol',
      });
    };

    protocolTranslationLayer.on('devicesUpdated', onDevicesUpdated);
    protocolTranslationLayer.on('deviceStateChanged', onDeviceStateChanged);
    
    this.eventSubscriptions.set('devicesUpdated', onDevicesUpdated);
    this.eventSubscriptions.set('deviceStateChanged', onDeviceStateChanged);
  }

  /**
   * Start periodic sync
   */
  private startPeriodicSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    this.syncInterval = setInterval(() => {
      if (!this.isSyncing) {
        this.triggerFullSync();
      }
    }, this.config.syncInterval);
  }

  /**
   * Stop periodic sync
   */
  private stopPeriodicSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  /**
   * Start event processor
   */
  private startEventProcessor(): void {
    if (this.eventProcessor) {
      clearInterval(this.eventProcessor);
    }

    this.eventProcessor = setInterval(() => {
      this.processEventQueue();
    }, 1000);
  }

  /**
   * Stop event processor
   */
  private stopEventProcessor(): void {
    if (this.eventProcessor) {
      clearInterval(this.eventProcessor);
      this.eventProcessor = null;
    }
  }

  /**
   * Process event queue
   */
  private async processEventQueue(): Promise<void> {
    if (this.syncQueue.size === 0) {
      return;
    }

    const events = Array.from(this.syncQueue.values())
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    
    // Process in batches
    const batchSize = Math.min(this.config.batchSyncThreshold, events.length);
    const batch = events.slice(0, batchSize);
    
    for (const event of batch) {
      try {
        await this.processEvent(event);
        this.syncQueue.delete(event.id);
      } catch (error) {
        console.error(`Failed to process event ${event.id}:`, error);
        this.statistics.syncErrors++;
      }
    }
  }

  /**
   * Process individual sync event
   */
  private async processEvent(event: SyncEvent): Promise<void> {
    switch (event.type) {
      case 'state_change':
        await this.handleStateChangeEvent(event);
        break;
      case 'device_added':
        await this.handleDeviceAddedEvent(event);
        break;
      case 'device_removed':
        await this.handleDeviceRemovedEvent(event);
        break;
      case 'device_updated':
        await this.handleDeviceUpdatedEvent(event);
        break;
      case 'connection_change':
        await this.handleConnectionChangeEvent(event);
        break;
    }

    event.propagated = true;
    this.emit('eventProcessed', event);
  }

  /**
   * Handle state change event
   */
  private async handleStateChangeEvent(event: SyncEvent): Promise<void> {
    const deviceKey = `${event.protocol}:${event.deviceId}`;
    const deviceState = event.data as DeviceState;
    
    // Create new snapshot
    const device = protocolTranslationLayer.getDevice(event.deviceId, event.protocol);
    if (device) {
      const snapshot = await this.createDeviceSnapshot(device);
      
      // Check for conflicts
      const existingSnapshot = this.deviceSnapshots.get(deviceKey);
      if (existingSnapshot && this.hasConflict(existingSnapshot, snapshot)) {
        await this.handleConflict(existingSnapshot, snapshot);
      } else {
        this.deviceSnapshots.set(deviceKey, snapshot);
      }
    }
    
    this.updateDeviceSyncStatus(deviceKey, true);
  }

  /**
   * Handle device added event
   */
  private async handleDeviceAddedEvent(event: SyncEvent): Promise<void> {
    const device = event.data as UniversalDevice;
    const snapshot = await this.createDeviceSnapshot(device);
    const deviceKey = `${device.protocol}:${device.id}`;
    
    this.deviceSnapshots.set(deviceKey, snapshot);
    this.updateDeviceSyncStatus(deviceKey, true);
  }

  /**
   * Handle device removed event
   */
  private async handleDeviceRemovedEvent(event: SyncEvent): Promise<void> {
    const deviceKey = `${event.protocol}:${event.deviceId}`;
    this.deviceSnapshots.delete(deviceKey);
    
    // Remove from sync status
    delete this.statistics.deviceSyncStatus[deviceKey];
  }

  /**
   * Handle device updated event
   */
  private async handleDeviceUpdatedEvent(event: SyncEvent): Promise<void> {
    await this.handleStateChangeEvent(event);
  }

  /**
   * Handle connection change event
   */
  private async handleConnectionChangeEvent(event: SyncEvent): Promise<void> {
    const deviceKey = `${event.protocol}:${event.deviceId}`;
    const isOnline = event.data.isOnline;
    
    this.updateDeviceSyncStatus(deviceKey, isOnline);
  }

  /**
   * Create device snapshot
   */
  private async createDeviceSnapshot(device: UniversalDevice): Promise<DeviceSnapshot> {
    const state = await protocolTranslationLayer.getDeviceState(device.id, device.protocol);
    const stateData = state?.state || device.state;
    
    return {
      deviceId: device.id,
      protocol: device.protocol,
      state: stateData,
      timestamp: new Date(),
      version: this.generateVersion(),
      checksum: this.calculateChecksum(stateData),
    };
  }

  /**
   * Check if snapshots have conflicts
   */
  private hasConflict(snapshot1: DeviceSnapshot, snapshot2: DeviceSnapshot): boolean {
    // Check timestamp difference
    const timeDiff = Math.abs(snapshot1.timestamp.getTime() - snapshot2.timestamp.getTime());
    
    // If timestamps are very close, compare checksums
    if (timeDiff < 1000) {
      return snapshot1.checksum !== snapshot2.checksum;
    }
    
    // If timestamps are far apart, always check state differences
    return JSON.stringify(snapshot1.state) !== JSON.stringify(snapshot2.state);
  }

  /**
   * Handle conflict between snapshots
   */
  private async handleConflict(local: DeviceSnapshot, remote: DeviceSnapshot): Promise<void> {
    const conflictId = this.generateEventId();
    
    const conflict: SyncConflict = {
      id: conflictId,
      deviceId: local.deviceId,
      protocol: local.protocol,
      conflictType: 'state_mismatch',
      localState: local.state,
      remoteState: remote.state,
      localTimestamp: local.timestamp,
      remoteTimestamp: remote.timestamp,
      resolution: 'manual',
    };

    // Auto-resolve based on configuration
    if (this.config.conflictResolution === 'latest_wins') {
      const winner = local.timestamp > remote.timestamp ? local : remote;
      conflict.resolution = local.timestamp > remote.timestamp ? 'local_wins' : 'remote_wins';
      await this.applyDeviceState(conflict.deviceId, conflict.protocol, winner.state);
      conflict.resolvedAt = new Date();
      this.statistics.conflictsResolved++;
    } else if (this.config.conflictResolution === 'protocol_priority') {
      const localPriority = this.config.protocolPriority.indexOf(local.protocol);
      const remotePriority = this.config.protocolPriority.indexOf(remote.protocol);
      
      if (localPriority < remotePriority) {
        conflict.resolution = 'local_wins';
        await this.applyDeviceState(conflict.deviceId, conflict.protocol, local.state);
      } else {
        conflict.resolution = 'remote_wins';
        await this.applyDeviceState(conflict.deviceId, conflict.protocol, remote.state);
      }
      conflict.resolvedAt = new Date();
      this.statistics.conflictsResolved++;
    }

    this.conflicts.set(conflictId, conflict);
    this.statistics.conflictsDetected++;
    
    if (this.config.enableConflictLogging) {
      console.warn('Sync conflict detected:', conflict);
    }
    
    this.emit('conflictDetected', conflict);
  }

  /**
   * Detect and resolve conflicts
   */
  private async detectAndResolveConflicts(): Promise<void> {
    // This method would typically compare with external sync sources
    // For now, it's a placeholder for future implementation
  }

  /**
   * Apply device state
   */
  private async applyDeviceState(deviceId: string, protocol: string, state: any): Promise<void> {
    try {
      // Convert state to commands and execute through communication manager
      const commands = this.stateToCommands(state);
      
      for (const command of commands) {
        await deviceCommunicationManager.queueRequest(
          deviceId,
          protocol,
          command,
          { priority: 'high' }
        );
      }
    } catch (error) {
      console.error('Failed to apply device state:', error);
      throw error;
    }
  }

  /**
   * Convert state to commands
   */
  private stateToCommands(state: any): any[] {
    const commands: any[] = [];

    if (state.on !== undefined) {
      commands.push({ action: 'power', value: state.on });
    }
    if (state.brightness !== undefined) {
      commands.push({ action: 'brightness', value: state.brightness });
    }
    if (state.temperature !== undefined) {
      commands.push({ action: 'temperature', value: state.temperature });
    }
    if (state.volume !== undefined) {
      commands.push({ action: 'volume', value: state.volume });
    }

    return commands;
  }

  /**
   * Merge states
   */
  private mergeStates(state1: any, state2: any): any {
    // Simple merge strategy - take the latest non-null values
    return { ...state1, ...state2 };
  }

  /**
   * Update device sync status
   */
  private updateDeviceSyncStatus(deviceKey: string, success: boolean): void {
    if (!this.statistics.deviceSyncStatus[deviceKey]) {
      this.statistics.deviceSyncStatus[deviceKey] = {
        lastSync: new Date(),
        syncErrors: 0,
        isOnline: success,
      };
    } else {
      this.statistics.deviceSyncStatus[deviceKey].lastSync = new Date();
      this.statistics.deviceSyncStatus[deviceKey].isOnline = success;
      
      if (!success) {
        this.statistics.deviceSyncStatus[deviceKey].syncErrors++;
      }
    }
  }

  /**
   * Generate unique event ID
   */
  private generateEventId(): string {
    return `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate version number
   */
  private generateVersion(): number {
    return Date.now();
  }

  /**
   * Calculate state checksum
   */
  private calculateChecksum(state: any): string {
    const stateString = JSON.stringify(state, Object.keys(state).sort());
    return this.simpleHash(stateString);
  }

  /**
   * Simple hash function
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        config: this.config,
        statistics: this.statistics,
        eventHistory: Array.from(this.eventHistory.entries()).slice(-this.config.maxEventHistory),
        conflicts: Array.from(this.conflicts.entries()),
        deviceSnapshots: Array.from(this.deviceSnapshots.entries()),
      };
      await AsyncStorage.setItem('sync_service_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save sync service data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('sync_service_data');
      if (cached) {
        const data = JSON.parse(cached);
        
        if (data.config) {
          this.config = { ...this.config, ...data.config };
        }
        
        if (data.statistics) {
          this.statistics = { ...this.statistics, ...data.statistics };
        }
        
        if (data.eventHistory) {
          this.eventHistory = new Map(data.eventHistory);
        }
        
        if (data.conflicts) {
          this.conflicts = new Map(data.conflicts);
        }
        
        if (data.deviceSnapshots) {
          this.deviceSnapshots = new Map(data.deviceSnapshots);
        }
      }
    } catch (error) {
      console.error('Failed to load sync service data:', error);
    }
  }

  /**
   * Get event history
   */
  public getEventHistory(): SyncEvent[] {
    return Array.from(this.eventHistory.values())
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  /**
   * Get device snapshots
   */
  public getDeviceSnapshots(): DeviceSnapshot[] {
    return Array.from(this.deviceSnapshots.values());
  }

  /**
   * Clear event history
   */
  public clearEventHistory(): void {
    this.eventHistory.clear();
    this.saveCachedData();
  }

  /**
   * Cleanup and destroy
   */
  public destroy(): void {
    this.stopPeriodicSync();
    this.stopEventProcessor();
    
    // Unsubscribe from events
    for (const [event, handler] of this.eventSubscriptions.entries()) {
      protocolTranslationLayer.removeListener(event, handler);
    }
    
    this.eventSubscriptions.clear();
    this.eventHistory.clear();
    this.conflicts.clear();
    this.deviceSnapshots.clear();
    this.syncQueue.clear();
    
    this.removeAllListeners();
  }
}

// Export singleton instance
export const deviceSyncService = new DeviceSyncService();
export default deviceSyncService;