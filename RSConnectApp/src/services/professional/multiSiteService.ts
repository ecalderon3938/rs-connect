/**
 * Multi-Site Management Service
 * Centralized management for multiple properties and buildings
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { developmentConfig } from '../../config/development';

const API_BASE_URL = developmentConfig.apiBaseUrl;

export interface Property {
  id: string;
  name: string;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    coordinates?: { lat: number; lng: number };
  };
  type: 'residential' | 'commercial' | 'industrial' | 'mixed_use';
  client: {
    name: string;
    email: string;
    phone: string;
    company?: string;
  };
  specifications: {
    squareFootage: number;
    floors: number;
    rooms: number;
    occupancy: number;
    constructionYear: number;
  };
  system: {
    installationDate: Date;
    lastUpdate: Date;
    version: string;
    deviceCount: number;
    systemValue: number;
  };
  status: 'active' | 'inactive' | 'maintenance' | 'offline';
  health: {
    overall: number; // 0-100
    connectivity: number;
    performance: number;
    energy: number;
  };
  alerts: {
    critical: number;
    warning: number;
    info: number;
  };
  tags: string[];
  notes?: string;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  category: 'lighting' | 'security' | 'climate' | 'entertainment' | 'full_system';
  version: string;
  createdBy: string;
  createdAt: Date;
  lastModified: Date;
  configuration: {
    devices: Array<{
      type: string;
      manufacturer: string;
      model: string;
      settings: Record<string, any>;
      room?: string;
      placement?: string;
    }>;
    scenes: Array<{
      name: string;
      description: string;
      devices: Record<string, any>;
    }>;
    automations: Array<{
      name: string;
      triggers: any[];
      conditions: any[];
      actions: any[];
    }>;
    schedules: Array<{
      name: string;
      events: any[];
    }>;
  };
  compatibility: {
    propertyTypes: Property['type'][];
    minimumDevices: number;
    requiredFeatures: string[];
  };
  deployment: {
    estimatedTime: number; // minutes
    complexity: 'simple' | 'moderate' | 'complex';
    prerequisites: string[];
  };
  usage: {
    deployments: number;
    successRate: number;
    averageRating: number;
  };
}

export interface DeploymentJob {
  id: string;
  templateId: string;
  propertyIds: string[];
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number; // 0-100
  startedAt?: Date;
  completedAt?: Date;
  estimatedDuration: number; // minutes
  actualDuration?: number; // minutes
  configuration: {
    customizations: Record<string, any>;
    roomMappings: Record<string, string>;
    deviceSubstitutions: Record<string, string>;
    skipValidation: boolean;
  };
  results: Array<{
    propertyId: string;
    status: 'success' | 'failed' | 'skipped';
    message: string;
    deployedDevices: number;
    errors?: string[];
  }>;
  createdBy: string;
  notifications: {
    onCompletion: boolean;
    onError: boolean;
    recipients: string[];
  };
}

export interface CentralAlert {
  id: string;
  propertyId: string;
  propertyName: string;
  deviceId?: string;
  deviceName?: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  category: 'connectivity' | 'performance' | 'security' | 'maintenance' | 'energy' | 'system';
  title: string;
  description: string;
  timestamp: Date;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  resolved: boolean;
  resolvedAt?: Date;
  autoResolved: boolean;
  escalated: boolean;
  escalatedTo?: string[];
  actions: Array<{
    name: string;
    description: string;
    type: 'automatic' | 'manual';
    executed: boolean;
    result?: string;
  }>;
  impact: {
    affectedDevices: number;
    affectedUsers: number;
    estimatedDowntime?: number; // minutes
    businessImpact: 'low' | 'medium' | 'high' | 'critical';
  };
}

export interface ServiceTicket {
  id: string;
  propertyId: string;
  propertyName: string;
  type: 'maintenance' | 'repair' | 'installation' | 'upgrade' | 'support';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'assigned' | 'in_progress' | 'pending_parts' | 'completed' | 'cancelled';
  title: string;
  description: string;
  createdBy: string;
  createdAt: Date;
  assignedTo?: {
    technicianId: string;
    name: string;
    email: string;
    phone: string;
    specialties: string[];
  };
  scheduledDate?: Date;
  estimatedDuration: number; // minutes
  client: {
    name: string;
    email: string;
    phone: string;
    preferredContact: 'email' | 'phone' | 'text';
  };
  devices: Array<{
    deviceId: string;
    deviceName: string;
    issue: string;
  }>;
  updates: Array<{
    timestamp: Date;
    author: string;
    type: 'comment' | 'status_change' | 'assignment' | 'completion';
    content: string;
    attachments?: string[];
  }>;
  resolution?: {
    completedAt: Date;
    technician: string;
    workPerformed: string;
    partsUsed: Array<{
      name: string;
      quantity: number;
      cost: number;
    }>;
    timeSpent: number; // minutes
    customerSignature?: string;
    followUpRequired: boolean;
    nextMaintenanceDate?: Date;
  };
  billing: {
    laborCost: number;
    partsCost: number;
    totalCost: number;
    billable: boolean;
    invoiced: boolean;
  };
}

export interface DashboardOverview {
  summary: {
    totalProperties: number;
    activeProperties: number;
    totalDevices: number;
    onlineDevices: number;
    criticalAlerts: number;
    openTickets: number;
  };
  health: {
    average: number;
    distribution: Array<{
      range: string;
      count: number;
      percentage: number;
    }>;
  };
  alerts: {
    byProperty: Array<{
      propertyId: string;
      propertyName: string;
      critical: number;
      warning: number;
      info: number;
    }>;
    bySeverity: Array<{
      severity: string;
      count: number;
      trend: number; // percentage change
    }>;
    recent: CentralAlert[];
  };
  performance: {
    systemUptime: number;
    averageResponseTime: number;
    energyEfficiency: number;
    customerSatisfaction: number;
  };
  maintenance: {
    scheduledToday: number;
    overdue: number;
    completedThisWeek: number;
    averageResolutionTime: number; // hours
  };
}

class MultiSiteService {
  private authToken: string | null = null;
  private properties: Map<string, Property> = new Map();
  private templates: Template[] = [];
  private alerts: CentralAlert[] = [];
  private tickets: ServiceTicket[] = [];

  constructor() {
    this.loadAuthToken();
    this.initializeService();
  }

  private async loadAuthToken() {
    try {
      this.authToken = await AsyncStorage.getItem('authToken');
    } catch (error) {
      console.error('Failed to load auth token:', error);
    }
  }

  private async initializeService() {
    try {
      await this.loadCachedData();
      this.startPeriodicSync();
    } catch (error) {
      console.error('Failed to initialize multi-site service:', error);
    }
  }

  /**
   * Get all properties
   */
  public async getProperties(
    filters?: {
      type?: Property['type'];
      status?: Property['status'];
      tags?: string[];
      search?: string;
    }
  ): Promise<Property[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/properties`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ filters }),
      });

      if (!response.ok) {
        throw new Error('Failed to get properties');
      }

      const data = await response.json();
      
      // Update local cache
      data.properties.forEach((property: Property) => {
        this.properties.set(property.id, property);
      });

      return data.properties;
    } catch (error) {
      console.error('Failed to get properties:', error);
      return Array.from(this.properties.values());
    }
  }

  /**
   * Add new property
   */
  public async addProperty(propertyData: Omit<Property, 'id' | 'system' | 'health' | 'alerts'>): Promise<Property> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/properties`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(propertyData),
      });

      if (!response.ok) {
        throw new Error('Failed to add property');
      }

      const property = await response.json();
      this.properties.set(property.id, property);
      await this.saveCachedData();
      return property;
    } catch (error) {
      console.error('Failed to add property:', error);
      throw error;
    }
  }

  /**
   * Update property
   */
  public async updateProperty(propertyId: string, updates: Partial<Property>): Promise<Property> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/properties/${propertyId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        throw new Error('Failed to update property');
      }

      const property = await response.json();
      this.properties.set(property.id, property);
      await this.saveCachedData();
      return property;
    } catch (error) {
      console.error('Failed to update property:', error);
      throw error;
    }
  }

  /**
   * Get deployment templates
   */
  public async getTemplates(category?: Template['category']): Promise<Template[]> {
    try {
      const url = category 
        ? `${API_BASE_URL}/api/v1/multi-site/templates?category=${category}`
        : `${API_BASE_URL}/api/v1/multi-site/templates`;

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get templates');
      }

      const data = await response.json();
      this.templates = data.templates;
      return this.templates;
    } catch (error) {
      console.error('Failed to get templates:', error);
      return this.templates;
    }
  }

  /**
   * Create deployment template
   */
  public async createTemplate(
    templateData: Omit<Template, 'id' | 'createdAt' | 'lastModified' | 'usage'>
  ): Promise<Template> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/templates`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(templateData),
      });

      if (!response.ok) {
        throw new Error('Failed to create template');
      }

      const template = await response.json();
      this.templates.push(template);
      return template;
    } catch (error) {
      console.error('Failed to create template:', error);
      throw error;
    }
  }

  /**
   * Deploy template to multiple properties
   */
  public async deployTemplate(
    deployment: {
      templateId: string;
      propertyIds: string[];
      configuration: {
        customizations?: Record<string, any>;
        roomMappings?: Record<string, string>;
        deviceSubstitutions?: Record<string, string>;
        skipValidation?: boolean;
      };
      notifications: {
        onCompletion: boolean;
        onError: boolean;
        recipients: string[];
      };
    }
  ): Promise<DeploymentJob> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/deploy-template`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(deployment),
      });

      if (!response.ok) {
        throw new Error('Failed to deploy template');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to deploy template:', error);
      throw error;
    }
  }

  /**
   * Get deployment job status
   */
  public async getDeploymentStatus(jobId: string): Promise<DeploymentJob> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/deployments/${jobId}`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get deployment status');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get deployment status:', error);
      throw error;
    }
  }

  /**
   * Get centralized alerts
   */
  public async getCentralAlerts(
    filters?: {
      propertyIds?: string[];
      severity?: CentralAlert['severity'][];
      category?: CentralAlert['category'][];
      timeRange?: { start: Date; end: Date };
      acknowledged?: boolean;
      resolved?: boolean;
    }
  ): Promise<CentralAlert[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/alerts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ filters }),
      });

      if (!response.ok) {
        throw new Error('Failed to get central alerts');
      }

      const data = await response.json();
      this.alerts = data.alerts;
      return this.alerts;
    } catch (error) {
      console.error('Failed to get central alerts:', error);
      return this.alerts;
    }
  }

  /**
   * Acknowledge alert
   */
  public async acknowledgeAlert(alertId: string, note?: string): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/alerts/${alertId}/acknowledge`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ note }),
      });

      if (!response.ok) {
        throw new Error('Failed to acknowledge alert');
      }

      // Update local cache
      const alert = this.alerts.find(a => a.id === alertId);
      if (alert) {
        alert.acknowledged = true;
        alert.acknowledgedAt = new Date();
      }
    } catch (error) {
      console.error('Failed to acknowledge alert:', error);
      throw error;
    }
  }

  /**
   * Create service ticket
   */
  public async createServiceTicket(
    ticketData: Omit<ServiceTicket, 'id' | 'createdAt' | 'updates' | 'billing'>
  ): Promise<ServiceTicket> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/service-tickets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(ticketData),
      });

      if (!response.ok) {
        throw new Error('Failed to create service ticket');
      }

      const ticket = await response.json();
      this.tickets.push(ticket);
      return ticket;
    } catch (error) {
      console.error('Failed to create service ticket:', error);
      throw error;
    }
  }

  /**
   * Get service tickets
   */
  public async getServiceTickets(
    filters?: {
      propertyIds?: string[];
      status?: ServiceTicket['status'][];
      priority?: ServiceTicket['priority'][];
      assignedTo?: string;
      dateRange?: { start: Date; end: Date };
    }
  ): Promise<ServiceTicket[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/service-tickets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ filters }),
      });

      if (!response.ok) {
        throw new Error('Failed to get service tickets');
      }

      const data = await response.json();
      this.tickets = data.tickets;
      return this.tickets;
    } catch (error) {
      console.error('Failed to get service tickets:', error);
      return this.tickets;
    }
  }

  /**
   * Update service ticket
   */
  public async updateServiceTicket(
    ticketId: string,
    updates: Partial<ServiceTicket>
  ): Promise<ServiceTicket> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/service-tickets/${ticketId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        throw new Error('Failed to update service ticket');
      }

      const ticket = await response.json();
      const index = this.tickets.findIndex(t => t.id === ticketId);
      if (index >= 0) {
        this.tickets[index] = ticket;
      }
      return ticket;
    } catch (error) {
      console.error('Failed to update service ticket:', error);
      throw error;
    }
  }

  /**
   * Get dashboard overview
   */
  public async getDashboardOverview(): Promise<DashboardOverview> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/dashboard`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get dashboard overview');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get dashboard overview:', error);
      return {
        summary: {
          totalProperties: this.properties.size,
          activeProperties: 0,
          totalDevices: 0,
          onlineDevices: 0,
          criticalAlerts: 0,
          openTickets: 0,
        },
        health: { average: 0, distribution: [] },
        alerts: { byProperty: [], bySeverity: [], recent: [] },
        performance: {
          systemUptime: 0,
          averageResponseTime: 0,
          energyEfficiency: 0,
          customerSatisfaction: 0,
        },
        maintenance: {
          scheduledToday: 0,
          overdue: 0,
          completedThisWeek: 0,
          averageResolutionTime: 0,
        },
      };
    }
  }

  /**
   * Bulk operations on multiple properties
   */
  public async bulkOperation(
    operation: {
      type: 'update_firmware' | 'restart_devices' | 'run_diagnostics' | 'backup_config' | 'apply_settings';
      propertyIds: string[];
      deviceFilters?: {
        types?: string[];
        manufacturers?: string[];
        status?: string[];
      };
      parameters?: Record<string, any>;
      schedule?: {
        executeAt: Date;
        timezone: string;
      };
    }
  ): Promise<{
    jobId: string;
    estimatedDuration: number;
    affectedProperties: number;
    affectedDevices: number;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/bulk-operation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(operation),
      });

      if (!response.ok) {
        throw new Error('Failed to execute bulk operation');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to execute bulk operation:', error);
      throw error;
    }
  }

  /**
   * Get comparative analytics across properties
   */
  public async getComparativeAnalytics(
    metrics: ('energy' | 'performance' | 'health' | 'costs')[],
    timeRange: { start: Date; end: Date },
    propertyIds?: string[]
  ): Promise<{
    properties: Array<{
      propertyId: string;
      propertyName: string;
      metrics: Record<string, number>;
      ranking: number;
    }>;
    benchmarks: {
      average: Record<string, number>;
      median: Record<string, number>;
      best: Record<string, number>;
      worst: Record<string, number>;
    };
    trends: Array<{
      date: Date;
      properties: Record<string, Record<string, number>>;
    }>;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/multi-site/comparative-analytics`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          metrics,
          timeRange,
          propertyIds,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get comparative analytics');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get comparative analytics:', error);
      throw error;
    }
  }

  // Private helper methods
  private async loadCachedData(): Promise<void> {
    try {
      const [propertiesData, templatesData, alertsData, ticketsData] = await Promise.all([
        AsyncStorage.getItem('multisite_properties'),
        AsyncStorage.getItem('multisite_templates'),
        AsyncStorage.getItem('multisite_alerts'),
        AsyncStorage.getItem('multisite_tickets'),
      ]);

      if (propertiesData) {
        const properties = JSON.parse(propertiesData);
        properties.forEach((property: Property) => {
          this.properties.set(property.id, property);
        });
      }

      if (templatesData) {
        this.templates = JSON.parse(templatesData);
      }

      if (alertsData) {
        this.alerts = JSON.parse(alertsData);
      }

      if (ticketsData) {
        this.tickets = JSON.parse(ticketsData);
      }
    } catch (error) {
      console.error('Failed to load cached multi-site data:', error);
    }
  }

  private async saveCachedData(): Promise<void> {
    try {
      await Promise.all([
        AsyncStorage.setItem('multisite_properties', JSON.stringify(Array.from(this.properties.values()))),
        AsyncStorage.setItem('multisite_templates', JSON.stringify(this.templates)),
        AsyncStorage.setItem('multisite_alerts', JSON.stringify(this.alerts)),
        AsyncStorage.setItem('multisite_tickets', JSON.stringify(this.tickets)),
      ]);
    } catch (error) {
      console.error('Failed to save cached multi-site data:', error);
    }
  }

  private startPeriodicSync(): void {
    // Sync data every 5 minutes
    setInterval(async () => {
      try {
        await Promise.all([
          this.getProperties(),
          this.getCentralAlerts(),
          this.getServiceTickets(),
        ]);
        await this.saveCachedData();
      } catch (error) {
        console.error('Periodic sync error:', error);
      }
    }, 5 * 60 * 1000);
  }

  // Getters for cached data
  public getCachedProperties(): Property[] {
    return Array.from(this.properties.values());
  }

  public getCachedTemplates(): Template[] {
    return this.templates;
  }

  public getCachedAlerts(): CentralAlert[] {
    return this.alerts;
  }

  public getCachedTickets(): ServiceTicket[] {
    return this.tickets;
  }

  /**
   * Clear all cached data
   */
  public async clearCache(): Promise<void> {
    try {
      await Promise.all([
        AsyncStorage.removeItem('multisite_properties'),
        AsyncStorage.removeItem('multisite_templates'),
        AsyncStorage.removeItem('multisite_alerts'),
        AsyncStorage.removeItem('multisite_tickets'),
      ]);
      
      this.properties.clear();
      this.templates = [];
      this.alerts = [];
      this.tickets = [];
    } catch (error) {
      console.error('Failed to clear multi-site cache:', error);
    }
  }
}

// Export singleton instance
export const multiSiteService = new MultiSiteService();
export default multiSiteService;