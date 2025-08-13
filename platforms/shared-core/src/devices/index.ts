// Shared device management logic

import { EventEmitter } from 'eventemitter3';
import { 
  Device, 
  DeviceCommand, 
  DeviceType, 
  Protocol, 
  DeviceCapability,
  CommandSource 
} from '../types';

export interface DeviceEvents {
  'device-discovered': (device: Device) => void;
  'device-updated': (device: Device) => void;
  'device-removed': (deviceId: string) => void;
  'device-online': (deviceId: string) => void;
  'device-offline': (deviceId: string) => void;
  'command-executed': (command: DeviceCommand, success: boolean) => void;
}

export class DeviceManager extends EventEmitter<DeviceEvents> {
  private devices: Map<string, Device> = new Map();
  private discoveryListeners: Set<(device: Device) => void> = new Set();
  private commandQueue: DeviceCommand[] = [];
  private isProcessingCommands: boolean = false;

  // Device registry
  addDevice(device: Device): void {
    const existing = this.devices.get(device.id);
    const isNew = !existing;
    
    this.devices.set(device.id, device);
    
    if (isNew) {
      this.emit('device-discovered', device);
    } else {
      this.emit('device-updated', device);
    }
  }

  removeDevice(deviceId: string): void {
    if (this.devices.delete(deviceId)) {
      this.emit('device-removed', deviceId);
    }
  }

  getDevice(deviceId: string): Device | undefined {
    return this.devices.get(deviceId);
  }

  getAllDevices(): Device[] {
    return Array.from(this.devices.values());
  }

  getDevicesByType(type: DeviceType): Device[] {
    return this.getAllDevices().filter(device => device.type === type);
  }

  getDevicesByProtocol(protocol: Protocol): Device[] {
    return this.getAllDevices().filter(device => device.protocol === protocol);
  }

  getDevicesByRoom(roomId: string): Device[] {
    return this.getAllDevices().filter(device => device.room === roomId);
  }

  getDevicesByCapability(capability: DeviceCapability): Device[] {
    return this.getAllDevices().filter(device => 
      device.capabilities.includes(capability)
    );
  }

  getOnlineDevices(): Device[] {
    return this.getAllDevices().filter(device => device.online);
  }

  getOfflineDevices(): Device[] {
    return this.getAllDevices().filter(device => !device.online);
  }

  // Device state management
  updateDeviceState(deviceId: string, newState: Partial<Device['state']>): boolean {
    const device = this.devices.get(deviceId);
    if (!device) return false;

    const updatedDevice: Device = {
      ...device,
      state: { ...device.state, ...newState },
      lastSeen: new Date()
    };

    this.devices.set(deviceId, updatedDevice);
    this.emit('device-updated', updatedDevice);
    
    return true;
  }

  setDeviceOnlineStatus(deviceId: string, online: boolean): boolean {
    const device = this.devices.get(deviceId);
    if (!device) return false;

    if (device.online !== online) {
      const updatedDevice: Device = {
        ...device,
        online,
        lastSeen: new Date()
      };

      this.devices.set(deviceId, updatedDevice);
      this.emit('device-updated', updatedDevice);
      
      if (online) {
        this.emit('device-online', deviceId);
      } else {
        this.emit('device-offline', deviceId);
      }
    }

    return true;
  }

  // Command execution
  async executeCommand(command: DeviceCommand): Promise<boolean> {
    const device = this.getDevice(command.deviceId);
    if (!device) {
      this.emit('command-executed', command, false);
      return false;
    }

    if (!device.online) {
      this.emit('command-executed', command, false);
      return false;
    }

    // Add to command queue
    this.commandQueue.push(command);
    
    // Process queue if not already processing
    if (!this.isProcessingCommands) {
      this.processCommandQueue();
    }

    return true;
  }

  // Device discovery
  startDiscovery(protocolFilter?: Protocol[]): void {
    // Platform-specific discovery implementation would be called here
    // This is a placeholder for the discovery process
    console.log('Starting device discovery', protocolFilter);
  }

  stopDiscovery(): void {
    // Platform-specific discovery stop implementation
    console.log('Stopping device discovery');
  }

  onDeviceDiscovered(callback: (device: Device) => void): void {
    this.discoveryListeners.add(callback);
  }

  offDeviceDiscovered(callback: (device: Device) => void): void {
    this.discoveryListeners.delete(callback);
  }

  // Device grouping and scenes
  groupDevices(deviceIds: string[], groupName: string): DeviceGroup {
    const devices = deviceIds
      .map(id => this.getDevice(id))
      .filter((device): device is Device => device !== undefined);

    return new DeviceGroup(groupName, devices);
  }

  // Utility methods
  validateDevice(device: Partial<Device>): boolean {
    return !!(
      device.id &&
      device.name &&
      device.type &&
      device.protocol &&
      device.manufacturer &&
      device.model &&
      device.capabilities &&
      Array.isArray(device.capabilities) &&
      device.state
    );
  }

  createCommand(
    deviceId: string,
    action: string,
    parameters: Record<string, any>,
    source: CommandSource = CommandSource.USER
  ): DeviceCommand {
    return {
      id: this.generateCommandId(),
      deviceId,
      action,
      parameters,
      timestamp: new Date(),
      source
    };
  }

  // Private methods
  private async processCommandQueue(): Promise<void> {
    if (this.isProcessingCommands || this.commandQueue.length === 0) {
      return;
    }

    this.isProcessingCommands = true;

    while (this.commandQueue.length > 0) {
      const command = this.commandQueue.shift()!;
      
      try {
        // This would call platform-specific command execution
        const success = await this.executeDeviceCommand(command);
        this.emit('command-executed', command, success);
      } catch (error) {
        console.error('Command execution failed:', error);
        this.emit('command-executed', command, false);
      }
      
      // Add small delay between commands to avoid overwhelming devices
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    this.isProcessingCommands = false;
  }

  private async executeDeviceCommand(command: DeviceCommand): Promise<boolean> {
    const device = this.getDevice(command.deviceId);
    if (!device) return false;

    // Platform-specific command execution would be implemented here
    // For now, we'll simulate command execution and state updates
    
    switch (command.action) {
      case 'turnOn':
        return this.updateDeviceState(command.deviceId, { on: true });
      
      case 'turnOff':
        return this.updateDeviceState(command.deviceId, { on: false });
      
      case 'setBrightness':
        return this.updateDeviceState(command.deviceId, { 
          brightness: command.parameters.brightness 
        });
      
      case 'setColor':
        return this.updateDeviceState(command.deviceId, {
          hue: command.parameters.hue,
          saturation: command.parameters.saturation
        });
      
      case 'setTemperature':
        return this.updateDeviceState(command.deviceId, {
          targetTemperature: command.parameters.temperature
        });
      
      default:
        console.warn('Unknown command action:', command.action);
        return false;
    }
  }

  private generateCommandId(): string {
    return `cmd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Device Group helper class
export class DeviceGroup {
  constructor(
    public name: string,
    public devices: Device[]
  ) {}

  get deviceIds(): string[] {
    return this.devices.map(device => device.id);
  }

  get onlineDevices(): Device[] {
    return this.devices.filter(device => device.online);
  }

  get offlineDevices(): Device[] {
    return this.devices.filter(device => !device.online);
  }

  addDevice(device: Device): void {
    if (!this.devices.find(d => d.id === device.id)) {
      this.devices.push(device);
    }
  }

  removeDevice(deviceId: string): void {
    this.devices = this.devices.filter(device => device.id !== deviceId);
  }

  hasCapability(capability: DeviceCapability): boolean {
    return this.devices.some(device => device.capabilities.includes(capability));
  }

  getDevicesByCapability(capability: DeviceCapability): Device[] {
    return this.devices.filter(device => device.capabilities.includes(capability));
  }

  // Group commands
  createGroupCommand(
    action: string,
    parameters: Record<string, any>,
    source: CommandSource = CommandSource.USER
  ): DeviceCommand[] {
    return this.devices.map(device => ({
      id: `cmd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      deviceId: device.id,
      action,
      parameters,
      timestamp: new Date(),
      source
    }));
  }
}

// Device utilities
export class DeviceUtils {
  static isLight(device: Device): boolean {
    return device.type === DeviceType.LIGHT || 
           device.capabilities.includes(DeviceCapability.ON_OFF) ||
           device.capabilities.includes(DeviceCapability.DIMMING);
  }

  static isSwitch(device: Device): boolean {
    return device.type === DeviceType.SWITCH || device.type === DeviceType.OUTLET;
  }

  static isSensor(device: Device): boolean {
    return device.type === DeviceType.SENSOR ||
           device.capabilities.some(cap => [
             DeviceCapability.TEMPERATURE,
             DeviceCapability.HUMIDITY,
             DeviceCapability.MOTION,
             DeviceCapability.CONTACT
           ].includes(cap));
  }

  static isSecurityDevice(device: Device): boolean {
    return device.type === DeviceType.LOCK ||
           device.type === DeviceType.CAMERA ||
           device.capabilities.includes(DeviceCapability.LOCK);
  }

  static isClimateDevice(device: Device): boolean {
    return device.type === DeviceType.THERMOSTAT ||
           device.capabilities.includes(DeviceCapability.THERMOSTAT);
  }

  static isMediaDevice(device: Device): boolean {
    return device.type === DeviceType.SPEAKER ||
           device.type === DeviceType.TV ||
           device.capabilities.includes(DeviceCapability.MEDIA);
  }

  static getDeviceIcon(device: Device): string {
    switch (device.type) {
      case DeviceType.LIGHT: return 'lightbulb';
      case DeviceType.SWITCH: return 'switch';
      case DeviceType.DIMMER: return 'tune';
      case DeviceType.OUTLET: return 'power';
      case DeviceType.SENSOR: return 'sensors';
      case DeviceType.THERMOSTAT: return 'thermostat';
      case DeviceType.LOCK: return 'lock';
      case DeviceType.CAMERA: return 'camera';
      case DeviceType.SPEAKER: return 'speaker';
      case DeviceType.TV: return 'tv';
      case DeviceType.APPLIANCE: return 'kitchen';
      default: return 'device-unknown';
    }
  }

  static getProtocolIcon(protocol: Protocol): string {
    switch (protocol) {
      case Protocol.ZIGBEE: return 'zigbee';
      case Protocol.ZWAVE: return 'z-wave';
      case Protocol.MATTER: return 'matter';
      case Protocol.THREAD: return 'thread';
      case Protocol.WIFI: return 'wifi';
      case Protocol.BLUETOOTH: return 'bluetooth';
      case Protocol.PROPRIETARY: return 'settings';
      default: return 'device-hub';
    }
  }

  static formatDeviceState(device: Device): Record<string, string> {
    const formatted: Record<string, string> = {};
    
    if (device.state.on !== undefined) {
      formatted.power = device.state.on ? 'On' : 'Off';
    }
    
    if (device.state.brightness !== undefined) {
      formatted.brightness = `${device.state.brightness}%`;
    }
    
    if (device.state.temperature !== undefined) {
      formatted.temperature = `${device.state.temperature}°`;
    }
    
    if (device.state.humidity !== undefined) {
      formatted.humidity = `${device.state.humidity}%`;
    }
    
    if (device.state.locked !== undefined) {
      formatted.lock = device.state.locked ? 'Locked' : 'Unlocked';
    }
    
    if (device.state.contact !== undefined) {
      formatted.contact = device.state.contact ? 'Open' : 'Closed';
    }
    
    if (device.state.motion !== undefined) {
      formatted.motion = device.state.motion ? 'Detected' : 'Clear';
    }
    
    return formatted;
  }
}