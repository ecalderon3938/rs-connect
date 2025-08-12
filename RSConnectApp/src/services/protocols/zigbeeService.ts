/**
 * Zigbee Coordinator Interface Service
 * Direct Zigbee network management and device control
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { EventEmitter } from 'events';

export interface ZigbeeDevice {
  ieeeAddress: string;
  networkAddress: number;
  type: 'router' | 'enddevice' | 'coordinator';
  friendlyName: string;
  manufacturerName: string;
  modelId: string;
  powerSource: 'battery' | 'mains' | 'unknown';
  softwareBuildId?: string;
  dateCode?: string;
  hardwareVersion?: number;
  applicationVersion?: number;
  stackVersion?: number;
  zclVersion?: number;
  lastSeen: Date;
  linkQuality: number;
  supported: boolean;
  endpoints: ZigbeeEndpoint[];
  clusters: ZigbeeCluster[];
  bindings: ZigbeeBinding[];
  reporting: ZigbeeReporting[];
  interviewing: boolean;
  interviewCompleted: boolean;
  definition?: ZigbeeDeviceDefinition;
}

export interface ZigbeeEndpoint {
  id: number;
  profileId: number;
  deviceId: number;
  inputClusters: number[];
  outputClusters: number[];
  bindings: ZigbeeBinding[];
}

export interface ZigbeeCluster {
  id: number;
  name: string;
  type: 'input' | 'output';
  attributes: ZigbeeAttribute[];
  commands: ZigbeeCommand[];
}

export interface ZigbeeAttribute {
  id: number;
  name: string;
  dataType: string;
  value: any;
  access: 'read' | 'write' | 'readwrite' | 'reportable';
  lastRead?: Date;
  lastReported?: Date;
}

export interface ZigbeeCommand {
  id: number;
  name: string;
  parameters: Array<{
    name: string;
    type: string;
    required: boolean;
  }>;
}

export interface ZigbeeBinding {
  cluster: number;
  target: {
    type: 'endpoint' | 'group';
    ieeeAddress?: string;
    endpoint?: number;
    groupId?: number;
  };
}

export interface ZigbeeReporting {
  cluster: number;
  attribute: number;
  minimumReportInterval: number;
  maximumReportInterval: number;
  reportableChange: number;
}

export interface ZigbeeDeviceDefinition {
  vendor: string;
  model: string;
  description: string;
  supports: string[];
  fromZigbee: string[];
  toZigbee: string[];
  exposes: ZigbeeExpose[];
  configure?: string[];
  ota?: boolean;
}

export interface ZigbeeExpose {
  type: 'light' | 'switch' | 'cover' | 'lock' | 'climate' | 'sensor' | 'binary_sensor' | 'numeric' | 'enum' | 'text' | 'composite';
  name?: string;
  property?: string;
  features?: ZigbeeExpose[];
  values?: string[];
  value_min?: number;
  value_max?: number;
  value_step?: number;
  unit?: string;
  access: number; // Bitmask: 1=read, 2=write, 4=publish
  description?: string;
}

export interface ZigbeeGroup {
  id: number;
  friendlyName: string;
  members: Array<{
    ieeeAddress: string;
    endpoint: number;
  }>;
  scenes: ZigbeeScene[];
}

export interface ZigbeeScene {
  id: number;
  name: string;
  groupId: number;
  state: Record<string, any>;
}

export interface ZigbeeNetwork {
  panId: number;
  extendedPanId: string;
  channel: number;
  permitJoin: boolean;
  permitJoinTimeLeft: number;
  networkKey: string;
  coordinator: {
    ieeeAddress: string;
    type: string;
    meta: {
      maintrel: number;
      majorrel: number;
      minorrel: number;
      product: number;
      revision: number;
      transportrev: number;
    };
  };
}

export interface ZigbeeTouchlink {
  factoryReset: boolean;
  ieeeAddress?: string;
  channel?: number;
}

export interface ZigbeeOTA {
  deviceIeeeAddress: string;
  imageType: number;
  fileVersion: number;
  progress: number;
  remaining: number;
  state: 'idle' | 'downloading' | 'updating' | 'completed' | 'error';
}

export interface ZigbeeCoordinatorConfig {
  port: string;
  baudrate: number;
  rtscts: boolean;
  adapter: 'zstack' | 'deconz' | 'zigate' | 'ezsp' | 'cc2538';
  panId?: number;
  channel?: number;
  networkKey?: string;
}

class ZigbeeService extends EventEmitter {
  private devices: Map<string, ZigbeeDevice> = new Map();
  private groups: Map<number, ZigbeeGroup> = new Map();
  private network: ZigbeeNetwork | null = null;
  private coordinator: ZigbeeCoordinatorConfig | null = null;
  private isInitialized: boolean = false;
  private isConnected: boolean = false;
  private permitJoinTimer: NodeJS.Timeout | null = null;
  private pollInterval: NodeJS.Timeout | null = null;
  private polling: boolean = false;

  // Mock Zigbee coordinator URL (in real implementation, this would be a native module or WebSocket)
  private readonly COORDINATOR_URL = 'ws://localhost:8080/zigbee';

  constructor() {
    super();
    this.loadCachedData();
  }

  /**
   * Initialize Zigbee coordinator
   */
  public async initialize(config: ZigbeeCoordinatorConfig): Promise<boolean> {
    try {
      this.coordinator = config;
      
      // In a real implementation, this would initialize the Zigbee coordinator hardware
      // For now, we'll simulate the connection
      this.isConnected = true;
      this.isInitialized = true;

      // Load network information
      await this.getNetworkInfo();
      
      // Start device discovery
      await this.startDeviceDiscovery();

      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to initialize Zigbee coordinator:', error);
      return false;
    }
  }

  /**
   * Get network information
   */
  public async getNetworkInfo(): Promise<ZigbeeNetwork | null> {
    try {
      if (!this.isConnected) {
        throw new Error('Zigbee coordinator not connected');
      }

      // Simulate network info response
      this.network = {
        panId: 0x1A62,
        extendedPanId: '00:12:4b:00:09:d6:9c:4c',
        channel: 11,
        permitJoin: false,
        permitJoinTimeLeft: 0,
        networkKey: 'auto-generated-key',
        coordinator: {
          ieeeAddress: '00:12:4b:00:09:d6:9c:4c',
          type: 'zStack30x',
          meta: {
            maintrel: 3,
            majorrel: 2,
            minorrel: 7,
            product: 2,
            revision: 20190425,
            transportrev: 2,
          },
        },
      };

      await this.saveCachedData();
      return this.network;
    } catch (error) {
      console.error('Failed to get network info:', error);
      return this.network;
    }
  }

  /**
   * Start device discovery/interview process
   */
  public async startDeviceDiscovery(): Promise<void> {
    try {
      if (!this.isConnected) {
        throw new Error('Zigbee coordinator not connected');
      }

      // Simulate discovering existing devices on the network
      const mockDevices = this.generateMockDevices();
      mockDevices.forEach(device => {
        this.devices.set(device.ieeeAddress, device);
      });

      this.emit('devicesUpdated', Array.from(this.devices.values()));
      await this.saveCachedData();
    } catch (error) {
      console.error('Failed to start device discovery:', error);
    }
  }

  /**
   * Permit new devices to join the network
   */
  public async permitJoin(duration: number = 60, deviceIeeeAddress?: string): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Zigbee coordinator not connected');
      }

      if (this.network) {
        this.network.permitJoin = true;
        this.network.permitJoinTimeLeft = duration;

        // Clear existing timer
        if (this.permitJoinTimer) {
          clearTimeout(this.permitJoinTimer);
        }

        // Set timer to disable permit join
        this.permitJoinTimer = setTimeout(() => {
          if (this.network) {
            this.network.permitJoin = false;
            this.network.permitJoinTimeLeft = 0;
            this.emit('permitJoinChanged', false);
          }
        }, duration * 1000);

        this.emit('permitJoinChanged', true);
        await this.saveCachedData();
        return true;
      }

      return false;
    } catch (error) {
      console.error('Failed to permit join:', error);
      return false;
    }
  }

  /**
   * Stop permit join
   */
  public async stopPermitJoin(): Promise<boolean> {
    try {
      if (this.permitJoinTimer) {
        clearTimeout(this.permitJoinTimer);
        this.permitJoinTimer = null;
      }

      if (this.network) {
        this.network.permitJoin = false;
        this.network.permitJoinTimeLeft = 0;
        this.emit('permitJoinChanged', false);
        await this.saveCachedData();
        return true;
      }

      return false;
    } catch (error) {
      console.error('Failed to stop permit join:', error);
      return false;
    }
  }

  /**
   * Remove device from network
   */
  public async removeDevice(ieeeAddress: string, force: boolean = false): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Zigbee coordinator not connected');
      }

      const device = this.devices.get(ieeeAddress);
      if (!device) {
        throw new Error('Device not found');
      }

      // In real implementation, send leave command to device
      this.devices.delete(ieeeAddress);
      
      // Remove from groups
      this.groups.forEach(group => {
        group.members = group.members.filter(member => member.ieeeAddress !== ieeeAddress);
      });

      this.emit('deviceRemoved', ieeeAddress);
      this.emit('devicesUpdated', Array.from(this.devices.values()));
      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to remove device:', error);
      return false;
    }
  }

  /**
   * Read device attribute
   */
  public async readAttribute(
    ieeeAddress: string,
    endpoint: number,
    cluster: number,
    attribute: number
  ): Promise<any> {
    try {
      if (!this.isConnected) {
        throw new Error('Zigbee coordinator not connected');
      }

      const device = this.devices.get(ieeeAddress);
      if (!device) {
        throw new Error('Device not found');
      }

      // Simulate reading attribute
      const mockValue = this.generateMockAttributeValue(cluster, attribute);
      
      // Update device attribute cache
      const deviceCluster = device.clusters.find(c => c.id === cluster);
      if (deviceCluster) {
        const attr = deviceCluster.attributes.find(a => a.id === attribute);
        if (attr) {
          attr.value = mockValue;
          attr.lastRead = new Date();
        }
      }

      await this.saveCachedData();
      return mockValue;
    } catch (error) {
      console.error('Failed to read attribute:', error);
      throw error;
    }
  }

  /**
   * Write device attribute
   */
  public async writeAttribute(
    ieeeAddress: string,
    endpoint: number,
    cluster: number,
    attribute: number,
    value: any
  ): Promise<boolean> {
    try {
      if (!this.isConnected) {
        throw new Error('Zigbee coordinator not connected');
      }

      const device = this.devices.get(ieeeAddress);
      if (!device) {
        throw new Error('Device not found');
      }

      // Update device attribute cache
      const deviceCluster = device.clusters.find(c => c.id === cluster);
      if (deviceCluster) {
        const attr = deviceCluster.attributes.find(a => a.id === attribute);
        if (attr) {
          attr.value = value;
        }
      }

      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to write attribute:', error);
      return false;
    }
  }

  /**
   * Send command to device
   */
  public async sendCommand(
    ieeeAddress: string,
    endpoint: number,
    cluster: number,
    command: number,
    payload: any = {}
  ): Promise<any> {
    try {
      if (!this.isConnected) {
        throw new Error('Zigbee coordinator not connected');
      }

      const device = this.devices.get(ieeeAddress);
      if (!device) {
        throw new Error('Device not found');
      }

      // Simulate command execution
      this.handleCommandResponse(ieeeAddress, cluster, command, payload);
      
      return { status: 'success' };
    } catch (error) {
      console.error('Failed to send command:', error);
      throw error;
    }
  }

  /**
   * High-level device control methods
   */
  public async setLightState(ieeeAddress: string, endpoint: number, on: boolean): Promise<boolean> {
    const command = on ? 0x01 : 0x00; // On/Off command
    const result = await this.sendCommand(ieeeAddress, endpoint, 0x0006, command);
    return result.status === 'success';
  }

  public async setLightBrightness(ieeeAddress: string, endpoint: number, brightness: number): Promise<boolean> {
    const level = Math.round((brightness / 100) * 254);
    const result = await this.sendCommand(ieeeAddress, endpoint, 0x0008, 0x04, {
      level,
      transitionTime: 0,
    });
    return result.status === 'success';
  }

  public async setLightColor(ieeeAddress: string, endpoint: number, hue: number, saturation: number): Promise<boolean> {
    const hueValue = Math.round((hue / 360) * 254);
    const satValue = Math.round((saturation / 100) * 254);
    
    try {
      await this.sendCommand(ieeeAddress, endpoint, 0x0300, 0x06, {
        hue: hueValue,
        saturation: satValue,
        transitionTime: 0,
      });
      return true;
    } catch (error) {
      return false;
    }
  }

  public async setColorTemperature(ieeeAddress: string, endpoint: number, kelvin: number): Promise<boolean> {
    const mireds = Math.round(1000000 / kelvin);
    const result = await this.sendCommand(ieeeAddress, endpoint, 0x0300, 0x0A, {
      colorTemperature: mireds,
      transitionTime: 0,
    });
    return result.status === 'success';
  }

  /**
   * Group management
   */
  public async createGroup(groupId: number, name: string): Promise<boolean> {
    try {
      const group: ZigbeeGroup = {
        id: groupId,
        friendlyName: name,
        members: [],
        scenes: [],
      };

      this.groups.set(groupId, group);
      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to create group:', error);
      return false;
    }
  }

  public async addToGroup(ieeeAddress: string, endpoint: number, groupId: number): Promise<boolean> {
    try {
      const group = this.groups.get(groupId);
      if (!group) {
        throw new Error('Group not found');
      }

      // Add member to group
      const existingMember = group.members.find(m => 
        m.ieeeAddress === ieeeAddress && m.endpoint === endpoint
      );

      if (!existingMember) {
        group.members.push({ ieeeAddress, endpoint });
        await this.saveCachedData();
      }

      return true;
    } catch (error) {
      console.error('Failed to add to group:', error);
      return false;
    }
  }

  public async removeFromGroup(ieeeAddress: string, endpoint: number, groupId: number): Promise<boolean> {
    try {
      const group = this.groups.get(groupId);
      if (!group) {
        throw new Error('Group not found');
      }

      group.members = group.members.filter(m => 
        !(m.ieeeAddress === ieeeAddress && m.endpoint === endpoint)
      );

      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to remove from group:', error);
      return false;
    }
  }

  /**
   * Binding management
   */
  public async bind(
    sourceIeeeAddress: string,
    sourceEndpoint: number,
    cluster: number,
    targetIeeeAddress: string,
    targetEndpoint: number
  ): Promise<boolean> {
    try {
      const device = this.devices.get(sourceIeeeAddress);
      if (!device) {
        throw new Error('Source device not found');
      }

      const binding: ZigbeeBinding = {
        cluster,
        target: {
          type: 'endpoint',
          ieeeAddress: targetIeeeAddress,
          endpoint: targetEndpoint,
        },
      };

      device.bindings.push(binding);
      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to create binding:', error);
      return false;
    }
  }

  public async unbind(
    sourceIeeeAddress: string,
    sourceEndpoint: number,
    cluster: number,
    targetIeeeAddress: string,
    targetEndpoint: number
  ): Promise<boolean> {
    try {
      const device = this.devices.get(sourceIeeeAddress);
      if (!device) {
        throw new Error('Source device not found');
      }

      device.bindings = device.bindings.filter(binding => 
        !(binding.cluster === cluster && 
          binding.target.ieeeAddress === targetIeeeAddress &&
          binding.target.endpoint === targetEndpoint)
      );

      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to remove binding:', error);
      return false;
    }
  }

  /**
   * Configure attribute reporting
   */
  public async configureReporting(
    ieeeAddress: string,
    endpoint: number,
    cluster: number,
    attribute: number,
    minReportInterval: number,
    maxReportInterval: number,
    reportableChange: number
  ): Promise<boolean> {
    try {
      const device = this.devices.get(ieeeAddress);
      if (!device) {
        throw new Error('Device not found');
      }

      const existingReportIndex = device.reporting.findIndex(r => 
        r.cluster === cluster && r.attribute === attribute
      );

      const reporting: ZigbeeReporting = {
        cluster,
        attribute,
        minimumReportInterval: minReportInterval,
        maximumReportInterval: maxReportInterval,
        reportableChange,
      };

      if (existingReportIndex >= 0) {
        device.reporting[existingReportIndex] = reporting;
      } else {
        device.reporting.push(reporting);
      }

      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to configure reporting:', error);
      return false;
    }
  }

  /**
   * OTA (Over-The-Air) updates
   */
  public async checkOTAUpdate(ieeeAddress: string): Promise<boolean> {
    try {
      const device = this.devices.get(ieeeAddress);
      if (!device || !device.definition?.ota) {
        return false;
      }

      // Simulate OTA check
      return Math.random() > 0.7; // 30% chance of update available
    } catch (error) {
      console.error('Failed to check OTA update:', error);
      return false;
    }
  }

  public async startOTAUpdate(ieeeAddress: string): Promise<boolean> {
    try {
      const device = this.devices.get(ieeeAddress);
      if (!device) {
        throw new Error('Device not found');
      }

      // Simulate OTA update
      this.emit('otaProgress', {
        deviceIeeeAddress: ieeeAddress,
        progress: 0,
        state: 'downloading',
      } as ZigbeeOTA);

      // Simulate progress updates
      let progress = 0;
      const progressInterval = setInterval(() => {
        progress += 10;
        this.emit('otaProgress', {
          deviceIeeeAddress: ieeeAddress,
          progress,
          state: progress < 100 ? 'updating' : 'completed',
        } as ZigbeeOTA);

        if (progress >= 100) {
          clearInterval(progressInterval);
        }
      }, 1000);

      return true;
    } catch (error) {
      console.error('Failed to start OTA update:', error);
      return false;
    }
  }

  /**
   * Touchlink commissioning
   */
  public async touchlinkScan(): Promise<ZigbeeTouchlink[]> {
    try {
      // Simulate touchlink scan results
      return [
        {
          factoryReset: false,
          ieeeAddress: '00:17:88:01:04:b1:2c:8a',
          channel: 11,
        },
      ];
    } catch (error) {
      console.error('Failed to scan for touchlink devices:', error);
      return [];
    }
  }

  public async touchlinkIdentify(ieeeAddress: string, channel: number): Promise<boolean> {
    try {
      // Simulate touchlink identify
      return true;
    } catch (error) {
      console.error('Failed to identify touchlink device:', error);
      return false;
    }
  }

  /**
   * Network backup and restore
   */
  public async backupNetwork(): Promise<string> {
    try {
      const backup = {
        devices: Array.from(this.devices.values()),
        groups: Array.from(this.groups.values()),
        network: this.network,
        coordinator: this.coordinator,
        timestamp: new Date().toISOString(),
      };

      return JSON.stringify(backup);
    } catch (error) {
      console.error('Failed to backup network:', error);
      throw error;
    }
  }

  public async restoreNetwork(backupData: string): Promise<boolean> {
    try {
      const backup = JSON.parse(backupData);
      
      this.devices.clear();
      this.groups.clear();
      
      backup.devices?.forEach((device: ZigbeeDevice) => {
        this.devices.set(device.ieeeAddress, device);
      });
      
      backup.groups?.forEach((group: ZigbeeGroup) => {
        this.groups.set(group.id, group);
      });
      
      this.network = backup.network;
      this.coordinator = backup.coordinator;

      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to restore network:', error);
      return false;
    }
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
        // Update device status and attributes
        for (const device of this.devices.values()) {
          if (device.type !== 'coordinator' && device.supported) {
            // Simulate periodic attribute updates
            device.lastSeen = new Date();
            device.linkQuality = Math.floor(Math.random() * 255);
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
  private generateMockDevices(): ZigbeeDevice[] {
    return [
      {
        ieeeAddress: '00:17:88:01:04:b1:2c:8a',
        networkAddress: 1234,
        type: 'enddevice',
        friendlyName: 'Zigbee Smart Bulb',
        manufacturerName: 'Philips',
        modelId: 'LWB010',
        powerSource: 'mains',
        lastSeen: new Date(),
        linkQuality: 150,
        supported: true,
        endpoints: [
          {
            id: 1,
            profileId: 260,
            deviceId: 256,
            inputClusters: [0, 3, 4, 5, 6, 8, 768, 2821, 4096],
            outputClusters: [25],
            bindings: [],
          },
        ],
        clusters: [
          {
            id: 6,
            name: 'on_off',
            type: 'input',
            attributes: [
              {
                id: 0,
                name: 'on_off',
                dataType: 'boolean',
                value: false,
                access: 'readwrite',
              },
            ],
            commands: [
              { id: 0, name: 'off', parameters: [] },
              { id: 1, name: 'on', parameters: [] },
              { id: 2, name: 'toggle', parameters: [] },
            ],
          },
          {
            id: 8,
            name: 'level_control',
            type: 'input',
            attributes: [
              {
                id: 0,
                name: 'current_level',
                dataType: 'uint8',
                value: 127,
                access: 'read',
              },
            ],
            commands: [
              {
                id: 4,
                name: 'move_to_level',
                parameters: [
                  { name: 'level', type: 'uint8', required: true },
                  { name: 'transition_time', type: 'uint16', required: true },
                ],
              },
            ],
          },
        ],
        bindings: [],
        reporting: [],
        interviewing: false,
        interviewCompleted: true,
        definition: {
          vendor: 'Philips',
          model: 'LWB010',
          description: 'Hue white A60 bulb E27',
          supports: ['on/off', 'brightness'],
          fromZigbee: ['on_off', 'brightness'],
          toZigbee: ['on_off', 'brightness'],
          exposes: [
            {
              type: 'light',
              features: [
                {
                  type: 'binary',
                  name: 'state',
                  property: 'state',
                  access: 7,
                  values: ['ON', 'OFF'],
                },
                {
                  type: 'numeric',
                  name: 'brightness',
                  property: 'brightness',
                  access: 7,
                  value_min: 1,
                  value_max: 254,
                },
              ],
              access: 0,
            },
          ],
          ota: true,
        },
      },
    ];
  }

  private generateMockAttributeValue(cluster: number, attribute: number): any {
    switch (cluster) {
      case 0x0006: // On/Off
        return attribute === 0 ? Math.random() > 0.5 : null;
      case 0x0008: // Level Control
        return attribute === 0 ? Math.floor(Math.random() * 254) : null;
      case 0x0300: // Color Control
        if (attribute === 0) return Math.floor(Math.random() * 254); // Hue
        if (attribute === 1) return Math.floor(Math.random() * 254); // Saturation
        return null;
      default:
        return null;
    }
  }

  private handleCommandResponse(ieeeAddress: string, cluster: number, command: number, payload: any): void {
    const device = this.devices.get(ieeeAddress);
    if (!device) return;

    // Update device state based on command
    switch (cluster) {
      case 0x0006: // On/Off
        if (command === 0 || command === 1) {
          const onOffCluster = device.clusters.find(c => c.id === 0x0006);
          if (onOffCluster) {
            const onOffAttr = onOffCluster.attributes.find(a => a.id === 0);
            if (onOffAttr) {
              onOffAttr.value = command === 1;
            }
          }
        }
        break;
      case 0x0008: // Level Control
        if (command === 4 && payload.level !== undefined) {
          const levelCluster = device.clusters.find(c => c.id === 0x0008);
          if (levelCluster) {
            const levelAttr = levelCluster.attributes.find(a => a.id === 0);
            if (levelAttr) {
              levelAttr.value = payload.level;
            }
          }
        }
        break;
    }

    this.emit('deviceStateChanged', { ieeeAddress, cluster, command, payload });
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        devices: Array.from(this.devices.values()),
        groups: Array.from(this.groups.values()),
        network: this.network,
        coordinator: this.coordinator,
        isInitialized: this.isInitialized,
        isConnected: this.isConnected,
      };
      await AsyncStorage.setItem('zigbee_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save Zigbee data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('zigbee_data');
      if (cached) {
        const data = JSON.parse(cached);
        
        this.network = data.network;
        this.coordinator = data.coordinator;
        this.isInitialized = data.isInitialized || false;
        this.isConnected = data.isConnected || false;
        
        data.devices?.forEach((device: ZigbeeDevice) => {
          this.devices.set(device.ieeeAddress, device);
        });
        
        data.groups?.forEach((group: ZigbeeGroup) => {
          this.groups.set(group.id, group);
        });
      }
    } catch (error) {
      console.error('Failed to load Zigbee data:', error);
    }
  }

  // Getters
  public getDevices(): ZigbeeDevice[] {
    return Array.from(this.devices.values());
  }

  public getDevice(ieeeAddress: string): ZigbeeDevice | undefined {
    return this.devices.get(ieeeAddress);
  }

  public getGroups(): ZigbeeGroup[] {
    return Array.from(this.groups.values());
  }

  public getGroup(groupId: number): ZigbeeGroup | undefined {
    return this.groups.get(groupId);
  }

  public getNetwork(): ZigbeeNetwork | null {
    return this.network;
  }

  public isReady(): boolean {
    return this.isInitialized && this.isConnected;
  }

  public isPolling(): boolean {
    return this.polling;
  }

  /**
   * Cleanup
   */
  public destroy(): void {
    this.stopPolling();
    this.stopPermitJoin();
    this.devices.clear();
    this.groups.clear();
    this.network = null;
    this.coordinator = null;
    this.isInitialized = false;
    this.isConnected = false;
    this.removeAllListeners();
  }
}

// Export singleton instance
export const zigbeeService = new ZigbeeService();
export default zigbeeService;