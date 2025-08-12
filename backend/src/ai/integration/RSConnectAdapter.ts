import { EventEmitter } from 'eventemitter3';
import { Device, DeviceAction, RSConnectEvent } from '../types';
import { DeviceManager } from './DeviceManager';
import { EventBus } from './EventBus';
import { Logger } from '../utils/Logger';

export class RSConnectAdapter extends EventEmitter {
  private deviceManager: DeviceManager;
  private eventBus: EventBus;
  private logger: Logger;
  private isConnected: boolean = false;

  constructor() {
    super();
    this.logger = new Logger('RSConnectAdapter');
    this.deviceManager = new DeviceManager();
    this.eventBus = new EventBus();
    
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.deviceManager.on('deviceActionExecuted', ({ device, action }) => {
      const event: RSConnectEvent = {
        type: 'device.action',
        deviceId: device.id,
        data: { action, device },
        timestamp: new Date()
      };
      this.eventBus.publishEvent(event);
    });

    this.deviceManager.on('deviceStatusChanged', ({ device, status }) => {
      const event: RSConnectEvent = {
        type: 'device.status',
        deviceId: device.id,
        data: { status, device },
        timestamp: new Date()
      };
      this.eventBus.publishEvent(event);
    });

    this.eventBus.on('*', (event: RSConnectEvent) => {
      this.emit('rsConnectEvent', event);
    });
  }

  async connect(): Promise<void> {
    try {
      this.logger.info('Connecting to RS Connect platform...');
      
      await new Promise(resolve => setTimeout(resolve, 500));
      
      this.isConnected = true;
      this.emit('connected');
      
      this.logger.info('Successfully connected to RS Connect');
    } catch (error) {
      this.logger.error('Failed to connect to RS Connect', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    this.isConnected = false;
    this.emit('disconnected');
    this.logger.info('Disconnected from RS Connect');
  }

  async executeDeviceAction(action: DeviceAction): Promise<boolean> {
    if (!this.isConnected) {
      this.logger.warn('Not connected to RS Connect');
      return false;
    }

    return await this.deviceManager.executeAction(action);
  }

  async executeMultipleActions(actions: DeviceAction[]): Promise<boolean[]> {
    const results: boolean[] = [];
    
    for (const action of actions) {
      const result = await this.executeDeviceAction(action);
      results.push(result);
    }
    
    return results;
  }

  getDevice(deviceId: string): Device | undefined {
    return this.deviceManager.getDevice(deviceId);
  }

  getAllDevices(): Device[] {
    return this.deviceManager.getAllDevices();
  }

  getDevicesByLocation(location: string): Device[] {
    return this.deviceManager.getDevicesByLocation(location);
  }

  subscribeToDeviceEvents(deviceId: string, handler: (event: RSConnectEvent) => void): void {
    this.eventBus.subscribeToDevice(deviceId, handler);
  }

  unsubscribeFromDeviceEvents(deviceId: string, handler?: (event: RSConnectEvent) => void): void {
    this.eventBus.unsubscribeFromDevice(deviceId, handler);
  }

  getEventHistory(deviceId?: string, limit?: number): RSConnectEvent[] {
    return this.eventBus.getEventHistory(deviceId, limit);
  }

  async activateScene(sceneName: string, location?: string): Promise<boolean> {
    this.logger.info(`Activating scene: ${sceneName}`, { location });
    
    const sceneActions = this.getSceneActions(sceneName, location);
    
    if (sceneActions.length === 0) {
      this.logger.warn(`No actions defined for scene: ${sceneName}`);
      return false;
    }
    
    const results = await this.executeMultipleActions(sceneActions);
    const success = results.every(r => r === true);
    
    const event: RSConnectEvent = {
      type: 'scene.activated',
      deviceId: 'scene_controller',
      data: { scene: sceneName, location, success },
      timestamp: new Date()
    };
    this.eventBus.publishEvent(event);
    
    return success;
  }

  private getSceneActions(sceneName: string, location?: string): DeviceAction[] {
    const scenes: Record<string, DeviceAction[]> = {
      'evening': [
        { deviceId: 'light_001', action: 'dim', parameters: { level: 40 } },
        { deviceId: 'light_002', action: 'on', parameters: { level: 30 } },
        { deviceId: 'shade_001', action: 'close' }
      ],
      'morning': [
        { deviceId: 'light_001', action: 'on', parameters: { level: 100 } },
        { deviceId: 'light_002', action: 'on', parameters: { level: 80 } },
        { deviceId: 'shade_001', action: 'open' },
        { deviceId: 'thermostat_001', action: 'set_temperature', parameters: { temperature: 72 } }
      ],
      'away': [
        { deviceId: 'light_001', action: 'off' },
        { deviceId: 'light_002', action: 'off' },
        { deviceId: 'light_003', action: 'off' },
        { deviceId: 'thermostat_001', action: 'set_temperature', parameters: { temperature: 65 } }
      ],
      'movie': [
        { deviceId: 'light_001', action: 'dim', parameters: { level: 10 } },
        { deviceId: 'shade_001', action: 'close' }
      ]
    };
    
    return scenes[sceneName.toLowerCase()] || [];
  }

  getConnectionStatus(): boolean {
    return this.isConnected;
  }

  getStatistics(): Record<string, any> {
    return {
      connected: this.isConnected,
      devices: this.deviceManager.getDeviceStatistics(),
      events: this.eventBus.getEventStatistics()
    };
  }
}