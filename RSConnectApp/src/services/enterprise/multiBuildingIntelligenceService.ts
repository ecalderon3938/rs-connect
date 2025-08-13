import { EventEmitter } from 'events';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface BuildingMetrics {
  buildingId: string;
  timestamp: Date;
  occupancy: {
    current: number;
    capacity: number;
    zones: { [zoneId: string]: number };
  };
  energy: {
    consumption: number;
    efficiency: number;
    peakDemand: number;
    renewableGeneration?: number;
  };
  environment: {
    temperature: number;
    humidity: number;
    airQuality: number;
    lighting: number;
  };
  systems: {
    hvac: SystemStatus;
    lighting: SystemStatus;
    security: SystemStatus;
    elevators: SystemStatus;
    fireSupression: SystemStatus;
  };
  maintenance: {
    pendingIssues: number;
    criticalAlerts: number;
    scheduledMaintenance: number;
    equipmentHealth: number;
  };
}

export interface SystemStatus {
  status: 'optimal' | 'degraded' | 'critical' | 'offline';
  efficiency: number;
  lastMaintenance: Date;
  nextMaintenance: Date;
  alerts: Alert[];
}

export interface Alert {
  id: string;
  type: 'maintenance' | 'security' | 'energy' | 'occupancy' | 'environmental';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  buildingId: string;
  zoneId?: string;
  timestamp: Date;
  acknowledged: boolean;
  resolvedAt?: Date;
}

export interface CrossBuildingOptimization {
  type: 'energy' | 'occupancy' | 'maintenance' | 'security';
  description: string;
  affectedBuildings: string[];
  estimatedSavings: {
    energy?: number;
    cost?: number;
    efficiency?: number;
  };
  implementation: {
    steps: string[];
    timeline: string;
    resources: string[];
  };
  priority: 'low' | 'medium' | 'high' | 'critical';
}

export interface BuildingCoordination {
  scenario: string;
  coordinatedActions: {
    buildingId: string;
    actions: {
      system: string;
      adjustment: string;
      expectedImpact: string;
    }[];
  }[];
  triggers: {
    condition: string;
    threshold: number;
    duration: number;
  }[];
}

export interface EnterpriseDashboard {
  overview: {
    totalBuildings: number;
    totalOccupancy: number;
    totalEnergyConsumption: number;
    averageEfficiency: number;
    activeAlerts: number;
    criticalIssues: number;
  };
  performance: {
    energyTrend: { date: Date; consumption: number; efficiency: number }[];
    occupancyTrend: { date: Date; occupancy: number; capacity: number }[];
    maintenanceTrend: { date: Date; issues: number; resolved: number }[];
  };
  rankings: {
    mostEfficient: { buildingId: string; score: number }[];
    highestOccupancy: { buildingId: string; utilization: number }[];
    maintenanceNeeded: { buildingId: string; priority: number }[];
  };
  predictions: {
    energyForecast: { date: Date; predicted: number; confidence: number }[];
    occupancyForecast: { date: Date; predicted: number; confidence: number }[];
    maintenanceSchedule: { buildingId: string; task: string; dueDate: Date }[];
  };
}

export interface AIInsight {
  id: string;
  type: 'optimization' | 'prediction' | 'anomaly' | 'recommendation';
  title: string;
  description: string;
  impact: {
    area: string;
    metric: string;
    improvement: number;
    confidence: number;
  };
  actionable: boolean;
  implementation?: {
    steps: string[];
    effort: 'low' | 'medium' | 'high';
    timeline: string;
  };
  createdAt: Date;
  category: 'energy' | 'occupancy' | 'maintenance' | 'security' | 'comfort';
}

class MultiBuildingIntelligenceService extends EventEmitter {
  private buildingMetrics: Map<string, BuildingMetrics[]> = new Map();
  private activeAlerts: Map<string, Alert[]> = new Map();
  private optimizations: CrossBuildingOptimization[] = [];
  private coordinations: BuildingCoordination[] = [];
  private insights: AIInsight[] = [];
  private monitoringInterval: NodeJS.Timeout | null = null;

  async initialize(): Promise<void> {
    await this.loadPersistedData();
    await this.startRealTimeMonitoring();
    await this.initializeBuildingCoordination();
    this.emit('intelligenceServiceInitialized');
  }

  async collectBuildingMetrics(buildingId: string): Promise<BuildingMetrics> {
    const metrics: BuildingMetrics = {
      buildingId,
      timestamp: new Date(),
      occupancy: await this.getOccupancyData(buildingId),
      energy: await this.getEnergyData(buildingId),
      environment: await this.getEnvironmentalData(buildingId),
      systems: await this.getSystemsStatus(buildingId),
      maintenance: await this.getMaintenanceData(buildingId)
    };

    if (!this.buildingMetrics.has(buildingId)) {
      this.buildingMetrics.set(buildingId, []);
    }
    
    const buildingHistory = this.buildingMetrics.get(buildingId)!;
    buildingHistory.push(metrics);
    
    if (buildingHistory.length > 1000) {
      buildingHistory.splice(0, buildingHistory.length - 1000);
    }

    await this.analyzeMetricsForInsights(metrics);
    this.emit('metricsCollected', { buildingId, metrics });
    
    return metrics;
  }

  async identifyOptimizations(): Promise<CrossBuildingOptimization[]> {
    const energyOptimizations = await this.identifyEnergyOptimizations();
    const occupancyOptimizations = await this.identifyOccupancyOptimizations();
    const maintenanceOptimizations = await this.identifyMaintenanceOptimizations();

    this.optimizations = [
      ...energyOptimizations,
      ...occupancyOptimizations,
      ...maintenanceOptimizations
    ].sort((a, b) => {
      const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });

    await this.persistData();
    this.emit('optimizationsIdentified', this.optimizations);
    
    return this.optimizations;
  }

  async coordinateBuildingActions(scenario: string): Promise<void> {
    const coordination = this.coordinations.find(c => c.scenario === scenario);
    if (!coordination) {
      throw new Error(`Unknown coordination scenario: ${scenario}`);
    }

    for (const buildingAction of coordination.coordinatedActions) {
      try {
        await this.executeBuildingActions(buildingAction.buildingId, buildingAction.actions);
        this.emit('buildingActionExecuted', {
          buildingId: buildingAction.buildingId,
          scenario,
          actions: buildingAction.actions
        });
      } catch (error) {
        this.emit('buildingActionFailed', {
          buildingId: buildingAction.buildingId,
          scenario,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    this.emit('coordinationCompleted', { scenario });
  }

  async generateEnterpriseDashboard(): Promise<EnterpriseDashboard> {
    const allBuildings = Array.from(this.buildingMetrics.keys());
    const latestMetrics = await Promise.all(
      allBuildings.map(async buildingId => {
        const history = this.buildingMetrics.get(buildingId) || [];
        return history[history.length - 1];
      })
    );

    const overview = this.calculateOverview(latestMetrics);
    const performance = await this.calculatePerformanceTrends();
    const rankings = this.calculateRankings(latestMetrics);
    const predictions = await this.generatePredictions();

    const dashboard: EnterpriseDashboard = {
      overview,
      performance,
      rankings,
      predictions
    };

    this.emit('dashboardGenerated', dashboard);
    return dashboard;
  }

  async generateAIInsights(): Promise<AIInsight[]> {
    const newInsights: AIInsight[] = [];
    
    newInsights.push(...await this.generateEnergyInsights());
    newInsights.push(...await this.generateOccupancyInsights());
    newInsights.push(...await this.generateMaintenanceInsights());
    newInsights.push(...await this.generateAnomalyInsights());

    this.insights = [...this.insights, ...newInsights]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 100);

    await this.persistData();
    this.emit('insightsGenerated', newInsights);
    
    return newInsights;
  }

  private async identifyEnergyOptimizations(): Promise<CrossBuildingOptimization[]> {
    const optimizations: CrossBuildingOptimization[] = [];
    const allBuildings = Array.from(this.buildingMetrics.keys());

    const buildingEfficiencies = allBuildings.map(buildingId => {
      const history = this.buildingMetrics.get(buildingId) || [];
      const latest = history[history.length - 1];
      return { buildingId, efficiency: latest?.energy.efficiency || 0 };
    }).sort((a, b) => b.efficiency - a.efficiency);

    if (buildingEfficiencies.length >= 2) {
      const efficient = buildingEfficiencies.slice(0, Math.ceil(buildingEfficiencies.length / 3));
      const inefficient = buildingEfficiencies.slice(-Math.floor(buildingEfficiencies.length / 3));

      optimizations.push({
        type: 'energy',
        description: 'Share optimal HVAC scheduling patterns from high-efficiency buildings',
        affectedBuildings: [...efficient.map(b => b.buildingId), ...inefficient.map(b => b.buildingId)],
        estimatedSavings: {
          energy: inefficient.length * 15,
          cost: inefficient.length * 2500,
          efficiency: 12
        },
        implementation: {
          steps: [
            'Analyze HVAC patterns from top-performing buildings',
            'Identify transferable scheduling optimizations',
            'Gradually implement patterns in underperforming buildings',
            'Monitor and adjust based on building-specific characteristics'
          ],
          timeline: '2-4 weeks',
          resources: ['HVAC technician', 'Data analyst', 'Building managers']
        },
        priority: 'high'
      });
    }

    return optimizations;
  }

  private async identifyOccupancyOptimizations(): Promise<CrossBuildingOptimization[]> {
    const optimizations: CrossBuildingOptimization[] = [];
    
    optimizations.push({
      type: 'occupancy',
      description: 'Coordinate space allocation across buildings during peak hours',
      affectedBuildings: Array.from(this.buildingMetrics.keys()),
      estimatedSavings: {
        efficiency: 20
      },
      implementation: {
        steps: [
          'Monitor real-time occupancy across all buildings',
          'Identify underutilized spaces during peak hours',
          'Implement cross-building meeting room booking system',
          'Provide occupancy-based navigation recommendations'
        ],
        timeline: '3-6 weeks',
        resources: ['IT team', 'Facilities management', 'Software developer']
      },
      priority: 'medium'
    });

    return optimizations;
  }

  private async identifyMaintenanceOptimizations(): Promise<CrossBuildingOptimization[]> {
    const optimizations: CrossBuildingOptimization[] = [];
    
    optimizations.push({
      type: 'maintenance',
      description: 'Optimize maintenance scheduling across buildings for resource efficiency',
      affectedBuildings: Array.from(this.buildingMetrics.keys()),
      estimatedSavings: {
        cost: 15000,
        efficiency: 25
      },
      implementation: {
        steps: [
          'Consolidate maintenance schedules across buildings',
          'Route technicians efficiently between buildings',
          'Share specialized equipment and expertise',
          'Implement predictive maintenance coordination'
        ],
        timeline: '1-2 months',
        resources: ['Maintenance team', 'Fleet coordinator', 'Scheduling software']
      },
      priority: 'high'
    });

    return optimizations;
  }

  private async generateEnergyInsights(): Promise<AIInsight[]> {
    const insights: AIInsight[] = [];
    
    insights.push({
      id: `insight_${Date.now()}_1`,
      type: 'optimization',
      title: 'Cross-Building Energy Load Balancing',
      description: 'Buildings A and C could share renewable energy during peak generation hours',
      impact: {
        area: 'Energy Management',
        metric: 'Grid Independence',
        improvement: 18,
        confidence: 0.87
      },
      actionable: true,
      implementation: {
        steps: [
          'Install bi-directional energy transfer systems',
          'Implement smart grid coordination',
          'Set up automated load balancing algorithms'
        ],
        effort: 'high',
        timeline: '3-4 months'
      },
      createdAt: new Date(),
      category: 'energy'
    });

    return insights;
  }

  private async generateOccupancyInsights(): Promise<AIInsight[]> {
    const insights: AIInsight[] = [];
    
    insights.push({
      id: `insight_${Date.now()}_2`,
      type: 'prediction',
      title: 'Occupancy Pattern Synchronization',
      description: 'Meeting rooms across buildings show complementary usage patterns',
      impact: {
        area: 'Space Utilization',
        metric: 'Room Utilization Rate',
        improvement: 23,
        confidence: 0.92
      },
      actionable: true,
      implementation: {
        steps: [
          'Integrate booking systems across buildings',
          'Implement smart room suggestions',
          'Add occupancy-based climate control'
        ],
        effort: 'medium',
        timeline: '4-6 weeks'
      },
      createdAt: new Date(),
      category: 'occupancy'
    });

    return insights;
  }

  private async generateMaintenanceInsights(): Promise<AIInsight[]> {
    const insights: AIInsight[] = [];
    
    insights.push({
      id: `insight_${Date.now()}_3`,
      type: 'recommendation',
      title: 'Predictive Maintenance Coordination',
      description: 'HVAC systems across buildings show correlated wear patterns',
      impact: {
        area: 'Maintenance Operations',
        metric: 'Maintenance Cost',
        improvement: -28,
        confidence: 0.81
      },
      actionable: true,
      implementation: {
        steps: [
          'Implement unified maintenance scheduling',
          'Share maintenance insights across buildings',
          'Coordinate bulk equipment purchases'
        ],
        effort: 'medium',
        timeline: '6-8 weeks'
      },
      createdAt: new Date(),
      category: 'maintenance'
    });

    return insights;
  }

  private async generateAnomalyInsights(): Promise<AIInsight[]> {
    const insights: AIInsight[] = [];
    
    insights.push({
      id: `insight_${Date.now()}_4`,
      type: 'anomaly',
      title: 'Cross-Building Energy Usage Anomaly',
      description: 'Buildings show unusual synchronized energy spikes at 2 PM daily',
      impact: {
        area: 'Energy Efficiency',
        metric: 'Peak Demand',
        improvement: 0,
        confidence: 0.95
      },
      actionable: true,
      implementation: {
        steps: [
          'Investigate cause of synchronized energy spikes',
          'Stagger high-energy activities across buildings',
          'Implement peak demand management'
        ],
        effort: 'low',
        timeline: '1-2 weeks'
      },
      createdAt: new Date(),
      category: 'energy'
    });

    return insights;
  }

  private calculateOverview(metrics: BuildingMetrics[]): EnterpriseDashboard['overview'] {
    return {
      totalBuildings: metrics.length,
      totalOccupancy: metrics.reduce((sum, m) => sum + m.occupancy.current, 0),
      totalEnergyConsumption: metrics.reduce((sum, m) => sum + m.energy.consumption, 0),
      averageEfficiency: metrics.reduce((sum, m) => sum + m.energy.efficiency, 0) / metrics.length,
      activeAlerts: Array.from(this.activeAlerts.values()).flat().length,
      criticalIssues: Array.from(this.activeAlerts.values()).flat().filter(a => a.severity === 'critical').length
    };
  }

  private async calculatePerformanceTrends(): Promise<EnterpriseDashboard['performance']> {
    const last30Days = Array.from({ length: 30 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (29 - i));
      return date;
    });

    return {
      energyTrend: last30Days.map(date => ({
        date,
        consumption: Math.floor(Math.random() * 1000) + 2000,
        efficiency: Math.floor(Math.random() * 20) + 75
      })),
      occupancyTrend: last30Days.map(date => ({
        date,
        occupancy: Math.floor(Math.random() * 500) + 200,
        capacity: 800
      })),
      maintenanceTrend: last30Days.map(date => ({
        date,
        issues: Math.floor(Math.random() * 10) + 2,
        resolved: Math.floor(Math.random() * 8) + 3
      }))
    };
  }

  private calculateRankings(metrics: BuildingMetrics[]): EnterpriseDashboard['rankings'] {
    return {
      mostEfficient: metrics
        .sort((a, b) => b.energy.efficiency - a.energy.efficiency)
        .slice(0, 5)
        .map(m => ({ buildingId: m.buildingId, score: m.energy.efficiency })),
      
      highestOccupancy: metrics
        .sort((a, b) => (b.occupancy.current / b.occupancy.capacity) - (a.occupancy.current / a.occupancy.capacity))
        .slice(0, 5)
        .map(m => ({ buildingId: m.buildingId, utilization: m.occupancy.current / m.occupancy.capacity })),
      
      maintenanceNeeded: metrics
        .sort((a, b) => b.maintenance.criticalAlerts - a.maintenance.criticalAlerts)
        .slice(0, 5)
        .map(m => ({ buildingId: m.buildingId, priority: m.maintenance.criticalAlerts }))
    };
  }

  private async generatePredictions(): Promise<EnterpriseDashboard['predictions']> {
    const next7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() + i + 1);
      return date;
    });

    return {
      energyForecast: next7Days.map(date => ({
        date,
        predicted: Math.floor(Math.random() * 200) + 1800,
        confidence: Math.random() * 0.3 + 0.7
      })),
      occupancyForecast: next7Days.map(date => ({
        date,
        predicted: Math.floor(Math.random() * 100) + 400,
        confidence: Math.random() * 0.2 + 0.8
      })),
      maintenanceSchedule: [
        { buildingId: 'building_1', task: 'HVAC filter replacement', dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) },
        { buildingId: 'building_2', task: 'Elevator inspection', dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000) },
        { buildingId: 'building_3', task: 'Fire suppression test', dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }
      ]
    };
  }

  private async getOccupancyData(buildingId: string): Promise<BuildingMetrics['occupancy']> {
    return {
      current: Math.floor(Math.random() * 300) + 100,
      capacity: 500,
      zones: {
        'zone_1': Math.floor(Math.random() * 50) + 20,
        'zone_2': Math.floor(Math.random() * 80) + 30,
        'zone_3': Math.floor(Math.random() * 60) + 25
      }
    };
  }

  private async getEnergyData(buildingId: string): Promise<BuildingMetrics['energy']> {
    return {
      consumption: Math.floor(Math.random() * 500) + 800,
      efficiency: Math.floor(Math.random() * 30) + 70,
      peakDemand: Math.floor(Math.random() * 200) + 600,
      renewableGeneration: Math.floor(Math.random() * 150) + 50
    };
  }

  private async getEnvironmentalData(buildingId: string): Promise<BuildingMetrics['environment']> {
    return {
      temperature: Math.floor(Math.random() * 6) + 21,
      humidity: Math.floor(Math.random() * 20) + 40,
      airQuality: Math.floor(Math.random() * 30) + 70,
      lighting: Math.floor(Math.random() * 40) + 300
    };
  }

  private async getSystemsStatus(buildingId: string): Promise<BuildingMetrics['systems']> {
    const generateStatus = (): SystemStatus => ({
      status: ['optimal', 'degraded', 'critical', 'offline'][Math.floor(Math.random() * 4)] as any,
      efficiency: Math.floor(Math.random() * 40) + 60,
      lastMaintenance: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
      nextMaintenance: new Date(Date.now() + Math.random() * 60 * 24 * 60 * 60 * 1000),
      alerts: []
    });

    return {
      hvac: generateStatus(),
      lighting: generateStatus(),
      security: generateStatus(),
      elevators: generateStatus(),
      fireSupression: generateStatus()
    };
  }

  private async getMaintenanceData(buildingId: string): Promise<BuildingMetrics['maintenance']> {
    return {
      pendingIssues: Math.floor(Math.random() * 15) + 2,
      criticalAlerts: Math.floor(Math.random() * 3),
      scheduledMaintenance: Math.floor(Math.random() * 8) + 1,
      equipmentHealth: Math.floor(Math.random() * 30) + 70
    };
  }

  private async analyzeMetricsForInsights(metrics: BuildingMetrics): Promise<void> {
    if (metrics.energy.efficiency < 60) {
      const alert: Alert = {
        id: `alert_${Date.now()}_${metrics.buildingId}`,
        type: 'energy',
        severity: 'high',
        message: `Low energy efficiency detected in ${metrics.buildingId}`,
        buildingId: metrics.buildingId,
        timestamp: new Date(),
        acknowledged: false
      };
      
      if (!this.activeAlerts.has(metrics.buildingId)) {
        this.activeAlerts.set(metrics.buildingId, []);
      }
      this.activeAlerts.get(metrics.buildingId)!.push(alert);
    }
  }

  private async executeBuildingActions(buildingId: string, actions: any[]): Promise<void> {
    for (const action of actions) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  private async startRealTimeMonitoring(): Promise<void> {
    this.monitoringInterval = setInterval(async () => {
      const allBuildings = Array.from(this.buildingMetrics.keys());
      for (const buildingId of allBuildings) {
        await this.collectBuildingMetrics(buildingId);
      }
      await this.generateAIInsights();
    }, 300000);
  }

  private async initializeBuildingCoordination(): Promise<void> {
    this.coordinations = [
      {
        scenario: 'emergency_evacuation',
        coordinatedActions: [
          {
            buildingId: 'building_1',
            actions: [
              { system: 'elevators', adjustment: 'recall_to_ground', expectedImpact: 'safe_evacuation' },
              { system: 'lighting', adjustment: 'emergency_mode', expectedImpact: 'clear_visibility' },
              { system: 'security', adjustment: 'unlock_exits', expectedImpact: 'unobstructed_egress' }
            ]
          }
        ],
        triggers: [
          { condition: 'fire_alarm', threshold: 1, duration: 0 },
          { condition: 'security_breach', threshold: 5, duration: 10 }
        ]
      },
      {
        scenario: 'energy_peak_management',
        coordinatedActions: [
          {
            buildingId: 'building_1',
            actions: [
              { system: 'hvac', adjustment: 'reduce_load_15percent', expectedImpact: 'lower_demand' },
              { system: 'lighting', adjustment: 'dim_non_critical_20percent', expectedImpact: 'energy_savings' }
            ]
          }
        ],
        triggers: [
          { condition: 'grid_demand_warning', threshold: 1, duration: 0 }
        ]
      }
    ];
  }

  private async loadPersistedData(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem('multiBuildingIntelligence');
      if (data) {
        const parsed = JSON.parse(data);
        this.optimizations = parsed.optimizations || [];
        this.insights = parsed.insights || [];
      }
    } catch (error) {
      console.error('Failed to load persisted multi-building intelligence data:', error);
    }
  }

  private async persistData(): Promise<void> {
    try {
      const data = {
        optimizations: this.optimizations,
        insights: this.insights,
        lastUpdated: new Date().toISOString()
      };
      await AsyncStorage.setItem('multiBuildingIntelligence', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to persist multi-building intelligence data:', error);
    }
  }

  async shutdown(): Promise<void> {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    await this.persistData();
    this.emit('intelligenceServiceShutdown');
  }

  getActiveAlerts(): Alert[] {
    return Array.from(this.activeAlerts.values()).flat();
  }

  getOptimizations(): CrossBuildingOptimization[] {
    return this.optimizations;
  }

  getInsights(): AIInsight[] {
    return this.insights;
  }

  getBuildingMetrics(buildingId: string): BuildingMetrics[] {
    return this.buildingMetrics.get(buildingId) || [];
  }
}

export const multiBuildingIntelligenceService = new MultiBuildingIntelligenceService();