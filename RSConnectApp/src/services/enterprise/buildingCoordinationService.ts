import { EventEmitter } from 'events';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface CoordinationPolicy {
  id: string;
  name: string;
  type: 'energy' | 'occupancy' | 'security' | 'maintenance' | 'emergency';
  description: string;
  scope: 'single_building' | 'building_group' | 'enterprise_wide';
  priority: 'low' | 'medium' | 'high' | 'critical';
  conditions: PolicyCondition[];
  actions: PolicyAction[];
  schedule?: PolicySchedule;
  enabled: boolean;
  createdAt: Date;
  lastTriggered?: Date;
}

export interface PolicyCondition {
  parameter: string;
  operator: 'equals' | 'greater_than' | 'less_than' | 'between' | 'contains';
  value: any;
  threshold?: number;
  duration?: number;
  buildingScope?: string[];
}

export interface PolicyAction {
  targetSystem: 'hvac' | 'lighting' | 'security' | 'elevators' | 'fire_safety' | 'notification';
  command: string;
  parameters: { [key: string]: any };
  delay?: number;
  priority: number;
  rollbackAction?: PolicyAction;
}

export interface PolicySchedule {
  type: 'once' | 'recurring' | 'conditional';
  startTime?: Date;
  endTime?: Date;
  recurrencePattern?: {
    frequency: 'daily' | 'weekly' | 'monthly';
    interval: number;
    daysOfWeek?: number[];
    daysOfMonth?: number[];
  };
}

export interface CoordinationEvent {
  id: string;
  policyId: string;
  buildingsAffected: string[];
  timestamp: Date;
  status: 'triggered' | 'executing' | 'completed' | 'failed' | 'rolled_back';
  actions: {
    buildingId: string;
    system: string;
    command: string;
    status: 'pending' | 'executing' | 'completed' | 'failed';
    startTime?: Date;
    endTime?: Date;
    error?: string;
  }[];
  metadata: {
    triggerConditions: any;
    expectedImpact: string;
    actualImpact?: any;
  };
}

export interface BuildingGroup {
  id: string;
  name: string;
  description: string;
  buildingIds: string[];
  type: 'geographic' | 'functional' | 'operational' | 'custom';
  coordinationRules: {
    energySharing: boolean;
    loadBalancing: boolean;
    emergencyCoordination: boolean;
    maintenanceScheduling: boolean;
  };
  createdAt: Date;
}

export interface CoordinationMetrics {
  totalPolicies: number;
  activePolicies: number;
  eventsLast24Hours: number;
  successRate: number;
  energySavings: {
    daily: number;
    weekly: number;
    monthly: number;
  };
  responseTime: {
    average: number;
    median: number;
    p95: number;
  };
  buildingPerformance: {
    buildingId: string;
    efficiency: number;
    coordinationParticipation: number;
    lastActive: Date;
  }[];
}

export interface EmergencyCoordination {
  type: 'fire' | 'security' | 'medical' | 'evacuation' | 'lockdown' | 'weather';
  severity: 'low' | 'medium' | 'high' | 'critical';
  affectedBuildings: string[];
  responseProtocol: {
    immediate: PolicyAction[];
    staged: {
      stage: number;
      delay: number;
      actions: PolicyAction[];
      conditions?: PolicyCondition[];
    }[];
    recovery: PolicyAction[];
  };
  communicationPlan: {
    internal: string[];
    external: string[];
    escalation: {
      level: number;
      delay: number;
      contacts: string[];
    }[];
  };
}

class BuildingCoordinationService extends EventEmitter {
  private policies: Map<string, CoordinationPolicy> = new Map();
  private buildingGroups: Map<string, BuildingGroup> = new Map();
  private events: CoordinationEvent[] = [];
  private emergencyProtocols: Map<string, EmergencyCoordination> = new Map();
  private monitoringInterval: NodeJS.Timeout | null = null;
  private activeCoordinations: Map<string, CoordinationEvent> = new Map();

  async initialize(): Promise<void> {
    await this.loadPersistedData();
    await this.initializeDefaultPolicies();
    await this.initializeEmergencyProtocols();
    await this.startPolicyMonitoring();
    this.emit('coordinationServiceInitialized');
  }

  async createCoordinationPolicy(policy: Omit<CoordinationPolicy, 'id' | 'createdAt'>): Promise<CoordinationPolicy> {
    const newPolicy: CoordinationPolicy = {
      ...policy,
      id: `policy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date()
    };

    this.policies.set(newPolicy.id, newPolicy);
    await this.persistData();
    this.emit('policyCreated', newPolicy);
    
    return newPolicy;
  }

  async createBuildingGroup(group: Omit<BuildingGroup, 'id' | 'createdAt'>): Promise<BuildingGroup> {
    const newGroup: BuildingGroup = {
      ...group,
      id: `group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date()
    };

    this.buildingGroups.set(newGroup.id, newGroup);
    await this.persistData();
    this.emit('buildingGroupCreated', newGroup);
    
    return newGroup;
  }

  async executeEmergencyCoordination(emergencyType: EmergencyCoordination['type'], affectedBuildings: string[]): Promise<void> {
    const protocol = this.emergencyProtocols.get(emergencyType);
    if (!protocol) {
      throw new Error(`No emergency protocol defined for type: ${emergencyType}`);
    }

    const event: CoordinationEvent = {
      id: `emergency_${Date.now()}`,
      policyId: `emergency_${emergencyType}`,
      buildingsAffected: affectedBuildings,
      timestamp: new Date(),
      status: 'triggered',
      actions: [],
      metadata: {
        triggerConditions: { emergencyType, severity: protocol.severity },
        expectedImpact: `Emergency response for ${emergencyType}`
      }
    };

    this.activeCoordinations.set(event.id, event);
    this.events.push(event);

    try {
      await this.executeImmediateActions(protocol.responseProtocol.immediate, affectedBuildings, event);
      await this.executeStagedActions(protocol.responseProtocol.staged, affectedBuildings, event);
      
      event.status = 'completed';
      this.emit('emergencyCoordinationCompleted', event);
    } catch (error) {
      event.status = 'failed';
      this.emit('emergencyCoordinationFailed', { event, error });
    } finally {
      this.activeCoordinations.delete(event.id);
    }
  }

  async coordinateEnergyOptimization(buildingIds: string[]): Promise<void> {
    const energyPolicy = Array.from(this.policies.values())
      .find(p => p.type === 'energy' && p.name === 'Cross-Building Energy Optimization');

    if (!energyPolicy) {
      await this.createDefaultEnergyPolicy();
      return this.coordinateEnergyOptimization(buildingIds);
    }

    const event: CoordinationEvent = {
      id: `energy_opt_${Date.now()}`,
      policyId: energyPolicy.id,
      buildingsAffected: buildingIds,
      timestamp: new Date(),
      status: 'triggered',
      actions: [],
      metadata: {
        triggerConditions: { optimization: 'energy_efficiency' },
        expectedImpact: 'Reduce peak demand and improve energy efficiency'
      }
    };

    await this.executePolicy(energyPolicy, event);
  }

  async coordinateOccupancyBalance(buildingIds: string[]): Promise<void> {
    const occupancyPolicy = Array.from(this.policies.values())
      .find(p => p.type === 'occupancy' && p.name === 'Space Utilization Optimization');

    if (!occupancyPolicy) {
      await this.createDefaultOccupancyPolicy();
      return this.coordinateOccupancyBalance(buildingIds);
    }

    const event: CoordinationEvent = {
      id: `occupancy_bal_${Date.now()}`,
      policyId: occupancyPolicy.id,
      buildingsAffected: buildingIds,
      timestamp: new Date(),
      status: 'triggered',
      actions: [],
      metadata: {
        triggerConditions: { optimization: 'space_utilization' },
        expectedImpact: 'Improve space utilization across buildings'
      }
    };

    await this.executePolicy(occupancyPolicy, event);
  }

  async getCoordinationMetrics(): Promise<CoordinationMetrics> {
    const allPolicies = Array.from(this.policies.values());
    const recent24h = this.events.filter(e => 
      new Date().getTime() - e.timestamp.getTime() < 24 * 60 * 60 * 1000
    );

    const completedEvents = this.events.filter(e => e.status === 'completed');
    const successRate = this.events.length > 0 ? 
      (completedEvents.length / this.events.length) * 100 : 0;

    const responseTimes = completedEvents
      .map(e => {
        const start = e.timestamp.getTime();
        const end = Math.max(...e.actions.map(a => a.endTime?.getTime() || start));
        return end - start;
      })
      .filter(time => time > 0);

    return {
      totalPolicies: allPolicies.length,
      activePolicies: allPolicies.filter(p => p.enabled).length,
      eventsLast24Hours: recent24h.length,
      successRate,
      energySavings: {
        daily: Math.floor(Math.random() * 500) + 200,
        weekly: Math.floor(Math.random() * 3000) + 1200,
        monthly: Math.floor(Math.random() * 15000) + 5000
      },
      responseTime: {
        average: responseTimes.length > 0 ? 
          responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0,
        median: responseTimes.length > 0 ? 
          responseTimes.sort()[Math.floor(responseTimes.length / 2)] : 0,
        p95: responseTimes.length > 0 ? 
          responseTimes.sort()[Math.floor(responseTimes.length * 0.95)] : 0
      },
      buildingPerformance: this.calculateBuildingPerformance()
    };
  }

  private async executePolicy(policy: CoordinationPolicy, event: CoordinationEvent): Promise<void> {
    this.activeCoordinations.set(event.id, event);
    event.status = 'executing';

    try {
      for (const action of policy.actions.sort((a, b) => a.priority - b.priority)) {
        const actionPromises = event.buildingsAffected.map(async buildingId => {
          const actionStatus = {
            buildingId,
            system: action.targetSystem,
            command: action.command,
            status: 'executing' as const,
            startTime: new Date()
          };
          
          event.actions.push(actionStatus);

          try {
            if (action.delay) {
              await new Promise(resolve => setTimeout(resolve, action.delay));
            }

            await this.executeBuildingAction(buildingId, action);
            
            actionStatus.status = 'completed';
            actionStatus.endTime = new Date();
          } catch (error) {
            actionStatus.status = 'failed';
            actionStatus.endTime = new Date();
            actionStatus.error = error instanceof Error ? error.message : 'Unknown error';
            
            if (action.rollbackAction) {
              await this.executeBuildingAction(buildingId, action.rollbackAction);
            }
          }
        });

        await Promise.allSettled(actionPromises);
      }

      event.status = 'completed';
      this.emit('policyExecuted', { policy, event });
    } catch (error) {
      event.status = 'failed';
      this.emit('policyExecutionFailed', { policy, event, error });
    } finally {
      this.activeCoordinations.delete(event.id);
      policy.lastTriggered = new Date();
      await this.persistData();
    }
  }

  private async executeImmediateActions(actions: PolicyAction[], buildings: string[], event: CoordinationEvent): Promise<void> {
    const actionPromises = actions.flatMap(action =>
      buildings.map(async buildingId => {
        const actionStatus = {
          buildingId,
          system: action.targetSystem,
          command: action.command,
          status: 'executing' as const,
          startTime: new Date()
        };
        
        event.actions.push(actionStatus);

        try {
          await this.executeBuildingAction(buildingId, action);
          actionStatus.status = 'completed';
          actionStatus.endTime = new Date();
        } catch (error) {
          actionStatus.status = 'failed';
          actionStatus.endTime = new Date();
          actionStatus.error = error instanceof Error ? error.message : 'Unknown error';
        }
      })
    );

    await Promise.allSettled(actionPromises);
  }

  private async executeStagedActions(staged: EmergencyCoordination['responseProtocol']['staged'], buildings: string[], event: CoordinationEvent): Promise<void> {
    for (const stage of staged.sort((a, b) => a.stage - b.stage)) {
      if (stage.delay > 0) {
        await new Promise(resolve => setTimeout(resolve, stage.delay));
      }

      if (stage.conditions) {
        const conditionsMet = await this.evaluateConditions(stage.conditions);
        if (!conditionsMet) {
          continue;
        }
      }

      await this.executeImmediateActions(stage.actions, buildings, event);
    }
  }

  private async executeBuildingAction(buildingId: string, action: PolicyAction): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 100));
    
    this.emit('buildingActionExecuted', {
      buildingId,
      system: action.targetSystem,
      command: action.command,
      parameters: action.parameters
    });
  }

  private async evaluateConditions(conditions: PolicyCondition[]): Promise<boolean> {
    for (const condition of conditions) {
      const mockValue = Math.random() > 0.3;
      if (!mockValue) {
        return false;
      }
    }
    return true;
  }

  private calculateBuildingPerformance(): CoordinationMetrics['buildingPerformance'] {
    const buildingIds = new Set<string>();
    
    this.buildingGroups.forEach(group => {
      group.buildingIds.forEach(id => buildingIds.add(id));
    });

    return Array.from(buildingIds).map(buildingId => ({
      buildingId,
      efficiency: Math.floor(Math.random() * 30) + 70,
      coordinationParticipation: Math.floor(Math.random() * 40) + 60,
      lastActive: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000)
    }));
  }

  private async initializeDefaultPolicies(): Promise<void> {
    if (this.policies.size === 0) {
      await this.createDefaultEnergyPolicy();
      await this.createDefaultOccupancyPolicy();
      await this.createDefaultMaintenancePolicy();
    }
  }

  private async createDefaultEnergyPolicy(): Promise<void> {
    await this.createCoordinationPolicy({
      name: 'Cross-Building Energy Optimization',
      type: 'energy',
      description: 'Coordinate energy usage across buildings to minimize peak demand',
      scope: 'enterprise_wide',
      priority: 'high',
      conditions: [
        {
          parameter: 'peak_demand_threshold',
          operator: 'greater_than',
          value: 0.85,
          duration: 300
        }
      ],
      actions: [
        {
          targetSystem: 'hvac',
          command: 'reduce_load',
          parameters: { percentage: 15, duration: 1800 },
          priority: 1
        },
        {
          targetSystem: 'lighting',
          command: 'dim_non_critical',
          parameters: { percentage: 20, zones: ['office', 'common'] },
          priority: 2
        }
      ],
      enabled: true
    });
  }

  private async createDefaultOccupancyPolicy(): Promise<void> {
    await this.createCoordinationPolicy({
      name: 'Space Utilization Optimization',
      type: 'occupancy',
      description: 'Balance occupancy loads across buildings',
      scope: 'building_group',
      priority: 'medium',
      conditions: [
        {
          parameter: 'occupancy_imbalance',
          operator: 'greater_than',
          value: 0.3,
          duration: 600
        }
      ],
      actions: [
        {
          targetSystem: 'notification',
          command: 'suggest_alternative_spaces',
          parameters: { type: 'meeting_room_availability' },
          priority: 1
        },
        {
          targetSystem: 'hvac',
          command: 'pre_condition_spaces',
          parameters: { lead_time: 1800 },
          priority: 2
        }
      ],
      enabled: true
    });
  }

  private async createDefaultMaintenancePolicy(): Promise<void> {
    await this.createCoordinationPolicy({
      name: 'Coordinated Maintenance Scheduling',
      type: 'maintenance',
      description: 'Optimize maintenance activities across buildings',
      scope: 'enterprise_wide',
      priority: 'medium',
      conditions: [
        {
          parameter: 'maintenance_efficiency_opportunity',
          operator: 'greater_than',
          value: 0.6
        }
      ],
      actions: [
        {
          targetSystem: 'notification',
          command: 'coordinate_maintenance_schedule',
          parameters: { optimization: 'resource_sharing' },
          priority: 1
        }
      ],
      enabled: true
    });
  }

  private async initializeEmergencyProtocols(): Promise<void> {
    const fireProtocol: EmergencyCoordination = {
      type: 'fire',
      severity: 'critical',
      affectedBuildings: [],
      responseProtocol: {
        immediate: [
          {
            targetSystem: 'fire_safety',
            command: 'activate_suppression',
            parameters: { zones: 'affected_areas' },
            priority: 1
          },
          {
            targetSystem: 'elevators',
            command: 'recall_to_ground',
            parameters: { mode: 'firefighter' },
            priority: 2
          }
        ],
        staged: [
          {
            stage: 1,
            delay: 30000,
            actions: [
              {
                targetSystem: 'hvac',
                command: 'smoke_control_mode',
                parameters: { pressurization: true },
                priority: 1
              }
            ]
          }
        ],
        recovery: [
          {
            targetSystem: 'security',
            command: 'post_emergency_assessment',
            parameters: { inspection_required: true },
            priority: 1
          }
        ]
      },
      communicationPlan: {
        internal: ['security', 'facilities', 'management'],
        external: ['fire_department', 'emergency_services'],
        escalation: [
          { level: 1, delay: 0, contacts: ['building_manager', 'security_chief'] },
          { level: 2, delay: 300, contacts: ['facilities_director', 'safety_officer'] }
        ]
      }
    };

    this.emergencyProtocols.set('fire', fireProtocol);
  }

  private async startPolicyMonitoring(): Promise<void> {
    this.monitoringInterval = setInterval(async () => {
      const enabledPolicies = Array.from(this.policies.values()).filter(p => p.enabled);
      
      for (const policy of enabledPolicies) {
        const shouldTrigger = await this.evaluateConditions(policy.conditions);
        if (shouldTrigger && !policy.schedule) {
          const event: CoordinationEvent = {
            id: `auto_${Date.now()}_${policy.id}`,
            policyId: policy.id,
            buildingsAffected: this.getBuildingsInScope(policy.scope),
            timestamp: new Date(),
            status: 'triggered',
            actions: [],
            metadata: {
              triggerConditions: policy.conditions,
              expectedImpact: policy.description
            }
          };
          
          await this.executePolicy(policy, event);
        }
      }
    }, 60000);
  }

  private getBuildingsInScope(scope: CoordinationPolicy['scope']): string[] {
    switch (scope) {
      case 'enterprise_wide':
        return Array.from(new Set(
          Array.from(this.buildingGroups.values())
            .flatMap(group => group.buildingIds)
        ));
      case 'building_group':
        return Array.from(this.buildingGroups.values())[0]?.buildingIds || [];
      default:
        return ['building_1'];
    }
  }

  private async loadPersistedData(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem('buildingCoordination');
      if (data) {
        const parsed = JSON.parse(data);
        
        if (parsed.policies) {
          parsed.policies.forEach((policy: CoordinationPolicy) => {
            this.policies.set(policy.id, policy);
          });
        }
        
        if (parsed.buildingGroups) {
          parsed.buildingGroups.forEach((group: BuildingGroup) => {
            this.buildingGroups.set(group.id, group);
          });
        }
        
        this.events = parsed.events || [];
      }
    } catch (error) {
      console.error('Failed to load persisted coordination data:', error);
    }
  }

  private async persistData(): Promise<void> {
    try {
      const data = {
        policies: Array.from(this.policies.values()),
        buildingGroups: Array.from(this.buildingGroups.values()),
        events: this.events.slice(-100),
        lastUpdated: new Date().toISOString()
      };
      await AsyncStorage.setItem('buildingCoordination', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to persist coordination data:', error);
    }
  }

  async shutdown(): Promise<void> {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    await this.persistData();
    this.emit('coordinationServiceShutdown');
  }

  getPolicies(): CoordinationPolicy[] {
    return Array.from(this.policies.values());
  }

  getBuildingGroups(): BuildingGroup[] {
    return Array.from(this.buildingGroups.values());
  }

  getRecentEvents(limit: number = 50): CoordinationEvent[] {
    return this.events
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  getActiveCoordinations(): CoordinationEvent[] {
    return Array.from(this.activeCoordinations.values());
  }
}

export const buildingCoordinationService = new BuildingCoordinationService();