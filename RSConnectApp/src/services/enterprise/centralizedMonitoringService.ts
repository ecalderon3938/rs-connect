import { EventEmitter } from 'events';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface MonitoringDashboard {
  id: string;
  name: string;
  type: 'executive' | 'operations' | 'maintenance' | 'security' | 'energy' | 'compliance';
  layout: DashboardLayout;
  permissions: {
    viewLevel: 'read' | 'write' | 'admin';
    userRoles: string[];
    buildingScope: string[];
  };
  refreshInterval: number;
  createdAt: Date;
  lastModified: Date;
}

export interface DashboardLayout {
  widgets: DashboardWidget[];
  columns: number;
  theme: 'light' | 'dark' | 'auto';
}

export interface DashboardWidget {
  id: string;
  type: 'metric' | 'chart' | 'table' | 'map' | 'alert' | 'status' | 'kpi';
  title: string;
  dataSource: string;
  position: { x: number; y: number; width: number; height: number };
  configuration: WidgetConfiguration;
  filters?: DataFilter[];
}

export interface WidgetConfiguration {
  chartType?: 'line' | 'bar' | 'pie' | 'gauge' | 'heatmap';
  timeRange?: 'last_hour' | 'last_day' | 'last_week' | 'last_month' | 'custom';
  aggregation?: 'sum' | 'average' | 'min' | 'max' | 'count';
  threshold?: { warning: number; critical: number };
  colors?: string[];
  showLegend?: boolean;
  showTooltips?: boolean;
}

export interface DataFilter {
  field: string;
  operator: 'equals' | 'contains' | 'greater_than' | 'less_than' | 'between';
  value: any;
}

export interface RealTimeMetric {
  id: string;
  name: string;
  category: 'energy' | 'occupancy' | 'environment' | 'security' | 'maintenance' | 'system';
  value: number;
  unit: string;
  trend: 'up' | 'down' | 'stable';
  changePercent: number;
  timestamp: Date;
  buildingId: string;
  zoneId?: string;
  status: 'normal' | 'warning' | 'critical';
  thresholds: {
    warning: number;
    critical: number;
  };
}

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  category: 'energy' | 'security' | 'maintenance' | 'occupancy' | 'environment' | 'system';
  condition: {
    metric: string;
    operator: 'greater_than' | 'less_than' | 'equals' | 'between';
    value: number | [number, number];
    duration: number;
  };
  severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
  notifications: {
    email: string[];
    sms: string[];
    push: boolean;
    webhook?: string;
  };
  escalation: {
    level: number;
    delay: number;
    recipients: string[];
  }[];
  suppressionRules?: {
    timeWindows: { start: string; end: string }[];
    conditions: string[];
  };
  createdAt: Date;
}

export interface MonitoringAlert {
  id: string;
  ruleId: string;
  title: string;
  message: string;
  category: AlertRule['category'];
  severity: AlertRule['severity'];
  status: 'active' | 'acknowledged' | 'resolved' | 'suppressed';
  buildingId: string;
  zoneId?: string;
  triggeredAt: Date;
  acknowledgedAt?: Date;
  acknowledgedBy?: string;
  resolvedAt?: Date;
  resolvedBy?: string;
  escalationLevel: number;
  metadata: {
    triggerValue: number;
    threshold: number;
    context: any;
  };
}

export interface ComplianceReport {
  id: string;
  type: 'energy' | 'safety' | 'accessibility' | 'environmental' | 'security';
  title: string;
  period: {
    start: Date;
    end: Date;
  };
  buildings: string[];
  status: 'compliant' | 'warning' | 'non_compliant' | 'pending';
  score: number;
  sections: ComplianceSection[];
  recommendations: string[];
  generatedAt: Date;
  dueDate?: Date;
}

export interface ComplianceSection {
  name: string;
  requirement: string;
  status: 'compliant' | 'warning' | 'non_compliant' | 'not_applicable';
  score: number;
  evidence: string[];
  issues: string[];
  remediation: string[];
}

export interface SystemHealthMetrics {
  overall: {
    score: number;
    status: 'healthy' | 'degraded' | 'critical';
    uptime: number;
  };
  components: {
    name: string;
    status: 'online' | 'degraded' | 'offline';
    responseTime: number;
    errorRate: number;
    lastCheck: Date;
  }[];
  performance: {
    cpu: number;
    memory: number;
    disk: number;
    network: number;
  };
  connectivity: {
    building: string;
    devicesOnline: number;
    devicesTotal: number;
    networkLatency: number;
    signalStrength: number;
  }[];
}

class CentralizedMonitoringService extends EventEmitter {
  private dashboards: Map<string, MonitoringDashboard> = new Map();
  private widgets: Map<string, DashboardWidget> = new Map();
  private realTimeMetrics: Map<string, RealTimeMetric[]> = new Map();
  private alertRules: Map<string, AlertRule> = new Map();
  private activeAlerts: Map<string, MonitoringAlert> = new Map();
  private complianceReports: ComplianceReport[] = [];
  private systemHealth: SystemHealthMetrics | null = null;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private dataCollectionInterval: NodeJS.Timeout | null = null;

  async initialize(): Promise<void> {
    await this.loadPersistedData();
    await this.initializeDefaultDashboards();
    await this.initializeDefaultAlertRules();
    await this.startRealTimeMonitoring();
    await this.startDataCollection();
    this.emit('monitoringServiceInitialized');
  }

  async createDashboard(dashboard: Omit<MonitoringDashboard, 'id' | 'createdAt' | 'lastModified'>): Promise<MonitoringDashboard> {
    const newDashboard: MonitoringDashboard = {
      ...dashboard,
      id: `dashboard_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date(),
      lastModified: new Date()
    };

    this.dashboards.set(newDashboard.id, newDashboard);
    await this.persistData();
    this.emit('dashboardCreated', newDashboard);
    
    return newDashboard;
  }

  async createAlertRule(rule: Omit<AlertRule, 'id' | 'createdAt'>): Promise<AlertRule> {
    const newRule: AlertRule = {
      ...rule,
      id: `rule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date()
    };

    this.alertRules.set(newRule.id, newRule);
    await this.persistData();
    this.emit('alertRuleCreated', newRule);
    
    return newRule;
  }

  async collectRealTimeMetrics(buildingId: string): Promise<RealTimeMetric[]> {
    const metrics: RealTimeMetric[] = [
      {
        id: `${buildingId}_energy_consumption`,
        name: 'Energy Consumption',
        category: 'energy',
        value: Math.floor(Math.random() * 500) + 800,
        unit: 'kW',
        trend: ['up', 'down', 'stable'][Math.floor(Math.random() * 3)] as any,
        changePercent: (Math.random() - 0.5) * 20,
        timestamp: new Date(),
        buildingId,
        status: 'normal',
        thresholds: { warning: 1200, critical: 1500 }
      },
      {
        id: `${buildingId}_occupancy`,
        name: 'Current Occupancy',
        category: 'occupancy',
        value: Math.floor(Math.random() * 400) + 100,
        unit: 'people',
        trend: ['up', 'down', 'stable'][Math.floor(Math.random() * 3)] as any,
        changePercent: (Math.random() - 0.5) * 30,
        timestamp: new Date(),
        buildingId,
        status: 'normal',
        thresholds: { warning: 450, critical: 500 }
      },
      {
        id: `${buildingId}_temperature`,
        name: 'Average Temperature',
        category: 'environment',
        value: Math.floor(Math.random() * 8) + 20,
        unit: '°C',
        trend: ['up', 'down', 'stable'][Math.floor(Math.random() * 3)] as any,
        changePercent: (Math.random() - 0.5) * 10,
        timestamp: new Date(),
        buildingId,
        status: 'normal',
        thresholds: { warning: 26, critical: 30 }
      },
      {
        id: `${buildingId}_security_score`,
        name: 'Security Score',
        category: 'security',
        value: Math.floor(Math.random() * 20) + 80,
        unit: '%',
        trend: ['up', 'down', 'stable'][Math.floor(Math.random() * 3)] as any,
        changePercent: (Math.random() - 0.5) * 5,
        timestamp: new Date(),
        buildingId,
        status: 'normal',
        thresholds: { warning: 70, critical: 60 }
      }
    ];

    this.realTimeMetrics.set(buildingId, metrics);
    await this.evaluateMetricsForAlerts(metrics);
    this.emit('metricsCollected', { buildingId, metrics });
    
    return metrics;
  }

  async generateComplianceReport(type: ComplianceReport['type'], buildingIds: string[]): Promise<ComplianceReport> {
    const sections: ComplianceSection[] = [
      {
        name: 'Energy Efficiency Standards',
        requirement: 'Maintain energy efficiency above 75%',
        status: 'compliant',
        score: 85,
        evidence: ['Monthly energy reports', 'Equipment efficiency logs'],
        issues: [],
        remediation: []
      },
      {
        name: 'Safety System Testing',
        requirement: 'Monthly fire safety system testing',
        status: 'warning',
        score: 70,
        evidence: ['Test logs from last 11 months'],
        issues: ['Missing test report for Building C'],
        remediation: ['Schedule immediate test for Building C', 'Update testing schedule']
      },
      {
        name: 'Access Control Compliance',
        requirement: 'Quarterly access control audit',
        status: 'compliant',
        score: 95,
        evidence: ['Quarterly audit reports', 'Access log analysis'],
        issues: [],
        remediation: []
      }
    ];

    const report: ComplianceReport = {
      id: `report_${Date.now()}_${type}`,
      type,
      title: `${type.charAt(0).toUpperCase() + type.slice(1)} Compliance Report`,
      period: {
        start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        end: new Date()
      },
      buildings: buildingIds,
      status: sections.some(s => s.status === 'non_compliant') ? 'non_compliant' :
              sections.some(s => s.status === 'warning') ? 'warning' : 'compliant',
      score: sections.reduce((sum, s) => sum + s.score, 0) / sections.length,
      sections,
      recommendations: [
        'Implement automated compliance monitoring',
        'Schedule regular compliance training',
        'Update documentation procedures'
      ],
      generatedAt: new Date(),
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    };

    this.complianceReports.push(report);
    await this.persistData();
    this.emit('complianceReportGenerated', report);
    
    return report;
  }

  async getSystemHealth(): Promise<SystemHealthMetrics> {
    const health: SystemHealthMetrics = {
      overall: {
        score: Math.floor(Math.random() * 20) + 80,
        status: 'healthy',
        uptime: 99.8
      },
      components: [
        {
          name: 'Database',
          status: 'online',
          responseTime: Math.floor(Math.random() * 50) + 10,
          errorRate: Math.random() * 0.5,
          lastCheck: new Date()
        },
        {
          name: 'API Gateway',
          status: 'online',
          responseTime: Math.floor(Math.random() * 100) + 50,
          errorRate: Math.random() * 1.0,
          lastCheck: new Date()
        },
        {
          name: 'Message Queue',
          status: 'online',
          responseTime: Math.floor(Math.random() * 20) + 5,
          errorRate: Math.random() * 0.1,
          lastCheck: new Date()
        }
      ],
      performance: {
        cpu: Math.floor(Math.random() * 30) + 20,
        memory: Math.floor(Math.random() * 40) + 30,
        disk: Math.floor(Math.random() * 20) + 10,
        network: Math.floor(Math.random() * 50) + 25
      },
      connectivity: [
        {
          building: 'building_1',
          devicesOnline: Math.floor(Math.random() * 50) + 180,
          devicesTotal: 200,
          networkLatency: Math.floor(Math.random() * 20) + 5,
          signalStrength: Math.floor(Math.random() * 20) + 80
        },
        {
          building: 'building_2',
          devicesOnline: Math.floor(Math.random() * 30) + 140,
          devicesTotal: 150,
          networkLatency: Math.floor(Math.random() * 30) + 10,
          signalStrength: Math.floor(Math.random() * 25) + 75
        }
      ]
    };

    this.systemHealth = health;
    this.emit('systemHealthUpdated', health);
    
    return health;
  }

  async getDashboardData(dashboardId: string): Promise<any> {
    const dashboard = this.dashboards.get(dashboardId);
    if (!dashboard) {
      throw new Error(`Dashboard not found: ${dashboardId}`);
    }

    const widgetData: { [widgetId: string]: any } = {};

    for (const widget of dashboard.layout.widgets) {
      widgetData[widget.id] = await this.getWidgetData(widget);
    }

    return {
      dashboard,
      data: widgetData,
      lastUpdated: new Date()
    };
  }

  private async getWidgetData(widget: DashboardWidget): Promise<any> {
    switch (widget.type) {
      case 'metric':
        return {
          value: Math.floor(Math.random() * 1000) + 100,
          trend: Math.random() > 0.5 ? 'up' : 'down',
          change: (Math.random() - 0.5) * 20
        };
      
      case 'chart':
        return {
          labels: Array.from({ length: 24 }, (_, i) => `${i}:00`),
          datasets: [{
            label: widget.title,
            data: Array.from({ length: 24 }, () => Math.floor(Math.random() * 100) + 50)
          }]
        };
      
      case 'table':
        return {
          headers: ['Building', 'Status', 'Efficiency', 'Alerts'],
          rows: Array.from({ length: 5 }, (_, i) => [
            `Building ${i + 1}`,
            ['Online', 'Warning', 'Offline'][Math.floor(Math.random() * 3)],
            `${Math.floor(Math.random() * 30) + 70}%`,
            Math.floor(Math.random() * 10)
          ])
        };
      
      case 'status':
        return {
          status: ['online', 'warning', 'critical'][Math.floor(Math.random() * 3)],
          details: `Last updated: ${new Date().toLocaleTimeString()}`
        };
      
      default:
        return { message: 'Widget data not available' };
    }
  }

  private async evaluateMetricsForAlerts(metrics: RealTimeMetric[]): Promise<void> {
    for (const metric of metrics) {
      const applicableRules = Array.from(this.alertRules.values())
        .filter(rule => rule.enabled && rule.condition.metric === metric.name);

      for (const rule of applicableRules) {
        const shouldTrigger = this.evaluateAlertCondition(rule.condition, metric.value);
        
        if (shouldTrigger) {
          const existingAlert = Array.from(this.activeAlerts.values())
            .find(alert => alert.ruleId === rule.id && alert.buildingId === metric.buildingId);

          if (!existingAlert) {
            await this.createAlert(rule, metric);
          }
        }
      }
    }
  }

  private evaluateAlertCondition(condition: AlertRule['condition'], value: number): boolean {
    switch (condition.operator) {
      case 'greater_than':
        return value > condition.value as number;
      case 'less_than':
        return value < condition.value as number;
      case 'equals':
        return value === condition.value;
      case 'between':
        const [min, max] = condition.value as [number, number];
        return value >= min && value <= max;
      default:
        return false;
    }
  }

  private async createAlert(rule: AlertRule, metric: RealTimeMetric): Promise<void> {
    const alert: MonitoringAlert = {
      id: `alert_${Date.now()}_${rule.id}`,
      ruleId: rule.id,
      title: `${rule.name} - ${metric.buildingId}`,
      message: `${rule.description} (Current value: ${metric.value}${metric.unit})`,
      category: rule.category,
      severity: rule.severity,
      status: 'active',
      buildingId: metric.buildingId,
      zoneId: metric.zoneId,
      triggeredAt: new Date(),
      escalationLevel: 0,
      metadata: {
        triggerValue: metric.value,
        threshold: rule.condition.value as number,
        context: { metric: metric.name, unit: metric.unit }
      }
    };

    this.activeAlerts.set(alert.id, alert);
    this.emit('alertTriggered', alert);
    
    if (rule.notifications.push) {
      this.emit('pushNotification', alert);
    }
  }

  private async initializeDefaultDashboards(): Promise<void> {
    if (this.dashboards.size === 0) {
      await this.createExecutiveDashboard();
      await this.createOperationsDashboard();
      await this.createEnergyDashboard();
    }
  }

  private async createExecutiveDashboard(): Promise<void> {
    await this.createDashboard({
      name: 'Executive Overview',
      type: 'executive',
      layout: {
        widgets: [
          {
            id: 'exec_kpi_1',
            type: 'kpi',
            title: 'Total Energy Consumption',
            dataSource: 'energy_metrics',
            position: { x: 0, y: 0, width: 3, height: 2 },
            configuration: { timeRange: 'last_day' }
          },
          {
            id: 'exec_chart_1',
            type: 'chart',
            title: 'Building Efficiency Trends',
            dataSource: 'efficiency_metrics',
            position: { x: 3, y: 0, width: 6, height: 4 },
            configuration: { chartType: 'line', timeRange: 'last_week' }
          }
        ],
        columns: 12,
        theme: 'light'
      },
      permissions: {
        viewLevel: 'read',
        userRoles: ['executive', 'manager'],
        buildingScope: ['all']
      },
      refreshInterval: 300000
    });
  }

  private async createOperationsDashboard(): Promise<void> {
    await this.createDashboard({
      name: 'Operations Center',
      type: 'operations',
      layout: {
        widgets: [
          {
            id: 'ops_map_1',
            type: 'map',
            title: 'Building Status Map',
            dataSource: 'building_status',
            position: { x: 0, y: 0, width: 8, height: 6 },
            configuration: {}
          },
          {
            id: 'ops_alert_1',
            type: 'alert',
            title: 'Active Alerts',
            dataSource: 'alert_feed',
            position: { x: 8, y: 0, width: 4, height: 6 },
            configuration: {}
          }
        ],
        columns: 12,
        theme: 'dark'
      },
      permissions: {
        viewLevel: 'write',
        userRoles: ['operator', 'technician'],
        buildingScope: ['assigned']
      },
      refreshInterval: 30000
    });
  }

  private async createEnergyDashboard(): Promise<void> {
    await this.createDashboard({
      name: 'Energy Management',
      type: 'energy',
      layout: {
        widgets: [
          {
            id: 'energy_gauge_1',
            type: 'metric',
            title: 'Current Demand',
            dataSource: 'energy_demand',
            position: { x: 0, y: 0, width: 3, height: 3 },
            configuration: { chartType: 'gauge' }
          },
          {
            id: 'energy_chart_1',
            type: 'chart',
            title: 'Consumption by Building',
            dataSource: 'energy_consumption',
            position: { x: 3, y: 0, width: 9, height: 3 },
            configuration: { chartType: 'bar' }
          }
        ],
        columns: 12,
        theme: 'light'
      },
      permissions: {
        viewLevel: 'write',
        userRoles: ['energy_manager', 'facilities'],
        buildingScope: ['all']
      },
      refreshInterval: 60000
    });
  }

  private async initializeDefaultAlertRules(): Promise<void> {
    if (this.alertRules.size === 0) {
      await this.createAlertRule({
        name: 'High Energy Consumption',
        description: 'Energy consumption exceeds normal thresholds',
        category: 'energy',
        condition: {
          metric: 'Energy Consumption',
          operator: 'greater_than',
          value: 1200,
          duration: 300
        },
        severity: 'high',
        enabled: true,
        notifications: {
          email: ['facilities@company.com'],
          sms: ['+1234567890'],
          push: true
        },
        escalation: [
          { level: 1, delay: 900, recipients: ['manager@company.com'] },
          { level: 2, delay: 1800, recipients: ['director@company.com'] }
        ]
      });

      await this.createAlertRule({
        name: 'High Occupancy',
        description: 'Building occupancy approaching capacity limits',
        category: 'occupancy',
        condition: {
          metric: 'Current Occupancy',
          operator: 'greater_than',
          value: 450,
          duration: 600
        },
        severity: 'medium',
        enabled: true,
        notifications: {
          email: ['security@company.com'],
          sms: [],
          push: true
        },
        escalation: []
      });
    }
  }

  private async startRealTimeMonitoring(): Promise<void> {
    this.monitoringInterval = setInterval(async () => {
      await this.getSystemHealth();
      
      const buildingIds = ['building_1', 'building_2', 'building_3'];
      for (const buildingId of buildingIds) {
        await this.collectRealTimeMetrics(buildingId);
      }
    }, 30000);
  }

  private async startDataCollection(): Promise<void> {
    this.dataCollectionInterval = setInterval(async () => {
      const complianceTypes: ComplianceReport['type'][] = ['energy', 'safety', 'security'];
      const randomType = complianceTypes[Math.floor(Math.random() * complianceTypes.length)];
      
      if (Math.random() > 0.9) {
        await this.generateComplianceReport(randomType, ['building_1', 'building_2']);
      }
    }, 600000);
  }

  private async loadPersistedData(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem('centralizedMonitoring');
      if (data) {
        const parsed = JSON.parse(data);
        
        if (parsed.dashboards) {
          parsed.dashboards.forEach((dashboard: MonitoringDashboard) => {
            this.dashboards.set(dashboard.id, dashboard);
          });
        }
        
        if (parsed.alertRules) {
          parsed.alertRules.forEach((rule: AlertRule) => {
            this.alertRules.set(rule.id, rule);
          });
        }
        
        this.complianceReports = parsed.complianceReports || [];
      }
    } catch (error) {
      console.error('Failed to load persisted monitoring data:', error);
    }
  }

  private async persistData(): Promise<void> {
    try {
      const data = {
        dashboards: Array.from(this.dashboards.values()),
        alertRules: Array.from(this.alertRules.values()),
        complianceReports: this.complianceReports.slice(-50),
        lastUpdated: new Date().toISOString()
      };
      await AsyncStorage.setItem('centralizedMonitoring', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to persist monitoring data:', error);
    }
  }

  async shutdown(): Promise<void> {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    
    if (this.dataCollectionInterval) {
      clearInterval(this.dataCollectionInterval);
      this.dataCollectionInterval = null;
    }
    
    await this.persistData();
    this.emit('monitoringServiceShutdown');
  }

  getDashboards(): MonitoringDashboard[] {
    return Array.from(this.dashboards.values());
  }

  getActiveAlerts(): MonitoringAlert[] {
    return Array.from(this.activeAlerts.values());
  }

  getComplianceReports(): ComplianceReport[] {
    return this.complianceReports.slice().reverse();
  }

  getRealTimeMetrics(buildingId?: string): RealTimeMetric[] {
    if (buildingId) {
      return this.realTimeMetrics.get(buildingId) || [];
    }
    
    return Array.from(this.realTimeMetrics.values()).flat();
  }
}

export const centralizedMonitoringService = new CentralizedMonitoringService();