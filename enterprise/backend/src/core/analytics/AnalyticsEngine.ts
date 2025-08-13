import { EventEmitter } from 'events';
import { Logger } from 'winston';
import { DatabaseConnection } from '../database/DatabaseConnection';
import { TenantManager } from '../multi-tenant/TenantManager';
import { PropertyManager } from '../multi-site/PropertyManager';
import { RoleManager } from '../access-control/RoleManager';

/**
 * Professional Analytics Engine
 * Provides comprehensive insights and reporting for enterprise smart home management
 */
export class AnalyticsEngine extends EventEmitter {
  private logger: Logger;
  private db: DatabaseConnection;
  private tenantManager: TenantManager;
  private propertyManager: PropertyManager;
  private roleManager: RoleManager;
  private metricsCache: Map<string, CachedMetrics> = new Map();
  private reportCache: Map<string, CachedReport> = new Map();

  constructor(
    logger: Logger,
    db: DatabaseConnection,
    tenantManager: TenantManager,
    propertyManager: PropertyManager,
    roleManager: RoleManager
  ) {
    super();
    this.logger = logger;
    this.db = db;
    this.tenantManager = tenantManager;
    this.propertyManager = propertyManager;
    this.roleManager = roleManager;
  }

  /**
   * Initialize analytics engine
   */
  async initialize(): Promise<void> {
    this.logger.info('Initializing Professional Analytics Engine');
    
    try {
      await this.setupAnalyticsTables();
      await this.initializeDataCollectors();
      await this.setupReportingSchedules();
      
      this.emit('initialized');
      this.logger.info('Analytics engine initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize analytics engine:', error);
      throw error;
    }
  }

  /**
   * Generate comprehensive dashboard for tenant
   */
  async generateTenantDashboard(
    tenantId: string,
    userId: string,
    timeRange: TimeRange,
    options: DashboardOptions = {}
  ): Promise<TenantDashboard> {
    this.logger.info('Generating tenant dashboard:', { tenantId, timeRange });

    try {
      // Verify user permissions
      const hasAccess = await this.roleManager.hasPermission(
        userId, tenantId, 'analytics:read'
      );
      if (!hasAccess) {
        throw new Error('Insufficient permissions for analytics access');
      }

      // Get tenant properties
      const properties = await this.propertyManager.listTenantProperties(tenantId);
      const propertyIds = properties.map(p => p.propertyId);

      // Generate dashboard sections
      const [
        overview,
        energyMetrics,
        deviceMetrics,
        securityMetrics,
        utilizationMetrics,
        costMetrics,
        alertsMetrics,
        performanceMetrics
      ] = await Promise.all([
        this.generateOverviewMetrics(tenantId, propertyIds, timeRange),
        this.generateEnergyMetrics(tenantId, propertyIds, timeRange),
        this.generateDeviceMetrics(tenantId, propertyIds, timeRange),
        this.generateSecurityMetrics(tenantId, propertyIds, timeRange),
        this.generateUtilizationMetrics(tenantId, propertyIds, timeRange),
        this.generateCostMetrics(tenantId, propertyIds, timeRange),
        this.generateAlertsMetrics(tenantId, propertyIds, timeRange),
        this.generatePerformanceMetrics(tenantId, propertyIds, timeRange)
      ]);

      const dashboard: TenantDashboard = {
        tenantId,
        generatedAt: new Date(),
        timeRange,
        propertyCount: properties.length,
        overview,
        energyMetrics,
        deviceMetrics,
        securityMetrics,
        utilizationMetrics,
        costMetrics,
        alertsMetrics,
        performanceMetrics,
        insights: await this.generateInsights(tenantId, propertyIds, timeRange),
        recommendations: await this.generateRecommendations(tenantId, propertyIds, timeRange)
      };

      // Cache dashboard
      this.cacheDashboard(tenantId, dashboard);

      this.emit('dashboardGenerated', { tenantId, userId, dashboard });
      return dashboard;
    } catch (error) {
      this.logger.error('Failed to generate tenant dashboard:', { tenantId, error });
      throw error;
    }
  }

  /**
   * Generate property-specific dashboard
   */
  async generatePropertyDashboard(
    tenantId: string,
    propertyId: string,
    userId: string,
    timeRange: TimeRange
  ): Promise<PropertyDashboard> {
    this.logger.info('Generating property dashboard:', { tenantId, propertyId, timeRange });

    try {
      // Verify user permissions
      const hasAccess = await this.roleManager.hasPermission(
        userId, tenantId, 'analytics:read', { propertyId }
      );
      if (!hasAccess) {
        throw new Error('Insufficient permissions for property analytics');
      }

      // Get property configuration
      const property = await this.propertyManager.getProperty(propertyId);
      if (!property || property.tenantId !== tenantId) {
        throw new Error('Property not found or access denied');
      }

      // Generate property-specific metrics
      const [
        overview,
        energyMetrics,
        deviceMetrics,
        securityMetrics,
        spaceUtilization,
        environmentalMetrics,
        operationalMetrics
      ] = await Promise.all([
        this.generatePropertyOverview(propertyId, timeRange),
        this.generatePropertyEnergyMetrics(propertyId, timeRange),
        this.generatePropertyDeviceMetrics(propertyId, timeRange),
        this.generatePropertySecurityMetrics(propertyId, timeRange),
        this.generateSpaceUtilization(propertyId, timeRange),
        this.generateEnvironmentalMetrics(propertyId, timeRange),
        this.generateOperationalMetrics(propertyId, timeRange)
      ]);

      const dashboard: PropertyDashboard = {
        propertyId,
        tenantId,
        generatedAt: new Date(),
        timeRange,
        property: {
          name: property.name,
          type: property.type,
          address: property.address
        },
        overview,
        energyMetrics,
        deviceMetrics,
        securityMetrics,
        spaceUtilization,
        environmentalMetrics,
        operationalMetrics,
        insights: await this.generatePropertyInsights(propertyId, timeRange),
        recommendations: await this.generatePropertyRecommendations(propertyId, timeRange)
      };

      this.emit('propertyDashboardGenerated', { tenantId, propertyId, userId, dashboard });
      return dashboard;
    } catch (error) {
      this.logger.error('Failed to generate property dashboard:', { tenantId, propertyId, error });
      throw error;
    }
  }

  /**
   * Generate executive report
   */
  async generateExecutiveReport(
    tenantId: string,
    userId: string,
    reportType: ExecutiveReportType,
    timeRange: TimeRange,
    options: ReportOptions = {}
  ): Promise<ExecutiveReport> {
    this.logger.info('Generating executive report:', { tenantId, reportType, timeRange });

    try {
      // Verify executive-level permissions
      const hasAccess = await this.roleManager.hasPermission(
        userId, tenantId, 'analytics:executive'
      );
      if (!hasAccess) {
        throw new Error('Insufficient permissions for executive reports');
      }

      const report: ExecutiveReport = {
        reportId: `exec_${reportType}_${tenantId}_${Date.now()}`,
        tenantId,
        reportType,
        generatedAt: new Date(),
        timeRange,
        generatedBy: userId,
        executiveSummary: await this.generateExecutiveSummary(tenantId, reportType, timeRange),
        keyMetrics: await this.generateKeyMetrics(tenantId, reportType, timeRange),
        trends: await this.generateTrendAnalysis(tenantId, reportType, timeRange),
        benchmarks: await this.generateBenchmarks(tenantId, reportType, timeRange),
        riskAssessment: await this.generateRiskAssessment(tenantId, timeRange),
        recommendations: await this.generateExecutiveRecommendations(tenantId, reportType, timeRange),
        appendices: options.includeAppendices ? await this.generateAppendices(tenantId, reportType, timeRange) : []
      };

      // Store report for future reference
      await this.storeExecutiveReport(report);

      this.emit('executiveReportGenerated', { tenantId, userId, report });
      return report;
    } catch (error) {
      this.logger.error('Failed to generate executive report:', { tenantId, reportType, error });
      throw error;
    }
  }

  /**
   * Generate custom analytics report
   */
  async generateCustomReport(
    tenantId: string,
    userId: string,
    reportConfig: CustomReportConfig
  ): Promise<CustomReport> {
    this.logger.info('Generating custom report:', { tenantId, reportConfig });

    try {
      // Verify permissions for requested metrics
      await this.validateReportPermissions(userId, tenantId, reportConfig);

      // Build report based on configuration
      const datasets = await this.buildCustomDatasets(tenantId, reportConfig);
      const visualizations = await this.generateVisualizations(datasets, reportConfig);
      const analysis = await this.performCustomAnalysis(datasets, reportConfig);

      const report: CustomReport = {
        reportId: `custom_${tenantId}_${Date.now()}`,
        tenantId,
        config: reportConfig,
        generatedAt: new Date(),
        generatedBy: userId,
        datasets,
        visualizations,
        analysis,
        metadata: {
          processingTime: Date.now() - performance.now(),
          dataPoints: this.countDataPoints(datasets),
          sources: this.getDataSources(reportConfig)
        }
      };

      // Cache report if requested
      if (reportConfig.cacheReport) {
        await this.cacheCustomReport(report);
      }

      this.emit('customReportGenerated', { tenantId, userId, report });
      return report;
    } catch (error) {
      this.logger.error('Failed to generate custom report:', { tenantId, error });
      throw error;
    }
  }

  /**
   * Generate real-time alerts and notifications
   */
  async generateRealTimeAlerts(
    tenantId: string,
    alertConfigs: AlertConfiguration[]
  ): Promise<AlertNotification[]> {
    const alerts: AlertNotification[] = [];

    try {
      for (const config of alertConfigs) {
        const alertData = await this.evaluateAlertCondition(tenantId, config);
        
        if (alertData.triggered) {
          const alert: AlertNotification = {
            alertId: `alert_${config.alertId}_${Date.now()}`,
            tenantId,
            propertyId: config.propertyId,
            alertType: config.alertType,
            severity: alertData.severity,
            title: alertData.title,
            message: alertData.message,
            triggeredAt: new Date(),
            data: alertData.data,
            actionRequired: alertData.actionRequired,
            recommendedActions: alertData.recommendedActions || []
          };

          alerts.push(alert);
          
          // Send notifications based on severity
          await this.sendAlertNotifications(alert, config.notificationSettings);
        }
      }

      if (alerts.length > 0) {
        this.emit('alertsGenerated', { tenantId, alerts });
      }

      return alerts;
    } catch (error) {
      this.logger.error('Failed to generate real-time alerts:', { tenantId, error });
      throw error;
    }
  }

  // Private helper methods for metric generation

  private async generateOverviewMetrics(
    tenantId: string,
    propertyIds: string[],
    timeRange: TimeRange
  ): Promise<OverviewMetrics> {
    const query = `
      SELECT 
        COUNT(DISTINCT d.device_id) as total_devices,
        COUNT(DISTINCT CASE WHEN d.status = 'online' THEN d.device_id END) as online_devices,
        COUNT(DISTINCT CASE WHEN d.last_seen > NOW() - INTERVAL '1 hour' THEN d.device_id END) as active_devices,
        COUNT(DISTINCT s.scene_id) as total_scenes,
        COUNT(DISTINCT CASE WHEN s.is_active = true THEN s.scene_id END) as active_scenes,
        COUNT(DISTINCT a.automation_id) as total_automations,
        COUNT(DISTINCT CASE WHEN a.is_enabled = true THEN a.automation_id END) as enabled_automations
      FROM properties p
      LEFT JOIN devices d ON p.property_id = d.property_id
      LEFT JOIN scenes s ON p.property_id = s.property_id
      LEFT JOIN automations a ON p.property_id = a.property_id
      WHERE p.tenant_id = $1 AND p.property_id = ANY($2)
    `;

    const result = await this.db.query(query, [tenantId, propertyIds]);
    const row = result.rows[0];

    return {
      totalDevices: parseInt(row.total_devices) || 0,
      onlineDevices: parseInt(row.online_devices) || 0,
      activeDevices: parseInt(row.active_devices) || 0,
      totalScenes: parseInt(row.total_scenes) || 0,
      activeScenes: parseInt(row.active_scenes) || 0,
      totalAutomations: parseInt(row.total_automations) || 0,
      enabledAutomations: parseInt(row.enabled_automations) || 0,
      systemHealth: this.calculateSystemHealth(row),
      lastUpdated: new Date()
    };
  }

  private async generateEnergyMetrics(
    tenantId: string,
    propertyIds: string[],
    timeRange: TimeRange
  ): Promise<EnergyMetrics> {
    const query = `
      SELECT 
        DATE_TRUNC('day', em.timestamp) as date,
        SUM(em.consumption_kwh) as daily_consumption,
        SUM(em.cost) as daily_cost,
        AVG(em.demand_kw) as avg_demand,
        MAX(em.demand_kw) as peak_demand,
        em.property_id
      FROM energy_metrics em
      JOIN properties p ON em.property_id = p.property_id
      WHERE p.tenant_id = $1 
        AND p.property_id = ANY($2)
        AND em.timestamp >= $3 
        AND em.timestamp <= $4
      GROUP BY DATE_TRUNC('day', em.timestamp), em.property_id
      ORDER BY date DESC
    `;

    const result = await this.db.query(query, [
      tenantId, 
      propertyIds, 
      timeRange.startDate, 
      timeRange.endDate
    ]);

    const dailyData = this.aggregateEnergyData(result.rows);
    const totalConsumption = dailyData.reduce((sum, day) => sum + day.consumption, 0);
    const totalCost = dailyData.reduce((sum, day) => sum + day.cost, 0);

    return {
      totalConsumption,
      totalCost,
      averageDailyConsumption: totalConsumption / Math.max(dailyData.length, 1),
      peakDemand: Math.max(...dailyData.map(d => d.peakDemand)),
      dailyTrends: dailyData,
      costPerKwh: totalCost / Math.max(totalConsumption, 1),
      efficiencyScore: await this.calculateEnergyEfficiency(tenantId, propertyIds, timeRange),
      carbonFootprint: await this.calculateCarbonFootprint(totalConsumption),
      lastUpdated: new Date()
    };
  }

  private async generateDeviceMetrics(
    tenantId: string,
    propertyIds: string[],
    timeRange: TimeRange
  ): Promise<DeviceMetrics> {
    const query = `
      SELECT 
        d.device_type,
        COUNT(*) as count,
        COUNT(CASE WHEN d.status = 'online' THEN 1 END) as online_count,
        AVG(dm.uptime_percentage) as avg_uptime,
        COUNT(CASE WHEN dm.error_count > 0 THEN 1 END) as devices_with_errors
      FROM devices d
      JOIN properties p ON d.property_id = p.property_id
      LEFT JOIN device_metrics dm ON d.device_id = dm.device_id 
        AND dm.timestamp >= $3 AND dm.timestamp <= $4
      WHERE p.tenant_id = $1 AND p.property_id = ANY($2)
      GROUP BY d.device_type
    `;

    const result = await this.db.query(query, [
      tenantId, 
      propertyIds, 
      timeRange.startDate, 
      timeRange.endDate
    ]);

    const deviceTypes = result.rows.map(row => ({
      type: row.device_type,
      count: parseInt(row.count),
      onlineCount: parseInt(row.online_count),
      uptimePercentage: parseFloat(row.avg_uptime) || 0,
      errorCount: parseInt(row.devices_with_errors) || 0
    }));

    const totalDevices = deviceTypes.reduce((sum, type) => sum + type.count, 0);
    const totalOnline = deviceTypes.reduce((sum, type) => sum + type.onlineCount, 0);

    return {
      totalDevices,
      onlineDevices: totalOnline,
      offlineDevices: totalDevices - totalOnline,
      deviceTypes,
      averageUptime: deviceTypes.reduce((sum, type) => sum + type.uptimePercentage, 0) / Math.max(deviceTypes.length, 1),
      errorRate: deviceTypes.reduce((sum, type) => sum + type.errorCount, 0) / Math.max(totalDevices, 1),
      reliabilityScore: await this.calculateDeviceReliability(deviceTypes),
      lastUpdated: new Date()
    };
  }

  private calculateSystemHealth(metrics: any): number {
    const deviceHealth = metrics.online_devices / Math.max(metrics.total_devices, 1);
    const automationHealth = metrics.enabled_automations / Math.max(metrics.total_automations, 1);
    return Math.round((deviceHealth + automationHealth) / 2 * 100);
  }
}

// Type definitions for analytics system
export interface TenantDashboard {
  tenantId: string;
  generatedAt: Date;
  timeRange: TimeRange;
  propertyCount: number;
  overview: OverviewMetrics;
  energyMetrics: EnergyMetrics;
  deviceMetrics: DeviceMetrics;
  securityMetrics: SecurityMetrics;
  utilizationMetrics: UtilizationMetrics;
  costMetrics: CostMetrics;
  alertsMetrics: AlertsMetrics;
  performanceMetrics: PerformanceMetrics;
  insights: Insight[];
  recommendations: Recommendation[];
}

export interface PropertyDashboard {
  propertyId: string;
  tenantId: string;
  generatedAt: Date;
  timeRange: TimeRange;
  property: PropertyInfo;
  overview: PropertyOverview;
  energyMetrics: EnergyMetrics;
  deviceMetrics: DeviceMetrics;
  securityMetrics: SecurityMetrics;
  spaceUtilization: SpaceUtilization;
  environmentalMetrics: EnvironmentalMetrics;
  operationalMetrics: OperationalMetrics;
  insights: Insight[];
  recommendations: Recommendation[];
}

export interface ExecutiveReport {
  reportId: string;
  tenantId: string;
  reportType: ExecutiveReportType;
  generatedAt: Date;
  timeRange: TimeRange;
  generatedBy: string;
  executiveSummary: ExecutiveSummary;
  keyMetrics: KeyMetric[];
  trends: TrendAnalysis;
  benchmarks: Benchmark[];
  riskAssessment: RiskAssessment;
  recommendations: ExecutiveRecommendation[];
  appendices: ReportAppendix[];
}

export interface TimeRange {
  startDate: Date;
  endDate: Date;
  granularity: 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year';
}

export interface OverviewMetrics {
  totalDevices: number;
  onlineDevices: number;
  activeDevices: number;
  totalScenes: number;
  activeScenes: number;
  totalAutomations: number;
  enabledAutomations: number;
  systemHealth: number;
  lastUpdated: Date;
}

export interface EnergyMetrics {
  totalConsumption: number;
  totalCost: number;
  averageDailyConsumption: number;
  peakDemand: number;
  dailyTrends: DailyEnergyData[];
  costPerKwh: number;
  efficiencyScore: number;
  carbonFootprint: CarbonFootprint;
  lastUpdated: Date;
}

export interface DeviceMetrics {
  totalDevices: number;
  onlineDevices: number;
  offlineDevices: number;
  deviceTypes: DeviceTypeMetric[];
  averageUptime: number;
  errorRate: number;
  reliabilityScore: number;
  lastUpdated: Date;
}

export interface DashboardOptions {
  includeHistorical?: boolean;
  includePredictions?: boolean;
  includeComparisons?: boolean;
  refreshInterval?: number;
}

export enum ExecutiveReportType {
  MONTHLY_SUMMARY = 'monthly_summary',
  QUARTERLY_REVIEW = 'quarterly_review',
  ANNUAL_REPORT = 'annual_report',
  ENERGY_AUDIT = 'energy_audit',
  SECURITY_ASSESSMENT = 'security_assessment',
  COST_ANALYSIS = 'cost_analysis',
  PERFORMANCE_REVIEW = 'performance_review'
}