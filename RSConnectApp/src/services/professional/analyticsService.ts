/**
 * Advanced Analytics Dashboard Service
 * Real-time monitoring, energy optimization, and professional reporting
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { developmentConfig } from '../../config/development';

const API_BASE_URL = developmentConfig.apiBaseUrl;

export interface SystemPerformanceMetrics {
  timestamp: Date;
  overall: {
    health: number; // 0-100
    uptime: number; // percentage
    responseTime: number; // milliseconds
    errorRate: number; // percentage
  };
  devices: {
    total: number;
    online: number;
    offline: number;
    warning: number;
    critical: number;
  };
  network: {
    bandwidth: number; // Mbps
    latency: number; // ms
    packetLoss: number; // percentage
    signalStrength: number; // average dBm
  };
  energy: {
    totalConsumption: number; // kWh
    peakDemand: number; // kW
    efficiency: number; // percentage
    costPerHour: number; // dollars
  };
}

export interface EnergyAnalytics {
  totalUsage: {
    daily: number;
    weekly: number;
    monthly: number;
    yearly: number;
  };
  cost: {
    current: number;
    projected: number;
    savings: number;
    roi: number; // percentage
  };
  breakdown: Array<{
    category: string;
    deviceType: string;
    usage: number; // kWh
    cost: number;
    percentage: number;
  }>;
  trends: Array<{
    date: Date;
    usage: number;
    cost: number;
    efficiency: number;
  }>;
  optimization: {
    potentialSavings: number; // kWh
    costReduction: number; // dollars
    paybackPeriod: number; // months
    recommendations: Array<{
      id: string;
      title: string;
      description: string;
      impact: number; // kWh saved
      cost: number; // implementation cost
      payback: number; // months
    }>;
  };
  carbonFootprint: {
    current: number; // kg CO2
    baseline: number; // kg CO2
    reduction: number; // percentage
    equivalent: string; // trees planted, etc.
  };
}

export interface DeviceHealthReport {
  deviceId: string;
  name: string;
  type: string;
  room: string;
  status: 'excellent' | 'good' | 'fair' | 'poor' | 'critical';
  healthScore: number; // 0-100
  metrics: {
    uptime: number; // percentage
    responseTime: number; // ms
    errorRate: number; // percentage
    signalStrength?: number; // dBm
    batteryLevel?: number; // percentage
    temperature?: number; // celsius
    lastMaintenance?: Date;
  };
  issues: Array<{
    severity: 'low' | 'medium' | 'high' | 'critical';
    description: string;
    recommendation: string;
    urgency: number; // days
  }>;
  maintenance: {
    nextScheduled?: Date;
    overdue: boolean;
    recommendations: string[];
    estimatedCost: number;
  };
  predictions: {
    failureProbability: number; // 0-1
    timeToFailure: number; // days
    replacementRecommended: boolean;
  };
}

export interface ProfessionalReport {
  id: string;
  type: 'performance' | 'energy' | 'maintenance' | 'compliance' | 'custom';
  title: string;
  description: string;
  generatedAt: Date;
  reportPeriod: {
    start: Date;
    end: Date;
  };
  client: {
    name: string;
    property: string;
    contactInfo: string;
  };
  sections: Array<{
    title: string;
    type: 'summary' | 'chart' | 'table' | 'recommendations' | 'appendix';
    content: any;
    priority: number;
  }>;
  summary: {
    keyFindings: string[];
    recommendations: string[];
    nextActions: string[];
  };
  attachments: Array<{
    name: string;
    type: string;
    url: string;
  }>;
  distribution: Array<{
    recipient: string;
    email: string;
    role: string;
    deliveryStatus: 'pending' | 'sent' | 'viewed' | 'acknowledged';
  }>;
}

export interface MaintenanceSchedule {
  id: string;
  deviceId: string;
  deviceName: string;
  maintenanceType: 'routine' | 'preventive' | 'corrective' | 'emergency';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  scheduledDate: Date;
  estimatedDuration: number; // minutes
  estimatedCost: number;
  technician?: {
    name: string;
    email: string;
    phone: string;
    specialties: string[];
  };
  tasks: Array<{
    description: string;
    estimated_time: number; // minutes
    parts_required: Array<{
      name: string;
      quantity: number;
      cost: number;
    }>;
  }>;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'rescheduled';
  notes?: string;
  completionReport?: {
    completedAt: Date;
    technician: string;
    work_performed: string[];
    parts_used: string[];
    next_maintenance: Date;
    issues_found: string[];
  };
}

export interface ROIMetrics {
  initialInvestment: number;
  currentValue: number;
  energySavings: {
    monthly: number;
    yearly: number;
    lifetime: number;
  };
  maintenanceSavings: {
    preventive: number;
    avoided_failures: number;
    efficiency_gains: number;
  };
  totalSavings: number;
  paybackPeriod: number; // months
  roi: number; // percentage
  netPresentValue: number;
  internalRateOfReturn: number; // percentage
  projections: Array<{
    year: number;
    savings: number;
    cumulative: number;
    roi: number;
  }>;
}

class AnalyticsService {
  private authToken: string | null = null;
  private realtimeConnection: WebSocket | null = null;
  private metricsCache: Map<string, any> = new Map();

  constructor() {
    this.loadAuthToken();
    this.initializeRealtimeConnection();
  }

  private async loadAuthToken() {
    try {
      this.authToken = await AsyncStorage.getItem('authToken');
    } catch (error) {
      console.error('Failed to load auth token:', error);
    }
  }

  private initializeRealtimeConnection() {
    try {
      const wsUrl = `${API_BASE_URL.replace('http', 'ws')}/ws/analytics`;
      this.realtimeConnection = new WebSocket(wsUrl);
      
      this.realtimeConnection.onmessage = (event) => {
        const data = JSON.parse(event.data);
        this.handleRealtimeUpdate(data);
      };

      this.realtimeConnection.onclose = () => {
        // Reconnect after 5 seconds
        setTimeout(() => this.initializeRealtimeConnection(), 5000);
      };
    } catch (error) {
      console.error('Failed to initialize realtime connection:', error);
    }
  }

  private handleRealtimeUpdate(data: any) {
    // Update cached metrics with realtime data
    this.metricsCache.set(data.type, data.payload);
  }

  /**
   * Get real-time system performance metrics
   */
  public async getSystemPerformance(
    timeRange?: { start: Date; end: Date }
  ): Promise<SystemPerformanceMetrics[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/performance`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ timeRange }),
      });

      if (!response.ok) {
        throw new Error('Failed to get system performance');
      }

      const data = await response.json();
      return data.metrics;
    } catch (error) {
      console.error('Failed to get system performance:', error);
      return [];
    }
  }

  /**
   * Get comprehensive energy analytics
   */
  public async getEnergyAnalytics(
    propertyId?: string,
    timeRange?: { start: Date; end: Date }
  ): Promise<EnergyAnalytics> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/energy`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ propertyId, timeRange }),
      });

      if (!response.ok) {
        throw new Error('Failed to get energy analytics');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get energy analytics:', error);
      throw error;
    }
  }

  /**
   * Get device health reports
   */
  public async getDeviceHealthReports(
    propertyId?: string,
    deviceTypes?: string[]
  ): Promise<DeviceHealthReport[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/device-health`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ propertyId, deviceTypes }),
      });

      if (!response.ok) {
        throw new Error('Failed to get device health reports');
      }

      const data = await response.json();
      return data.reports;
    } catch (error) {
      console.error('Failed to get device health reports:', error);
      return [];
    }
  }

  /**
   * Generate professional report
   */
  public async generateReport(
    config: {
      type: ProfessionalReport['type'];
      title: string;
      description: string;
      propertyId?: string;
      timeRange: { start: Date; end: Date };
      sections: string[];
      includeCharts: boolean;
      includeRecommendations: boolean;
      clientInfo: {
        name: string;
        property: string;
        contactInfo: string;
      };
      distribution: Array<{
        recipient: string;
        email: string;
        role: string;
      }>;
    }
  ): Promise<ProfessionalReport> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/generate-report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(config),
      });

      if (!response.ok) {
        throw new Error('Failed to generate report');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to generate report:', error);
      throw error;
    }
  }

  /**
   * Get maintenance schedule
   */
  public async getMaintenanceSchedule(
    propertyId?: string,
    timeRange?: { start: Date; end: Date }
  ): Promise<MaintenanceSchedule[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/maintenance-schedule`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ propertyId, timeRange }),
      });

      if (!response.ok) {
        throw new Error('Failed to get maintenance schedule');
      }

      const data = await response.json();
      return data.schedule;
    } catch (error) {
      console.error('Failed to get maintenance schedule:', error);
      return [];
    }
  }

  /**
   * Schedule maintenance
   */
  public async scheduleMaintenance(
    maintenance: {
      deviceId: string;
      maintenanceType: MaintenanceSchedule['maintenanceType'];
      priority: MaintenanceSchedule['priority'];
      scheduledDate: Date;
      estimatedDuration: number;
      tasks: Array<{
        description: string;
        estimated_time: number;
        parts_required: Array<{
          name: string;
          quantity: number;
          cost: number;
        }>;
      }>;
      technicianId?: string;
      notes?: string;
    }
  ): Promise<MaintenanceSchedule> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/schedule-maintenance`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(maintenance),
      });

      if (!response.ok) {
        throw new Error('Failed to schedule maintenance');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to schedule maintenance:', error);
      throw error;
    }
  }

  /**
   * Get ROI metrics and projections
   */
  public async getROIMetrics(
    propertyId?: string,
    timeframe?: number // years
  ): Promise<ROIMetrics> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/roi-metrics`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ propertyId, timeframe: timeframe || 10 }),
      });

      if (!response.ok) {
        throw new Error('Failed to get ROI metrics');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get ROI metrics:', error);
      throw error;
    }
  }

  /**
   * Export analytics data
   */
  public async exportAnalytics(
    config: {
      type: 'performance' | 'energy' | 'maintenance' | 'roi' | 'comprehensive';
      format: 'csv' | 'excel' | 'pdf' | 'json';
      timeRange: { start: Date; end: Date };
      propertyId?: string;
      includeCharts: boolean;
    }
  ): Promise<{
    downloadUrl: string;
    filename: string;
    size: number;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/export`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(config),
      });

      if (!response.ok) {
        throw new Error('Failed to export analytics');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to export analytics:', error);
      throw error;
    }
  }

  /**
   * Set up custom alerts
   */
  public async createAlert(
    alert: {
      name: string;
      description: string;
      metric: string;
      condition: 'greater_than' | 'less_than' | 'equals' | 'not_equals';
      threshold: number;
      severity: 'info' | 'warning' | 'error' | 'critical';
      propertyId?: string;
      deviceId?: string;
      recipients: Array<{
        email: string;
        sms?: string;
        pushNotification: boolean;
      }>;
      frequency: 'immediate' | 'hourly' | 'daily' | 'weekly';
      enabled: boolean;
    }
  ): Promise<string> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/alerts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(alert),
      });

      if (!response.ok) {
        throw new Error('Failed to create alert');
      }

      const data = await response.json();
      return data.alertId;
    } catch (error) {
      console.error('Failed to create alert:', error);
      throw error;
    }
  }

  /**
   * Get dashboard configuration
   */
  public async getDashboardConfig(userId: string): Promise<{
    widgets: Array<{
      id: string;
      type: string;
      title: string;
      position: { x: number; y: number; w: number; h: number };
      config: Record<string, any>;
    }>;
    layout: string;
    refreshInterval: number;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/dashboard-config/${userId}`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get dashboard config');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get dashboard config:', error);
      return {
        widgets: [],
        layout: 'default',
        refreshInterval: 30000,
      };
    }
  }

  /**
   * Update dashboard configuration
   */
  public async updateDashboardConfig(
    userId: string,
    config: {
      widgets: Array<{
        id: string;
        type: string;
        title: string;
        position: { x: number; y: number; w: number; h: number };
        config: Record<string, any>;
      }>;
      layout: string;
      refreshInterval: number;
    }
  ): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/dashboard-config/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify(config),
      });

      if (!response.ok) {
        throw new Error('Failed to update dashboard config');
      }
    } catch (error) {
      console.error('Failed to update dashboard config:', error);
      throw error;
    }
  }

  /**
   * Get comparative benchmarks
   */
  public async getBenchmarks(
    propertyId: string,
    benchmarkType: 'energy' | 'performance' | 'costs' | 'maintenance'
  ): Promise<{
    yourProperty: number;
    industryAverage: number;
    topPerformers: number;
    percentile: number;
    recommendations: string[];
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analytics/benchmarks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ propertyId, benchmarkType }),
      });

      if (!response.ok) {
        throw new Error('Failed to get benchmarks');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get benchmarks:', error);
      throw error;
    }
  }

  // Real-time data getters
  public getRealtimeMetrics(type: string): any {
    return this.metricsCache.get(type);
  }

  public subscribeToRealtimeUpdates(callback: (type: string, data: any) => void): void {
    // Store callback for realtime updates
    this.handleRealtimeUpdate = (data: any) => {
      this.metricsCache.set(data.type, data.payload);
      callback(data.type, data.payload);
    };
  }

  /**
   * Cleanup resources
   */
  public destroy(): void {
    if (this.realtimeConnection) {
      this.realtimeConnection.close();
      this.realtimeConnection = null;
    }
    this.metricsCache.clear();
  }
}

// Export singleton instance
export const analyticsService = new AnalyticsService();
export default analyticsService;