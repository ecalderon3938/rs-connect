/**
 * Matter/Thread Protocol Service
 * Native Matter device discovery, commissioning, and control
 */

import { NativeModules, NativeEventEmitter, EmitterSubscription } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Type definitions for Matter protocol
export interface MatterDevice {
  nodeId: string;
  vendorId: number;
  productId: number;
  deviceType: number;
  deviceName: string;
  serialNumber?: string;
  softwareVersion?: string;
  hardwareVersion?: string;
  isReachable: boolean;
  lastSeen: Date;
  clusters: MatterCluster[];
  endpoints: MatterEndpoint[];
  fabricId: string;
  compressedFabricId: string;
}

export interface MatterCluster {
  clusterId: number;
  attributes: MatterAttribute[];
  commands: MatterCommand[];
  events: MatterEvent[];
}

export interface MatterAttribute {
  attributeId: number;
  value: any;
  dataType: string;
  isWritable: boolean;
  lastUpdated: Date;
}

export interface MatterCommand {
  commandId: number;
  name: string;
  parameters: Array<{
    name: string;
    type: string;
    required: boolean;
  }>;
}

export interface MatterEvent {
  eventId: number;
  priority: 'debug' | 'info' | 'critical';
  timestamp: Date;
  data: any;
}

export interface MatterEndpoint {
  endpointId: number;
  deviceType: number;
  clusters: number[];
}

export interface ThreadNetwork {
  networkName: string;
  panId: string;
  extendedPanId: string;
  masterKey: string;
  channel: number;
  networkKey: string;
  meshLocalPrefix: string;
  isActive: boolean;
  deviceCount: number;
  leaderRouterId: string;
  partitionId: number;
}

export interface CommissioningInfo {
  setupCode: string;
  discriminator: number;
  vendorId: number;
  productId: number;
  commissioningFlow: 'standard' | 'user_intent' | 'custom';
  qrCode?: string;
  manualPairingCode?: string;
}

export interface FabricInfo {
  fabricId: string;
  fabricIndex: number;
  rootPublicKey: string;
  vendorId: number;
  fabricLabel?: string;
  nodeId: string;
  compressedFabricId: string;
}

// Native module interface
interface MatterNativeModule {
  initializeMatter(): Promise<boolean>;
  startMatterController(): Promise<boolean>;
  stopMatterController(): Promise<boolean>;
  
  // Device Discovery
  startDeviceDiscovery(timeout: number): Promise<boolean>;
  stopDeviceDiscovery(): Promise<boolean>;
  getDiscoveredDevices(): Promise<MatterDevice[]>;
  
  // Device Commissioning
  commissionDevice(commissioningInfo: CommissioningInfo): Promise<MatterDevice>;
  decommissionDevice(nodeId: string): Promise<boolean>;
  
  // Device Control
  readAttribute(nodeId: string, endpointId: number, clusterId: number, attributeId: number): Promise<any>;
  writeAttribute(nodeId: string, endpointId: number, clusterId: number, attributeId: number, value: any): Promise<boolean>;
  invokeCommand(nodeId: string, endpointId: number, clusterId: number, commandId: number, parameters: any): Promise<any>;
  
  // Thread Network
  createThreadNetwork(networkName: string, channel?: number): Promise<ThreadNetwork>;
  joinThreadNetwork(networkKey: string, panId: string, channel: number): Promise<boolean>;
  getThreadNetworkInfo(): Promise<ThreadNetwork>;
  
  // Fabric Management
  getFabricInfo(): Promise<FabricInfo>;
  removeFabric(fabricIndex: number): Promise<boolean>;
}

class MatterService {
  private nativeModule: MatterNativeModule;
  private eventEmitter: NativeEventEmitter;
  private isInitialized: boolean = false;
  private devices: Map<string, MatterDevice> = new Map();
  private subscriptions: EmitterSubscription[] = [];
  private currentThreadNetwork: ThreadNetwork | null = null;

  constructor() {
    this.nativeModule = NativeModules.MatterModule;
    this.eventEmitter = new NativeEventEmitter(this.nativeModule);
    this.setupEventListeners();
  }

  /**
   * Initialize Matter controller
   */
  public async initialize(): Promise<boolean> {
    try {
      if (this.isInitialized) {
        return true;
      }

      const initialized = await this.nativeModule.initializeMatter();
      if (initialized) {
        const started = await this.nativeModule.startMatterController();
        if (started) {
          this.isInitialized = true;
          await this.loadCachedDevices();
          await this.loadThreadNetworkInfo();
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Failed to initialize Matter service:', error);
      return false;
    }
  }

  /**
   * Start device discovery
   */
  public async startDiscovery(timeout: number = 30): Promise<void> {
    try {
      if (!this.isInitialized) {
        throw new Error('Matter service not initialized');
      }

      await this.nativeModule.startDeviceDiscovery(timeout);
    } catch (error) {
      console.error('Failed to start device discovery:', error);
      throw error;
    }
  }

  /**
   * Stop device discovery
   */
  public async stopDiscovery(): Promise<void> {
    try {
      await this.nativeModule.stopDeviceDiscovery();
    } catch (error) {
      console.error('Failed to stop device discovery:', error);
    }
  }

  /**
   * Get discovered devices
   */
  public async getDiscoveredDevices(): Promise<MatterDevice[]> {
    try {
      const devices = await this.nativeModule.getDiscoveredDevices();
      devices.forEach(device => {
        this.devices.set(device.nodeId, device);
      });
      await this.saveCachedDevices();
      return devices;
    } catch (error) {
      console.error('Failed to get discovered devices:', error);
      return Array.from(this.devices.values());
    }
  }

  /**
   * Commission a new Matter device
   */
  public async commissionDevice(commissioningInfo: CommissioningInfo): Promise<MatterDevice> {
    try {
      if (!this.isInitialized) {
        throw new Error('Matter service not initialized');
      }

      const device = await this.nativeModule.commissionDevice(commissioningInfo);
      this.devices.set(device.nodeId, device);
      await this.saveCachedDevices();
      return device;
    } catch (error) {
      console.error('Failed to commission device:', error);
      throw error;
    }
  }

  /**
   * Decommission a Matter device
   */
  public async decommissionDevice(nodeId: string): Promise<boolean> {
    try {
      const success = await this.nativeModule.decommissionDevice(nodeId);
      if (success) {
        this.devices.delete(nodeId);
        await this.saveCachedDevices();
      }
      return success;
    } catch (error) {
      console.error('Failed to decommission device:', error);
      return false;
    }
  }

  /**
   * Read device attribute
   */
  public async readAttribute(
    nodeId: string,
    endpointId: number,
    clusterId: number,
    attributeId: number
  ): Promise<any> {
    try {
      const value = await this.nativeModule.readAttribute(nodeId, endpointId, clusterId, attributeId);
      
      // Update cached device attribute
      const device = this.devices.get(nodeId);
      if (device) {
        this.updateDeviceAttribute(device, endpointId, clusterId, attributeId, value);
        await this.saveCachedDevices();
      }
      
      return value;
    } catch (error) {
      console.error('Failed to read attribute:', error);
      throw error;
    }
  }

  /**
   * Write device attribute
   */
  public async writeAttribute(
    nodeId: string,
    endpointId: number,
    clusterId: number,
    attributeId: number,
    value: any
  ): Promise<boolean> {
    try {
      const success = await this.nativeModule.writeAttribute(nodeId, endpointId, clusterId, attributeId, value);
      
      if (success) {
        // Update cached device attribute
        const device = this.devices.get(nodeId);
        if (device) {
          this.updateDeviceAttribute(device, endpointId, clusterId, attributeId, value);
          await this.saveCachedDevices();
        }
      }
      
      return success;
    } catch (error) {
      console.error('Failed to write attribute:', error);
      return false;
    }
  }

  /**
   * Invoke device command
   */
  public async invokeCommand(
    nodeId: string,
    endpointId: number,
    clusterId: number,
    commandId: number,
    parameters: any = {}
  ): Promise<any> {
    try {
      return await this.nativeModule.invokeCommand(nodeId, endpointId, clusterId, commandId, parameters);
    } catch (error) {
      console.error('Failed to invoke command:', error);
      throw error;
    }
  }

  /**
   * Create Thread network
   */
  public async createThreadNetwork(networkName: string, channel?: number): Promise<ThreadNetwork> {
    try {
      const network = await this.nativeModule.createThreadNetwork(networkName, channel);
      this.currentThreadNetwork = network;
      await this.saveThreadNetworkInfo();
      return network;
    } catch (error) {
      console.error('Failed to create Thread network:', error);
      throw error;
    }
  }

  /**
   * Join existing Thread network
   */
  public async joinThreadNetwork(networkKey: string, panId: string, channel: number): Promise<boolean> {
    try {
      const success = await this.nativeModule.joinThreadNetwork(networkKey, panId, channel);
      if (success) {
        await this.loadThreadNetworkInfo();
      }
      return success;
    } catch (error) {
      console.error('Failed to join Thread network:', error);
      return false;
    }
  }

  /**
   * Get Thread network information
   */
  public async getThreadNetworkInfo(): Promise<ThreadNetwork | null> {
    try {
      const network = await this.nativeModule.getThreadNetworkInfo();
      this.currentThreadNetwork = network;
      return network;
    } catch (error) {
      console.error('Failed to get Thread network info:', error);
      return this.currentThreadNetwork;
    }
  }

  /**
   * Get fabric information
   */
  public async getFabricInfo(): Promise<FabricInfo> {
    try {
      return await this.nativeModule.getFabricInfo();
    } catch (error) {
      console.error('Failed to get fabric info:', error);
      throw error;
    }
  }

  /**
   * High-level device control methods
   */

  // Lighting controls
  public async setLightState(nodeId: string, endpointId: number, on: boolean): Promise<boolean> {
    const clusterId = 0x0006; // On/Off cluster
    const attributeId = 0x0000; // OnOff attribute
    return await this.writeAttribute(nodeId, endpointId, clusterId, attributeId, on);
  }

  public async setLightBrightness(nodeId: string, endpointId: number, brightness: number): Promise<boolean> {
    const clusterId = 0x0008; // Level Control cluster
    const attributeId = 0x0000; // CurrentLevel attribute
    const level = Math.round((brightness / 100) * 254); // Convert to Matter level (0-254)
    return await this.writeAttribute(nodeId, endpointId, clusterId, attributeId, level);
  }

  public async setLightColor(nodeId: string, endpointId: number, hue: number, saturation: number): Promise<boolean> {
    const clusterId = 0x0300; // Color Control cluster
    try {
      const hueValue = Math.round((hue / 360) * 254);
      const satValue = Math.round((saturation / 100) * 254);
      
      await this.writeAttribute(nodeId, endpointId, clusterId, 0x0000, hueValue); // CurrentHue
      await this.writeAttribute(nodeId, endpointId, clusterId, 0x0001, satValue); // CurrentSaturation
      return true;
    } catch (error) {
      console.error('Failed to set light color:', error);
      return false;
    }
  }

  // Thermostat controls
  public async setThermostatTemperature(nodeId: string, endpointId: number, temperature: number): Promise<boolean> {
    const clusterId = 0x0201; // Thermostat cluster
    const attributeId = 0x0012; // OccupiedHeatingSetpoint
    const tempValue = Math.round(temperature * 100); // Convert to centi-degrees
    return await this.writeAttribute(nodeId, endpointId, clusterId, attributeId, tempValue);
  }

  public async getThermostatTemperature(nodeId: string, endpointId: number): Promise<number> {
    const clusterId = 0x0201; // Thermostat cluster
    const attributeId = 0x0000; // LocalTemperature
    const value = await this.readAttribute(nodeId, endpointId, clusterId, attributeId);
    return value / 100; // Convert from centi-degrees
  }

  // Window covering controls
  public async setWindowCoveringPosition(nodeId: string, endpointId: number, position: number): Promise<boolean> {
    const clusterId = 0x0102; // Window Covering cluster
    const commandId = 0x05; // GoToLiftPercentage command
    const positionValue = Math.round(position * 100); // Convert to percentage * 100
    
    try {
      await this.invokeCommand(nodeId, endpointId, clusterId, commandId, {
        liftPercent100thsValue: positionValue
      });
      return true;
    } catch (error) {
      console.error('Failed to set window covering position:', error);
      return false;
    }
  }

  // Door lock controls
  public async setDoorLock(nodeId: string, endpointId: number, locked: boolean): Promise<boolean> {
    const clusterId = 0x0101; // Door Lock cluster
    const commandId = locked ? 0x00 : 0x01; // Lock/Unlock Door command
    
    try {
      await this.invokeCommand(nodeId, endpointId, clusterId, commandId, {});
      return true;
    } catch (error) {
      console.error('Failed to set door lock:', error);
      return false;
    }
  }

  /**
   * Device subscription and events
   */
  public async subscribeToDevice(nodeId: string): Promise<boolean> {
    try {
      // Set up attribute reporting for the device
      const device = this.devices.get(nodeId);
      if (!device) {
        throw new Error('Device not found');
      }

      // Subscribe to common clusters
      for (const endpoint of device.endpoints) {
        for (const clusterId of endpoint.clusters) {
          try {
            // Configure reporting for important attributes
            await this.configureReporting(nodeId, endpoint.endpointId, clusterId);
          } catch (error) {
            console.warn(`Failed to configure reporting for cluster ${clusterId}:`, error);
          }
        }
      }

      return true;
    } catch (error) {
      console.error('Failed to subscribe to device:', error);
      return false;
    }
  }

  private async configureReporting(nodeId: string, endpointId: number, clusterId: number): Promise<void> {
    // Configure attribute reporting based on cluster type
    const reportingConfig = this.getReportingConfig(clusterId);
    
    for (const config of reportingConfig) {
      try {
        await this.invokeCommand(nodeId, endpointId, clusterId, 0x06, config); // Configure Reporting command
      } catch (error) {
        console.warn(`Failed to configure reporting for attribute ${config.attributeId}:`, error);
      }
    }
  }

  private getReportingConfig(clusterId: number): any[] {
    switch (clusterId) {
      case 0x0006: // On/Off cluster
        return [{
          direction: 0,
          attributeId: 0x0000,
          dataType: 0x10, // Boolean
          minReportingInterval: 1,
          maxReportingInterval: 3600,
        }];
      
      case 0x0008: // Level Control cluster
        return [{
          direction: 0,
          attributeId: 0x0000,
          dataType: 0x20, // Uint8
          minReportingInterval: 1,
          maxReportingInterval: 3600,
          reportableChange: 5,
        }];
      
      case 0x0201: // Thermostat cluster
        return [{
          direction: 0,
          attributeId: 0x0000,
          dataType: 0x29, // Int16
          minReportingInterval: 10,
          maxReportingInterval: 300,
          reportableChange: 50, // 0.5 degrees
        }];
      
      default:
        return [];
    }
  }

  // Event handlers
  private setupEventListeners(): void {
    this.subscriptions.push(
      this.eventEmitter.addListener('MatterDeviceDiscovered', this.handleDeviceDiscovered.bind(this)),
      this.eventEmitter.addListener('MatterDeviceAttributeChanged', this.handleAttributeChanged.bind(this)),
      this.eventEmitter.addListener('MatterDeviceStatusChanged', this.handleDeviceStatusChanged.bind(this)),
      this.eventEmitter.addListener('MatterNetworkStatusChanged', this.handleNetworkStatusChanged.bind(this))
    );
  }

  private handleDeviceDiscovered(device: MatterDevice): void {
    this.devices.set(device.nodeId, device);
    this.saveCachedDevices();
  }

  private handleAttributeChanged(event: {
    nodeId: string;
    endpointId: number;
    clusterId: number;
    attributeId: number;
    value: any;
  }): void {
    const device = this.devices.get(event.nodeId);
    if (device) {
      this.updateDeviceAttribute(device, event.endpointId, event.clusterId, event.attributeId, event.value);
      this.saveCachedDevices();
    }
  }

  private handleDeviceStatusChanged(event: { nodeId: string; isReachable: boolean }): void {
    const device = this.devices.get(event.nodeId);
    if (device) {
      device.isReachable = event.isReachable;
      device.lastSeen = new Date();
      this.saveCachedDevices();
    }
  }

  private handleNetworkStatusChanged(network: ThreadNetwork): void {
    this.currentThreadNetwork = network;
    this.saveThreadNetworkInfo();
  }

  // Helper methods
  private updateDeviceAttribute(
    device: MatterDevice,
    endpointId: number,
    clusterId: number,
    attributeId: number,
    value: any
  ): void {
    device.clusters.forEach(cluster => {
      if (cluster.clusterId === clusterId) {
        cluster.attributes.forEach(attribute => {
          if (attribute.attributeId === attributeId) {
            attribute.value = value;
            attribute.lastUpdated = new Date();
          }
        });
      }
    });
  }

  private async saveCachedDevices(): Promise<void> {
    try {
      const devicesArray = Array.from(this.devices.values());
      await AsyncStorage.setItem('matter_devices', JSON.stringify(devicesArray));
    } catch (error) {
      console.error('Failed to save cached devices:', error);
    }
  }

  private async loadCachedDevices(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('matter_devices');
      if (cached) {
        const devicesArray: MatterDevice[] = JSON.parse(cached);
        devicesArray.forEach(device => {
          this.devices.set(device.nodeId, device);
        });
      }
    } catch (error) {
      console.error('Failed to load cached devices:', error);
    }
  }

  private async saveThreadNetworkInfo(): Promise<void> {
    try {
      if (this.currentThreadNetwork) {
        await AsyncStorage.setItem('thread_network', JSON.stringify(this.currentThreadNetwork));
      }
    } catch (error) {
      console.error('Failed to save Thread network info:', error);
    }
  }

  private async loadThreadNetworkInfo(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('thread_network');
      if (cached) {
        this.currentThreadNetwork = JSON.parse(cached);
      }
    } catch (error) {
      console.error('Failed to load Thread network info:', error);
    }
  }

  // Getters
  public getDevices(): MatterDevice[] {
    return Array.from(this.devices.values());
  }

  public getDevice(nodeId: string): MatterDevice | undefined {
    return this.devices.get(nodeId);
  }

  public getCurrentThreadNetwork(): ThreadNetwork | null {
    return this.currentThreadNetwork;
  }

  public isReady(): boolean {
    return this.isInitialized;
  }

  /**
   * Cleanup
   */
  public async destroy(): Promise<void> {
    try {
      this.subscriptions.forEach(subscription => subscription.remove());
      this.subscriptions = [];
      
      if (this.isInitialized) {
        await this.nativeModule.stopMatterController();
        this.isInitialized = false;
      }
    } catch (error) {
      console.error('Failed to destroy Matter service:', error);
    }
  }
}

// Export singleton instance
export const matterService = new MatterService();
export default matterService;