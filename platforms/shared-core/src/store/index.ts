// Shared state management for RS Connect applications

import { EventEmitter } from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';
import { 
  Device, 
  Room, 
  Scene, 
  Automation, 
  User, 
  Home, 
  SyncState, 
  SyncStatus,
  WebSocketMessage 
} from '../types';

export interface StoreState {
  // Authentication
  currentUser: User | null;
  isAuthenticated: boolean;
  
  // Current context
  currentHome: Home | null;
  
  // Device data
  devices: Map<string, Device>;
  rooms: Map<string, Room>;
  
  // Automation data
  scenes: Map<string, Scene>;
  automations: Map<string, Automation>;
  
  // UI state
  isLoading: boolean;
  selectedDevice: string | null;
  selectedRoom: string | null;
  
  // Sync state
  syncState: SyncState;
  isOnline: boolean;
  
  // Platform-specific state
  platformState: Record<string, any>;
}

export interface StoreEvents {
  'state-changed': (state: Partial<StoreState>) => void;
  'device-updated': (device: Device) => void;
  'device-added': (device: Device) => void;
  'device-removed': (deviceId: string) => void;
  'scene-activated': (sceneId: string) => void;
  'automation-triggered': (automationId: string) => void;
  'sync-status-changed': (status: SyncStatus) => void;
  'error': (error: Error) => void;
}

export class RSConnectStore extends EventEmitter<StoreEvents> {
  private state: StoreState;
  private persistentKeys: (keyof StoreState)[] = [
    'currentUser',
    'currentHome',
    'devices',
    'rooms',
    'scenes',
    'automations'
  ];

  constructor(initialState?: Partial<StoreState>) {
    super();
    
    this.state = {
      currentUser: null,
      isAuthenticated: false,
      currentHome: null,
      devices: new Map(),
      rooms: new Map(),
      scenes: new Map(),
      automations: new Map(),
      isLoading: false,
      selectedDevice: null,
      selectedRoom: null,
      syncState: {
        lastSync: new Date(0),
        pendingChanges: 0,
        conflicts: [],
        status: SyncStatus.OFFLINE
      },
      isOnline: false,
      platformState: {},
      ...initialState
    };

    this.loadPersistedState();
    this.setupAutoSave();
  }

  // State getters
  getState(): Readonly<StoreState> {
    return { ...this.state };
  }

  getCurrentUser(): User | null {
    return this.state.currentUser;
  }

  getCurrentHome(): Home | null {
    return this.state.currentHome;
  }

  getDevices(): Device[] {
    return Array.from(this.state.devices.values());
  }

  getDevice(id: string): Device | undefined {
    return this.state.devices.get(id);
  }

  getDevicesByRoom(roomId: string): Device[] {
    return this.getDevices().filter(device => device.room === roomId);
  }

  getRooms(): Room[] {
    return Array.from(this.state.rooms.values());
  }

  getRoom(id: string): Room | undefined {
    return this.state.rooms.get(id);
  }

  getScenes(): Scene[] {
    return Array.from(this.state.scenes.values());
  }

  getScene(id: string): Scene | undefined {
    return this.state.scenes.get(id);
  }

  getAutomations(): Automation[] {
    return Array.from(this.state.automations.values());
  }

  getAutomation(id: string): Automation | undefined {
    return this.state.automations.get(id);
  }

  getSyncState(): SyncState {
    return { ...this.state.syncState };
  }

  isOnlineMode(): boolean {
    return this.state.isOnline;
  }

  // State setters
  setUser(user: User | null): void {
    this.updateState({ 
      currentUser: user,
      isAuthenticated: user !== null 
    });
  }

  setCurrentHome(home: Home | null): void {
    this.updateState({ currentHome: home });
  }

  setDevice(device: Device): void {
    const isNew = !this.state.devices.has(device.id);
    this.state.devices.set(device.id, device);
    
    this.updateState({ devices: this.state.devices });
    
    if (isNew) {
      this.emit('device-added', device);
    } else {
      this.emit('device-updated', device);
    }
  }

  setDevices(devices: Device[]): void {
    const deviceMap = new Map();
    devices.forEach(device => deviceMap.set(device.id, device));
    
    this.updateState({ devices: deviceMap });
  }

  removeDevice(deviceId: string): void {
    if (this.state.devices.delete(deviceId)) {
      this.updateState({ devices: this.state.devices });
      this.emit('device-removed', deviceId);
    }
  }

  updateDeviceState(deviceId: string, newState: Partial<Device['state']>): void {
    const device = this.state.devices.get(deviceId);
    if (device) {
      const updatedDevice = {
        ...device,
        state: { ...device.state, ...newState },
        lastSeen: new Date()
      };
      this.setDevice(updatedDevice);
    }
  }

  setRoom(room: Room): void {
    this.state.rooms.set(room.id, room);
    this.updateState({ rooms: this.state.rooms });
  }

  setRooms(rooms: Room[]): void {
    const roomMap = new Map();
    rooms.forEach(room => roomMap.set(room.id, room));
    this.updateState({ rooms: roomMap });
  }

  setScene(scene: Scene): void {
    this.state.scenes.set(scene.id, scene);
    this.updateState({ scenes: this.state.scenes });
  }

  setScenes(scenes: Scene[]): void {
    const sceneMap = new Map();
    scenes.forEach(scene => sceneMap.set(scene.id, scene));
    this.updateState({ scenes: sceneMap });
  }

  setAutomation(automation: Automation): void {
    this.state.automations.set(automation.id, automation);
    this.updateState({ automations: this.state.automations });
  }

  setAutomations(automations: Automation[]): void {
    const automationMap = new Map();
    automations.forEach(automation => automationMap.set(automation.id, automation));
    this.updateState({ automations: automationMap });
  }

  setLoading(isLoading: boolean): void {
    this.updateState({ isLoading });
  }

  setSelectedDevice(deviceId: string | null): void {
    this.updateState({ selectedDevice: deviceId });
  }

  setSelectedRoom(roomId: string | null): void {
    this.updateState({ selectedRoom: roomId });
  }

  setOnlineStatus(isOnline: boolean): void {
    this.updateState({ isOnline });
    this.updateSyncState({ status: isOnline ? SyncStatus.SYNCED : SyncStatus.OFFLINE });
  }

  setSyncState(syncState: Partial<SyncState>): void {
    this.updateSyncState(syncState);
  }

  setPlatformState(key: string, value: any): void {
    this.state.platformState[key] = value;
    this.updateState({ platformState: { ...this.state.platformState } });
  }

  // Actions
  async activateScene(sceneId: string): Promise<void> {
    const scene = this.state.scenes.get(sceneId);
    if (!scene || !scene.enabled) {
      throw new Error('Scene not found or disabled');
    }

    this.setLoading(true);
    try {
      // Apply scene actions to devices
      for (const action of scene.actions) {
        this.updateDeviceState(action.deviceId, action.state);
        
        // Add delay if specified
        if (action.delay) {
          await new Promise(resolve => setTimeout(resolve, action.delay));
        }
      }
      
      this.emit('scene-activated', sceneId);
    } finally {
      this.setLoading(false);
    }
  }

  async triggerAutomation(automationId: string): Promise<void> {
    const automation = this.state.automations.get(automationId);
    if (!automation || !automation.enabled) {
      throw new Error('Automation not found or disabled');
    }

    // Update last triggered time
    const updatedAutomation = {
      ...automation,
      lastTriggered: new Date()
    };
    this.setAutomation(updatedAutomation);
    
    this.emit('automation-triggered', automationId);
  }

  // Sync operations
  markForSync(): void {
    this.updateSyncState({ 
      pendingChanges: this.state.syncState.pendingChanges + 1,
      status: SyncStatus.PENDING
    });
  }

  startSync(): void {
    this.updateSyncState({ status: SyncStatus.SYNCING });
  }

  completeSync(): void {
    this.updateSyncState({
      lastSync: new Date(),
      pendingChanges: 0,
      conflicts: [],
      status: SyncStatus.SYNCED
    });
    this.emit('sync-status-changed', SyncStatus.SYNCED);
  }

  syncError(error: Error): void {
    this.updateSyncState({ status: SyncStatus.ERROR });
    this.emit('error', error);
    this.emit('sync-status-changed', SyncStatus.ERROR);
  }

  // WebSocket message handling
  handleWebSocketMessage(message: WebSocketMessage): void {
    switch (message.type) {
      case 'device-update':
        this.setDevice(message.payload);
        break;
      
      case 'device-removed':
        this.removeDevice(message.payload.deviceId);
        break;
        
      case 'scene-update':
        this.setScene(message.payload);
        break;
        
      case 'automation-update':
        this.setAutomation(message.payload);
        break;
        
      case 'home-update':
        if (this.state.currentHome?.id === message.payload.id) {
          this.setCurrentHome(message.payload);
        }
        break;
        
      case 'sync-required':
        this.markForSync();
        break;
        
      default:
        console.warn('Unknown WebSocket message type:', message.type);
    }
  }

  // Reset and cleanup
  reset(): void {
    this.state = {
      ...this.state,
      currentUser: null,
      isAuthenticated: false,
      currentHome: null,
      devices: new Map(),
      rooms: new Map(),
      scenes: new Map(),
      automations: new Map(),
      selectedDevice: null,
      selectedRoom: null,
      isLoading: false
    };
    this.emit('state-changed', this.state);
  }

  destroy(): void {
    this.removeAllListeners();
  }

  // Private methods
  private updateState(changes: Partial<StoreState>): void {
    Object.assign(this.state, changes);
    this.emit('state-changed', changes);
    this.persistState();
  }

  private updateSyncState(changes: Partial<SyncState>): void {
    this.state.syncState = { ...this.state.syncState, ...changes };
    this.emit('state-changed', { syncState: this.state.syncState });
  }

  private async persistState(): Promise<void> {
    // Platform-specific persistence will be implemented by platform stores
    // This is a hook for platform-specific implementations
  }

  private async loadPersistedState(): Promise<void> {
    // Platform-specific loading will be implemented by platform stores
    // This is a hook for platform-specific implementations
  }

  private setupAutoSave(): void {
    // Auto-save every 30 seconds
    setInterval(() => {
      if (this.state.syncState.pendingChanges > 0) {
        this.persistState();
      }
    }, 30000);
  }
}

// Factory function for creating store instances
export function createRSConnectStore(initialState?: Partial<StoreState>): RSConnectStore {
  return new RSConnectStore(initialState);
}