/**
 * Z-Wave Device Support Service
 * Z-Wave mesh network management and device control
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { EventEmitter } from 'events';

export interface ZWaveDevice {
  nodeId: number;
  homeId: string;
  name: string;
  location: string;
  manufacturerId: number;
  manufacturerName: string;
  productType: number;
  productId: number;
  productName: string;
  type: string;
  role: 'central_static_controller' | 'sub_static_controller' | 'portable_controller' | 'reporting_sleeping_slave' | 'sleeping_slave' | 'listening_slave' | 'routing_slave';
  deviceClass: {
    basic: number;
    generic: number;
    specific: number;
  };
  commandClasses: ZWaveCommandClass[];
  isListening: boolean;
  isFrequentListening: boolean;
  isAwake: boolean;
  isSecure: boolean;
  isBeaming: boolean;
  isRouting: boolean;
  version: number;
  firmwareVersion: string;
  lastReceived: Date;
  lastSent: Date;
  neighbors: number[];
  battery: number | null;
  wakeUpInterval: number | null;
  zwavePlusVersion?: number;
  zwavePlusDeviceType?: number;
  zwavePlusRoleType?: number;
  isInterviewComplete: boolean;
  interviewStage: string;
  maxBaudRate: number;
  endpoints: ZWaveEndpoint[];
}

export interface ZWaveEndpoint {
  index: number;
  deviceClass: {
    basic: number;
    generic: number;
    specific: number;
  };
  commandClasses: ZWaveCommandClass[];
}

export interface ZWaveCommandClass {
  id: number;
  name: string;
  version: number;
  isSecure: boolean;
  isSupported: boolean;
  isControlled: boolean;
  data: Record<string, ZWaveValue>;
}

export interface ZWaveValue {
  value_id: string;
  node_id: number;
  class_id: number;
  type: 'bool' | 'byte' | 'decimal' | 'int' | 'list' | 'schedule' | 'short' | 'string' | 'button' | 'raw';
  genre: 'basic' | 'user' | 'config' | 'system';
  instance: number;
  index: number;
  label: string;
  units?: string;
  help?: string;
  read_only: boolean;
  write_only: boolean;
  is_polled: boolean;
  min?: number;
  max?: number;
  values?: string[];
  value: any;
  lastUpdate: Date;
}

export interface ZWaveGroup {
  groupId: number;
  label: string;
  maxAssociations: number;
  associations: number[];
}

export interface ZWaveScene {
  sceneId: number;
  label: string;
  values: Array<{
    nodeId: number;
    classId: number;
    instance: number;
    index: number;
    value: any;
  }>;
}

export interface ZWaveNetwork {
  homeId: string;
  controllerId: number;
  sucId: number;
  isPrimaryController: boolean;
  isStaticUpdateController: boolean;
  isBridgeController: boolean;
  hasExtendedTxStatus: boolean;
  libraryType: string;
  libraryVersion: string;
  apiVersion: string;
  manufacturerId: number;
  productType: number;
  productId: number;
  nodeCount: number;
  sleepingNodeCount: number;
  awakeNodeCount: number;
  deadNodeCount: number;
  state: 'stopped' | 'failed' | 'resetted' | 'started' | 'awaked' | 'ready';
  healNetwork: boolean;
  pollInterval: number;
}

export interface ZWaveHealStatus {
  nodeId: number;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  neighborUpdateStatus: 'pending' | 'in_progress' | 'completed' | 'failed';
  returnRouteStatus: 'pending' | 'in_progress' | 'completed' | 'failed';
  progress: number;
}

export interface ZWaveStatistics {
  SOFCnt: number;
  ACKWaiting: number;
  readAborts: number;
  badChecksum: number;
  readCnt: number;
  writeCnt: number;
  CANCnt: number;
  NAKCnt: number;
  ACKCnt: number;
  OOFCnt: number;
  dropped: number;
  retries: number;
  callbacks: number;
  badroutes: number;
  noack: number;
  netbusy: number;
  notidle: number;
  txverified: number;
}

export interface ZWaveControllerConfig {
  port: string;
  networkKey?: string;
  enableSecurity: boolean;
  assumeAwake: boolean;
  refreshOnWakeup: boolean;
  pollInterval: number;
  intervalBetweenPolls: boolean;
  suppressValueRefresh: boolean;
}

class ZWaveService extends EventEmitter {
  private devices: Map<number, ZWaveDevice> = new Map();
  private network: ZWaveNetwork | null = null;
  private config: ZWaveControllerConfig | null = null;
  private groups: Map<string, ZWaveGroup> = new Map();
  private scenes: Map<number, ZWaveScene> = new Map();
  private isInitialized: boolean = false;
  private isConnected: boolean = false;
  private healing: boolean = false;
  private healStatus: Map<number, ZWaveHealStatus> = new Map();
  private polling: boolean = false;
  private pollInterval: NodeJS.Timeout | null = null;

  // Mock Z-Wave controller endpoint
  private readonly CONTROLLER_URL = 'ws://localhost:8091/zwave';

  constructor() {
    super();
    this.loadCachedData();
  }

  /**
   * Initialize Z-Wave controller
   */
  public async initialize(config: ZWaveControllerConfig): Promise<boolean> {
    try {
      this.config = config;
      
      // In a real implementation, this would initialize the Z-Wave controller hardware
      // For now, we'll simulate the connection
      this.isConnected = true;
      this.isInitialized = true;

      // Initialize mock network
      this.network = {
        homeId: '0x12345678',
        controllerId: 1,
        sucId: 1,
        isPrimaryController: true,
        isStaticUpdateController: true,
        isBridgeController: false,
        hasExtendedTxStatus: true,
        libraryType: 'Static Controller',
        libraryVersion: '7.13',
        apiVersion: '1.0',
        manufacturerId: 0x0134,
        productType: 0x0001,
        productId: 0x0001,
        nodeCount: 0,
        sleepingNodeCount: 0,
        awakeNodeCount: 0,
        deadNodeCount: 0,
        state: 'started',
        healNetwork: false,
        pollInterval: config.pollInterval,
      };

      // Start device discovery
      await this.startNodeDiscovery();

      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to initialize Z-Wave controller:', error);
      return false;
    }
  }

  /**
   * Start node discovery and interview process
   */
  public async startNodeDiscovery(): Promise<void> {
    try {
      if (!this.isConnected) {
        throw new Error('Z-Wave controller not connected');
      }

      // Simulate discovering existing nodes on the network
      const mockDevices = this.generateMockDevices();
      mockDevices.forEach(device => {
        this.devices.set(device.nodeId, device);
      });

      if (this.network) {
        this.network.nodeCount = this.devices.size;
        this.network.awakeNodeCount = Array.from(this.devices.values()).filter(d => d.isAwake).length;
        this.network.sleepingNodeCount = Array.from(this.devices.values()).filter(d => !d.isAwake && d.battery !== null).length;
      }

      this.emit('devicesUpdated', Array.from(this.devices.values()));
      await this.saveCachedData();
    } catch (error) {
      console.error('Failed to start node discovery:', error);
    }
  }

  /**
   * Add node to network (inclusion)
   */
  public async addNode(secure: boolean = true, timeout: number = 30): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Z-Wave controller not connected');
      }

      // Simulate inclusion process
      this.emit('inclusionStarted', { secure, timeout });

      // Simulate a new node being added after some time
      setTimeout(() => {
        const newNodeId = Math.max(...Array.from(this.devices.keys())) + 1;
        const newDevice = this.createMockDevice(newNodeId);
        this.devices.set(newNodeId, newDevice);
        
        this.emit('nodeAdded', newDevice);
        this.emit('devicesUpdated', Array.from(this.devices.values()));
        this.saveCachedData();
      }, 5000);

      return true;
    } catch (error) {
      console.error('Failed to add node:', error);
      return false;
    }
  }

  /**
   * Remove node from network (exclusion)
   */
  public async removeNode(timeout: number = 30): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Z-Wave controller not connected');
      }

      this.emit('exclusionStarted', { timeout });
      return true;
    } catch (error) {
      console.error('Failed to remove node:', error);
      return false;
    }
  }

  /**
   * Remove failed node
   */
  public async removeFailedNode(nodeId: number): Promise<boolean> {
    try {
      if (!this.devices.has(nodeId)) {
        throw new Error('Node not found');
      }

      this.devices.delete(nodeId);
      this.emit('nodeRemoved', nodeId);
      this.emit('devicesUpdated', Array.from(this.devices.values()));
      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to remove failed node:', error);
      return false;
    }
  }

  /**
   * Test node connectivity
   */
  public async testNode(nodeId: number, count: number = 3): Promise<boolean> {
    try {
      const device = this.devices.get(nodeId);
      if (!device) {
        throw new Error('Node not found');
      }

      // Simulate ping test
      let successCount = 0;
      for (let i = 0; i < count; i++) {
        // Random success/failure
        if (Math.random() > 0.2) {
          successCount++;
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      const success = successCount > count / 2;
      this.emit('nodeTestResult', { nodeId, success, successCount, totalCount: count });
      return success;
    } catch (error) {
      console.error('Failed to test node:', error);
      return false;
    }
  }

  /**
   * Heal network
   */
  public async healNetwork(returnRoutes: boolean = true): Promise<void> {
    try {
      if (!this.isConnected) {
        throw new Error('Z-Wave controller not connected');
      }

      this.healing = true;
      if (this.network) {
        this.network.healNetwork = true;
      }

      this.emit('healNetworkStarted');

      // Initialize heal status for all nodes
      this.devices.forEach((device, nodeId) => {
        this.healStatus.set(nodeId, {
          nodeId,
          status: 'pending',
          neighborUpdateStatus: 'pending',
          returnRouteStatus: returnRoutes ? 'pending' : 'completed',
          progress: 0,
        });
      });

      // Simulate healing process
      for (const [nodeId] of this.devices) {
        setTimeout(async () => {
          await this.healNode(nodeId, returnRoutes);
        }, nodeId * 2000); // Stagger healing
      }
    } catch (error) {
      console.error('Failed to heal network:', error);
    }
  }

  /**
   * Heal individual node
   */
  public async healNode(nodeId: number, returnRoutes: boolean = true): Promise<boolean> {
    try {
      const device = this.devices.get(nodeId);
      if (!device) {
        throw new Error('Node not found');
      }

      const healStatus = this.healStatus.get(nodeId) || {
        nodeId,
        status: 'pending',
        neighborUpdateStatus: 'pending',
        returnRouteStatus: returnRoutes ? 'pending' : 'completed',
        progress: 0,
      };

      // Update neighbor information
      healStatus.status = 'in_progress';
      healStatus.neighborUpdateStatus = 'in_progress';
      healStatus.progress = 25;
      this.emit('healProgress', healStatus);

      await new Promise(resolve => setTimeout(resolve, 2000));

      // Complete neighbor update
      healStatus.neighborUpdateStatus = 'completed';
      healStatus.progress = 50;
      this.emit('healProgress', healStatus);

      if (returnRoutes) {
        // Update return routes
        healStatus.returnRouteStatus = 'in_progress';
        healStatus.progress = 75;
        this.emit('healProgress', healStatus);

        await new Promise(resolve => setTimeout(resolve, 2000));

        healStatus.returnRouteStatus = 'completed';
      }

      healStatus.status = 'completed';
      healStatus.progress = 100;
      this.healStatus.set(nodeId, healStatus);
      this.emit('healProgress', healStatus);

      return true;
    } catch (error) {
      console.error('Failed to heal node:', error);
      return false;
    }
  }

  /**
   * Get/Set Z-Wave value
   */
  public async getValue(nodeId: number, classId: number, instance: number, index: number): Promise<any> {
    try {
      const device = this.devices.get(nodeId);
      if (!device) {
        throw new Error('Node not found');
      }

      const commandClass = device.commandClasses.find(cc => cc.id === classId);
      if (!commandClass) {
        throw new Error('Command class not found');
      }

      const valueId = `${nodeId}-${classId}-${instance}-${index}`;
      const value = commandClass.data[valueId];
      
      if (value) {
        value.lastUpdate = new Date();
        await this.saveCachedData();
        return value.value;
      }

      return null;
    } catch (error) {
      console.error('Failed to get value:', error);
      throw error;
    }
  }

  public async setValue(nodeId: number, classId: number, instance: number, index: number, value: any): Promise<boolean> {
    try {
      const device = this.devices.get(nodeId);
      if (!device) {
        throw new Error('Node not found');
      }

      const commandClass = device.commandClasses.find(cc => cc.id === classId);
      if (!commandClass) {
        throw new Error('Command class not found');
      }

      const valueId = `${nodeId}-${classId}-${instance}-${index}`;
      const zwaveValue = commandClass.data[valueId];
      
      if (zwaveValue && !zwaveValue.read_only) {
        zwaveValue.value = value;
        zwaveValue.lastUpdate = new Date();
        
        this.emit('valueChanged', {
          nodeId,
          classId,
          instance,
          index,
          value,
        });

        await this.saveCachedData();
        return true;
      }

      return false;
    } catch (error) {
      console.error('Failed to set value:', error);
      return false;
    }
  }

  /**
   * High-level device control methods
   */
  public async setNodeOn(nodeId: number): Promise<boolean> {
    // Basic Set or Binary Switch
    return await this.setValue(nodeId, 0x25, 1, 0, true) || 
           await this.setValue(nodeId, 0x20, 1, 0, 255);
  }

  public async setNodeOff(nodeId: number): Promise<boolean> {
    // Basic Set or Binary Switch
    return await this.setValue(nodeId, 0x25, 1, 0, false) ||
           await this.setValue(nodeId, 0x20, 1, 0, 0);
  }

  public async setNodeLevel(nodeId: number, level: number): Promise<boolean> {
    // Multilevel Switch
    const levelValue = Math.max(0, Math.min(99, level));
    return await this.setValue(nodeId, 0x26, 1, 0, levelValue);
  }

  public async setThermostatSetpoint(nodeId: number, setpointType: number, temperature: number): Promise<boolean> {
    // Thermostat Setpoint
    return await this.setValue(nodeId, 0x43, 1, setpointType, temperature);
  }

  public async setThermostatMode(nodeId: number, mode: number): Promise<boolean> {
    // Thermostat Mode
    return await this.setValue(nodeId, 0x40, 1, 0, mode);
  }

  public async setDoorLock(nodeId: number, locked: boolean): Promise<boolean> {
    // Door Lock
    return await this.setValue(nodeId, 0x62, 1, 0, locked ? 255 : 0);
  }

  /**
   * Scene management
   */
  public async createScene(sceneId: number, label: string): Promise<boolean> {
    try {
      const scene: ZWaveScene = {
        sceneId,
        label,
        values: [],
      };

      this.scenes.set(sceneId, scene);
      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to create scene:', error);
      return false;
    }
  }

  public async addToScene(sceneId: number, nodeId: number, classId: number, instance: number, index: number, value: any): Promise<boolean> {
    try {
      const scene = this.scenes.get(sceneId);
      if (!scene) {
        throw new Error('Scene not found');
      }

      const existingValueIndex = scene.values.findIndex(v => 
        v.nodeId === nodeId && v.classId === classId && v.instance === instance && v.index === index
      );

      if (existingValueIndex >= 0) {
        scene.values[existingValueIndex].value = value;
      } else {
        scene.values.push({ nodeId, classId, instance, index, value });
      }

      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to add to scene:', error);
      return false;
    }
  }

  public async activateScene(sceneId: number): Promise<boolean> {
    try {
      const scene = this.scenes.get(sceneId);
      if (!scene) {
        throw new Error('Scene not found');
      }

      // Apply all scene values
      for (const sceneValue of scene.values) {
        await this.setValue(
          sceneValue.nodeId,
          sceneValue.classId,
          sceneValue.instance,
          sceneValue.index,
          sceneValue.value
        );
      }

      this.emit('sceneActivated', sceneId);
      return true;
    } catch (error) {
      console.error('Failed to activate scene:', error);
      return false;
    }
  }

  /**
   * Association management
   */
  public async getAssociations(nodeId: number, groupId: number): Promise<number[]> {
    try {
      const groupKey = `${nodeId}-${groupId}`;
      const group = this.groups.get(groupKey);
      return group ? group.associations : [];
    } catch (error) {
      console.error('Failed to get associations:', error);
      return [];
    }
  }

  public async addAssociation(nodeId: number, groupId: number, targetNodeId: number): Promise<boolean> {
    try {
      const groupKey = `${nodeId}-${groupId}`;
      let group = this.groups.get(groupKey);
      
      if (!group) {
        group = {
          groupId,
          label: `Group ${groupId}`,
          maxAssociations: 5,
          associations: [],
        };
      }

      if (!group.associations.includes(targetNodeId)) {
        group.associations.push(targetNodeId);
        this.groups.set(groupKey, group);
        await this.saveCachedData();
      }

      return true;
    } catch (error) {
      console.error('Failed to add association:', error);
      return false;
    }
  }

  public async removeAssociation(nodeId: number, groupId: number, targetNodeId: number): Promise<boolean> {
    try {
      const groupKey = `${nodeId}-${groupId}`;
      const group = this.groups.get(groupKey);
      
      if (group) {
        group.associations = group.associations.filter(id => id !== targetNodeId);
        this.groups.set(groupKey, group);
        await this.saveCachedData();
      }

      return true;
    } catch (error) {
      console.error('Failed to remove association:', error);
      return false;
    }
  }

  /**
   * Configuration parameters
   */
  public async getConfigParameter(nodeId: number, parameter: number): Promise<any> {
    try {
      return await this.getValue(nodeId, 0x70, 1, parameter);
    } catch (error) {
      console.error('Failed to get config parameter:', error);
      return null;
    }
  }

  public async setConfigParameter(nodeId: number, parameter: number, value: any, size: number = 1): Promise<boolean> {
    try {
      return await this.setValue(nodeId, 0x70, 1, parameter, value);
    } catch (error) {
      console.error('Failed to set config parameter:', error);
      return false;
    }
  }

  /**
   * Network statistics
   */
  public async getNetworkStatistics(): Promise<ZWaveStatistics> {
    // Simulate statistics
    return {
      SOFCnt: Math.floor(Math.random() * 1000),
      ACKWaiting: Math.floor(Math.random() * 10),
      readAborts: Math.floor(Math.random() * 5),
      badChecksum: Math.floor(Math.random() * 3),
      readCnt: Math.floor(Math.random() * 5000),
      writeCnt: Math.floor(Math.random() * 2000),
      CANCnt: Math.floor(Math.random() * 10),
      NAKCnt: Math.floor(Math.random() * 15),
      ACKCnt: Math.floor(Math.random() * 4000),
      OOFCnt: Math.floor(Math.random() * 5),
      dropped: Math.floor(Math.random() * 8),
      retries: Math.floor(Math.random() * 50),
      callbacks: Math.floor(Math.random() * 3000),
      badroutes: Math.floor(Math.random() * 3),
      noack: Math.floor(Math.random() * 12),
      netbusy: Math.floor(Math.random() * 5),
      notidle: Math.floor(Math.random() * 7),
      txverified: Math.floor(Math.random() * 1500),
    };
  }

  /**
   * Start real-time polling
   */
  public startPolling(interval: number = 30000): void {
    if (this.polling) {
      this.stopPolling();
    }

    this.polling = true;
    this.pollInterval = setInterval(async () => {
      try {
        // Update device states
        for (const device of this.devices.values()) {
          if (device.isAwake) {
            device.lastReceived = new Date();
            
            // Simulate battery level updates for battery devices
            if (device.battery !== null) {
              device.battery = Math.max(0, device.battery - Math.random() * 0.5);
            }
          }
        }

        this.emit('devicesUpdated', Array.from(this.devices.values()));
      } catch (error) {
        console.warn('Polling error:', error);
      }
    }, interval);
  }

  public stopPolling(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    this.polling = false;
  }

  // Helper methods
  private generateMockDevices(): ZWaveDevice[] {
    return [
      this.createMockDevice(2),
      this.createMockDevice(3),
      this.createMockDevice(4),
    ];
  }

  private createMockDevice(nodeId: number): ZWaveDevice {
    const isBatteryDevice = Math.random() > 0.7;
    
    return {
      nodeId,
      homeId: '0x12345678',
      name: `Z-Wave Device ${nodeId}`,
      location: 'Living Room',
      manufacturerId: 0x0134,
      manufacturerName: 'AEON Labs',
      productType: 0x0003,
      productId: 0x0062,
      productName: 'Smart Switch 6',
      type: 'Binary Power Switch',
      role: isBatteryDevice ? 'sleeping_slave' : 'listening_slave',
      deviceClass: {
        basic: 4,
        generic: 16,
        specific: 1,
      },
      commandClasses: [
        {
          id: 0x25,
          name: 'Switch Binary',
          version: 1,
          isSecure: false,
          isSupported: true,
          isControlled: false,
          data: {
            [`${nodeId}-37-1-0`]: {
              value_id: `${nodeId}-37-1-0`,
              node_id: nodeId,
              class_id: 0x25,
              type: 'bool',
              genre: 'user',
              instance: 1,
              index: 0,
              label: 'Switch',
              read_only: false,
              write_only: false,
              is_polled: false,
              value: false,
              lastUpdate: new Date(),
            },
          },
        },
        {
          id: 0x26,
          name: 'Switch Multilevel',
          version: 3,
          isSecure: false,
          isSupported: true,
          isControlled: false,
          data: {
            [`${nodeId}-38-1-0`]: {
              value_id: `${nodeId}-38-1-0`,
              node_id: nodeId,
              class_id: 0x26,
              type: 'byte',
              genre: 'user',
              instance: 1,
              index: 0,
              label: 'Level',
              units: '%',
              read_only: false,
              write_only: false,
              is_polled: false,
              min: 0,
              max: 99,
              value: 50,
              lastUpdate: new Date(),
            },
          },
        },
      ],
      isListening: !isBatteryDevice,
      isFrequentListening: false,
      isAwake: !isBatteryDevice,
      isSecure: false,
      isBeaming: true,
      isRouting: !isBatteryDevice,
      version: 4,
      firmwareVersion: '1.5',
      lastReceived: new Date(),
      lastSent: new Date(),
      neighbors: [1, nodeId - 1, nodeId + 1].filter(n => n > 0),
      battery: isBatteryDevice ? 75 : null,
      wakeUpInterval: isBatteryDevice ? 3600 : null,
      zwavePlusVersion: 1,
      zwavePlusDeviceType: 0x1000,
      zwavePlusRoleType: 0x05,
      isInterviewComplete: true,
      interviewStage: 'Complete',
      maxBaudRate: 40000,
      endpoints: [],
    };
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        devices: Array.from(this.devices.values()),
        network: this.network,
        config: this.config,
        groups: Array.from(this.groups.entries()),
        scenes: Array.from(this.scenes.values()),
        isInitialized: this.isInitialized,
        isConnected: this.isConnected,
      };
      await AsyncStorage.setItem('zwave_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save Z-Wave data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('zwave_data');
      if (cached) {
        const data = JSON.parse(cached);
        
        this.network = data.network;
        this.config = data.config;
        this.isInitialized = data.isInitialized || false;
        this.isConnected = data.isConnected || false;
        
        data.devices?.forEach((device: ZWaveDevice) => {
          this.devices.set(device.nodeId, device);
        });
        
        data.groups?.forEach(([key, group]: [string, ZWaveGroup]) => {
          this.groups.set(key, group);
        });
        
        data.scenes?.forEach((scene: ZWaveScene) => {
          this.scenes.set(scene.sceneId, scene);
        });
      }
    } catch (error) {
      console.error('Failed to load Z-Wave data:', error);
    }
  }

  // Getters
  public getDevices(): ZWaveDevice[] {
    return Array.from(this.devices.values());
  }

  public getDevice(nodeId: number): ZWaveDevice | undefined {
    return this.devices.get(nodeId);
  }

  public getNetwork(): ZWaveNetwork | null {
    return this.network;
  }

  public getGroups(): ZWaveGroup[] {
    return Array.from(this.groups.values());
  }

  public getScenes(): ZWaveScene[] {
    return Array.from(this.scenes.values());
  }

  public getHealStatus(): ZWaveHealStatus[] {
    return Array.from(this.healStatus.values());
  }

  public isReady(): boolean {
    return this.isInitialized && this.isConnected;
  }

  public isHealing(): boolean {
    return this.healing;
  }

  public isPolling(): boolean {
    return this.polling;
  }

  /**
   * Cleanup
   */
  public destroy(): void {
    this.stopPolling();
    this.devices.clear();
    this.groups.clear();
    this.scenes.clear();
    this.healStatus.clear();
    this.network = null;
    this.config = null;
    this.isInitialized = false;
    this.isConnected = false;
    this.healing = false;
    this.removeAllListeners();
  }
}

// Export singleton instance
export const zwaveService = new ZWaveService();
export default zwaveService;