/**
 * Professional Installation & Commissioning Service
 * Automated device discovery, configuration, and professional validation
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { developmentConfig } from '../../config/development';

const API_BASE_URL = developmentConfig.apiBaseUrl;

export interface DiscoveredDevice {
  id: string;
  name: string;
  type: string;
  manufacturer: string;
  model: string;
  firmwareVersion: string;
  ipAddress: string;
  macAddress: string;
  capabilities: string[];
  signalStrength: number;
  batteryLevel?: number;
  location?: {
    room: string;
    coordinates?: { x: number; y: number; z: number };
  };
  configurationStatus: 'discovered' | 'configured' | 'commissioned' | 'failed';
  lastSeen: Date;
}

export interface NetworkDiagnostics {
  overallHealth: number; // 0-100
  wifiNetworks: Array<{
    ssid: string;
    signalStrength: number;
    frequency: string;
    encryption: string;
    bandwidth: number;
    congestion: number;
    recommendedChannel?: number;
  }>;
  meshPerformance: {
    coverage: number;
    backhaul: number;
    latency: number;
    throughput: number;
  };
  deviceConnectivity: Array<{
    deviceId: string;
    connectionQuality: number;
    latency: number;
    packetLoss: number;
    signalStrength: number;
    recommendations: string[];
  }>;
  recommendations: string[];
}

export interface ValidationTest {
  id: string;
  name: string;
  category: 'connectivity' | 'performance' | 'security' | 'integration' | 'user_experience';
  description: string;
  status: 'pending' | 'running' | 'passed' | 'failed' | 'warning';
  result?: any;
  duration?: number;
  startTime?: Date;
  endTime?: Date;
  recommendations?: string[];
  criticalFailure: boolean;
}

export interface CommissioningProject {
  id: string;
  name: string;
  clientName: string;
  propertyAddress: string;
  installerName: string;
  startDate: Date;
  targetCompletionDate: Date;
  status: 'planning' | 'discovery' | 'configuration' | 'testing' | 'validation' | 'completed' | 'failed';
  progress: number; // 0-100
  devices: DiscoveredDevice[];
  networkConfig: NetworkDiagnostics;
  validationTests: ValidationTest[];
  documentation: {
    systemDiagram: string;
    configurationNotes: string;
    clientHandover: string;
    maintenanceSchedule: string;
  };
  metadata: {
    projectType: 'residential' | 'commercial' | 'industrial';
    systemComplexity: 'basic' | 'advanced' | 'enterprise';
    estimatedValue: number;
  };
}

export interface InstallationTemplate {
  id: string;
  name: string;
  description: string;
  category: 'lighting' | 'security' | 'climate' | 'entertainment' | 'full_home';
  devices: Array<{
    type: string;
    manufacturer: string;
    model: string;
    quantity: number;
    configuration: Record<string, any>;
  }>;
  rooms: Array<{
    name: string;
    type: string;
    devices: string[];
  }>;
  scenes: Array<{
    name: string;
    description: string;
    actions: any[];
  }>;
  automations: any[];
  estimatedInstallTime: number; // hours
  complexity: 'basic' | 'intermediate' | 'advanced';
}

class InstallationService {
  private authToken: string | null = null;
  private currentProject: CommissioningProject | null = null;
  private discoveryActive: boolean = false;

  constructor() {
    this.loadAuthToken();
  }

  private async loadAuthToken() {
    try {
      this.authToken = await AsyncStorage.getItem('authToken');
    } catch (error) {
      console.error('Failed to load auth token:', error);
    }
  }

  /**
   * Create a new commissioning project
   */
  public async createProject(
    projectData: {
      name: string;
      clientName: string;
      propertyAddress: string;
      installerName: string;
      targetCompletionDate: Date;
      projectType: CommissioningProject['metadata']['projectType'];
      systemComplexity: CommissioningProject['metadata']['systemComplexity'];
      estimatedValue: number;
    }
  ): Promise<CommissioningProject> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/projects`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(projectData),
      });

      if (!response.ok) {
        throw new Error('Failed to create project');
      }

      const project = await response.json();
      this.currentProject = project;
      await this.saveProjectToCache(project);
      return project;
    } catch (error) {
      console.error('Failed to create project:', error);
      throw error;
    }
  }

  /**
   * Start automated device discovery
   */
  public async startDeviceDiscovery(
    projectId: string,
    options?: {
      networkRange?: string;
      discoveryMethods?: ('mdns' | 'upnp' | 'bluetooth' | 'zigbee' | 'zwave')[];
      timeout?: number; // seconds
    }
  ): Promise<void> {
    try {
      this.discoveryActive = true;
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/discovery/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          projectId,
          options: {
            networkRange: options?.networkRange || '192.168.1.0/24',
            discoveryMethods: options?.discoveryMethods || ['mdns', 'upnp', 'bluetooth'],
            timeout: options?.timeout || 300,
          },
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to start device discovery');
      }

      // Start polling for discovered devices
      this.pollDiscoveryProgress(projectId);
    } catch (error) {
      console.error('Failed to start device discovery:', error);
      this.discoveryActive = false;
      throw error;
    }
  }

  /**
   * Get discovered devices
   */
  public async getDiscoveredDevices(projectId: string): Promise<DiscoveredDevice[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/discovery/${projectId}`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get discovered devices');
      }

      const data = await response.json();
      return data.devices;
    } catch (error) {
      console.error('Failed to get discovered devices:', error);
      return [];
    }
  }

  /**
   * Configure discovered device
   */
  public async configureDevice(
    projectId: string,
    deviceId: string,
    configuration: {
      name: string;
      room: string;
      settings: Record<string, any>;
      location?: { x: number; y: number; z: number };
    }
  ): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/configure-device`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          projectId,
          deviceId,
          configuration,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to configure device');
      }
    } catch (error) {
      console.error('Failed to configure device:', error);
      throw error;
    }
  }

  /**
   * Perform network diagnostics and optimization
   */
  public async performNetworkDiagnostics(projectId: string): Promise<NetworkDiagnostics> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/network-diagnostics`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ projectId }),
      });

      if (!response.ok) {
        throw new Error('Failed to perform network diagnostics');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to perform network diagnostics:', error);
      throw error;
    }
  }

  /**
   * Optimize network configuration
   */
  public async optimizeNetwork(
    projectId: string,
    optimizations: {
      channelOptimization: boolean;
      meshOptimization: boolean;
      qosConfiguration: boolean;
      devicePrioritization: boolean;
    }
  ): Promise<{
    success: boolean;
    appliedOptimizations: string[];
    expectedImprovements: string[];
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/optimize-network`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          projectId,
          optimizations,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to optimize network');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to optimize network:', error);
      throw error;
    }
  }

  /**
   * Run validation tests
   */
  public async runValidationTests(
    projectId: string,
    testCategories?: ValidationTest['category'][]
  ): Promise<ValidationTest[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/validation-tests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          projectId,
          categories: testCategories || ['connectivity', 'performance', 'security', 'integration'],
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to run validation tests');
      }

      const data = await response.json();
      return data.tests;
    } catch (error) {
      console.error('Failed to run validation tests:', error);
      throw error;
    }
  }

  /**
   * Generate system documentation
   */
  public async generateDocumentation(
    projectId: string,
    includeOptions: {
      systemDiagram: boolean;
      deviceList: boolean;
      configurationDetails: boolean;
      networkTopology: boolean;
      userManual: boolean;
      maintenanceSchedule: boolean;
      troubleshootingGuide: boolean;
    }
  ): Promise<{
    documentUrl: string;
    sections: Array<{
      title: string;
      content: string;
      type: 'text' | 'diagram' | 'table' | 'checklist';
    }>;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/generate-documentation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          projectId,
          includeOptions,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate documentation');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to generate documentation:', error);
      throw error;
    }
  }

  /**
   * Get installation templates
   */
  public async getInstallationTemplates(
    category?: InstallationTemplate['category']
  ): Promise<InstallationTemplate[]> {
    try {
      const url = category 
        ? `${API_BASE_URL}/api/v1/installation/templates?category=${category}`
        : `${API_BASE_URL}/api/v1/installation/templates`;

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get installation templates');
      }

      const data = await response.json();
      return data.templates;
    } catch (error) {
      console.error('Failed to get installation templates:', error);
      return [];
    }
  }

  /**
   * Apply installation template to project
   */
  public async applyTemplate(
    projectId: string,
    templateId: string,
    customizations?: {
      roomMappings?: Record<string, string>;
      deviceSubstitutions?: Record<string, string>;
      excludedDevices?: string[];
    }
  ): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/apply-template`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          projectId,
          templateId,
          customizations,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to apply template');
      }
    } catch (error) {
      console.error('Failed to apply template:', error);
      throw error;
    }
  }

  /**
   * Complete commissioning and finalize project
   */
  public async completeCommissioning(
    projectId: string,
    signOffData: {
      clientSignature: string;
      installerSignature: string;
      completionNotes: string;
      handoverDocuments: string[];
      warrantyInformation: string;
      maintenanceSchedule: string;
    }
  ): Promise<{
    success: boolean;
    certificateUrl: string;
    handoverPackage: string;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/complete-commissioning`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          projectId,
          signOffData,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to complete commissioning');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to complete commissioning:', error);
      throw error;
    }
  }

  /**
   * Get project status and progress
   */
  public async getProjectStatus(projectId: string): Promise<CommissioningProject> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/projects/${projectId}`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get project status');
      }

      const project = await response.json();
      this.currentProject = project;
      return project;
    } catch (error) {
      console.error('Failed to get project status:', error);
      throw error;
    }
  }

  /**
   * Export project data for external systems
   */
  public async exportProject(
    projectId: string,
    format: 'json' | 'csv' | 'pdf' | 'xml'
  ): Promise<{
    downloadUrl: string;
    filename: string;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/installation/export/${projectId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ format }),
      });

      if (!response.ok) {
        throw new Error('Failed to export project');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to export project:', error);
      throw error;
    }
  }

  // Private helper methods
  private async pollDiscoveryProgress(projectId: string): Promise<void> {
    const pollInterval = setInterval(async () => {
      if (!this.discoveryActive) {
        clearInterval(pollInterval);
        return;
      }

      try {
        const devices = await this.getDiscoveredDevices(projectId);
        if (this.currentProject) {
          this.currentProject.devices = devices;
          await this.saveProjectToCache(this.currentProject);
        }

        // Check if discovery is complete
        const response = await fetch(`${API_BASE_URL}/api/v1/installation/discovery/${projectId}/status`, {
          headers: {
            'Authorization': `Bearer ${this.authToken}`,
          },
        });

        if (response.ok) {
          const status = await response.json();
          if (status.completed) {
            this.discoveryActive = false;
            clearInterval(pollInterval);
          }
        }
      } catch (error) {
        console.error('Discovery polling error:', error);
      }
    }, 5000); // Poll every 5 seconds
  }

  private async saveProjectToCache(project: CommissioningProject): Promise<void> {
    try {
      await AsyncStorage.setItem('current_installation_project', JSON.stringify(project));
    } catch (error) {
      console.error('Failed to save project to cache:', error);
    }
  }

  public async loadProjectFromCache(): Promise<CommissioningProject | null> {
    try {
      const cached = await AsyncStorage.getItem('current_installation_project');
      if (cached) {
        this.currentProject = JSON.parse(cached);
        return this.currentProject;
      }
      return null;
    } catch (error) {
      console.error('Failed to load project from cache:', error);
      return null;
    }
  }

  // Getters
  public getCurrentProject(): CommissioningProject | null {
    return this.currentProject;
  }

  public isDiscoveryActive(): boolean {
    return this.discoveryActive;
  }

  /**
   * Stop device discovery
   */
  public async stopDeviceDiscovery(): Promise<void> {
    this.discoveryActive = false;
    try {
      if (this.currentProject) {
        await fetch(`${API_BASE_URL}/api/v1/installation/discovery/stop`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.authToken}`,
          },
          body: JSON.stringify({ projectId: this.currentProject.id }),
        });
      }
    } catch (error) {
      console.error('Failed to stop discovery:', error);
    }
  }
}

// Export singleton instance
export const installationService = new InstallationService();
export default installationService;