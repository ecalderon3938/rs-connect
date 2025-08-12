/**
 * Philips Hue Integration Service
 * Complete Hue bridge discovery, authentication, and lighting control
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { NetworkInfo } from 'react-native-network-info';

export interface HueBridge {
  id: string;
  internalipaddress: string;
  macaddress: string;
  name: string;
  modelid: string;
  swversion: string;
  apiversion: string;
  factorynew: boolean;
  replacesbridgeid?: string;
  datastoreversion: string;
  starterkit: boolean;
  authenticated: boolean;
  username?: string;
}

export interface HueLight {
  id: string;
  name: string;
  type: string;
  modelid: string;
  manufacturername: string;
  productname: string;
  capabilities: HueLightCapabilities;
  config: HueLightConfig;
  state: HueLightState;
  swversion: string;
  swconfigid: string;
  productid: string;
  uniqueid: string;
}

export interface HueLightCapabilities {
  certified: boolean;
  control: {
    mindimlevel: number;
    maxlumen: number;
    colorgamuttype: string;
    colorgamut?: number[][];
    ct?: {
      min: number;
      max: number;
    };
  };
  streaming: {
    renderer: boolean;
    proxy: boolean;
  };
}

export interface HueLightConfig {
  archetype: string;
  function: string;
  direction: string;
  startup: {
    mode: string;
    configured: boolean;
  };
}

export interface HueLightState {
  on: boolean;
  bri: number; // 1-254
  hue?: number; // 0-65535
  sat?: number; // 0-254
  effect?: string;
  xy?: [number, number];
  ct?: number; // Color temperature in mireds
  alert: string;
  colormode: string;
  mode: string;
  reachable: boolean;
}

export interface HueGroup {
  id: string;
  name: string;
  lights: string[];
  sensors: string[];
  type: string;
  state: {
    all_on: boolean;
    any_on: boolean;
  };
  recycle: boolean;
  class: string;
  action: HueLightState;
}

export interface HueScene {
  id: string;
  name: string;
  type: string;
  group: string;
  lights: string[];
  owner: string;
  recycle: boolean;
  locked: boolean;
  appdata: {
    version: number;
    data: string;
  };
  picture: string;
  lastupdated: string;
  version: number;
}

export interface HueRule {
  id: string;
  name: string;
  owner: string;
  created: string;
  lasttriggered: string;
  timestriggered: number;
  status: string;
  recycle: boolean;
  conditions: Array<{
    address: string;
    operator: string;
    value: string;
  }>;
  actions: Array<{
    address: string;
    method: string;
    body: any;
  }>;
}

export interface HueSensor {
  id: string;
  name: string;
  type: string;
  modelid: string;
  manufacturername: string;
  productname: string;
  swversion: string;
  uniqueid: string;
  capabilities: any;
  config: {
    on: boolean;
    battery?: number;
    reachable: boolean;
    alert?: string;
    ledindication?: boolean;
    usertest?: boolean;
    sensitivity?: number;
    sensitivitymax?: number;
    pending?: string[];
  };
  state: any;
}

class HueService {
  private bridges: Map<string, HueBridge> = new Map();
  private lights: Map<string, HueLight> = new Map();
  private groups: Map<string, HueGroup> = new Map();
  private scenes: Map<string, HueScene> = new Map();
  private sensors: Map<string, HueSensor> = new Map();
  private rules: Map<string, HueRule> = new Map();
  private activeBridge: HueBridge | null = null;
  private polling: boolean = false;
  private pollInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.loadCachedData();
  }

  /**
   * Discover Hue bridges on the network
   */
  public async discoverBridges(): Promise<HueBridge[]> {
    try {
      // Method 1: Use Philips discovery service
      const discoveredBridges = await this.discoverViaNupnp();
      
      // Method 2: Fallback to UPnP discovery
      if (discoveredBridges.length === 0) {
        const upnpBridges = await this.discoverViaUpnp();
        discoveredBridges.push(...upnpBridges);
      }
      
      // Method 3: Network scan as last resort
      if (discoveredBridges.length === 0) {
        const networkBridges = await this.discoverViaNetworkScan();
        discoveredBridges.push(...networkBridges);
      }

      // Update bridges map
      discoveredBridges.forEach(bridge => {
        this.bridges.set(bridge.id, bridge);
      });

      await this.saveCachedData();
      return discoveredBridges;
    } catch (error) {
      console.error('Failed to discover bridges:', error);
      return Array.from(this.bridges.values());
    }
  }

  private async discoverViaNupnp(): Promise<HueBridge[]> {
    try {
      const response = await fetch('https://discovery.meethue.com/', {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Discovery service not available');
      }

      const bridges = await response.json();
      return bridges.map((bridge: any) => ({
        ...bridge,
        authenticated: false,
      }));
    } catch (error) {
      console.warn('N-UPnP discovery failed:', error);
      return [];
    }
  }

  private async discoverViaUpnp(): Promise<HueBridge[]> {
    try {
      // This would use a native UPnP discovery module
      // For now, return empty array as fallback
      return [];
    } catch (error) {
      console.warn('UPnP discovery failed:', error);
      return [];
    }
  }

  private async discoverViaNetworkScan(): Promise<HueBridge[]> {
    try {
      // Get current network info
      const ipAddress = await NetworkInfo.getIPV4Address();
      if (!ipAddress) {
        throw new Error('Could not get device IP address');
      }

      // Extract network prefix (assumes /24 subnet)
      const networkPrefix = ipAddress.substring(0, ipAddress.lastIndexOf('.'));
      const bridges: HueBridge[] = [];

      // Scan common IP ranges for Hue bridges
      const scanPromises = [];
      for (let i = 1; i <= 254; i++) {
        const targetIp = `${networkPrefix}.${i}`;
        scanPromises.push(this.testHueBridge(targetIp));
      }

      const results = await Promise.allSettled(scanPromises);
      results.forEach((result, index) => {
        if (result.status === 'fulfilled' && result.value) {
          bridges.push(result.value);
        }
      });

      return bridges;
    } catch (error) {
      console.warn('Network scan discovery failed:', error);
      return [];
    }
  }

  private async testHueBridge(ipAddress: string): Promise<HueBridge | null> {
    try {
      const response = await fetch(`http://${ipAddress}/api/config`, {
        method: 'GET',
        timeout: 2000,
      });

      if (!response.ok) {
        return null;
      }

      const config = await response.json();
      
      // Verify this is a Hue bridge
      if (config.modelid && config.modelid.toLowerCase().includes('bridge')) {
        return {
          id: config.bridgeid || config.mac,
          internalipaddress: ipAddress,
          macaddress: config.mac,
          name: config.name || 'Philips Hue Bridge',
          modelid: config.modelid,
          swversion: config.swversion,
          apiversion: config.apiversion,
          factorynew: config.factorynew || false,
          datastoreversion: config.datastoreversion,
          starterkit: config.starterkit || false,
          authenticated: false,
        };
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Authenticate with a Hue bridge
   */
  public async authenticateBridge(bridge: HueBridge, deviceType: string = 'RSConnect'): Promise<string> {
    try {
      const response = await fetch(`http://${bridge.internalipaddress}/api`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          devicetype: deviceType,
        }),
      });

      if (!response.ok) {
        throw new Error('Authentication request failed');
      }

      const result = await response.json();
      const authResult = Array.isArray(result) ? result[0] : result;

      if (authResult.error) {
        if (authResult.error.type === 101) {
          throw new Error('Link button not pressed. Please press the link button on the Hue bridge and try again.');
        }
        throw new Error(authResult.error.description);
      }

      if (authResult.success && authResult.success.username) {
        const username = authResult.success.username;
        bridge.username = username;
        bridge.authenticated = true;
        this.activeBridge = bridge;
        this.bridges.set(bridge.id, bridge);
        await this.saveCachedData();
        return username;
      }

      throw new Error('Unexpected authentication response');
    } catch (error) {
      console.error('Bridge authentication failed:', error);
      throw error;
    }
  }

  /**
   * Set active bridge
   */
  public setActiveBridge(bridgeId: string): boolean {
    const bridge = this.bridges.get(bridgeId);
    if (bridge && bridge.authenticated) {
      this.activeBridge = bridge;
      return true;
    }
    return false;
  }

  /**
   * Get all lights from active bridge
   */
  public async getLights(): Promise<HueLight[]> {
    try {
      if (!this.activeBridge) {
        throw new Error('No active bridge');
      }

      const response = await fetch(
        `http://${this.activeBridge.internalipaddress}/api/${this.activeBridge.username}/lights`
      );

      if (!response.ok) {
        throw new Error('Failed to get lights');
      }

      const lightsData = await response.json();
      
      if (lightsData.error) {
        throw new Error(lightsData.error.description);
      }

      const lights: HueLight[] = [];
      Object.keys(lightsData).forEach(id => {
        const light: HueLight = {
          id,
          ...lightsData[id],
        };
        lights.push(light);
        this.lights.set(id, light);
      });

      await this.saveCachedData();
      return lights;
    } catch (error) {
      console.error('Failed to get lights:', error);
      return Array.from(this.lights.values());
    }
  }

  /**
   * Control individual light
   */
  public async setLightState(lightId: string, state: Partial<HueLightState>): Promise<boolean> {
    try {
      if (!this.activeBridge) {
        throw new Error('No active bridge');
      }

      const response = await fetch(
        `http://${this.activeBridge.internalipaddress}/api/${this.activeBridge.username}/lights/${lightId}/state`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(state),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to set light state');
      }

      const result = await response.json();
      
      // Check for errors in response
      if (Array.isArray(result)) {
        const errors = result.filter(item => item.error);
        if (errors.length > 0) {
          throw new Error(errors[0].error.description);
        }
      }

      // Update cached light state
      const light = this.lights.get(lightId);
      if (light) {
        Object.assign(light.state, state);
        this.lights.set(lightId, light);
        await this.saveCachedData();
      }

      return true;
    } catch (error) {
      console.error('Failed to set light state:', error);
      return false;
    }
  }

  /**
   * High-level light control methods
   */
  public async turnLightOn(lightId: string): Promise<boolean> {
    return await this.setLightState(lightId, { on: true });
  }

  public async turnLightOff(lightId: string): Promise<boolean> {
    return await this.setLightState(lightId, { on: false });
  }

  public async setLightBrightness(lightId: string, brightness: number): Promise<boolean> {
    const bri = Math.max(1, Math.min(254, Math.round((brightness / 100) * 254)));
    return await this.setLightState(lightId, { bri });
  }

  public async setLightColor(lightId: string, hue: number, saturation: number): Promise<boolean> {
    const hueValue = Math.round((hue / 360) * 65535);
    const satValue = Math.round((saturation / 100) * 254);
    return await this.setLightState(lightId, { hue: hueValue, sat: satValue });
  }

  public async setLightColorTemperature(lightId: string, kelvin: number): Promise<boolean> {
    // Convert Kelvin to mireds (micro reciprocal degrees)
    const mireds = Math.round(1000000 / kelvin);
    const ct = Math.max(153, Math.min(500, mireds)); // Hue supported range
    return await this.setLightState(lightId, { ct });
  }

  public async setLightXY(lightId: string, x: number, y: number): Promise<boolean> {
    return await this.setLightState(lightId, { xy: [x, y] });
  }

  /**
   * Group management
   */
  public async getGroups(): Promise<HueGroup[]> {
    try {
      if (!this.activeBridge) {
        throw new Error('No active bridge');
      }

      const response = await fetch(
        `http://${this.activeBridge.internalipaddress}/api/${this.activeBridge.username}/groups`
      );

      if (!response.ok) {
        throw new Error('Failed to get groups');
      }

      const groupsData = await response.json();
      
      if (groupsData.error) {
        throw new Error(groupsData.error.description);
      }

      const groups: HueGroup[] = [];
      Object.keys(groupsData).forEach(id => {
        const group: HueGroup = {
          id,
          ...groupsData[id],
        };
        groups.push(group);
        this.groups.set(id, group);
      });

      await this.saveCachedData();
      return groups;
    } catch (error) {
      console.error('Failed to get groups:', error);
      return Array.from(this.groups.values());
    }
  }

  public async setGroupState(groupId: string, state: Partial<HueLightState>): Promise<boolean> {
    try {
      if (!this.activeBridge) {
        throw new Error('No active bridge');
      }

      const response = await fetch(
        `http://${this.activeBridge.internalipaddress}/api/${this.activeBridge.username}/groups/${groupId}/action`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(state),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to set group state');
      }

      return true;
    } catch (error) {
      console.error('Failed to set group state:', error);
      return false;
    }
  }

  /**
   * Scene management
   */
  public async getScenes(): Promise<HueScene[]> {
    try {
      if (!this.activeBridge) {
        throw new Error('No active bridge');
      }

      const response = await fetch(
        `http://${this.activeBridge.internalipaddress}/api/${this.activeBridge.username}/scenes`
      );

      if (!response.ok) {
        throw new Error('Failed to get scenes');
      }

      const scenesData = await response.json();
      
      if (scenesData.error) {
        throw new Error(scenesData.error.description);
      }

      const scenes: HueScene[] = [];
      Object.keys(scenesData).forEach(id => {
        const scene: HueScene = {
          id,
          ...scenesData[id],
        };
        scenes.push(scene);
        this.scenes.set(id, scene);
      });

      await this.saveCachedData();
      return scenes;
    } catch (error) {
      console.error('Failed to get scenes:', error);
      return Array.from(this.scenes.values());
    }
  }

  public async activateScene(sceneId: string, groupId?: string): Promise<boolean> {
    try {
      if (!this.activeBridge) {
        throw new Error('No active bridge');
      }

      const url = groupId 
        ? `http://${this.activeBridge.internalipaddress}/api/${this.activeBridge.username}/groups/${groupId}/action`
        : `http://${this.activeBridge.internalipaddress}/api/${this.activeBridge.username}/groups/0/action`;

      const response = await fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ scene: sceneId }),
      });

      if (!response.ok) {
        throw new Error('Failed to activate scene');
      }

      return true;
    } catch (error) {
      console.error('Failed to activate scene:', error);
      return false;
    }
  }

  /**
   * Sensor management
   */
  public async getSensors(): Promise<HueSensor[]> {
    try {
      if (!this.activeBridge) {
        throw new Error('No active bridge');
      }

      const response = await fetch(
        `http://${this.activeBridge.internalipaddress}/api/${this.activeBridge.username}/sensors`
      );

      if (!response.ok) {
        throw new Error('Failed to get sensors');
      }

      const sensorsData = await response.json();
      
      if (sensorsData.error) {
        throw new Error(sensorsData.error.description);
      }

      const sensors: HueSensor[] = [];
      Object.keys(sensorsData).forEach(id => {
        const sensor: HueSensor = {
          id,
          ...sensorsData[id],
        };
        sensors.push(sensor);
        this.sensors.set(id, sensor);
      });

      await this.saveCachedData();
      return sensors;
    } catch (error) {
      console.error('Failed to get sensors:', error);
      return Array.from(this.sensors.values());
    }
  }

  /**
   * Start/stop real-time polling
   */
  public startPolling(interval: number = 1000): void {
    if (this.polling) {
      this.stopPolling();
    }

    this.polling = true;
    this.pollInterval = setInterval(async () => {
      if (this.activeBridge) {
        try {
          await this.getLights();
          await this.getGroups();
          await this.getSensors();
        } catch (error) {
          console.warn('Polling error:', error);
        }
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

  /**
   * Entertainment API support (for sync with music/video)
   */
  public async createEntertainmentGroup(name: string, lightIds: string[]): Promise<string> {
    try {
      if (!this.activeBridge) {
        throw new Error('No active bridge');
      }

      const response = await fetch(
        `http://${this.activeBridge.internalipaddress}/api/${this.activeBridge.username}/groups`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name,
            lights: lightIds,
            type: 'Entertainment',
            class: 'Other',
          }),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to create entertainment group');
      }

      const result = await response.json();
      if (result[0] && result[0].success) {
        const groupId = result[0].success.id;
        await this.getGroups(); // Refresh groups
        return groupId;
      }

      throw new Error('Failed to create entertainment group');
    } catch (error) {
      console.error('Failed to create entertainment group:', error);
      throw error;
    }
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        bridges: Array.from(this.bridges.values()),
        lights: Array.from(this.lights.values()),
        groups: Array.from(this.groups.values()),
        scenes: Array.from(this.scenes.values()),
        sensors: Array.from(this.sensors.values()),
        activeBridge: this.activeBridge,
      };
      await AsyncStorage.setItem('hue_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save Hue data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('hue_data');
      if (cached) {
        const data = JSON.parse(cached);
        
        data.bridges?.forEach((bridge: HueBridge) => {
          this.bridges.set(bridge.id, bridge);
        });
        
        data.lights?.forEach((light: HueLight) => {
          this.lights.set(light.id, light);
        });
        
        data.groups?.forEach((group: HueGroup) => {
          this.groups.set(group.id, group);
        });
        
        data.scenes?.forEach((scene: HueScene) => {
          this.scenes.set(scene.id, scene);
        });
        
        data.sensors?.forEach((sensor: HueSensor) => {
          this.sensors.set(sensor.id, sensor);
        });
        
        if (data.activeBridge) {
          this.activeBridge = data.activeBridge;
        }
      }
    } catch (error) {
      console.error('Failed to load Hue data:', error);
    }
  }

  // Getters
  public getBridges(): HueBridge[] {
    return Array.from(this.bridges.values());
  }

  public getActiveBridge(): HueBridge | null {
    return this.activeBridge;
  }

  public getCachedLights(): HueLight[] {
    return Array.from(this.lights.values());
  }

  public getCachedGroups(): HueGroup[] {
    return Array.from(this.groups.values());
  }

  public getCachedScenes(): HueScene[] {
    return Array.from(this.scenes.values());
  }

  public getCachedSensors(): HueSensor[] {
    return Array.from(this.sensors.values());
  }

  public isPolling(): boolean {
    return this.polling;
  }

  /**
   * Cleanup
   */
  public destroy(): void {
    this.stopPolling();
    this.bridges.clear();
    this.lights.clear();
    this.groups.clear();
    this.scenes.clear();
    this.sensors.clear();
    this.rules.clear();
    this.activeBridge = null;
  }
}

// Export singleton instance
export const hueService = new HueService();
export default hueService;