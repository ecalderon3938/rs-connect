/**
 * WiFi Device Discovery Service
 * Network-based smart device discovery and basic control
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { EventEmitter } from 'events';
import { NetworkInfo } from 'react-native-network-info';

export interface WiFiDevice {
  id: string;
  name: string;
  ipAddress: string;
  macAddress?: string;
  type: 'light' | 'switch' | 'outlet' | 'sensor' | 'camera' | 'speaker' | 'thermostat' | 'lock' | 'generic';
  manufacturer: string;
  model: string;
  firmwareVersion?: string;
  protocol: 'upnp' | 'mdns' | 'http' | 'websocket' | 'mqtt' | 'coap' | 'custom';
  port: number;
  endpoints: WiFiEndpoint[];
  capabilities: WiFiCapabilities;
  isOnline: boolean;
  lastSeen: Date;
  rssi?: number;
  networkInfo: {
    ssid?: string;
    bssid?: string;
    frequency?: number;
    channel?: number;
  };
  authentication?: {
    type: 'none' | 'basic' | 'digest' | 'bearer' | 'oauth' | 'api_key';
    credentials?: Record<string, string>;
  };
  metadata: Record<string, any>;
}

export interface WiFiEndpoint {
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  description: string;
  parameters?: Array<{
    name: string;
    type: string;
    required: boolean;
    description?: string;
  }>;
  responseType: string;
}

export interface WiFiCapabilities {
  power: boolean;
  brightness: boolean;
  color: boolean;
  colorTemperature: boolean;
  volume: boolean;
  motion: boolean;
  temperature: boolean;
  humidity: boolean;
  status: boolean;
  scenes: boolean;
  schedules: boolean;
  streaming: boolean;
  recording: boolean;
}

export interface WiFiDiscoveryResult {
  device: WiFiDevice;
  discoveryMethod: 'upnp' | 'mdns' | 'network_scan' | 'manual';
  confidence: number;
}

export interface UPnPDevice {
  usn: string;
  location: string;
  deviceType: string;
  friendlyName: string;
  manufacturer: string;
  manufacturerURL?: string;
  modelDescription?: string;
  modelName: string;
  modelNumber?: string;
  modelURL?: string;
  serialNumber?: string;
  udn: string;
  presentationURL?: string;
  services: UPnPService[];
}

export interface UPnPService {
  serviceType: string;
  serviceId: string;
  controlURL: string;
  eventSubURL: string;
  scpdURL: string;
  actions: UPnPAction[];
  stateVariables: UPnPStateVariable[];
}

export interface UPnPAction {
  name: string;
  arguments: Array<{
    name: string;
    direction: 'in' | 'out';
    relatedStateVariable: string;
  }>;
}

export interface UPnPStateVariable {
  name: string;
  dataType: string;
  sendEvents: boolean;
  allowedValues?: string[];
  allowedValueRange?: {
    minimum: number;
    maximum: number;
    step?: number;
  };
}

export interface mDNSDevice {
  name: string;
  type: string;
  protocol: string;
  port: number;
  host: string;
  addresses: string[];
  txt: Record<string, string>;
  fqdn: string;
}

export interface WiFiScanConfig {
  timeout: number;
  includeUPnP: boolean;
  includeMDNS: boolean;
  includeNetworkScan: boolean;
  portScanRanges: Array<{
    start: number;
    end: number;
  }>;
  networkSubnets: string[];
  deviceFingerprints: WiFiDeviceFingerprint[];
}

export interface WiFiDeviceFingerprint {
  manufacturer: string;
  model: string;
  identifiers: {
    userAgent?: string;
    serverHeader?: string;
    htmlTitle?: string;
    ports?: number[];
    endpoints?: string[];
    responsePatterns?: Array<{
      endpoint: string;
      pattern: string;
    }>;
  };
  capabilities: WiFiCapabilities;
  protocol: WiFiDevice['protocol'];
  authentication?: WiFiDevice['authentication'];
}

class WiFiService extends EventEmitter {
  private devices: Map<string, WiFiDevice> = new Map();
  private isScanning: boolean = false;
  private scanConfig: WiFiScanConfig;
  private polling: boolean = false;
  private pollInterval: NodeJS.Timeout | null = null;
  private deviceFingerprints: WiFiDeviceFingerprint[] = [];

  constructor() {
    super();
    this.loadCachedData();
    this.initializeDefaultConfig();
    this.loadDeviceFingerprints();
  }

  /**
   * Initialize default scan configuration
   */
  private initializeDefaultConfig(): void {
    this.scanConfig = {
      timeout: 30000,
      includeUPnP: true,
      includeMDNS: true,
      includeNetworkScan: true,
      portScanRanges: [
        { start: 80, end: 80 },
        { start: 443, end: 443 },
        { start: 8080, end: 8080 },
        { start: 8000, end: 8010 },
        { start: 9000, end: 9010 },
        { start: 1900, end: 1900 }, // UPnP
        { start: 5353, end: 5353 }, // mDNS
      ],
      networkSubnets: [],
      deviceFingerprints: [],
    };
  }

  /**
   * Load device fingerprints for identification
   */
  private loadDeviceFingerprints(): void {
    this.deviceFingerprints = [
      {
        manufacturer: 'TP-Link',
        model: 'Kasa Smart Bulb',
        identifiers: {
          ports: [9999],
          responsePatterns: [
            {
              endpoint: '/',
              pattern: 'kasa|tplink',
            },
          ],
        },
        capabilities: {
          power: true,
          brightness: true,
          color: true,
          colorTemperature: true,
          volume: false,
          motion: false,
          temperature: false,
          humidity: false,
          status: true,
          scenes: false,
          schedules: true,
          streaming: false,
          recording: false,
        },
        protocol: 'custom',
      },
      {
        manufacturer: 'LIFX',
        model: 'LIFX Smart Bulb',
        identifiers: {
          ports: [56700],
          userAgent: 'LIFX',
        },
        capabilities: {
          power: true,
          brightness: true,
          color: true,
          colorTemperature: true,
          volume: false,
          motion: false,
          temperature: false,
          humidity: false,
          status: true,
          scenes: true,
          schedules: true,
          streaming: false,
          recording: false,
        },
        protocol: 'http',
      },
      {
        manufacturer: 'Shelly',
        model: 'Shelly Switch',
        identifiers: {
          ports: [80],
          htmlTitle: 'Shelly',
          endpoints: ['/status', '/settings'],
        },
        capabilities: {
          power: true,
          brightness: false,
          color: false,
          colorTemperature: false,
          volume: false,
          motion: false,
          temperature: true,
          humidity: false,
          status: true,
          scenes: false,
          schedules: true,
          streaming: false,
          recording: false,
        },
        protocol: 'http',
      },
      {
        manufacturer: 'Tasmota',
        model: 'Tasmota Device',
        identifiers: {
          ports: [80],
          htmlTitle: 'Tasmota',
          endpoints: ['/cm', '/status'],
        },
        capabilities: {
          power: true,
          brightness: true,
          color: true,
          colorTemperature: true,
          volume: false,
          motion: true,
          temperature: true,
          humidity: true,
          status: true,
          scenes: false,
          schedules: true,
          streaming: false,
          recording: false,
        },
        protocol: 'http',
      },
      {
        manufacturer: 'ESP8266',
        model: 'Generic ESP Device',
        identifiers: {
          ports: [80, 8080],
          serverHeader: 'ESP8266',
        },
        capabilities: {
          power: true,
          brightness: false,
          color: false,
          colorTemperature: false,
          volume: false,
          motion: true,
          temperature: true,
          humidity: true,
          status: true,
          scenes: false,
          schedules: false,
          streaming: false,
          recording: false,
        },
        protocol: 'http',
      },
    ];
  }

  /**
   * Start comprehensive WiFi device discovery
   */
  public async startDiscovery(config?: Partial<WiFiScanConfig>): Promise<WiFiDiscoveryResult[]> {
    try {
      if (this.isScanning) {
        throw new Error('Discovery already in progress');
      }

      this.isScanning = true;
      this.scanConfig = { ...this.scanConfig, ...config };
      
      this.emit('discoveryStarted');

      const results: WiFiDiscoveryResult[] = [];

      // Get current network info
      const networkInfo = await this.getCurrentNetworkInfo();
      
      // Parallel discovery methods
      const discoveryPromises: Promise<WiFiDiscoveryResult[]>[] = [];

      if (this.scanConfig.includeUPnP) {
        discoveryPromises.push(this.discoverUPnPDevices());
      }

      if (this.scanConfig.includeMDNS) {
        discoveryPromises.push(this.discoverMDNSDevices());
      }

      if (this.scanConfig.includeNetworkScan) {
        discoveryPromises.push(this.scanNetworkDevices(networkInfo));
      }

      // Wait for all discovery methods to complete
      const discoveryResults = await Promise.allSettled(discoveryPromises);
      
      discoveryResults.forEach((result) => {
        if (result.status === 'fulfilled') {
          results.push(...result.value);
        }
      });

      // Process and deduplicate results
      const uniqueDevices = this.deduplicateDevices(results);
      
      // Update device cache
      uniqueDevices.forEach(result => {
        this.devices.set(result.device.id, result.device);
      });

      this.isScanning = false;
      this.emit('discoveryCompleted', uniqueDevices);
      await this.saveCachedData();

      return uniqueDevices;
    } catch (error) {
      this.isScanning = false;
      console.error('Failed to start discovery:', error);
      throw error;
    }
  }

  /**
   * Discover UPnP devices
   */
  private async discoverUPnPDevices(): Promise<WiFiDiscoveryResult[]> {
    try {
      // Simulate UPnP discovery
      const mockUPnPDevices: UPnPDevice[] = [
        {
          usn: 'uuid:12345678-1234-1234-1234-123456789012::urn:schemas-upnp-org:device:MediaRenderer:1',
          location: 'http://192.168.1.100:1400/xml/device_description.xml',
          deviceType: 'urn:schemas-upnp-org:device:MediaRenderer:1',
          friendlyName: 'Smart Speaker Living Room',
          manufacturer: 'Sonos',
          modelName: 'PLAY:1',
          udn: 'uuid:12345678-1234-1234-1234-123456789012',
          services: [],
        },
      ];

      const results: WiFiDiscoveryResult[] = [];

      for (const upnpDevice of mockUPnPDevices) {
        const device = await this.parseUPnPDevice(upnpDevice);
        if (device) {
          results.push({
            device,
            discoveryMethod: 'upnp',
            confidence: 0.9,
          });
        }
      }

      return results;
    } catch (error) {
      console.warn('UPnP discovery failed:', error);
      return [];
    }
  }

  /**
   * Discover mDNS/Bonjour devices
   */
  private async discoverMDNSDevices(): Promise<WiFiDiscoveryResult[]> {
    try {
      // Simulate mDNS discovery
      const mockMDNSDevices: mDNSDevice[] = [
        {
          name: 'Smart Bulb Kitchen',
          type: '_http._tcp',
          protocol: 'tcp',
          port: 80,
          host: '192.168.1.101',
          addresses: ['192.168.1.101'],
          txt: {
            model: 'Smart Bulb v2',
            manufacturer: 'Generic IoT',
            version: '1.2.3',
          },
          fqdn: 'smartbulb-kitchen._http._tcp.local',
        },
      ];

      const results: WiFiDiscoveryResult[] = [];

      for (const mdnsDevice of mockMDNSDevices) {
        const device = await this.parseMDNSDevice(mdnsDevice);
        if (device) {
          results.push({
            device,
            discoveryMethod: 'mdns',
            confidence: 0.8,
          });
        }
      }

      return results;
    } catch (error) {
      console.warn('mDNS discovery failed:', error);
      return [];
    }
  }

  /**
   * Scan network for devices
   */
  private async scanNetworkDevices(networkInfo: any): Promise<WiFiDiscoveryResult[]> {
    try {
      if (!networkInfo.ipAddress) {
        throw new Error('Could not determine network range');
      }

      const networkPrefix = networkInfo.ipAddress.substring(0, networkInfo.ipAddress.lastIndexOf('.'));
      const results: WiFiDiscoveryResult[] = [];

      // Scan limited range for demo purposes
      const scanPromises: Promise<WiFiDevice | null>[] = [];

      for (let i = 100; i <= 110; i++) {
        const targetIp = `${networkPrefix}.${i}`;
        scanPromises.push(this.scanHostForDevices(targetIp));
      }

      const scanResults = await Promise.allSettled(scanPromises);
      
      scanResults.forEach((result) => {
        if (result.status === 'fulfilled' && result.value) {
          results.push({
            device: result.value,
            discoveryMethod: 'network_scan',
            confidence: 0.7,
          });
        }
      });

      return results;
    } catch (error) {
      console.warn('Network scan failed:', error);
      return [];
    }
  }

  /**
   * Scan individual host for smart devices
   */
  private async scanHostForDevices(ipAddress: string): Promise<WiFiDevice | null> {
    try {
      // Simulate port scanning and device identification
      const openPorts = await this.scanPorts(ipAddress, this.scanConfig.portScanRanges);
      
      if (openPorts.length === 0) {
        return null;
      }

      // Try to identify device type based on fingerprints
      const fingerprint = await this.identifyDevice(ipAddress, openPorts);
      
      if (fingerprint) {
        return this.createDeviceFromFingerprint(ipAddress, openPorts, fingerprint);
      }

      // Create generic device if no specific fingerprint found
      return this.createGenericDevice(ipAddress, openPorts);
    } catch (error) {
      return null;
    }
  }

  /**
   * Scan ports on a host
   */
  private async scanPorts(ipAddress: string, portRanges: Array<{ start: number; end: number }>): Promise<number[]> {
    const openPorts: number[] = [];

    // Simulate port scanning
    for (const range of portRanges) {
      for (let port = range.start; port <= range.end; port++) {
        // Random chance of port being open
        if (Math.random() > 0.8) {
          openPorts.push(port);
        }
      }
    }

    return openPorts;
  }

  /**
   * Identify device based on fingerprints
   */
  private async identifyDevice(ipAddress: string, openPorts: number[]): Promise<WiFiDeviceFingerprint | null> {
    for (const fingerprint of this.deviceFingerprints) {
      let score = 0;
      let maxScore = 0;

      // Check port matches
      if (fingerprint.identifiers.ports) {
        maxScore += 2;
        const portMatches = fingerprint.identifiers.ports.some(port => openPorts.includes(port));
        if (portMatches) score += 2;
      }

      // Check HTTP responses (simulated)
      if (fingerprint.identifiers.endpoints) {
        maxScore += 3;
        // Simulate successful endpoint detection
        if (Math.random() > 0.5) score += 3;
      }

      // Check patterns (simulated)
      if (fingerprint.identifiers.responsePatterns) {
        maxScore += 3;
        // Simulate pattern matching
        if (Math.random() > 0.6) score += 3;
      }

      // If score is high enough, consider it a match
      if (maxScore > 0 && score / maxScore > 0.6) {
        return fingerprint;
      }
    }

    return null;
  }

  /**
   * Create device from fingerprint
   */
  private createDeviceFromFingerprint(
    ipAddress: string,
    openPorts: number[],
    fingerprint: WiFiDeviceFingerprint
  ): WiFiDevice {
    const deviceId = `${fingerprint.manufacturer.toLowerCase()}-${ipAddress.replace(/\./g, '-')}`;
    const port = fingerprint.identifiers.ports?.[0] || openPorts[0] || 80;

    return {
      id: deviceId,
      name: `${fingerprint.manufacturer} ${fingerprint.model}`,
      ipAddress,
      type: this.inferDeviceType(fingerprint.capabilities),
      manufacturer: fingerprint.manufacturer,
      model: fingerprint.model,
      protocol: fingerprint.protocol,
      port,
      endpoints: this.generateEndpoints(fingerprint),
      capabilities: fingerprint.capabilities,
      isOnline: true,
      lastSeen: new Date(),
      networkInfo: {},
      authentication: fingerprint.authentication,
      metadata: {
        fingerprint: fingerprint,
        openPorts,
      },
    };
  }

  /**
   * Create generic device
   */
  private createGenericDevice(ipAddress: string, openPorts: number[]): WiFiDevice {
    const deviceId = `generic-${ipAddress.replace(/\./g, '-')}`;

    return {
      id: deviceId,
      name: `Generic Device (${ipAddress})`,
      ipAddress,
      type: 'generic',
      manufacturer: 'Unknown',
      model: 'Unknown',
      protocol: 'http',
      port: openPorts[0] || 80,
      endpoints: [
        {
          path: '/',
          method: 'GET',
          description: 'Root endpoint',
          responseType: 'text/html',
        },
      ],
      capabilities: {
        power: false,
        brightness: false,
        color: false,
        colorTemperature: false,
        volume: false,
        motion: false,
        temperature: false,
        humidity: false,
        status: true,
        scenes: false,
        schedules: false,
        streaming: false,
        recording: false,
      },
      isOnline: true,
      lastSeen: new Date(),
      networkInfo: {},
      metadata: {
        openPorts,
      },
    };
  }

  /**
   * Parse UPnP device description
   */
  private async parseUPnPDevice(upnpDevice: UPnPDevice): Promise<WiFiDevice | null> {
    try {
      const url = new URL(upnpDevice.location);
      const deviceId = `upnp-${upnpDevice.udn.replace(/[^a-zA-Z0-9]/g, '-')}`;

      return {
        id: deviceId,
        name: upnpDevice.friendlyName,
        ipAddress: url.hostname,
        type: this.mapUPnPDeviceType(upnpDevice.deviceType),
        manufacturer: upnpDevice.manufacturer,
        model: upnpDevice.modelName,
        protocol: 'upnp',
        port: parseInt(url.port) || 80,
        endpoints: this.generateUPnPEndpoints(upnpDevice),
        capabilities: this.inferUPnPCapabilities(upnpDevice),
        isOnline: true,
        lastSeen: new Date(),
        networkInfo: {},
        metadata: {
          upnp: upnpDevice,
        },
      };
    } catch (error) {
      console.warn('Failed to parse UPnP device:', error);
      return null;
    }
  }

  /**
   * Parse mDNS device
   */
  private async parseMDNSDevice(mdnsDevice: mDNSDevice): Promise<WiFiDevice | null> {
    try {
      const deviceId = `mdns-${mdnsDevice.name.replace(/[^a-zA-Z0-9]/g, '-')}`;

      return {
        id: deviceId,
        name: mdnsDevice.name,
        ipAddress: mdnsDevice.host,
        type: this.mapMDNSDeviceType(mdnsDevice.type),
        manufacturer: mdnsDevice.txt.manufacturer || 'Unknown',
        model: mdnsDevice.txt.model || 'Unknown',
        firmwareVersion: mdnsDevice.txt.version,
        protocol: 'mdns',
        port: mdnsDevice.port,
        endpoints: [
          {
            path: '/',
            method: 'GET',
            description: 'Root endpoint',
            responseType: 'application/json',
          },
        ],
        capabilities: this.inferMDNSCapabilities(mdnsDevice),
        isOnline: true,
        lastSeen: new Date(),
        networkInfo: {},
        metadata: {
          mdns: mdnsDevice,
        },
      };
    } catch (error) {
      console.warn('Failed to parse mDNS device:', error);
      return null;
    }
  }

  /**
   * Send HTTP request to device
   */
  public async sendRequest(
    deviceId: string,
    endpoint: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
    data?: any,
    headers?: Record<string, string>
  ): Promise<any> {
    try {
      const device = this.devices.get(deviceId);
      if (!device) {
        throw new Error('Device not found');
      }

      const url = `http://${device.ipAddress}:${device.port}${endpoint}`;
      
      const requestHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...headers,
      };

      // Add authentication if required
      if (device.authentication) {
        switch (device.authentication.type) {
          case 'basic':
            const credentials = device.authentication.credentials;
            if (credentials?.username && credentials?.password) {
              const auth = Buffer.from(`${credentials.username}:${credentials.password}`).toString('base64');
              requestHeaders['Authorization'] = `Basic ${auth}`;
            }
            break;
          case 'bearer':
            if (device.authentication.credentials?.token) {
              requestHeaders['Authorization'] = `Bearer ${device.authentication.credentials.token}`;
            }
            break;
          case 'api_key':
            if (device.authentication.credentials?.apiKey) {
              requestHeaders['X-API-Key'] = device.authentication.credentials.apiKey;
            }
            break;
        }
      }

      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: data ? JSON.stringify(data) : undefined,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const responseData = await response.json().catch(() => response.text());
      
      // Update device last seen
      device.lastSeen = new Date();
      device.isOnline = true;
      await this.saveCachedData();

      return responseData;
    } catch (error) {
      console.error('Failed to send request:', error);
      
      // Mark device as offline if request fails
      const device = this.devices.get(deviceId);
      if (device) {
        device.isOnline = false;
        await this.saveCachedData();
      }
      
      throw error;
    }
  }

  /**
   * High-level device control methods
   */
  public async turnDeviceOn(deviceId: string): Promise<boolean> {
    try {
      const device = this.devices.get(deviceId);
      if (!device || !device.capabilities.power) {
        return false;
      }

      // Try different common endpoints based on device type
      const endpoints = ['/on', '/power/on', '/state', '/switch'];
      
      for (const endpoint of endpoints) {
        try {
          await this.sendRequest(deviceId, endpoint, 'POST', { state: 'on', power: true });
          return true;
        } catch (error) {
          continue;
        }
      }

      return false;
    } catch (error) {
      console.error('Failed to turn device on:', error);
      return false;
    }
  }

  public async turnDeviceOff(deviceId: string): Promise<boolean> {
    try {
      const device = this.devices.get(deviceId);
      if (!device || !device.capabilities.power) {
        return false;
      }

      const endpoints = ['/off', '/power/off', '/state', '/switch'];
      
      for (const endpoint of endpoints) {
        try {
          await this.sendRequest(deviceId, endpoint, 'POST', { state: 'off', power: false });
          return true;
        } catch (error) {
          continue;
        }
      }

      return false;
    } catch (error) {
      console.error('Failed to turn device off:', error);
      return false;
    }
  }

  public async setDeviceBrightness(deviceId: string, brightness: number): Promise<boolean> {
    try {
      const device = this.devices.get(deviceId);
      if (!device || !device.capabilities.brightness) {
        return false;
      }

      const endpoints = ['/brightness', '/dimmer', '/level'];
      const brightnessValue = Math.max(0, Math.min(100, brightness));
      
      for (const endpoint of endpoints) {
        try {
          await this.sendRequest(deviceId, endpoint, 'POST', { brightness: brightnessValue });
          return true;
        } catch (error) {
          continue;
        }
      }

      return false;
    } catch (error) {
      console.error('Failed to set device brightness:', error);
      return false;
    }
  }

  public async getDeviceStatus(deviceId: string): Promise<any> {
    try {
      const endpoints = ['/status', '/state', '/info', '/'];
      
      for (const endpoint of endpoints) {
        try {
          return await this.sendRequest(deviceId, endpoint, 'GET');
        } catch (error) {
          continue;
        }
      }

      throw new Error('No valid status endpoint found');
    } catch (error) {
      console.error('Failed to get device status:', error);
      throw error;
    }
  }

  /**
   * Start periodic device polling
   */
  public startPolling(interval: number = 60000): void {
    if (this.polling) {
      this.stopPolling();
    }

    this.polling = true;
    this.pollInterval = setInterval(async () => {
      try {
        const promises = Array.from(this.devices.keys()).map(async (deviceId) => {
          try {
            await this.getDeviceStatus(deviceId);
          } catch (error) {
            const device = this.devices.get(deviceId);
            if (device) {
              device.isOnline = false;
            }
          }
        });

        await Promise.allSettled(promises);
        this.emit('devicesUpdated', Array.from(this.devices.values()));
        await this.saveCachedData();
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
  private async getCurrentNetworkInfo(): Promise<any> {
    try {
      const ipAddress = await NetworkInfo.getIPV4Address();
      const ssid = await NetworkInfo.getSSID();
      const bssid = await NetworkInfo.getBSSID();

      return { ipAddress, ssid, bssid };
    } catch (error) {
      console.warn('Failed to get network info:', error);
      return {};
    }
  }

  private deduplicateDevices(results: WiFiDiscoveryResult[]): WiFiDiscoveryResult[] {
    const deviceMap = new Map<string, WiFiDiscoveryResult>();

    results.forEach(result => {
      const key = `${result.device.ipAddress}:${result.device.port}`;
      const existing = deviceMap.get(key);

      if (!existing || result.confidence > existing.confidence) {
        deviceMap.set(key, result);
      }
    });

    return Array.from(deviceMap.values());
  }

  private inferDeviceType(capabilities: WiFiCapabilities): WiFiDevice['type'] {
    if (capabilities.color || capabilities.brightness) return 'light';
    if (capabilities.volume || capabilities.streaming) return 'speaker';
    if (capabilities.temperature) return 'thermostat';
    if (capabilities.recording) return 'camera';
    if (capabilities.motion) return 'sensor';
    if (capabilities.power) return 'switch';
    return 'generic';
  }

  private mapUPnPDeviceType(deviceType: string): WiFiDevice['type'] {
    if (deviceType.includes('MediaRenderer')) return 'speaker';
    if (deviceType.includes('Light')) return 'light';
    if (deviceType.includes('Switch')) return 'switch';
    if (deviceType.includes('Sensor')) return 'sensor';
    return 'generic';
  }

  private mapMDNSDeviceType(serviceType: string): WiFiDevice['type'] {
    if (serviceType.includes('http')) return 'generic';
    if (serviceType.includes('airplay')) return 'speaker';
    if (serviceType.includes('hap')) return 'generic';
    return 'generic';
  }

  private generateEndpoints(fingerprint: WiFiDeviceFingerprint): WiFiEndpoint[] {
    const endpoints: WiFiEndpoint[] = [
      {
        path: '/status',
        method: 'GET',
        description: 'Get device status',
        responseType: 'application/json',
      },
    ];

    if (fingerprint.capabilities.power) {
      endpoints.push(
        {
          path: '/power',
          method: 'POST',
          description: 'Control power state',
          parameters: [{ name: 'state', type: 'boolean', required: true }],
          responseType: 'application/json',
        }
      );
    }

    if (fingerprint.capabilities.brightness) {
      endpoints.push(
        {
          path: '/brightness',
          method: 'POST',
          description: 'Set brightness level',
          parameters: [{ name: 'level', type: 'number', required: true }],
          responseType: 'application/json',
        }
      );
    }

    return endpoints;
  }

  private generateUPnPEndpoints(device: UPnPDevice): WiFiEndpoint[] {
    return device.services.map(service => ({
      path: service.controlURL,
      method: 'POST',
      description: `Control ${service.serviceType}`,
      responseType: 'text/xml',
    }));
  }

  private inferUPnPCapabilities(device: UPnPDevice): WiFiCapabilities {
    const deviceType = device.deviceType.toLowerCase();
    
    return {
      power: true,
      brightness: deviceType.includes('light') || deviceType.includes('dimmer'),
      color: deviceType.includes('light'),
      colorTemperature: deviceType.includes('light'),
      volume: deviceType.includes('mediarenderer') || deviceType.includes('speaker'),
      motion: deviceType.includes('sensor'),
      temperature: deviceType.includes('thermostat') || deviceType.includes('sensor'),
      humidity: deviceType.includes('sensor'),
      status: true,
      scenes: false,
      schedules: false,
      streaming: deviceType.includes('mediarenderer'),
      recording: deviceType.includes('camera'),
    };
  }

  private inferMDNSCapabilities(device: mDNSDevice): WiFiCapabilities {
    const serviceType = device.type.toLowerCase();
    const txtInfo = Object.values(device.txt).join(' ').toLowerCase();
    
    return {
      power: true,
      brightness: txtInfo.includes('light') || txtInfo.includes('dimmer'),
      color: txtInfo.includes('color') || txtInfo.includes('rgb'),
      colorTemperature: txtInfo.includes('temperature'),
      volume: serviceType.includes('airplay') || txtInfo.includes('speaker'),
      motion: txtInfo.includes('motion') || txtInfo.includes('sensor'),
      temperature: txtInfo.includes('temperature') || txtInfo.includes('sensor'),
      humidity: txtInfo.includes('humidity') || txtInfo.includes('sensor'),
      status: true,
      scenes: false,
      schedules: false,
      streaming: serviceType.includes('airplay') || txtInfo.includes('stream'),
      recording: txtInfo.includes('camera') || txtInfo.includes('record'),
    };
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        devices: Array.from(this.devices.values()),
        scanConfig: this.scanConfig,
      };
      await AsyncStorage.setItem('wifi_devices', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save WiFi device data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('wifi_devices');
      if (cached) {
        const data = JSON.parse(cached);
        
        data.devices?.forEach((device: WiFiDevice) => {
          this.devices.set(device.id, device);
        });
        
        if (data.scanConfig) {
          this.scanConfig = { ...this.scanConfig, ...data.scanConfig };
        }
      }
    } catch (error) {
      console.error('Failed to load WiFi device data:', error);
    }
  }

  // Getters
  public getDevices(): WiFiDevice[] {
    return Array.from(this.devices.values());
  }

  public getDevice(deviceId: string): WiFiDevice | undefined {
    return this.devices.get(deviceId);
  }

  public getScanConfig(): WiFiScanConfig {
    return this.scanConfig;
  }

  public isDiscovering(): boolean {
    return this.isScanning;
  }

  public isPolling(): boolean {
    return this.polling;
  }

  /**
   * Manual device addition
   */
  public async addDevice(deviceInfo: Partial<WiFiDevice>): Promise<string> {
    try {
      if (!deviceInfo.ipAddress) {
        throw new Error('IP address is required');
      }

      const deviceId = deviceInfo.id || `manual-${deviceInfo.ipAddress.replace(/\./g, '-')}`;
      
      const device: WiFiDevice = {
        id: deviceId,
        name: deviceInfo.name || `Device (${deviceInfo.ipAddress})`,
        ipAddress: deviceInfo.ipAddress,
        type: deviceInfo.type || 'generic',
        manufacturer: deviceInfo.manufacturer || 'Unknown',
        model: deviceInfo.model || 'Unknown',
        protocol: deviceInfo.protocol || 'http',
        port: deviceInfo.port || 80,
        endpoints: deviceInfo.endpoints || [],
        capabilities: deviceInfo.capabilities || {
          power: true,
          brightness: false,
          color: false,
          colorTemperature: false,
          volume: false,
          motion: false,
          temperature: false,
          humidity: false,
          status: true,
          scenes: false,
          schedules: false,
          streaming: false,
          recording: false,
        },
        isOnline: true,
        lastSeen: new Date(),
        networkInfo: deviceInfo.networkInfo || {},
        authentication: deviceInfo.authentication,
        metadata: deviceInfo.metadata || { manual: true },
      };

      this.devices.set(deviceId, device);
      await this.saveCachedData();
      
      this.emit('deviceAdded', device);
      return deviceId;
    } catch (error) {
      console.error('Failed to add device:', error);
      throw error;
    }
  }

  /**
   * Remove device
   */
  public async removeDevice(deviceId: string): Promise<boolean> {
    try {
      const removed = this.devices.delete(deviceId);
      if (removed) {
        await this.saveCachedData();
        this.emit('deviceRemoved', deviceId);
      }
      return removed;
    } catch (error) {
      console.error('Failed to remove device:', error);
      return false;
    }
  }

  /**
   * Cleanup
   */
  public destroy(): void {
    this.stopPolling();
    this.devices.clear();
    this.isScanning = false;
    this.removeAllListeners();
  }
}

// Export singleton instance
export const wifiService = new WiFiService();
export default wifiService;