import { EventEmitter } from 'events';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface EnergyProfile {
  buildingId: string;
  baselineConsumption: number;
  peakDemand: number;
  averageEfficiency: number;
  renewableGeneration: number;
  storageCapacity: number;
  loadPattern: {
    hour: number;
    consumption: number;
    predictedLoad: number;
  }[];
  seasonalVariation: {
    month: number;
    factor: number;
  }[];
  lastUpdated: Date;
}

export interface EnergyOptimizationStrategy {
  id: string;
  name: string;
  type: 'load_balancing' | 'peak_shaving' | 'renewable_sharing' | 'storage_coordination' | 'demand_response';
  description: string;
  targetBuildings: string[];
  parameters: {
    [key: string]: any;
  };
  constraints: {
    minEfficiencyGain: number;
    maxCostIncrease: number;
    comfortLimits: {
      temperature: { min: number; max: number };
      lighting: { min: number; max: number };
    };
  };
  expectedSavings: {
    energyReduction: number;
    costSavings: number;
    carbonReduction: number;
  };
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'planned' | 'active' | 'paused' | 'completed' | 'cancelled';
  schedule?: {
    startTime: Date;
    endTime: Date;
    recurrence?: string;
  };
  createdAt: Date;
}

export interface EnergyTransaction {
  id: string;
  type: 'transfer' | 'share' | 'trade' | 'store' | 'release';
  sourceBuilding: string;
  targetBuilding: string;
  amount: number;
  unit: 'kWh' | 'MW';
  price?: number;
  timestamp: Date;
  duration: number;
  status: 'pending' | 'active' | 'completed' | 'cancelled';
  reason: string;
  efficiency: number;
  metadata: {
    originalDemand: number;
    actualTransfer: number;
    losses: number;
    context: any;
  };
}

export interface RenewableEnergyShare {
  buildingId: string;
  solarGeneration: number;
  windGeneration: number;
  totalGeneration: number;
  selfConsumption: number;
  excess: number;
  sharingOpportunity: {
    availableAmount: number;
    optimalRecipients: {
      buildingId: string;
      demand: number;
      efficiency: number;
      distance: number;
    }[];
    estimatedSavings: number;
  };
  gridInteraction: {
    sellToGrid: number;
    buyFromGrid: number;
    netMetering: number;
  };
  timestamp: Date;
}

export interface EnergyStorageSystem {
  buildingId: string;
  batteryCapacity: number;
  currentCharge: number;
  chargeRate: number;
  dischargeRate: number;
  efficiency: number;
  cycleCount: number;
  health: number;
  operatingMode: 'charging' | 'discharging' | 'idle' | 'maintenance';
  smartScheduling: {
    optimalChargeTime: Date;
    optimalDischargeTime: Date;
    gridArbitrageValue: number;
    demandResponseValue: number;
  };
  coordination: {
    participatesInSharing: boolean;
    availableForEmergency: boolean;
    priorityLevel: number;
  };
}

export interface DemandResponseEvent {
  id: string;
  type: 'peak_shaving' | 'grid_stabilization' | 'emergency_response' | 'economic_optimization';
  gridOperator: string;
  startTime: Date;
  endTime: Date;
  targetReduction: number;
  incentive: number;
  participatingBuildings: {
    buildingId: string;
    commitmentLevel: number;
    actualReduction: number;
    compensationEarned: number;
  }[];
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
  actualImpact: {
    totalReduction: number;
    gridStabilityImprovement: number;
    participantSavings: number;
  };
}

export interface EnergyForecast {
  buildingId: string;
  timeframe: 'hourly' | 'daily' | 'weekly' | 'monthly';
  predictions: {
    timestamp: Date;
    consumption: number;
    generation: number;
    netDemand: number;
    confidence: number;
    factors: {
      weather: number;
      occupancy: number;
      seasonal: number;
      historical: number;
    };
  }[];
  accuracy: {
    lastWeekMAPE: number;
    lastMonthMAPE: number;
    trendAccuracy: number;
  };
  recommendations: {
    optimizationWindow: { start: Date; end: Date };
    suggestedActions: string[];
    potentialSavings: number;
  }[];
}

class CrossBuildingEnergyService extends EventEmitter {
  private energyProfiles: Map<string, EnergyProfile> = new Map();
  private optimizationStrategies: Map<string, EnergyOptimizationStrategy> = new Map();
  private energyTransactions: EnergyTransaction[] = [];
  private renewableShares: Map<string, RenewableEnergyShare> = new Map();
  private storageSystemsMap: Map<string, EnergyStorageSystem> = new Map();
  private demandResponseEvents: DemandResponseEvent[] = [];
  private energyForecasts: Map<string, EnergyForecast> = new Map();
  private optimizationInterval: NodeJS.Timeout | null = null;
  private forecastingInterval: NodeJS.Timeout | null = null;

  async initialize(): Promise<void> {
    await this.loadPersistedData();
    await this.initializeEnergyProfiles();
    await this.initializeDefaultStrategies();
    await this.initializeStorageSystems();
    await this.startEnergyOptimization();
    await this.startForecasting();
    this.emit('energyServiceInitialized');
  }

  async createOptimizationStrategy(strategy: Omit<EnergyOptimizationStrategy, 'id' | 'createdAt'>): Promise<EnergyOptimizationStrategy> {
    const newStrategy: EnergyOptimizationStrategy = {
      ...strategy,
      id: `strategy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date()
    };

    this.optimizationStrategies.set(newStrategy.id, newStrategy);
    await this.persistData();
    this.emit('strategyCreated', newStrategy);
    
    return newStrategy;
  }

  async executeLoadBalancing(buildingIds: string[]): Promise<EnergyTransaction[]> {
    const profiles = buildingIds.map(id => this.energyProfiles.get(id)).filter(Boolean);
    if (profiles.length < 2) {
      throw new Error('Load balancing requires at least 2 buildings');
    }

    const currentHour = new Date().getHours();
    const transactions: EnergyTransaction[] = [];

    const sortedBuildings = profiles.sort((a, b) => {
      const aLoad = a!.loadPattern.find(l => l.hour === currentHour)?.consumption || 0;
      const bLoad = b!.loadPattern.find(l => l.hour === currentHour)?.consumption || 0;
      return aLoad - bLoad;
    });

    const lowDemand = sortedBuildings.slice(0, Math.floor(sortedBuildings.length / 2));
    const highDemand = sortedBuildings.slice(Math.floor(sortedBuildings.length / 2));

    for (let i = 0; i < Math.min(lowDemand.length, highDemand.length); i++) {
      const source = lowDemand[i];
      const target = highDemand[i];
      
      if (!source || !target) continue;

      const sourceLoad = source.loadPattern.find(l => l.hour === currentHour)?.consumption || 0;
      const targetLoad = target.loadPattern.find(l => l.hour === currentHour)?.consumption || 0;
      
      const transferAmount = Math.min(
        (targetLoad - sourceLoad) * 0.3,
        source.renewableGeneration * 0.5
      );

      if (transferAmount > 0) {
        const transaction = await this.createEnergyTransaction({
          type: 'transfer',
          sourceBuilding: source.buildingId,
          targetBuilding: target.buildingId,
          amount: transferAmount,
          unit: 'kWh',
          duration: 3600,
          reason: 'Load balancing optimization'
        });
        
        transactions.push(transaction);
      }
    }

    this.emit('loadBalancingExecuted', { transactions, buildingIds });
    return transactions;
  }

  async optimizeRenewableSharing(): Promise<RenewableEnergyShare[]> {
    const shares: RenewableEnergyShare[] = [];
    const allBuildings = Array.from(this.energyProfiles.keys());

    for (const buildingId of allBuildings) {
      const profile = this.energyProfiles.get(buildingId);
      if (!profile || profile.renewableGeneration <= 0) continue;

      const currentHour = new Date().getHours();
      const currentConsumption = profile.loadPattern.find(l => l.hour === currentHour)?.consumption || 0;
      const excess = Math.max(0, profile.renewableGeneration - currentConsumption);

      if (excess > 0) {
        const optimalRecipients = allBuildings
          .filter(id => id !== buildingId)
          .map(id => {
            const recipientProfile = this.energyProfiles.get(id);
            const demand = recipientProfile?.loadPattern.find(l => l.hour === currentHour)?.consumption || 0;
            return {
              buildingId: id,
              demand,
              efficiency: recipientProfile?.averageEfficiency || 0,
              distance: Math.random() * 5 + 0.5
            };
          })
          .filter(r => r.demand > 0)
          .sort((a, b) => (b.efficiency / b.distance) - (a.efficiency / a.distance))
          .slice(0, 3);

        const share: RenewableEnergyShare = {
          buildingId,
          solarGeneration: profile.renewableGeneration * 0.7,
          windGeneration: profile.renewableGeneration * 0.3,
          totalGeneration: profile.renewableGeneration,
          selfConsumption: currentConsumption,
          excess,
          sharingOpportunity: {
            availableAmount: excess,
            optimalRecipients,
            estimatedSavings: excess * 0.12
          },
          gridInteraction: {
            sellToGrid: excess * 0.4,
            buyFromGrid: Math.max(0, currentConsumption - profile.renewableGeneration),
            netMetering: excess * 0.08
          },
          timestamp: new Date()
        };

        shares.push(share);
        this.renewableShares.set(buildingId, share);

        await this.executeSharingTransactions(share);
      }
    }

    this.emit('renewableSharingOptimized', shares);
    return shares;
  }

  async coordinateEnergyStorage(): Promise<void> {
    const storageSystems = Array.from(this.storageSystemsMap.values());
    const currentTime = new Date();
    const currentHour = currentTime.getHours();

    for (const storage of storageSystems) {
      const profile = this.energyProfiles.get(storage.buildingId);
      if (!profile) continue;

      const currentLoad = profile.loadPattern.find(l => l.hour === currentHour)?.consumption || 0;
      const predictedPeak = Math.max(...profile.loadPattern.map(l => l.consumption));
      
      if (currentLoad > predictedPeak * 0.8 && storage.currentCharge > storage.batteryCapacity * 0.2) {
        storage.operatingMode = 'discharging';
        const dischargeAmount = Math.min(
          storage.dischargeRate,
          storage.currentCharge,
          currentLoad * 0.3
        );
        
        storage.currentCharge = Math.max(0, storage.currentCharge - dischargeAmount);
        
        await this.createEnergyTransaction({
          type: 'release',
          sourceBuilding: storage.buildingId,
          targetBuilding: storage.buildingId,
          amount: dischargeAmount,
          unit: 'kWh',
          duration: 3600,
          reason: 'Battery discharge for peak shaving'
        });

      } else if (currentLoad < predictedPeak * 0.4 && storage.currentCharge < storage.batteryCapacity * 0.8) {
        storage.operatingMode = 'charging';
        const chargeAmount = Math.min(
          storage.chargeRate,
          storage.batteryCapacity - storage.currentCharge,
          profile.renewableGeneration * 0.5
        );
        
        storage.currentCharge = Math.min(storage.batteryCapacity, storage.currentCharge + chargeAmount);
        
        await this.createEnergyTransaction({
          type: 'store',
          sourceBuilding: storage.buildingId,
          targetBuilding: storage.buildingId,
          amount: chargeAmount,
          unit: 'kWh',
          duration: 3600,
          reason: 'Battery charging from renewable excess'
        });
      } else {
        storage.operatingMode = 'idle';
      }

      this.emit('storageSystemUpdated', storage);
    }

    await this.coordinateStorageSharing();
  }

  async generateEnergyForecast(buildingId: string, timeframe: EnergyForecast['timeframe'] = 'daily'): Promise<EnergyForecast> {
    const profile = this.energyProfiles.get(buildingId);
    if (!profile) {
      throw new Error(`Building profile not found: ${buildingId}`);
    }

    const periods = timeframe === 'hourly' ? 24 : timeframe === 'daily' ? 7 : timeframe === 'weekly' ? 4 : 12;
    const now = new Date();
    
    const predictions = Array.from({ length: periods }, (_, i) => {
      const timestamp = new Date(now);
      if (timeframe === 'hourly') {
        timestamp.setHours(now.getHours() + i);
      } else if (timeframe === 'daily') {
        timestamp.setDate(now.getDate() + i);
      } else if (timeframe === 'weekly') {
        timestamp.setDate(now.getDate() + i * 7);
      } else {
        timestamp.setMonth(now.getMonth() + i);
      }

      const baseConsumption = profile.baselineConsumption;
      const seasonalFactor = profile.seasonalVariation.find(s => s.month === timestamp.getMonth())?.factor || 1;
      const weatherFactor = 0.8 + Math.random() * 0.4;
      const occupancyFactor = 0.7 + Math.random() * 0.6;
      
      const consumption = baseConsumption * seasonalFactor * weatherFactor * occupancyFactor;
      const generation = profile.renewableGeneration * weatherFactor * (0.6 + Math.random() * 0.8);
      
      return {
        timestamp,
        consumption,
        generation,
        netDemand: Math.max(0, consumption - generation),
        confidence: 0.7 + Math.random() * 0.25,
        factors: {
          weather: weatherFactor,
          occupancy: occupancyFactor,
          seasonal: seasonalFactor,
          historical: 0.85 + Math.random() * 0.1
        }
      };
    });

    const forecast: EnergyForecast = {
      buildingId,
      timeframe,
      predictions,
      accuracy: {
        lastWeekMAPE: 5.2 + Math.random() * 3,
        lastMonthMAPE: 7.1 + Math.random() * 4,
        trendAccuracy: 0.82 + Math.random() * 0.15
      },
      recommendations: await this.generateForecastRecommendations(predictions)
    };

    this.energyForecasts.set(buildingId, forecast);
    this.emit('forecastGenerated', forecast);
    
    return forecast;
  }

  async participateInDemandResponse(eventId: string, buildingIds: string[], commitmentLevel: number): Promise<void> {
    const event = this.demandResponseEvents.find(e => e.id === eventId);
    if (!event) {
      throw new Error(`Demand response event not found: ${eventId}`);
    }

    for (const buildingId of buildingIds) {
      const profile = this.energyProfiles.get(buildingId);
      if (!profile) continue;

      const maxReduction = profile.baselineConsumption * 0.3;
      const actualReduction = Math.min(maxReduction, event.targetReduction * commitmentLevel);
      
      const participation = event.participatingBuildings.find(p => p.buildingId === buildingId) || {
        buildingId,
        commitmentLevel,
        actualReduction: 0,
        compensationEarned: 0
      };

      participation.actualReduction = actualReduction;
      participation.compensationEarned = actualReduction * event.incentive;

      if (!event.participatingBuildings.find(p => p.buildingId === buildingId)) {
        event.participatingBuildings.push(participation);
      }

      await this.implementDemandReduction(buildingId, actualReduction);
    }

    this.emit('demandResponseParticipated', { event, buildingIds });
  }

  private async createEnergyTransaction(params: {
    type: EnergyTransaction['type'];
    sourceBuilding: string;
    targetBuilding: string;
    amount: number;
    unit: EnergyTransaction['unit'];
    duration: number;
    reason: string;
    price?: number;
  }): Promise<EnergyTransaction> {
    const transaction: EnergyTransaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ...params,
      timestamp: new Date(),
      status: 'pending',
      efficiency: 0.92 + Math.random() * 0.06,
      metadata: {
        originalDemand: params.amount,
        actualTransfer: params.amount * (0.92 + Math.random() * 0.06),
        losses: params.amount * (0.02 + Math.random() * 0.06),
        context: { reason: params.reason }
      }
    };

    this.energyTransactions.push(transaction);
    await this.executeTransaction(transaction);
    
    return transaction;
  }

  private async executeTransaction(transaction: EnergyTransaction): Promise<void> {
    transaction.status = 'active';
    
    setTimeout(async () => {
      transaction.status = 'completed';
      this.emit('transactionCompleted', transaction);
    }, 1000);

    this.emit('transactionStarted', transaction);
  }

  private async executeSharingTransactions(share: RenewableEnergyShare): Promise<void> {
    for (const recipient of share.sharingOpportunity.optimalRecipients) {
      const transferAmount = Math.min(
        share.sharingOpportunity.availableAmount / share.sharingOpportunity.optimalRecipients.length,
        recipient.demand * 0.6
      );

      if (transferAmount > 0) {
        await this.createEnergyTransaction({
          type: 'share',
          sourceBuilding: share.buildingId,
          targetBuilding: recipient.buildingId,
          amount: transferAmount,
          unit: 'kWh',
          duration: 3600,
          reason: 'Renewable energy sharing'
        });
      }
    }
  }

  private async coordinateStorageSharing(): Promise<void> {
    const storageSystems = Array.from(this.storageSystemsMap.values())
      .filter(s => s.coordination.participatesInSharing);

    const lowCharge = storageSystems.filter(s => s.currentCharge / s.batteryCapacity < 0.3);
    const highCharge = storageSystems.filter(s => s.currentCharge / s.batteryCapacity > 0.8);

    for (let i = 0; i < Math.min(lowCharge.length, highCharge.length); i++) {
      const source = highCharge[i];
      const target = lowCharge[i];
      
      const transferAmount = Math.min(
        source.dischargeRate,
        target.chargeRate,
        (source.currentCharge - source.batteryCapacity * 0.6)
      );

      if (transferAmount > 0) {
        await this.createEnergyTransaction({
          type: 'transfer',
          sourceBuilding: source.buildingId,
          targetBuilding: target.buildingId,
          amount: transferAmount,
          unit: 'kWh',
          duration: 1800,
          reason: 'Cross-building storage sharing'
        });

        source.currentCharge -= transferAmount;
        target.currentCharge += transferAmount * 0.9;
      }
    }
  }

  private async generateForecastRecommendations(predictions: EnergyForecast['predictions']): Promise<EnergyForecast['recommendations']> {
    const recommendations: EnergyForecast['recommendations'] = [];

    const highDemandPeriods = predictions.filter(p => p.netDemand > predictions[0].consumption * 1.2);
    
    if (highDemandPeriods.length > 0) {
      recommendations.push({
        optimizationWindow: {
          start: highDemandPeriods[0].timestamp,
          end: highDemandPeriods[highDemandPeriods.length - 1].timestamp
        },
        suggestedActions: [
          'Pre-cool building before high demand period',
          'Schedule non-critical loads for off-peak hours',
          'Maximize renewable energy storage'
        ],
        potentialSavings: highDemandPeriods.reduce((sum, p) => sum + p.netDemand, 0) * 0.15
      });
    }

    return recommendations;
  }

  private async implementDemandReduction(buildingId: string, reductionAmount: number): Promise<void> {
    this.emit('demandReductionImplemented', { buildingId, reductionAmount });
  }

  private async initializeEnergyProfiles(): Promise<void> {
    const buildingIds = ['building_1', 'building_2', 'building_3'];
    
    for (const buildingId of buildingIds) {
      if (!this.energyProfiles.has(buildingId)) {
        const profile: EnergyProfile = {
          buildingId,
          baselineConsumption: Math.floor(Math.random() * 500) + 800,
          peakDemand: Math.floor(Math.random() * 200) + 1200,
          averageEfficiency: Math.floor(Math.random() * 20) + 75,
          renewableGeneration: Math.floor(Math.random() * 300) + 200,
          storageCapacity: Math.floor(Math.random() * 200) + 100,
          loadPattern: Array.from({ length: 24 }, (_, hour) => ({
            hour,
            consumption: 800 + Math.sin((hour - 6) * Math.PI / 12) * 300 + Math.random() * 100,
            predictedLoad: 850 + Math.sin((hour - 6) * Math.PI / 12) * 320 + Math.random() * 80
          })),
          seasonalVariation: Array.from({ length: 12 }, (_, month) => ({
            month,
            factor: 0.8 + Math.sin((month - 3) * Math.PI / 6) * 0.3 + Math.random() * 0.1
          })),
          lastUpdated: new Date()
        };
        
        this.energyProfiles.set(buildingId, profile);
      }
    }
  }

  private async initializeDefaultStrategies(): Promise<void> {
    if (this.optimizationStrategies.size === 0) {
      await this.createOptimizationStrategy({
        name: 'Peak Demand Coordination',
        type: 'peak_shaving',
        description: 'Coordinate peak demand across buildings to minimize utility charges',
        targetBuildings: ['building_1', 'building_2'],
        parameters: {
          peakThreshold: 1200,
          shavingPercentage: 15,
          duration: 3600
        },
        constraints: {
          minEfficiencyGain: 10,
          maxCostIncrease: 5,
          comfortLimits: {
            temperature: { min: 21, max: 25 },
            lighting: { min: 300, max: 800 }
          }
        },
        expectedSavings: {
          energyReduction: 12,
          costSavings: 2500,
          carbonReduction: 8
        },
        priority: 'high',
        status: 'planned'
      });

      await this.createOptimizationStrategy({
        name: 'Renewable Energy Sharing Network',
        type: 'renewable_sharing',
        description: 'Share excess renewable energy between buildings',
        targetBuildings: Array.from(this.energyProfiles.keys()),
        parameters: {
          maxTransferDistance: 5,
          minEfficiencyThreshold: 70,
          sharingFee: 0.02
        },
        constraints: {
          minEfficiencyGain: 5,
          maxCostIncrease: 0,
          comfortLimits: {
            temperature: { min: 20, max: 26 },
            lighting: { min: 250, max: 1000 }
          }
        },
        expectedSavings: {
          energyReduction: 18,
          costSavings: 4200,
          carbonReduction: 22
        },
        priority: 'high',
        status: 'active'
      });
    }
  }

  private async initializeStorageSystems(): Promise<void> {
    const buildingIds = Array.from(this.energyProfiles.keys());
    
    for (const buildingId of buildingIds) {
      if (!this.storageSystemsMap.has(buildingId)) {
        const system: EnergyStorageSystem = {
          buildingId,
          batteryCapacity: Math.floor(Math.random() * 200) + 100,
          currentCharge: Math.floor(Math.random() * 150) + 50,
          chargeRate: Math.floor(Math.random() * 50) + 25,
          dischargeRate: Math.floor(Math.random() * 50) + 25,
          efficiency: 0.85 + Math.random() * 0.1,
          cycleCount: Math.floor(Math.random() * 1000) + 100,
          health: Math.floor(Math.random() * 15) + 85,
          operatingMode: 'idle',
          smartScheduling: {
            optimalChargeTime: new Date(Date.now() + Math.random() * 24 * 60 * 60 * 1000),
            optimalDischargeTime: new Date(Date.now() + Math.random() * 24 * 60 * 60 * 1000),
            gridArbitrageValue: Math.random() * 100 + 50,
            demandResponseValue: Math.random() * 200 + 100
          },
          coordination: {
            participatesInSharing: Math.random() > 0.3,
            availableForEmergency: Math.random() > 0.2,
            priorityLevel: Math.floor(Math.random() * 5) + 1
          }
        };
        
        this.storageSystemsMap.set(buildingId, system);
      }
    }
  }

  private async startEnergyOptimization(): Promise<void> {
    this.optimizationInterval = setInterval(async () => {
      const buildingIds = Array.from(this.energyProfiles.keys());
      
      await this.executeLoadBalancing(buildingIds);
      await this.optimizeRenewableSharing();
      await this.coordinateEnergyStorage();
      
      const activeStrategies = Array.from(this.optimizationStrategies.values())
        .filter(s => s.status === 'active');
      
      for (const strategy of activeStrategies) {
        await this.executeOptimizationStrategy(strategy);
      }
    }, 300000);
  }

  private async executeOptimizationStrategy(strategy: EnergyOptimizationStrategy): Promise<void> {
    this.emit('strategyExecuted', strategy);
  }

  private async startForecasting(): Promise<void> {
    this.forecastingInterval = setInterval(async () => {
      const buildingIds = Array.from(this.energyProfiles.keys());
      
      for (const buildingId of buildingIds) {
        await this.generateEnergyForecast(buildingId, 'daily');
      }
    }, 3600000);
  }

  private async loadPersistedData(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem('crossBuildingEnergy');
      if (data) {
        const parsed = JSON.parse(data);
        
        if (parsed.energyProfiles) {
          parsed.energyProfiles.forEach((profile: EnergyProfile) => {
            this.energyProfiles.set(profile.buildingId, profile);
          });
        }
        
        if (parsed.optimizationStrategies) {
          parsed.optimizationStrategies.forEach((strategy: EnergyOptimizationStrategy) => {
            this.optimizationStrategies.set(strategy.id, strategy);
          });
        }
        
        this.energyTransactions = parsed.energyTransactions || [];
        this.demandResponseEvents = parsed.demandResponseEvents || [];
      }
    } catch (error) {
      console.error('Failed to load persisted energy data:', error);
    }
  }

  private async persistData(): Promise<void> {
    try {
      const data = {
        energyProfiles: Array.from(this.energyProfiles.values()),
        optimizationStrategies: Array.from(this.optimizationStrategies.values()),
        energyTransactions: this.energyTransactions.slice(-100),
        demandResponseEvents: this.demandResponseEvents.slice(-20),
        lastUpdated: new Date().toISOString()
      };
      await AsyncStorage.setItem('crossBuildingEnergy', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to persist energy data:', error);
    }
  }

  async shutdown(): Promise<void> {
    if (this.optimizationInterval) {
      clearInterval(this.optimizationInterval);
      this.optimizationInterval = null;
    }
    
    if (this.forecastingInterval) {
      clearInterval(this.forecastingInterval);
      this.forecastingInterval = null;
    }
    
    await this.persistData();
    this.emit('energyServiceShutdown');
  }

  getEnergyProfiles(): EnergyProfile[] {
    return Array.from(this.energyProfiles.values());
  }

  getOptimizationStrategies(): EnergyOptimizationStrategy[] {
    return Array.from(this.optimizationStrategies.values());
  }

  getEnergyTransactions(limit?: number): EnergyTransaction[] {
    return limit ? this.energyTransactions.slice(-limit) : this.energyTransactions;
  }

  getRenewableShares(): RenewableEnergyShare[] {
    return Array.from(this.renewableShares.values());
  }

  getStorageSystems(): EnergyStorageSystem[] {
    return Array.from(this.storageSystemsMap.values());
  }

  getEnergyForecasts(): EnergyForecast[] {
    return Array.from(this.energyForecasts.values());
  }
}

export const crossBuildingEnergyService = new CrossBuildingEnergyService();