/**
 * Protocol Translation Layer
 * Provides unified interface across all smart home protocols
 */

import { EventEmitter } from 'events';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  protocolServices,
  UniversalDevice,
  convertToUniversalDevice,
  getProtocolService,
  isProtocolSupported,
} from './index';

export interface DeviceCommand {
  command: string;
  parameters: Record<string, any>;
  deviceId: string;
  protocol: string;
}

export interface DeviceState {
  deviceId: string;
  protocol: string;
  state: Record<string, any>;
  timestamp: Date;
}

export interface ProtocolTranslation {
  sourceProtocol: string;
  targetProtocol: string;
  deviceMapping: Record<string, string>;
  stateMapping: Record<string, string>;
  commandMapping: Record<string, string>;
}

export interface UnifiedCommand {
  action: 'power' | 'brightness' | 'color' | 'temperature' | 'volume' | 'lock' | 'scene';
  value: any;
  options?: Record<string, any>;
}

export interface DeviceGroup {
  id: string;
  name: string;
  devices: Array<{
    deviceId: string;
    protocol: string;
  }>;
  type: 'room' | 'function' | 'custom';
  metadata: Record<string, any>;
}

export interface DeviceScene {
  id: string;
  name: string;
  devices: Array<{
    deviceId: string;
    protocol: string;
    state: Record<string, any>;
  }>;
  conditions?: Array<{
    type: 'time' | 'sensor' | 'manual';
    parameters: Record<string, any>;
  }>;
  metadata: Record<string, any>;
}

class ProtocolTranslationLayer extends EventEmitter {
  private devices: Map<string, UniversalDevice> = new Map();
  private deviceStates: Map<string, DeviceState> = new Map();
  private groups: Map<string, DeviceGroup> = new Map();
  private scenes: Map<string, DeviceScene> = new Map();
  private translations: Map<string, ProtocolTranslation> = new Map();
  private isInitialized: boolean = false;
  private syncInterval: NodeJS.Timeout | null = null;
  private eventSubscriptions: Map<string, any> = new Map();

  constructor() {
    super();
    this.loadCachedData();
  }

  /**
   * Initialize translation layer
   */
  public async initialize(): Promise<boolean> {
    try {
      // Subscribe to events from all protocol services
      this.subscribeToProtocolEvents();
      
      // Perform initial device discovery
      await this.discoverAllDevices();
      
      // Start real-time synchronization
      this.startDeviceSync();
      
      this.isInitialized = true;
      await this.saveCachedData();
      
      this.emit('initialized');
      return true;
    } catch (error) {
      console.error('Failed to initialize translation layer:', error);
      return false;
    }
  }

  /**
   * Discover devices from all protocols
   */
  public async discoverAllDevices(): Promise<UniversalDevice[]> {
    try {
      const allDevices: UniversalDevice[] = [];

      for (const [protocol, service] of Object.entries(protocolServices)) {
        try {
          if (service.isReady()) {
            const protocolDevices = service.getDevices();
            
            protocolDevices.forEach(device => {
              const universalDevice = convertToUniversalDevice(device, protocol);
              const deviceKey = `${protocol}:${universalDevice.id}`;
              
              this.devices.set(deviceKey, universalDevice);
              allDevices.push(universalDevice);
              
              // Initialize device state
              this.deviceStates.set(deviceKey, {
                deviceId: universalDevice.id,
                protocol,
                state: universalDevice.state,
                timestamp: new Date(),
              });
            });
          }
        } catch (error) {
          console.warn(`Failed to discover devices for protocol ${protocol}:`, error);
        }
      }

      await this.saveCachedData();
      this.emit('devicesDiscovered', allDevices);
      return allDevices;
    } catch (error) {
      console.error('Failed to discover all devices:', error);
      return [];
    }
  }

  /**
   * Get all devices across protocols
   */
  public getAllDevices(): UniversalDevice[] {
    return Array.from(this.devices.values());
  }

  /**
   * Get devices by protocol
   */
  public getDevicesByProtocol(protocol: string): UniversalDevice[] {
    return Array.from(this.devices.values()).filter(device => device.protocol === protocol);
  }

  /**
   * Get devices by type
   */
  public getDevicesByType(type: UniversalDevice['type']): UniversalDevice[] {
    return Array.from(this.devices.values()).filter(device => device.type === type);
  }

  /**
   * Get devices by room
   */
  public getDevicesByRoom(room: string): UniversalDevice[] {
    return Array.from(this.devices.values()).filter(device => device.room === room);
  }

  /**
   * Get device by ID (searches across all protocols)
   */
  public getDevice(deviceId: string, protocol?: string): UniversalDevice | undefined {
    if (protocol) {
      return this.devices.get(`${protocol}:${deviceId}`);
    }

    // Search across all protocols
    for (const device of this.devices.values()) {
      if (device.id === deviceId) {
        return device;
      }
    }

    return undefined;
  }

  /**
   * Execute unified command on device
   */
  public async executeCommand(deviceId: string, command: UnifiedCommand, protocol?: string): Promise<boolean> {
    try {
      const device = this.getDevice(deviceId, protocol);
      if (!device) {
        throw new Error(`Device ${deviceId} not found`);
      }

      const deviceKey = `${device.protocol}:${device.id}`;
      const service = getProtocolService(device.protocol);
      
      if (!service) {
        throw new Error(`Protocol service ${device.protocol} not available`);
      }

      const success = await this.translateAndExecuteCommand(device, command, service);
      
      if (success) {
        // Update device state
        await this.updateDeviceState(deviceKey, command);
        this.emit('commandExecuted', { deviceId, command, success: true });
      }

      return success;
    } catch (error) {
      console.error('Failed to execute command:', error);
      this.emit('commandExecuted', { deviceId, command, success: false, error });
      return false;
    }
  }

  /**
   * Execute command on multiple devices (group operation)
   */
  public async executeGroupCommand(deviceIds: string[], command: UnifiedCommand): Promise<boolean[]> {
    const promises = deviceIds.map(deviceId => this.executeCommand(deviceId, command));
    return Promise.all(promises);
  }

  /**
   * Execute scene
   */
  public async executeScene(sceneId: string): Promise<boolean> {
    try {
      const scene = this.scenes.get(sceneId);
      if (!scene) {
        throw new Error(`Scene ${sceneId} not found`);
      }

      const promises = scene.devices.map(async ({ deviceId, protocol, state }) => {
        try {
          const device = this.getDevice(deviceId, protocol);
          if (!device) {
            console.warn(`Device ${deviceId} not found for scene ${sceneId}`);
            return false;
          }

          // Convert scene state to unified commands
          const commands = this.convertStateToCommands(state);
          
          // Execute all commands for this device
          const results = await Promise.all(
            commands.map(command => this.executeCommand(deviceId, command, protocol))
          );

          return results.every(result => result);
        } catch (error) {
          console.error(`Failed to execute scene for device ${deviceId}:`, error);
          return false;
        }
      });

      const results = await Promise.all(promises);
      const success = results.every(result => result);

      this.emit('sceneExecuted', { sceneId, success });
      return success;
    } catch (error) {
      console.error('Failed to execute scene:', error);
      return false;
    }
  }

  /**
   * Create device group
   */
  public async createGroup(group: Omit<DeviceGroup, 'id'>): Promise<string> {
    try {
      const groupId = `group_${Date.now()}`;
      const deviceGroup: DeviceGroup = {
        id: groupId,
        ...group,
      };

      this.groups.set(groupId, deviceGroup);
      await this.saveCachedData();
      
      this.emit('groupCreated', deviceGroup);
      return groupId;
    } catch (error) {
      console.error('Failed to create group:', error);
      throw error;
    }
  }

  /**
   * Create scene
   */
  public async createScene(scene: Omit<DeviceScene, 'id'>): Promise<string> {
    try {
      const sceneId = `scene_${Date.now()}`;
      const deviceScene: DeviceScene = {
        id: sceneId,
        ...scene,
      };

      this.scenes.set(sceneId, deviceScene);
      await this.saveCachedData();
      
      this.emit('sceneCreated', deviceScene);
      return sceneId;
    } catch (error) {
      console.error('Failed to create scene:', error);
      throw error;
    }
  }

  /**
   * Get current device state
   */
  public async getDeviceState(deviceId: string, protocol?: string): Promise<DeviceState | null> {
    try {
      const device = this.getDevice(deviceId, protocol);
      if (!device) {
        return null;
      }

      const deviceKey = `${device.protocol}:${device.id}`;
      
      // Try to get fresh state from protocol service
      const service = getProtocolService(device.protocol);
      if (service && typeof service.getDeviceState === 'function') {
        try {
          const freshState = await service.getDeviceState(device.id);
          const deviceState: DeviceState = {
            deviceId: device.id,
            protocol: device.protocol,
            state: freshState,
            timestamp: new Date(),
          };
          
          this.deviceStates.set(deviceKey, deviceState);
          await this.saveCachedData();
          return deviceState;
        } catch (error) {
          console.warn(`Failed to get fresh state for device ${deviceId}:`, error);
        }
      }

      // Return cached state
      return this.deviceStates.get(deviceKey) || null;
    } catch (error) {
      console.error('Failed to get device state:', error);
      return null;
    }
  }

  /**
   * Sync device states across protocols
   */
  public async syncDeviceStates(): Promise<void> {
    try {
      const syncPromises = Array.from(this.devices.keys()).map(async (deviceKey) => {
        const [protocol, deviceId] = deviceKey.split(':');
        
        try {
          await this.getDeviceState(deviceId, protocol);
        } catch (error) {
          console.warn(`Failed to sync state for device ${deviceKey}:`, error);
        }
      });

      await Promise.allSettled(syncPromises);
      this.emit('statesSynced');
    } catch (error) {
      console.error('Failed to sync device states:', error);
    }
  }

  /**
   * Start real-time device synchronization
   */
  public startDeviceSync(interval: number = 30000): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    this.syncInterval = setInterval(async () => {
      await this.syncDeviceStates();
    }, interval);
  }

  /**
   * Stop device synchronization
   */
  public stopDeviceSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  // Helper methods
  private subscribeToProtocolEvents(): void {
    for (const [protocol, service] of Object.entries(protocolServices)) {
      if (service instanceof EventEmitter) {
        // Subscribe to device updates
        const onDevicesUpdated = (devices: any[]) => {
          this.handleProtocolDeviceUpdate(protocol, devices);
        };

        const onDeviceStateChanged = (event: any) => {
          this.handleProtocolStateChange(protocol, event);
        };

        service.on('devicesUpdated', onDevicesUpdated);
        service.on('deviceStateChanged', onDeviceStateChanged);
        service.on('valueChanged', onDeviceStateChanged);
        service.on('attributeChanged', onDeviceStateChanged);

        // Store subscriptions for cleanup
        this.eventSubscriptions.set(`${protocol}_devices`, onDevicesUpdated);
        this.eventSubscriptions.set(`${protocol}_state`, onDeviceStateChanged);
      }
    }
  }

  private handleProtocolDeviceUpdate(protocol: string, devices: any[]): void {
    devices.forEach(device => {
      const universalDevice = convertToUniversalDevice(device, protocol);
      const deviceKey = `${protocol}:${universalDevice.id}`;
      
      this.devices.set(deviceKey, universalDevice);
      
      // Update state if it exists
      const existingState = this.deviceStates.get(deviceKey);
      if (existingState) {
        existingState.state = universalDevice.state;
        existingState.timestamp = new Date();
      } else {
        this.deviceStates.set(deviceKey, {
          deviceId: universalDevice.id,
          protocol,
          state: universalDevice.state,
          timestamp: new Date(),
        });
      }
    });

    this.emit('devicesUpdated', this.getAllDevices());
    this.saveCachedData();
  }

  private handleProtocolStateChange(protocol: string, event: any): void {
    const deviceKey = `${protocol}:${event.nodeId || event.deviceId || event.ieeeAddress}`;
    const existingState = this.deviceStates.get(deviceKey);
    
    if (existingState) {
      // Update specific state values
      if (event.value !== undefined) {
        existingState.state[event.attribute || event.property || 'value'] = event.value;
      }
      existingState.timestamp = new Date();
      
      this.emit('deviceStateChanged', existingState);
    }
  }

  private async translateAndExecuteCommand(
    device: UniversalDevice,
    command: UnifiedCommand,
    service: any
  ): Promise<boolean> {
    const { action, value, options } = command;

    // Protocol-specific command translation
    switch (device.protocol) {
      case 'matter':
        return this.executeMatterCommand(device, action, value, service);
      case 'hue':
        return this.executeHueCommand(device, action, value, service);
      case 'nest':
        return this.executeNestCommand(device, action, value, service);
      case 'ring':
        return this.executeRingCommand(device, action, value, service);
      case 'sonos':
        return this.executeSonosCommand(device, action, value, service);
      case 'zigbee':
        return this.executeZigbeeCommand(device, action, value, service);
      case 'zwave':
        return this.executeZWaveCommand(device, action, value, service);
      case 'wifi':
        return this.executeWiFiCommand(device, action, value, service);
      default:
        throw new Error(`Unsupported protocol: ${device.protocol}`);
    }
  }

  private async executeMatterCommand(device: UniversalDevice, action: string, value: any, service: any): Promise<boolean> {
    const endpoint = 1; // Default endpoint
    
    switch (action) {
      case 'power':
        return service.setLightState(device.id, endpoint, value);
      case 'brightness':
        return service.setLightBrightness(device.id, endpoint, value);
      case 'color':
        return service.setLightColor(device.id, endpoint, value.hue, value.saturation);
      case 'temperature':
        return service.setThermostatTemperature(device.id, endpoint, value);
      default:
        return false;
    }
  }

  private async executeHueCommand(device: UniversalDevice, action: string, value: any, service: any): Promise<boolean> {
    switch (action) {
      case 'power':
        return value ? service.turnLightOn(device.id) : service.turnLightOff(device.id);
      case 'brightness':
        return service.setLightBrightness(device.id, value);
      case 'color':
        return service.setLightColor(device.id, value.hue, value.saturation);
      case 'temperature':
        return service.setLightColorTemperature(device.id, value);
      default:
        return false;
    }
  }

  private async executeNestCommand(device: UniversalDevice, action: string, value: any, service: any): Promise<boolean> {
    switch (action) {
      case 'temperature':
        if (device.type === 'thermostat') {
          return service.setThermostatTemperature(device.id, value);
        }
        return false;
      default:
        return false;
    }
  }

  private async executeRingCommand(device: UniversalDevice, action: string, value: any, service: any): Promise<boolean> {
    switch (action) {
      case 'power':
        if (device.type === 'light') {
          return service.setLightState(device.id, value);
        }
        return false;
      default:
        return false;
    }
  }

  private async executeSonosCommand(device: UniversalDevice, action: string, value: any, service: any): Promise<boolean> {
    switch (action) {
      case 'power':
        return value ? service.play(device.metadata.groupId) : service.pause(device.metadata.groupId);
      case 'volume':
        return service.setPlayerVolume(device.id, value);
      default:
        return false;
    }
  }

  private async executeZigbeeCommand(device: UniversalDevice, action: string, value: any, service: any): Promise<boolean> {
    const endpoint = 1; // Default endpoint
    
    switch (action) {
      case 'power':
        return service.setLightState(device.id, endpoint, value);
      case 'brightness':
        return service.setLightBrightness(device.id, endpoint, value);
      case 'color':
        return service.setLightColor(device.id, endpoint, value.hue, value.saturation);
      case 'temperature':
        return service.setColorTemperature(device.id, endpoint, value);
      default:
        return false;
    }
  }

  private async executeZWaveCommand(device: UniversalDevice, action: string, value: any, service: any): Promise<boolean> {
    switch (action) {
      case 'power':
        return value ? service.setNodeOn(device.id) : service.setNodeOff(device.id);
      case 'brightness':
        return service.setNodeLevel(device.id, value);
      case 'temperature':
        if (device.type === 'thermostat') {
          return service.setThermostatSetpoint(device.id, 1, value); // Heating setpoint
        }
        return false;
      case 'lock':
        return service.setDoorLock(device.id, value);
      default:
        return false;
    }
  }

  private async executeWiFiCommand(device: UniversalDevice, action: string, value: any, service: any): Promise<boolean> {
    switch (action) {
      case 'power':
        return value ? service.turnDeviceOn(device.id) : service.turnDeviceOff(device.id);
      case 'brightness':
        return service.setDeviceBrightness(device.id, value);
      default:
        return false;
    }
  }

  private async updateDeviceState(deviceKey: string, command: UnifiedCommand): Promise<void> {
    const state = this.deviceStates.get(deviceKey);
    if (state) {
      // Update state based on command
      switch (command.action) {
        case 'power':
          state.state.on = command.value;
          break;
        case 'brightness':
          state.state.brightness = command.value;
          break;
        case 'color':
          state.state.hue = command.value.hue;
          state.state.saturation = command.value.saturation;
          break;
        case 'temperature':
          state.state.temperature = command.value;
          break;
        case 'volume':
          state.state.volume = command.value;
          break;
      }
      
      state.timestamp = new Date();
      this.emit('deviceStateChanged', state);
    }
  }

  private convertStateToCommands(state: Record<string, any>): UnifiedCommand[] {
    const commands: UnifiedCommand[] = [];

    if (state.on !== undefined) {
      commands.push({ action: 'power', value: state.on });
    }
    if (state.brightness !== undefined) {
      commands.push({ action: 'brightness', value: state.brightness });
    }
    if (state.hue !== undefined && state.saturation !== undefined) {
      commands.push({ action: 'color', value: { hue: state.hue, saturation: state.saturation } });
    }
    if (state.temperature !== undefined) {
      commands.push({ action: 'temperature', value: state.temperature });
    }
    if (state.volume !== undefined) {
      commands.push({ action: 'volume', value: state.volume });
    }

    return commands;
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        devices: Array.from(this.devices.entries()),
        deviceStates: Array.from(this.deviceStates.entries()),
        groups: Array.from(this.groups.entries()),
        scenes: Array.from(this.scenes.entries()),
        translations: Array.from(this.translations.entries()),
        isInitialized: this.isInitialized,
      };
      await AsyncStorage.setItem('translation_layer_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save translation layer data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('translation_layer_data');
      if (cached) {
        const data = JSON.parse(cached);
        
        if (data.devices) {
          this.devices = new Map(data.devices);
        }
        if (data.deviceStates) {
          this.deviceStates = new Map(data.deviceStates);
        }
        if (data.groups) {
          this.groups = new Map(data.groups);
        }
        if (data.scenes) {
          this.scenes = new Map(data.scenes);
        }
        if (data.translations) {
          this.translations = new Map(data.translations);
        }
        
        this.isInitialized = data.isInitialized || false;
      }
    } catch (error) {
      console.error('Failed to load translation layer data:', error);
    }
  }

  // Getters
  public getGroups(): DeviceGroup[] {
    return Array.from(this.groups.values());
  }

  public getScenes(): DeviceScene[] {
    return Array.from(this.scenes.values());
  }

  public getGroup(groupId: string): DeviceGroup | undefined {
    return this.groups.get(groupId);
  }

  public getScene(sceneId: string): DeviceScene | undefined {
    return this.scenes.get(sceneId);
  }

  public isReady(): boolean {
    return this.isInitialized;
  }

  /**
   * Cleanup
   */
  public destroy(): void {
    this.stopDeviceSync();
    
    // Unsubscribe from protocol events
    for (const [protocol, service] of Object.entries(protocolServices)) {
      if (service instanceof EventEmitter) {
        const devicesHandler = this.eventSubscriptions.get(`${protocol}_devices`);
        const stateHandler = this.eventSubscriptions.get(`${protocol}_state`);
        
        if (devicesHandler) {
          service.removeListener('devicesUpdated', devicesHandler);
        }
        if (stateHandler) {
          service.removeListener('deviceStateChanged', stateHandler);
          service.removeListener('valueChanged', stateHandler);
          service.removeListener('attributeChanged', stateHandler);
        }
      }
    }

    this.eventSubscriptions.clear();
    this.devices.clear();
    this.deviceStates.clear();
    this.groups.clear();
    this.scenes.clear();
    this.translations.clear();
    this.isInitialized = false;
    this.removeAllListeners();
  }
}

// Export singleton instance
export const protocolTranslationLayer = new ProtocolTranslationLayer();
export default protocolTranslationLayer;