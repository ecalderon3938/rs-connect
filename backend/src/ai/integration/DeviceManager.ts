import { EventEmitter } from 'eventemitter3';
import { Device, DeviceType, DeviceStatus, DeviceAction } from '../types';
import { Logger } from '../utils/Logger';

export class DeviceManager extends EventEmitter {
  private devices: Map<string, Device> = new Map();
  private logger: Logger;

  constructor() {
    super();
    this.logger = new Logger('DeviceManager');
    this.initializeMockDevices();
  }

  private initializeMockDevices(): void {
    const mockDevices: Device[] = [
      {
        id: 'light_001',
        name: 'Living Room Chandelier',
        type: DeviceType.LIGHT,
        status: DeviceStatus.ONLINE,
        capabilities: ['on', 'off', 'dim', 'color'],
        location: 'living room',
        metadata: { level: 100, color: 'white' }
      },
      {
        id: 'light_002',
        name: 'Master Bedroom Light',
        type: DeviceType.LIGHT,
        status: DeviceStatus.ONLINE,
        capabilities: ['on', 'off', 'dim'],
        location: 'master bedroom',
        metadata: { level: 0 }
      },
      {
        id: 'light_003',
        name: 'Kitchen Pendant',
        type: DeviceType.LIGHT,
        status: DeviceStatus.ONLINE,
        capabilities: ['on', 'off', 'dim'],
        location: 'kitchen',
        metadata: { level: 75 }
      },
      {
        id: 'shade_001',
        name: 'Living Room Shades',
        type: DeviceType.SHADE,
        status: DeviceStatus.ONLINE,
        capabilities: ['open', 'close', 'position'],
        location: 'living room',
        metadata: { position: 50 }
      },
      {
        id: 'thermostat_001',
        name: 'Main Thermostat',
        type: DeviceType.THERMOSTAT,
        status: DeviceStatus.ONLINE,
        capabilities: ['temperature', 'mode', 'fan'],
        location: 'hallway',
        metadata: { temperature: 72, mode: 'auto', fanSpeed: 'auto' }
      },
      {
        id: 'keypad_001',
        name: 'Entry Keypad',
        type: DeviceType.KEYPAD,
        status: DeviceStatus.ONLINE,
        capabilities: ['scene', 'button'],
        location: 'foyer',
        metadata: { buttons: 6 }
      }
    ];

    mockDevices.forEach(device => {
      this.devices.set(device.id, device);
    });

    this.logger.info(`Initialized with ${this.devices.size} devices`);
  }

  async executeAction(action: DeviceAction): Promise<boolean> {
    const device = this.devices.get(action.deviceId);
    
    if (!device) {
      this.logger.error(`Device not found: ${action.deviceId}`);
      return false;
    }

    if (device.status !== DeviceStatus.ONLINE) {
      this.logger.warn(`Device offline: ${action.deviceId}`);
      return false;
    }

    try {
      await this.performDeviceAction(device, action);
      
      this.emit('deviceActionExecuted', { device, action });
      this.logger.info(`Action executed`, { deviceId: device.id, action: action.action });
      
      return true;
    } catch (error) {
      this.logger.error(`Failed to execute action`, { deviceId: device.id, error });
      return false;
    }
  }

  private async performDeviceAction(device: Device, action: DeviceAction): Promise<void> {
    switch (device.type) {
      case DeviceType.LIGHT:
        await this.handleLightAction(device, action);
        break;
      case DeviceType.SHADE:
        await this.handleShadeAction(device, action);
        break;
      case DeviceType.THERMOSTAT:
        await this.handleThermostatAction(device, action);
        break;
      default:
        throw new Error(`Unsupported device type: ${device.type}`);
    }
  }

  private async handleLightAction(device: Device, action: DeviceAction): Promise<void> {
    if (!device.metadata) device.metadata = {};
    
    switch (action.action) {
      case 'on':
        device.metadata.level = action.parameters?.level || 100;
        break;
      case 'off':
        device.metadata.level = 0;
        break;
      case 'dim':
        device.metadata.level = action.parameters?.level || 30;
        break;
      case 'brighten':
        device.metadata.level = action.parameters?.level || 100;
        break;
      case 'toggle':
        device.metadata.level = device.metadata.level > 0 ? 0 : 100;
        break;
      case 'set_color':
        device.metadata.color = action.parameters?.color || 'white';
        break;
    }
  }

  private async handleShadeAction(device: Device, action: DeviceAction): Promise<void> {
    if (!device.metadata) device.metadata = {};
    
    switch (action.action) {
      case 'open':
        device.metadata.position = 100;
        break;
      case 'close':
        device.metadata.position = 0;
        break;
      case 'set_position':
        device.metadata.position = action.parameters?.position || 50;
        break;
      case 'stop':
        break;
    }
  }

  private async handleThermostatAction(device: Device, action: DeviceAction): Promise<void> {
    if (!device.metadata) device.metadata = {};
    
    switch (action.action) {
      case 'set_temperature':
        device.metadata.temperature = action.parameters?.temperature || 72;
        break;
      case 'set_mode':
        device.metadata.mode = action.parameters?.mode || 'auto';
        break;
      case 'set_fan':
        device.metadata.fanSpeed = action.parameters?.fanSpeed || 'auto';
        break;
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

  getDevicesByLocation(location: string): Device[] {
    return this.getAllDevices().filter(device => 
      device.location?.toLowerCase() === location.toLowerCase()
    );
  }

  updateDeviceStatus(deviceId: string, status: DeviceStatus): void {
    const device = this.devices.get(deviceId);
    if (device) {
      device.status = status;
      this.emit('deviceStatusChanged', { device, status });
      this.logger.debug(`Device status updated`, { deviceId, status });
    }
  }

  addDevice(device: Device): void {
    this.devices.set(device.id, device);
    this.emit('deviceAdded', device);
    this.logger.info(`Device added`, { deviceId: device.id, name: device.name });
  }

  removeDevice(deviceId: string): boolean {
    const device = this.devices.get(deviceId);
    if (device) {
      this.devices.delete(deviceId);
      this.emit('deviceRemoved', device);
      this.logger.info(`Device removed`, { deviceId });
      return true;
    }
    return false;
  }

  getDeviceStatistics(): Record<string, any> {
    const stats = {
      total: this.devices.size,
      online: 0,
      offline: 0,
      byType: {} as Record<string, number>,
      byLocation: {} as Record<string, number>
    };

    this.getAllDevices().forEach(device => {
      if (device.status === DeviceStatus.ONLINE) stats.online++;
      if (device.status === DeviceStatus.OFFLINE) stats.offline++;
      
      stats.byType[device.type] = (stats.byType[device.type] || 0) + 1;
      
      if (device.location) {
        stats.byLocation[device.location] = (stats.byLocation[device.location] || 0) + 1;
      }
    });

    return stats;
  }
}