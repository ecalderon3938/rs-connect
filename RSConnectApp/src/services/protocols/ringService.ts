/**
 * Ring Security Integration Service
 * Doorbell cameras, security cameras, and alarm system control
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { EventEmitter } from 'events';

export interface RingDevice {
  id: string;
  deviceType: 'doorbell' | 'camera' | 'chime' | 'alarm' | 'sensor' | 'light' | 'lock';
  name: string;
  description?: string;
  batteryLevel?: number;
  online: boolean;
  lastUpdate: Date;
  firmware: string;
  kind: string;
  zid: string;
  locationId: string;
  address: string;
  settings: RingDeviceSettings;
}

export interface RingDoorbell extends RingDevice {
  deviceType: 'doorbell';
  doorbellSettings: {
    motionDetection: {
      enabled: boolean;
      sensitivity: 'low' | 'medium' | 'high';
      zones: RingMotionZone[];
    };
    videoSettings: {
      resolution: '480p' | '720p' | '1080p';
      nightVision: boolean;
      hdr: boolean;
      colorNightVision: boolean;
    };
    audioSettings: {
      microphoneEnabled: boolean;
      speakerVolume: number;
      voicePrompts: boolean;
    };
    chimeSettings: {
      internalChime: boolean;
      duration: number;
      volume: number;
    };
    recordingSettings: {
      recordMotion: boolean;
      recordRing: boolean;
      snapshotCaptureMode: 'on' | 'auto' | 'disabled';
    };
    powerSource: 'battery' | 'hardwired' | 'solar';
    ringAlerts: boolean;
    motionAlerts: boolean;
    linkedChimes: string[];
  };
}

export interface RingCamera extends RingDevice {
  deviceType: 'camera';
  cameraSettings: {
    motionDetection: {
      enabled: boolean;
      sensitivity: 'low' | 'medium' | 'high';
      zones: RingMotionZone[];
      scheduledRecording: boolean;
    };
    videoSettings: {
      resolution: '480p' | '720p' | '1080p';
      nightVision: boolean;
      hdr: boolean;
      colorNightVision: boolean;
      liveView: boolean;
    };
    audioSettings: {
      microphoneEnabled: boolean;
      speakerVolume: number;
      twoWayTalk: boolean;
    };
    recordingSettings: {
      recordMotion: boolean;
      snapshotInterval: number;
      videoLength: number;
    };
    powerSettings: {
      powerSource: 'battery' | 'hardwired' | 'solar';
      batteryLife: 'optimized' | 'advanced' | 'max';
    };
    sirenSettings: {
      enabled: boolean;
      duration: number;
      volume: number;
    };
  };
}

export interface RingChime extends RingDevice {
  deviceType: 'chime';
  chimeSettings: {
    volume: number;
    tone: string;
    doNotDisturb: {
      enabled: boolean;
      startTime: string;
      endTime: string;
    };
    linkedDevices: string[];
    wifi: {
      signalStrength: number;
      network: string;
    };
    nightlight: {
      enabled: boolean;
      brightness: number;
    };
  };
}

export interface RingAlarmDevice extends RingDevice {
  deviceType: 'alarm' | 'sensor';
  alarmSettings: {
    armingMode: 'disarmed' | 'home' | 'away';
    entryDelay: number;
    exitDelay: number;
    sirenDuration: number;
    alarmVolume: number;
    policeDispatch: boolean;
    fireDispatch: boolean;
    medicalDispatch: boolean;
  };
  sensorInfo?: {
    sensorType: 'contact' | 'motion' | 'glass' | 'smoke' | 'co' | 'flood' | 'freeze';
    zone: string;
    bypassed: boolean;
    faulted: boolean;
    tampered: boolean;
    lastTriggered?: Date;
  };
}

export interface RingLight extends RingDevice {
  deviceType: 'light';
  lightSettings: {
    brightness: number;
    motionSettings: {
      enabled: boolean;
      sensitivity: 'low' | 'medium' | 'high';
      duration: number;
    };
    scheduleSettings: {
      enabled: boolean;
      onTime: string;
      offTime: string;
      daysActive: string[];
    };
    groupId?: string;
  };
}

export interface RingMotionZone {
  id: string;
  name: string;
  enabled: boolean;
  coordinates: Array<{x: number; y: number}>;
}

export interface RingDeviceSettings {
  motionSnooze?: {
    enabled: boolean;
    duration: number;
  };
  peopleOnlyMode?: boolean;
  loiteringProtection?: boolean;
  ledStatus?: boolean;
  onMotionStart?: () => void;
  onMotionEnd?: () => void;
  onDoorbell?: () => void;
}

export interface RingLocation {
  id: string;
  name: string;
  address: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
  coordinates: {
    latitude: number;
    longitude: number;
  };
  timeZone: string;
  devices: string[];
  users: RingUser[];
  securityPanel?: {
    mode: 'disarmed' | 'home' | 'away';
    status: 'ok' | 'alarm' | 'entry_delay' | 'exit_delay';
    lastArmed?: Date;
    lastDisarmed?: Date;
  };
}

export interface RingUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'owner' | 'user' | 'guest';
  invitationStatus: 'accepted' | 'pending' | 'expired';
}

export interface RingEvent {
  eventId: string;
  deviceId: string;
  eventType: 'motion' | 'ring' | 'alarm' | 'low_battery' | 'offline' | 'online';
  timestamp: Date;
  duration?: number;
  recordingUrl?: string;
  snapshotUrl?: string;
  metadata: {
    motionZone?: string;
    personDetected?: boolean;
    packageDetected?: boolean;
    answered?: boolean;
    missedCall?: boolean;
  };
}

export interface RingRecording {
  id: string;
  deviceId: string;
  createdAt: Date;
  duration: number;
  url: string;
  thumbnailUrl: string;
  eventType: 'motion' | 'ring' | 'alarm';
  favorite: boolean;
  shared: boolean;
}

export interface RingSnapshot {
  id: string;
  deviceId: string;
  timestamp: Date;
  url: string;
  eventType?: string;
}

export interface RingAuthCredentials {
  email: string;
  password: string;
  twoFactorAuth?: string;
}

export interface RingSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  userId: string;
  sessionId: string;
}

class RingService extends EventEmitter {
  private session: RingSession | null = null;
  private devices: Map<string, RingDevice> = new Map();
  private locations: Map<string, RingLocation> = new Map();
  private events: RingEvent[] = [];
  private recordings: Map<string, RingRecording> = new Map();
  private isInitialized: boolean = false;
  private polling: boolean = false;
  private pollInterval: NodeJS.Timeout | null = null;

  private readonly API_BASE_URL = 'https://api.ring.com/clients_api';
  private readonly OAUTH_URL = 'https://oauth.ring.com/oauth/token';

  constructor() {
    super();
    this.loadCachedData();
  }

  /**
   * Authenticate with Ring account
   */
  public async authenticate(credentials: RingAuthCredentials): Promise<boolean> {
    try {
      const authData = {
        grant_type: 'password',
        username: credentials.email,
        password: credentials.password,
        client_id: 'ring_official_android',
        scope: 'client',
      };

      if (credentials.twoFactorAuth) {
        authData['otp'] = credentials.twoFactorAuth;
      }

      const response = await fetch(this.OAUTH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'ring-client-api',
        },
        body: new URLSearchParams(authData),
      });

      if (!response.ok) {
        if (response.status === 412) {
          throw new Error('Two-factor authentication required');
        }
        throw new Error('Authentication failed');
      }

      const tokenData = await response.json();

      if (tokenData.access_token) {
        this.session = {
          accessToken: tokenData.access_token,
          refreshToken: tokenData.refresh_token,
          expiresAt: new Date(Date.now() + tokenData.expires_in * 1000),
          userId: tokenData.user_id,
          sessionId: Date.now().toString(),
        };

        this.isInitialized = true;
        await this.saveCachedData();
        return true;
      }

      throw new Error('Invalid authentication response');
    } catch (error) {
      console.error('Ring authentication failed:', error);
      throw error;
    }
  }

  /**
   * Refresh access token
   */
  public async refreshSession(): Promise<boolean> {
    try {
      if (!this.session?.refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await fetch(this.OAUTH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'ring-client-api',
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: this.session.refreshToken,
        }),
      });

      if (!response.ok) {
        throw new Error('Token refresh failed');
      }

      const tokenData = await response.json();

      if (tokenData.access_token) {
        this.session.accessToken = tokenData.access_token;
        if (tokenData.refresh_token) {
          this.session.refreshToken = tokenData.refresh_token;
        }
        this.session.expiresAt = new Date(Date.now() + tokenData.expires_in * 1000);

        await this.saveCachedData();
        return true;
      }

      return false;
    } catch (error) {
      console.error('Failed to refresh session:', error);
      return false;
    }
  }

  /**
   * Get all locations and devices
   */
  public async getLocations(): Promise<RingLocation[]> {
    try {
      if (!this.session) {
        throw new Error('Not authenticated');
      }

      const response = await this.makeAuthenticatedRequest('/ring_devices');
      
      if (!response.ok) {
        throw new Error('Failed to get locations');
      }

      const data = await response.json();
      const locations: RingLocation[] = [];

      // Ring API returns devices grouped by location
      if (data.authorized_doorbots || data.chimes || data.stickup_cams || data.base_stations) {
        // Process doorbells
        if (data.authorized_doorbots) {
          data.authorized_doorbots.forEach((device: any) => {
            this.processDevice(device, 'doorbell');
          });
        }

        // Process cameras
        if (data.stickup_cams) {
          data.stickup_cams.forEach((device: any) => {
            this.processDevice(device, 'camera');
          });
        }

        // Process chimes
        if (data.chimes) {
          data.chimes.forEach((device: any) => {
            this.processDevice(device, 'chime');
          });
        }

        // Process alarm devices
        if (data.base_stations) {
          data.base_stations.forEach((device: any) => {
            this.processDevice(device, 'alarm');
          });
        }
      }

      await this.saveCachedData();
      return Array.from(this.locations.values());
    } catch (error) {
      console.error('Failed to get locations:', error);
      return Array.from(this.locations.values());
    }
  }

  /**
   * Get device history/events
   */
  public async getDeviceEvents(deviceId?: string, limit: number = 50): Promise<RingEvent[]> {
    try {
      if (!this.session) {
        throw new Error('Not authenticated');
      }

      const url = deviceId 
        ? `/devices/${deviceId}/history`
        : `/devices/history`;

      const response = await this.makeAuthenticatedRequest(`${url}?limit=${limit}`);
      
      if (!response.ok) {
        throw new Error('Failed to get device events');
      }

      const eventsData = await response.json();
      const events: RingEvent[] = [];

      eventsData.forEach((eventData: any) => {
        const event = this.parseEventData(eventData);
        events.push(event);
      });

      this.events = events;
      await this.saveCachedData();
      return events;
    } catch (error) {
      console.error('Failed to get device events:', error);
      return this.events;
    }
  }

  /**
   * Get device recordings
   */
  public async getRecordings(deviceId?: string, dateFrom?: Date, dateTo?: Date): Promise<RingRecording[]> {
    try {
      if (!this.session) {
        throw new Error('Not authenticated');
      }

      let url = '/devices/history';
      const params = new URLSearchParams();
      
      if (deviceId) {
        params.append('device_id', deviceId);
      }
      if (dateFrom) {
        params.append('date_from', dateFrom.toISOString());
      }
      if (dateTo) {
        params.append('date_to', dateTo.toISOString());
      }

      if (params.toString()) {
        url += '?' + params.toString();
      }

      const response = await this.makeAuthenticatedRequest(url);
      
      if (!response.ok) {
        throw new Error('Failed to get recordings');
      }

      const recordingsData = await response.json();
      const recordings: RingRecording[] = [];

      recordingsData.forEach((recordingData: any) => {
        if (recordingData.recording) {
          const recording = this.parseRecordingData(recordingData);
          recordings.push(recording);
          this.recordings.set(recording.id, recording);
        }
      });

      await this.saveCachedData();
      return recordings;
    } catch (error) {
      console.error('Failed to get recordings:', error);
      return Array.from(this.recordings.values());
    }
  }

  /**
   * Control device functions
   */
  public async setLightState(deviceId: string, on: boolean): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/devices/${deviceId}/floodlight_light_${on ? 'on' : 'off'}`, {
        method: 'PUT',
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to set light state:', error);
      return false;
    }
  }

  public async setSirenState(deviceId: string, duration: number = 30): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/devices/${deviceId}/siren_on`, {
        method: 'PUT',
        body: JSON.stringify({ duration }),
        headers: { 'Content-Type': 'application/json' },
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to set siren state:', error);
      return false;
    }
  }

  public async setAlarmMode(locationId: string, mode: 'disarmed' | 'home' | 'away'): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/locations/${locationId}/mode`, {
        method: 'POST',
        body: JSON.stringify({ mode }),
        headers: { 'Content-Type': 'application/json' },
      });

      if (response.ok) {
        const location = this.locations.get(locationId);
        if (location && location.securityPanel) {
          location.securityPanel.mode = mode;
          this.locations.set(locationId, location);
          await this.saveCachedData();
        }
      }

      return response.ok;
    } catch (error) {
      console.error('Failed to set alarm mode:', error);
      return false;
    }
  }

  public async takeSnapshot(deviceId: string): Promise<string | null> {
    try {
      const response = await this.makeAuthenticatedRequest(`/devices/${deviceId}/snapshot`, {
        method: 'POST',
      });

      if (response.ok) {
        const data = await response.json();
        return data.url || null;
      }

      return null;
    } catch (error) {
      console.error('Failed to take snapshot:', error);
      return null;
    }
  }

  public async getLiveStream(deviceId: string): Promise<string | null> {
    try {
      const response = await this.makeAuthenticatedRequest(`/devices/${deviceId}/live_view`, {
        method: 'POST',
      });

      if (response.ok) {
        const data = await response.json();
        return data.url || null;
      }

      return null;
    } catch (error) {
      console.error('Failed to get live stream:', error);
      return null;
    }
  }

  /**
   * Update device settings
   */
  public async updateDeviceSettings(deviceId: string, settings: Partial<RingDeviceSettings>): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/devices/${deviceId}`, {
        method: 'PATCH',
        body: JSON.stringify(settings),
        headers: { 'Content-Type': 'application/json' },
      });

      if (response.ok) {
        const device = this.devices.get(deviceId);
        if (device) {
          Object.assign(device.settings, settings);
          this.devices.set(deviceId, device);
          await this.saveCachedData();
        }
      }

      return response.ok;
    } catch (error) {
      console.error('Failed to update device settings:', error);
      return false;
    }
  }

  /**
   * Real-time polling for device updates
   */
  public startPolling(interval: number = 30000): void {
    if (this.polling) {
      this.stopPolling();
    }

    this.polling = true;
    this.pollInterval = setInterval(async () => {
      try {
        await this.getLocations();
        await this.getDeviceEvents();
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
  private async makeAuthenticatedRequest(endpoint: string, options: RequestInit = {}): Promise<Response> {
    if (!this.session) {
      throw new Error('Not authenticated');
    }

    // Check if token needs refresh
    if (new Date() >= this.session.expiresAt) {
      const refreshed = await this.refreshSession();
      if (!refreshed) {
        throw new Error('Session expired and refresh failed');
      }
    }

    return fetch(`${this.API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.session.accessToken}`,
        'User-Agent': 'ring-client-api',
        ...options.headers,
      },
    });
  }

  private processDevice(deviceData: any, type: RingDevice['deviceType']): void {
    const device: RingDevice = {
      id: deviceData.id.toString(),
      deviceType: type,
      name: deviceData.description || deviceData.device_name || 'Ring Device',
      description: deviceData.description,
      batteryLevel: deviceData.battery_life,
      online: deviceData.alerts?.connection === 'online',
      lastUpdate: new Date(),
      firmware: deviceData.firmware_version || 'Unknown',
      kind: deviceData.kind || type,
      zid: deviceData.zid || '',
      locationId: deviceData.location_id || '',
      address: deviceData.address || '',
      settings: {
        motionSnooze: {
          enabled: false,
          duration: 3600,
        },
        peopleOnlyMode: deviceData.settings?.people_only_mode || false,
        loiteringProtection: deviceData.settings?.loitering_protection || false,
        ledStatus: deviceData.settings?.led_status || true,
      },
    };

    // Add device-specific data based on type
    if (type === 'doorbell' && deviceData.settings) {
      (device as RingDoorbell).doorbellSettings = this.parseDoorbellSettings(deviceData.settings);
    } else if (type === 'camera' && deviceData.settings) {
      (device as RingCamera).cameraSettings = this.parseCameraSettings(deviceData.settings);
    } else if (type === 'chime' && deviceData.settings) {
      (device as RingChime).chimeSettings = this.parseChimeSettings(deviceData.settings);
    }

    this.devices.set(device.id, device);

    // Update or create location
    if (device.locationId) {
      let location = this.locations.get(device.locationId);
      if (!location) {
        location = {
          id: device.locationId,
          name: deviceData.location_name || 'Ring Location',
          address: {
            line1: device.address || '',
            city: '',
            state: '',
            zip: '',
            country: 'US',
          },
          coordinates: {
            latitude: deviceData.lat || 0,
            longitude: deviceData.lng || 0,
          },
          timeZone: deviceData.time_zone || 'America/New_York',
          devices: [],
          users: [],
        };
      }

      if (!location.devices.includes(device.id)) {
        location.devices.push(device.id);
      }

      this.locations.set(location.id, location);
    }
  }

  private parseDoorbellSettings(settings: any): RingDoorbell['doorbellSettings'] {
    return {
      motionDetection: {
        enabled: settings.motion_detection_enabled !== false,
        sensitivity: settings.motion_sensitivity || 'medium',
        zones: [],
      },
      videoSettings: {
        resolution: settings.video_settings?.resolution || '1080p',
        nightVision: settings.enable_vod !== false,
        hdr: settings.hdr_enabled || false,
        colorNightVision: settings.color_night_vision || false,
      },
      audioSettings: {
        microphoneEnabled: settings.doorbot_description?.mic_enabled !== false,
        speakerVolume: settings.doorbot_description?.speaker_volume || 8,
        voicePrompts: settings.voice_prompt_enabled !== false,
      },
      chimeSettings: {
        internalChime: settings.chime_settings?.enable !== false,
        duration: settings.chime_settings?.duration || 3,
        volume: settings.chime_settings?.volume || 2,
      },
      recordingSettings: {
        recordMotion: settings.live_view_disabled !== true,
        recordRing: settings.doorbell_volume !== 0,
        snapshotCaptureMode: settings.snapshot_capture_mode || 'on',
      },
      powerSource: settings.ring_cam_setup_flow || 'battery',
      ringAlerts: settings.doorbell_alerts?.enabled !== false,
      motionAlerts: settings.motion_alerts?.enabled !== false,
      linkedChimes: settings.linked_chimes || [],
    };
  }

  private parseCameraSettings(settings: any): RingCamera['cameraSettings'] {
    return {
      motionDetection: {
        enabled: settings.motion_detection_enabled !== false,
        sensitivity: settings.motion_sensitivity || 'medium',
        zones: [],
        scheduledRecording: settings.motion_schedule_enabled || false,
      },
      videoSettings: {
        resolution: settings.video_settings?.resolution || '1080p',
        nightVision: settings.enable_vod !== false,
        hdr: settings.hdr_enabled || false,
        colorNightVision: settings.color_night_vision || false,
        liveView: settings.live_view_disabled !== true,
      },
      audioSettings: {
        microphoneEnabled: settings.mic_enabled !== false,
        speakerVolume: settings.speaker_volume || 8,
        twoWayTalk: settings.enable_audio_recording !== false,
      },
      recordingSettings: {
        recordMotion: settings.motion_recording_enabled !== false,
        snapshotInterval: settings.snapshot_interval || 60,
        videoLength: settings.video_settings?.clip_length || 60,
      },
      powerSettings: {
        powerSource: settings.ring_cam_setup_flow || 'battery',
        batteryLife: settings.battery_life_setting || 'optimized',
      },
      sirenSettings: {
        enabled: settings.siren_settings?.enabled !== false,
        duration: settings.siren_settings?.duration || 30,
        volume: settings.siren_settings?.volume || 1,
      },
    };
  }

  private parseChimeSettings(settings: any): RingChime['chimeSettings'] {
    return {
      volume: settings.volume || 2,
      tone: settings.chime_tones?.[0] || 'ding',
      doNotDisturb: {
        enabled: settings.do_not_disturb?.enabled || false,
        startTime: settings.do_not_disturb?.start_time || '22:00',
        endTime: settings.do_not_disturb?.end_time || '08:00',
      },
      linkedDevices: settings.linked_doorbots || [],
      wifi: {
        signalStrength: settings.wifi_info?.rssi || -50,
        network: settings.wifi_info?.ssid || 'Unknown',
      },
      nightlight: {
        enabled: settings.nightlight_settings?.enabled || false,
        brightness: settings.nightlight_settings?.brightness || 50,
      },
    };
  }

  private parseEventData(eventData: any): RingEvent {
    return {
      eventId: eventData.id.toString(),
      deviceId: eventData.doorbot_id?.toString() || eventData.device_id?.toString() || '',
      eventType: this.getEventType(eventData.kind),
      timestamp: new Date(eventData.created_at),
      duration: eventData.recording?.duration_seconds,
      recordingUrl: eventData.recording?.url,
      snapshotUrl: eventData.snapshot?.url,
      metadata: {
        motionZone: eventData.motion?.zone,
        personDetected: eventData.cv_properties?.person_detected,
        packageDetected: eventData.cv_properties?.package_detected,
        answered: eventData.answered,
        missedCall: !eventData.answered && eventData.kind === 'ding',
      },
    };
  }

  private parseRecordingData(recordingData: any): RingRecording {
    return {
      id: recordingData.id.toString(),
      deviceId: recordingData.doorbot_id?.toString() || recordingData.device_id?.toString() || '',
      createdAt: new Date(recordingData.created_at),
      duration: recordingData.recording.duration_seconds,
      url: recordingData.recording.url,
      thumbnailUrl: recordingData.snapshot?.url || '',
      eventType: this.getEventType(recordingData.kind),
      favorite: recordingData.favorite || false,
      shared: recordingData.shared || false,
    };
  }

  private getEventType(kind: string): RingEvent['eventType'] {
    switch (kind) {
      case 'motion':
        return 'motion';
      case 'ding':
        return 'ring';
      case 'on_demand':
        return 'motion';
      default:
        return 'motion';
    }
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        session: this.session,
        devices: Array.from(this.devices.values()),
        locations: Array.from(this.locations.values()),
        events: this.events,
        recordings: Array.from(this.recordings.values()),
        isInitialized: this.isInitialized,
      };
      await AsyncStorage.setItem('ring_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save Ring data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('ring_data');
      if (cached) {
        const data = JSON.parse(cached);
        
        this.session = data.session;
        this.isInitialized = data.isInitialized || false;
        this.events = data.events || [];
        
        data.devices?.forEach((device: RingDevice) => {
          this.devices.set(device.id, device);
        });
        
        data.locations?.forEach((location: RingLocation) => {
          this.locations.set(location.id, location);
        });
        
        data.recordings?.forEach((recording: RingRecording) => {
          this.recordings.set(recording.id, recording);
        });
      }
    } catch (error) {
      console.error('Failed to load Ring data:', error);
    }
  }

  // Getters
  public isAuthenticated(): boolean {
    return this.isInitialized && !!this.session;
  }

  public getDevices(): RingDevice[] {
    return Array.from(this.devices.values());
  }

  public getDevice(deviceId: string): RingDevice | undefined {
    return this.devices.get(deviceId);
  }

  public getLocations(): RingLocation[] {
    return Array.from(this.locations.values());
  }

  public getCachedEvents(): RingEvent[] {
    return this.events;
  }

  public getCachedRecordings(): RingRecording[] {
    return Array.from(this.recordings.values());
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
    this.locations.clear();
    this.recordings.clear();
    this.events = [];
    this.session = null;
    this.isInitialized = false;
    this.removeAllListeners();
  }
}

// Export singleton instance
export const ringService = new RingService();
export default ringService;