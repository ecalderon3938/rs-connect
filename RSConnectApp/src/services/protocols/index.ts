/**
 * Smart Home Protocol Services
 * Central export point for all protocol integrations
 */

// Matter/Thread Protocol
export * from './matterService';
export { matterService } from './matterService';

// Popular Brand Integrations
export * from './hueService';
export { hueService } from './hueService';

export * from './nestService';
export { nestService } from './nestService';

export * from './ringService';
export { ringService } from './ringService';

export * from './sonosService';
export { sonosService } from './sonosService';

// Low-Level Protocol Support
export * from './zigbeeService';
export { zigbeeService } from './zigbeeService';

export * from './zwaveService';
export { zwaveService } from './zwaveService';

export * from './wifiService';
export { wifiService } from './wifiService';

// Advanced Protocol Services
export * from './translationLayer';
export { protocolTranslationLayer } from './translationLayer';

export * from './communicationManager';
export { deviceCommunicationManager } from './communicationManager';

export * from './syncService';
export { deviceSyncService } from './syncService';

export * from './pairingService';
export { devicePairingService } from './pairingService';

// Type exports for protocol services
export type {
  // Matter/Thread types
  MatterDevice,
  ThreadNetwork,
  CommissioningInfo,
  FabricInfo,
  
  // Hue types
  HueBridge,
  HueLight,
  HueGroup,
  HueScene,
  
  // Nest types
  NestDevice,
  NestThermostat,
  NestCamera,
  NestDoorbell,
  NestSmokeDetector,
  
  // Ring types
  RingDevice,
  RingDoorbell,
  RingCamera,
  RingLocation,
  RingEvent,
  
  // Sonos types
  SonosDevice,
  SonosGroup,
  SonosTrack,
  SonosPlaylist,
  
  // Zigbee types
  ZigbeeDevice,
  ZigbeeNetwork,
  ZigbeeGroup,
  
  // Z-Wave types
  ZWaveDevice,
  ZWaveNetwork,
  ZWaveScene,
  
  // WiFi types
  WiFiDevice,
  WiFiDiscoveryResult,
  WiFiScanConfig,
} from './matterService';

// Unified device interface for cross-protocol compatibility
export interface UniversalDevice {
  id: string;
  name: string;
  protocol: 'matter' | 'hue' | 'nest' | 'ring' | 'sonos' | 'zigbee' | 'zwave' | 'wifi';
  type: 'light' | 'switch' | 'outlet' | 'sensor' | 'camera' | 'speaker' | 'thermostat' | 'lock' | 'doorbell' | 'alarm' | 'generic';
  manufacturer: string;
  model: string;
  room?: string;
  capabilities: {
    power?: boolean;
    brightness?: boolean;
    color?: boolean;
    colorTemperature?: boolean;
    volume?: boolean;
    temperature?: boolean;
    humidity?: boolean;
    motion?: boolean;
    security?: boolean;
    streaming?: boolean;
  };
  state: Record<string, any>;
  isOnline: boolean;
  lastSeen: Date;
  batteryLevel?: number;
  signalStrength?: number;
  metadata: Record<string, any>;
}

// Protocol service interface
export interface ProtocolService {
  // Core functionality
  initialize(...args: any[]): Promise<boolean>;
  destroy(): void;
  isReady(): boolean;
  
  // Device management
  getDevices(): any[];
  getDevice(id: string): any | undefined;
  
  // Control methods (optional)
  setDeviceState?(deviceId: string, state: Record<string, any>): Promise<boolean>;
  getDeviceState?(deviceId: string): Promise<Record<string, any>>;
}

// Service registry for dynamic protocol loading
export const protocolServices: Record<string, ProtocolService> = {
  matter: matterService,
  hue: hueService,
  nest: nestService,
  ring: ringService,
  sonos: sonosService,
  zigbee: zigbeeService,
  zwave: zwaveService,
  wifi: wifiService,
};

// Protocol capabilities mapping
export const protocolCapabilities = {
  matter: {
    supports: ['lighting', 'sensors', 'thermostats', 'locks', 'windowCoverings'],
    networkType: 'mesh',
    security: 'high',
    localControl: true,
    cloudRequired: false,
  },
  hue: {
    supports: ['lighting', 'sensors', 'switches'],
    networkType: 'bridge',
    security: 'medium',
    localControl: true,
    cloudRequired: false,
  },
  nest: {
    supports: ['thermostats', 'cameras', 'doorbells', 'smokeDetectors'],
    networkType: 'wifi',
    security: 'high',
    localControl: false,
    cloudRequired: true,
  },
  ring: {
    supports: ['cameras', 'doorbells', 'alarms', 'sensors'],
    networkType: 'wifi',
    security: 'high',
    localControl: false,
    cloudRequired: true,
  },
  sonos: {
    supports: ['speakers', 'soundbars'],
    networkType: 'wifi',
    security: 'medium',
    localControl: true,
    cloudRequired: false,
  },
  zigbee: {
    supports: ['lighting', 'sensors', 'switches', 'locks', 'thermostats'],
    networkType: 'mesh',
    security: 'medium',
    localControl: true,
    cloudRequired: false,
  },
  zwave: {
    supports: ['lighting', 'sensors', 'switches', 'locks', 'thermostats'],
    networkType: 'mesh',
    security: 'high',
    localControl: true,
    cloudRequired: false,
  },
  wifi: {
    supports: ['lighting', 'switches', 'sensors', 'speakers', 'cameras'],
    networkType: 'wifi',
    security: 'variable',
    localControl: true,
    cloudRequired: false,
  },
};

// Helper functions for protocol management
export function getAvailableProtocols(): string[] {
  return Object.keys(protocolServices);
}

export function getProtocolService(protocol: string): ProtocolService | undefined {
  return protocolServices[protocol];
}

export function isProtocolSupported(protocol: string): boolean {
  return protocol in protocolServices;
}

export function getProtocolCapabilities(protocol: string) {
  return protocolCapabilities[protocol];
}

// Device conversion utilities
export function convertToUniversalDevice(device: any, protocol: string): UniversalDevice {
  const baseDevice: UniversalDevice = {
    id: device.id || device.nodeId || device.ieeeAddress,
    name: device.name || device.friendlyName || 'Unknown Device',
    protocol: protocol as any,
    type: mapDeviceType(device, protocol),
    manufacturer: device.manufacturer || device.manufacturerName || 'Unknown',
    model: device.model || device.modelId || device.productName || 'Unknown',
    room: device.room || device.roomName || device.location || device.where,
    capabilities: mapCapabilities(device, protocol),
    state: extractDeviceState(device, protocol),
    isOnline: device.isOnline !== false && device.online !== false,
    lastSeen: device.lastSeen || device.lastUpdate || new Date(),
    batteryLevel: device.batteryLevel || device.battery,
    signalStrength: device.linkQuality || device.rssi || device.wifiSignalStrength,
    metadata: {
      protocol,
      originalDevice: device,
    },
  };

  return baseDevice;
}

function mapDeviceType(device: any, protocol: string): UniversalDevice['type'] {
  // Protocol-specific type mapping
  switch (protocol) {
    case 'matter':
      if (device.deviceType === 256) return 'light';
      if (device.deviceType === 769) return 'thermostat';
      if (device.deviceType === 10) return 'lock';
      break;
    case 'hue':
      return device.type === 'Extended color light' ? 'light' : 'sensor';
    case 'nest':
      return device.type;
    case 'ring':
      return device.deviceType;
    case 'sonos':
      return 'speaker';
    case 'zigbee':
    case 'zwave':
      if (device.definition?.exposes) {
        const exposes = device.definition.exposes;
        if (exposes.some((e: any) => e.type === 'light')) return 'light';
        if (exposes.some((e: any) => e.type === 'switch')) return 'switch';
        if (exposes.some((e: any) => e.type === 'sensor')) return 'sensor';
      }
      break;
    case 'wifi':
      return device.type;
  }

  return 'generic';
}

function mapCapabilities(device: any, protocol: string): UniversalDevice['capabilities'] {
  const capabilities: UniversalDevice['capabilities'] = {};

  switch (protocol) {
    case 'matter':
      capabilities.power = device.clusters?.some((c: any) => c.clusterId === 0x0006);
      capabilities.brightness = device.clusters?.some((c: any) => c.clusterId === 0x0008);
      capabilities.color = device.clusters?.some((c: any) => c.clusterId === 0x0300);
      break;
    case 'hue':
      capabilities.power = true;
      capabilities.brightness = true;
      capabilities.color = device.state?.colormode !== undefined;
      capabilities.colorTemperature = device.state?.ct !== undefined;
      break;
    case 'nest':
      if (device.type === 'thermostat') {
        capabilities.temperature = true;
      }
      if (device.type === 'camera' || device.type === 'doorbell') {
        capabilities.streaming = true;
        capabilities.security = true;
      }
      break;
    case 'ring':
      capabilities.security = true;
      if (device.deviceType === 'camera' || device.deviceType === 'doorbell') {
        capabilities.streaming = true;
      }
      break;
    case 'sonos':
      capabilities.volume = true;
      capabilities.streaming = true;
      break;
    case 'wifi':
      capabilities = { ...device.capabilities };
      break;
  }

  return capabilities;
}

function extractDeviceState(device: any, protocol: string): Record<string, any> {
  const state: Record<string, any> = {};

  switch (protocol) {
    case 'hue':
      if (device.state) {
        state.on = device.state.on;
        state.brightness = device.state.bri;
        state.hue = device.state.hue;
        state.saturation = device.state.sat;
        state.colorTemperature = device.state.ct;
      }
      break;
    case 'nest':
      if (device.thermostatInfo) {
        state.temperature = device.thermostatInfo.currentTemperature;
        state.targetTemperature = device.thermostatInfo.targetTemperature;
        state.mode = device.thermostatInfo.currentMode;
      }
      break;
    case 'sonos':
      state.volume = device.volume || 0;
      state.muted = device.muted || false;
      break;
    default:
      // Extract common state properties
      if (device.state) {
        state = { ...device.state };
      }
      break;
  }

  return state;
}