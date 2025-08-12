/**
 * Google Nest Integration Service
 * Smart thermostats, cameras, doorbells, and security devices
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export interface NestDevice {
  id: string;
  type: 'thermostat' | 'camera' | 'doorbell' | 'smoke_detector' | 'lock' | 'display';
  name: string;
  where: string;
  online: boolean;
  lastConnection: Date;
  batteryLevel?: number;
  softwareVersion: string;
  modelName: string;
  traits: string[];
}

export interface NestThermostat extends NestDevice {
  type: 'thermostat';
  traits: ['sdm.devices.traits.ThermostatEco', 'sdm.devices.traits.ThermostatHvac', 'sdm.devices.traits.ThermostatMode', 'sdm.devices.traits.ThermostatTemperatureSetpoint', 'sdm.devices.traits.Temperature', 'sdm.devices.traits.Humidity'];
  thermostatInfo: {
    availableModes: ('HEAT' | 'COOL' | 'HEATCOOL' | 'OFF')[];
    currentMode: 'HEAT' | 'COOL' | 'HEATCOOL' | 'OFF';
    targetTemperature: {
      heatCelsius?: number;
      coolCelsius?: number;
    };
    currentTemperature: number; // Celsius
    currentHumidity: number; // Percentage
    hvacStatus: 'HEATING' | 'COOLING' | 'OFF';
    ecoMode: {
      available: boolean;
      active: boolean;
      heatCelsius?: number;
      coolCelsius?: number;
    };
    schedule: {
      enabled: boolean;
      entries: Array<{
        time: string;
        temperature: number;
        days: string[];
      }>;
    };
  };
}

export interface NestCamera extends NestDevice {
  type: 'camera';
  traits: ['sdm.devices.traits.CameraLiveStream', 'sdm.devices.traits.CameraEventImage', 'sdm.devices.traits.CameraMotion', 'sdm.devices.traits.CameraPerson'];
  cameraInfo: {
    liveStreamUrl?: string;
    maxResolution: {
      width: number;
      height: number;
    };
    videoCodecs: string[];
    audioCodecs: string[];
    nightVision: boolean;
    motionDetection: {
      enabled: boolean;
      sensitivity: 'low' | 'medium' | 'high';
      zones: Array<{
        name: string;
        coordinates: number[][];
      }>;
    };
    personDetection: {
      enabled: boolean;
      familiarFaces: boolean;
      packageDetection: boolean;
    };
    recording: {
      enabled: boolean;
      duration: number; // days
      events: ('motion' | 'person' | 'sound' | 'package')[];
    };
  };
}

export interface NestDoorbell extends NestDevice {
  type: 'doorbell';
  traits: ['sdm.devices.traits.DoorbellChime', 'sdm.devices.traits.CameraLiveStream', 'sdm.devices.traits.CameraEventImage'];
  doorbellInfo: {
    liveStreamUrl?: string;
    chimeEnabled: boolean;
    visitorAnnouncements: boolean;
    quickResponses: string[];
    motionDetection: {
      enabled: boolean;
      sensitivity: 'low' | 'medium' | 'high';
    };
    packageDetection: boolean;
    recording: {
      enabled: boolean;
      duration: number; // days
    };
  };
}

export interface NestSmokeDetector extends NestDevice {
  type: 'smoke_detector';
  traits: ['sdm.devices.traits.SmokeDetection', 'sdm.devices.traits.CarbonMonoxideDetection'];
  smokeDetectorInfo: {
    smokeStatus: 'OK' | 'WARNING' | 'EMERGENCY';
    coStatus: 'OK' | 'WARNING' | 'EMERGENCY';
    batteryLevel: number;
    lastTested: Date;
    pathlight: boolean;
    nightlightBrightness: number;
    silenceAlarm: boolean;
  };
}

export interface NestStructure {
  id: string;
  name: string;
  country: string;
  postalCode: string;
  timeZone: string;
  devices: string[];
  away: 'HOME' | 'AWAY';
  ecoMode: boolean;
  securityState: 'OK' | 'DETER' | 'ALERT';
}

export interface NestEvent {
  eventId: string;
  deviceId: string;
  deviceName: string;
  eventType: 'motion' | 'person' | 'sound' | 'doorbell' | 'package' | 'smoke' | 'co';
  timestamp: Date;
  imageUrl?: string;
  videoUrl?: string;
  duration?: number;
  metadata: {
    personName?: string;
    packageDelivered?: boolean;
    motionZone?: string;
    severity?: 'low' | 'medium' | 'high';
  };
}

export interface NestOAuthConfig {
  clientId: string;
  clientSecret: string;
  projectId: string;
  redirectUri: string;
  scopes: string[];
}

class NestService {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private projectId: string | null = null;
  private devices: Map<string, NestDevice> = new Map();
  private structures: Map<string, NestStructure> = new Map();
  private events: NestEvent[] = [];
  private pubsubSubscription: any = null;
  private isInitialized: boolean = false;

  private readonly GOOGLE_OAUTH_URL = 'https://oauth2.googleapis.com/token';
  private readonly NEST_API_URL = 'https://smartdevicemanagement.googleapis.com/v1';

  constructor() {
    this.loadCachedData();
  }

  /**
   * Initialize OAuth authentication flow
   */
  public async initializeOAuth(config: NestOAuthConfig): Promise<string> {
    try {
      this.projectId = config.projectId;
      
      // Generate authorization URL
      const authUrl = new URL('https://nestservices.google.com/partnerconnections/' + config.projectId + '/auth');
      authUrl.searchParams.append('redirect_uri', config.redirectUri);
      authUrl.searchParams.append('access_type', 'offline');
      authUrl.searchParams.append('prompt', 'consent');
      authUrl.searchParams.append('client_id', config.clientId);
      authUrl.searchParams.append('response_type', 'code');
      authUrl.searchParams.append('scope', config.scopes.join(' '));

      await this.saveCachedData();
      return authUrl.toString();
    } catch (error) {
      console.error('Failed to initialize OAuth:', error);
      throw error;
    }
  }

  /**
   * Complete OAuth flow with authorization code
   */
  public async completeOAuth(
    authCode: string,
    config: NestOAuthConfig
  ): Promise<boolean> {
    try {
      const response = await fetch(this.GOOGLE_OAUTH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          code: authCode,
          grant_type: 'authorization_code',
          redirect_uri: config.redirectUri,
        }),
      });

      if (!response.ok) {
        throw new Error('OAuth token exchange failed');
      }

      const tokenData = await response.json();
      
      if (tokenData.error) {
        throw new Error(tokenData.error_description || tokenData.error);
      }

      this.accessToken = tokenData.access_token;
      this.refreshToken = tokenData.refresh_token;
      this.isInitialized = true;

      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to complete OAuth:', error);
      throw error;
    }
  }

  /**
   * Refresh access token
   */
  public async refreshAccessToken(config: NestOAuthConfig): Promise<boolean> {
    try {
      if (!this.refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await fetch(this.GOOGLE_OAUTH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          refresh_token: this.refreshToken,
          grant_type: 'refresh_token',
        }),
      });

      if (!response.ok) {
        throw new Error('Token refresh failed');
      }

      const tokenData = await response.json();
      
      if (tokenData.error) {
        throw new Error(tokenData.error_description || tokenData.error);
      }

      this.accessToken = tokenData.access_token;
      if (tokenData.refresh_token) {
        this.refreshToken = tokenData.refresh_token;
      }

      await this.saveCachedData();
      return true;
    } catch (error) {
      console.error('Failed to refresh token:', error);
      return false;
    }
  }

  /**
   * Get all devices and structures
   */
  public async getDevices(): Promise<NestDevice[]> {
    try {
      if (!this.isInitialized || !this.accessToken || !this.projectId) {
        throw new Error('Nest service not initialized');
      }

      const response = await fetch(`${this.NEST_API_URL}/enterprises/${this.projectId}/devices`, {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication expired');
        }
        throw new Error('Failed to get devices');
      }

      const data = await response.json();
      const devices: NestDevice[] = [];

      if (data.devices) {
        data.devices.forEach((deviceData: any) => {
          const device = this.parseDeviceData(deviceData);
          devices.push(device);
          this.devices.set(device.id, device);
        });
      }

      await this.saveCachedData();
      return devices;
    } catch (error) {
      console.error('Failed to get devices:', error);
      return Array.from(this.devices.values());
    }
  }

  /**
   * Get structures (homes)
   */
  public async getStructures(): Promise<NestStructure[]> {
    try {
      if (!this.isInitialized || !this.accessToken || !this.projectId) {
        throw new Error('Nest service not initialized');
      }

      const response = await fetch(`${this.NEST_API_URL}/enterprises/${this.projectId}/structures`, {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get structures');
      }

      const data = await response.json();
      const structures: NestStructure[] = [];

      if (data.structures) {
        data.structures.forEach((structureData: any) => {
          const structure = this.parseStructureData(structureData);
          structures.push(structure);
          this.structures.set(structure.id, structure);
        });
      }

      await this.saveCachedData();
      return structures;
    } catch (error) {
      console.error('Failed to get structures:', error);
      return Array.from(this.structures.values());
    }
  }

  /**
   * Control thermostat
   */
  public async setThermostatTemperature(
    deviceId: string,
    heatCelsius?: number,
    coolCelsius?: number
  ): Promise<boolean> {
    try {
      if (!this.accessToken) {
        throw new Error('Not authenticated');
      }

      const command: any = {};
      if (heatCelsius !== undefined) {
        command.thermostatTemperatureSetpoint = { heatCelsius };
      }
      if (coolCelsius !== undefined) {
        command.thermostatTemperatureSetpoint = { 
          ...command.thermostatTemperatureSetpoint,
          coolCelsius 
        };
      }

      const response = await fetch(`${this.NEST_API_URL}/${deviceId}:executeCommand`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          command: 'sdm.devices.commands.ThermostatTemperatureSetpoint.SetRange',
          params: command.thermostatTemperatureSetpoint,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to set thermostat temperature');
      }

      // Update cached device
      const device = this.devices.get(deviceId) as NestThermostat;
      if (device) {
        if (heatCelsius !== undefined) {
          device.thermostatInfo.targetTemperature.heatCelsius = heatCelsius;
        }
        if (coolCelsius !== undefined) {
          device.thermostatInfo.targetTemperature.coolCelsius = coolCelsius;
        }
        this.devices.set(deviceId, device);
        await this.saveCachedData();
      }

      return true;
    } catch (error) {
      console.error('Failed to set thermostat temperature:', error);
      return false;
    }
  }

  public async setThermostatMode(deviceId: string, mode: 'HEAT' | 'COOL' | 'HEATCOOL' | 'OFF'): Promise<boolean> {
    try {
      if (!this.accessToken) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(`${this.NEST_API_URL}/${deviceId}:executeCommand`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          command: 'sdm.devices.commands.ThermostatMode.SetMode',
          params: { mode },
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to set thermostat mode');
      }

      // Update cached device
      const device = this.devices.get(deviceId) as NestThermostat;
      if (device) {
        device.thermostatInfo.currentMode = mode;
        this.devices.set(deviceId, device);
        await this.saveCachedData();
      }

      return true;
    } catch (error) {
      console.error('Failed to set thermostat mode:', error);
      return false;
    }
  }

  /**
   * Camera controls
   */
  public async generateLiveStream(deviceId: string): Promise<string | null> {
    try {
      if (!this.accessToken) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(`${this.NEST_API_URL}/${deviceId}:executeCommand`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          command: 'sdm.devices.commands.CameraLiveStream.GenerateRtspStream',
          params: {},
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate live stream');
      }

      const data = await response.json();
      return data.results?.streamUrls?.rtspUrl || null;
    } catch (error) {
      console.error('Failed to generate live stream:', error);
      return null;
    }
  }

  /**
   * Doorbell controls
   */
  public async ringDoorbell(deviceId: string): Promise<boolean> {
    try {
      if (!this.accessToken) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(`${this.NEST_API_URL}/${deviceId}:executeCommand`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          command: 'sdm.devices.commands.DoorbellChime.Chime',
          params: {},
        }),
      });

      return response.ok;
    } catch (error) {
      console.error('Failed to ring doorbell:', error);
      return false;
    }
  }

  /**
   * Get device events
   */
  public async getEvents(deviceId?: string, eventTypes?: string[]): Promise<NestEvent[]> {
    try {
      if (!this.accessToken || !this.projectId) {
        throw new Error('Not authenticated');
      }

      let url = `${this.NEST_API_URL}/enterprises/${this.projectId}/devices/events`;
      const params = new URLSearchParams();
      
      if (eventTypes) {
        params.append('filter', eventTypes.join(','));
      }
      
      if (params.toString()) {
        url += '?' + params.toString();
      }

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get events');
      }

      const data = await response.json();
      const events: NestEvent[] = [];

      if (data.events) {
        data.events.forEach((eventData: any) => {
          const event = this.parseEventData(eventData);
          if (!deviceId || event.deviceId === deviceId) {
            events.push(event);
          }
        });
      }

      this.events = events;
      await this.saveCachedData();
      return events;
    } catch (error) {
      console.error('Failed to get events:', error);
      return this.events;
    }
  }

  /**
   * Set home/away mode
   */
  public async setStructureMode(structureId: string, mode: 'HOME' | 'AWAY'): Promise<boolean> {
    try {
      if (!this.accessToken) {
        throw new Error('Not authenticated');
      }

      const response = await fetch(`${this.NEST_API_URL}/${structureId}:executeCommand`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          command: 'sdm.devices.commands.Structure.SetMode',
          params: { mode },
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to set structure mode');
      }

      // Update cached structure
      const structure = this.structures.get(structureId);
      if (structure) {
        structure.away = mode;
        this.structures.set(structureId, structure);
        await this.saveCachedData();
      }

      return true;
    } catch (error) {
      console.error('Failed to set structure mode:', error);
      return false;
    }
  }

  // Helper methods for parsing API responses
  private parseDeviceData(deviceData: any): NestDevice {
    const deviceId = deviceData.name;
    const traits = deviceData.traits || {};
    const parentRelations = deviceData.parentRelations || [];

    const baseDevice: NestDevice = {
      id: deviceId,
      type: this.getDeviceType(deviceData.type),
      name: deviceData.displayName || 'Nest Device',
      where: parentRelations[0]?.displayName || 'Unknown',
      online: traits['sdm.devices.traits.Connectivity']?.status === 'ONLINE',
      lastConnection: new Date(),
      softwareVersion: traits['sdm.devices.traits.Info']?.softwareVersion || 'Unknown',
      modelName: traits['sdm.devices.traits.Info']?.deviceModel || 'Unknown',
      traits: Object.keys(traits),
    };

    // Add device-specific information based on type
    switch (baseDevice.type) {
      case 'thermostat':
        return this.parseThermostatData(baseDevice, traits) as NestThermostat;
      case 'camera':
        return this.parseCameraData(baseDevice, traits) as NestCamera;
      case 'doorbell':
        return this.parseDoorbellData(baseDevice, traits) as NestDoorbell;
      case 'smoke_detector':
        return this.parseSmokeDetectorData(baseDevice, traits) as NestSmokeDetector;
      default:
        return baseDevice;
    }
  }

  private getDeviceType(deviceType: string): NestDevice['type'] {
    if (deviceType.includes('THERMOSTAT')) return 'thermostat';
    if (deviceType.includes('CAMERA')) return 'camera';
    if (deviceType.includes('DOORBELL')) return 'doorbell';
    if (deviceType.includes('SMOKE')) return 'smoke_detector';
    if (deviceType.includes('LOCK')) return 'lock';
    if (deviceType.includes('DISPLAY')) return 'display';
    return 'camera'; // Default fallback
  }

  private parseThermostatData(baseDevice: NestDevice, traits: any): NestThermostat {
    const tempTrait = traits['sdm.devices.traits.Temperature'] || {};
    const humidityTrait = traits['sdm.devices.traits.Humidity'] || {};
    const modeTrait = traits['sdm.devices.traits.ThermostatMode'] || {};
    const setpointTrait = traits['sdm.devices.traits.ThermostatTemperatureSetpoint'] || {};
    const hvacTrait = traits['sdm.devices.traits.ThermostatHvac'] || {};
    const ecoTrait = traits['sdm.devices.traits.ThermostatEco'] || {};

    return {
      ...baseDevice,
      type: 'thermostat',
      traits: ['sdm.devices.traits.ThermostatEco', 'sdm.devices.traits.ThermostatHvac', 'sdm.devices.traits.ThermostatMode', 'sdm.devices.traits.ThermostatTemperatureSetpoint', 'sdm.devices.traits.Temperature', 'sdm.devices.traits.Humidity'],
      thermostatInfo: {
        availableModes: modeTrait.availableModes || ['HEAT', 'COOL', 'HEATCOOL', 'OFF'],
        currentMode: modeTrait.mode || 'OFF',
        targetTemperature: {
          heatCelsius: setpointTrait.heatCelsius,
          coolCelsius: setpointTrait.coolCelsius,
        },
        currentTemperature: tempTrait.ambientTemperatureCelsius || 20,
        currentHumidity: humidityTrait.ambientHumidityPercent || 50,
        hvacStatus: hvacTrait.status || 'OFF',
        ecoMode: {
          available: !!ecoTrait,
          active: ecoTrait.mode === 'MANUAL_ECO',
          heatCelsius: ecoTrait.heatCelsius,
          coolCelsius: ecoTrait.coolCelsius,
        },
        schedule: {
          enabled: false,
          entries: [],
        },
      },
    };
  }

  private parseCameraData(baseDevice: NestDevice, traits: any): NestCamera {
    const liveStreamTrait = traits['sdm.devices.traits.CameraLiveStream'] || {};
    const motionTrait = traits['sdm.devices.traits.CameraMotion'] || {};
    const personTrait = traits['sdm.devices.traits.CameraPerson'] || {};

    return {
      ...baseDevice,
      type: 'camera',
      traits: ['sdm.devices.traits.CameraLiveStream', 'sdm.devices.traits.CameraEventImage', 'sdm.devices.traits.CameraMotion', 'sdm.devices.traits.CameraPerson'],
      cameraInfo: {
        maxResolution: liveStreamTrait.maxVideoResolution || { width: 1920, height: 1080 },
        videoCodecs: liveStreamTrait.videoCodecs || ['H264'],
        audioCodecs: liveStreamTrait.audioCodecs || ['AAC'],
        nightVision: true,
        motionDetection: {
          enabled: true,
          sensitivity: 'medium',
          zones: [],
        },
        personDetection: {
          enabled: !!personTrait,
          familiarFaces: false,
          packageDetection: false,
        },
        recording: {
          enabled: true,
          duration: 30,
          events: ['motion', 'person'],
        },
      },
    };
  }

  private parseDoorbellData(baseDevice: NestDevice, traits: any): NestDoorbell {
    const chimeTrail = traits['sdm.devices.traits.DoorbellChime'] || {};

    return {
      ...baseDevice,
      type: 'doorbell',
      traits: ['sdm.devices.traits.DoorbellChime', 'sdm.devices.traits.CameraLiveStream', 'sdm.devices.traits.CameraEventImage'],
      doorbellInfo: {
        chimeEnabled: true,
        visitorAnnouncements: true,
        quickResponses: ['Be right there!', 'Please leave the package.', 'Not interested.'],
        motionDetection: {
          enabled: true,
          sensitivity: 'medium',
        },
        packageDetection: true,
        recording: {
          enabled: true,
          duration: 30,
        },
      },
    };
  }

  private parseSmokeDetectorData(baseDevice: NestDevice, traits: any): NestSmokeDetector {
    const smokeTrait = traits['sdm.devices.traits.SmokeDetection'] || {};
    const coTrait = traits['sdm.devices.traits.CarbonMonoxideDetection'] || {};

    return {
      ...baseDevice,
      type: 'smoke_detector',
      traits: ['sdm.devices.traits.SmokeDetection', 'sdm.devices.traits.CarbonMonoxideDetection'],
      smokeDetectorInfo: {
        smokeStatus: smokeTrait.smokeState || 'OK',
        coStatus: coTrait.carbonMonoxideState || 'OK',
        batteryLevel: 90,
        lastTested: new Date(),
        pathlight: true,
        nightlightBrightness: 50,
        silenceAlarm: false,
      },
    };
  }

  private parseStructureData(structureData: any): NestStructure {
    const traits = structureData.traits || {};

    return {
      id: structureData.name,
      name: structureData.displayName || 'Home',
      country: 'US',
      postalCode: '00000',
      timeZone: 'America/New_York',
      devices: structureData.devices || [],
      away: 'HOME',
      ecoMode: false,
      securityState: 'OK',
    };
  }

  private parseEventData(eventData: any): NestEvent {
    return {
      eventId: eventData.eventId,
      deviceId: eventData.resourceUpdate?.name || '',
      deviceName: eventData.resourceUpdate?.traits?.['sdm.devices.traits.Info']?.customName || 'Nest Device',
      eventType: this.getEventType(eventData.eventType),
      timestamp: new Date(eventData.timestamp),
      imageUrl: eventData.resourceUpdate?.traits?.['sdm.devices.traits.CameraEventImage']?.imageUrl,
      metadata: {},
    };
  }

  private getEventType(eventType: string): NestEvent['eventType'] {
    if (eventType.includes('Motion')) return 'motion';
    if (eventType.includes('Person')) return 'person';
    if (eventType.includes('Sound')) return 'sound';
    if (eventType.includes('Doorbell')) return 'doorbell';
    if (eventType.includes('Package')) return 'package';
    if (eventType.includes('Smoke')) return 'smoke';
    if (eventType.includes('CarbonMonoxide')) return 'co';
    return 'motion';
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        accessToken: this.accessToken,
        refreshToken: this.refreshToken,
        projectId: this.projectId,
        isInitialized: this.isInitialized,
        devices: Array.from(this.devices.values()),
        structures: Array.from(this.structures.values()),
        events: this.events,
      };
      await AsyncStorage.setItem('nest_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save Nest data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('nest_data');
      if (cached) {
        const data = JSON.parse(cached);
        
        this.accessToken = data.accessToken;
        this.refreshToken = data.refreshToken;
        this.projectId = data.projectId;
        this.isInitialized = data.isInitialized || false;
        
        data.devices?.forEach((device: NestDevice) => {
          this.devices.set(device.id, device);
        });
        
        data.structures?.forEach((structure: NestStructure) => {
          this.structures.set(structure.id, structure);
        });
        
        this.events = data.events || [];
      }
    } catch (error) {
      console.error('Failed to load Nest data:', error);
    }
  }

  // Getters
  public isAuthenticated(): boolean {
    return this.isInitialized && !!this.accessToken;
  }

  public getCachedDevices(): NestDevice[] {
    return Array.from(this.devices.values());
  }

  public getCachedStructures(): NestStructure[] {
    return Array.from(this.structures.values());
  }

  public getCachedEvents(): NestEvent[] {
    return this.events;
  }

  public getDevice(deviceId: string): NestDevice | undefined {
    return this.devices.get(deviceId);
  }

  /**
   * Cleanup
   */
  public destroy(): void {
    this.devices.clear();
    this.structures.clear();
    this.events = [];
    this.accessToken = null;
    this.refreshToken = null;
    this.projectId = null;
    this.isInitialized = false;
  }
}

// Export singleton instance
export const nestService = new NestService();
export default nestService;