/**
 * Machine Learning Service for RS Connect
 * Handles pattern recognition, behavioral learning, and predictive analytics
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { developmentConfig } from '../../config/development';

const API_BASE_URL = developmentConfig.apiBaseUrl;

export interface DeviceUsagePattern {
  deviceId: string;
  deviceType: string;
  room: string;
  usage: {
    timeOfDay: Record<string, number>; // Hour -> usage frequency
    dayOfWeek: Record<string, number>; // Day -> usage frequency
    weather: Record<string, number>; // Weather condition -> usage correlation
    occupancy: Record<string, number>; // Occupancy level -> usage correlation
  };
  settings: {
    preferred: Record<string, any>; // Most common settings
    contextual: Record<string, Record<string, any>>; // Context -> settings
  };
  trends: {
    increasing: boolean;
    decreasing: boolean;
    seasonal: boolean;
    weeklyPattern: boolean;
  };
}

export interface BehavioralPattern {
  id: string;
  type: 'routine' | 'preference' | 'correlation' | 'anomaly';
  description: string;
  confidence: number;
  triggers: string[];
  actions: string[];
  frequency: number;
  lastSeen: Date;
  seasonal: boolean;
}

export interface CrossDeviceCorrelation {
  primaryDevice: string;
  correlatedDevices: string[];
  correlationType: 'sequential' | 'simultaneous' | 'conditional';
  strength: number; // 0-1
  delay: number; // milliseconds for sequential correlations
  conditions: Record<string, any>;
  examples: Array<{
    timestamp: Date;
    primaryAction: any;
    correlatedActions: any[];
  }>;
}

export interface PredictiveInsight {
  id: string;
  type: 'optimal_setting' | 'scene_suggestion' | 'energy_optimization' | 'maintenance_alert';
  title: string;
  description: string;
  confidence: number;
  reasoning: string[];
  suggestedActions: Array<{
    deviceId: string;
    action: string;
    parameters: Record<string, any>;
  }>;
  energyImpact?: {
    estimatedSavings: number; // kWh
    costSavings: number; // dollars
  };
  priority: 'low' | 'medium' | 'high' | 'urgent';
  validUntil: Date;
}

export interface MLModelMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  trainingSize: number;
  lastTrained: Date;
  features: string[];
}

class MLService {
  private authToken: string | null = null;
  private patterns: Map<string, DeviceUsagePattern> = new Map();
  private correlations: CrossDeviceCorrelation[] = [];
  private insights: PredictiveInsight[] = [];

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
      // Load cached patterns and insights
      await this.loadCachedData();
      
      // Start pattern analysis
      this.startPatternAnalysis();
    } catch (error) {
      console.error('Failed to initialize ML service:', error);
    }
  }

  /**
   * Record device usage for pattern learning
   */
  public async recordDeviceUsage(
    deviceId: string,
    action: string,
    parameters: Record<string, any>,
    context: {
      timestamp: Date;
      weather?: string;
      occupancy?: number;
      location?: string;
      triggerType: 'manual' | 'voice' | 'automation' | 'schedule';
    }
  ): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ml/record-usage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          deviceId,
          action,
          parameters,
          context,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to record device usage');
      }

      // Update local patterns cache
      await this.updateLocalPatterns(deviceId);
    } catch (error) {
      console.error('Failed to record device usage:', error);
    }
  }

  /**
   * Get device usage patterns
   */
  public async getDevicePatterns(deviceId?: string): Promise<DeviceUsagePattern[]> {
    try {
      const url = deviceId 
        ? `${API_BASE_URL}/api/v1/ml/patterns/${deviceId}`
        : `${API_BASE_URL}/api/v1/ml/patterns`;

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get device patterns');
      }

      const data = await response.json();
      
      // Update local cache
      data.patterns.forEach((pattern: DeviceUsagePattern) => {
        this.patterns.set(pattern.deviceId, pattern);
      });

      return data.patterns;
    } catch (error) {
      console.error('Failed to get device patterns:', error);
      return [];
    }
  }

  /**
   * Predict optimal device settings based on context
   */
  public async predictOptimalSettings(
    deviceId: string,
    context: {
      time?: Date;
      weather?: string;
      occupancy?: number;
      recentActivity?: string[];
    }
  ): Promise<{
    settings: Record<string, any>;
    confidence: number;
    reasoning: string[];
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ml/predict-settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          deviceId,
          context,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to predict optimal settings');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to predict optimal settings:', error);
      return {
        settings: {},
        confidence: 0,
        reasoning: ['Prediction service unavailable'],
      };
    }
  }

  /**
   * Get behavioral patterns
   */
  public async getBehavioralPatterns(
    type?: BehavioralPattern['type']
  ): Promise<BehavioralPattern[]> {
    try {
      const url = type 
        ? `${API_BASE_URL}/api/v1/ml/behavioral-patterns?type=${type}`
        : `${API_BASE_URL}/api/v1/ml/behavioral-patterns`;

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get behavioral patterns');
      }

      const data = await response.json();
      return data.patterns;
    } catch (error) {
      console.error('Failed to get behavioral patterns:', error);
      return [];
    }
  }

  /**
   * Analyze cross-device correlations
   */
  public async getCrossDeviceCorrelations(): Promise<CrossDeviceCorrelation[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ml/correlations`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get cross-device correlations');
      }

      const data = await response.json();
      this.correlations = data.correlations;
      return this.correlations;
    } catch (error) {
      console.error('Failed to get cross-device correlations:', error);
      return [];
    }
  }

  /**
   * Get predictive insights and recommendations
   */
  public async getPredictiveInsights(
    type?: PredictiveInsight['type']
  ): Promise<PredictiveInsight[]> {
    try {
      const url = type 
        ? `${API_BASE_URL}/api/v1/ml/insights?type=${type}`
        : `${API_BASE_URL}/api/v1/ml/insights`;

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get predictive insights');
      }

      const data = await response.json();
      this.insights = data.insights;
      return this.insights;
    } catch (error) {
      console.error('Failed to get predictive insights:', error);
      return [];
    }
  }

  /**
   * Predict device failure probability
   */
  public async predictDeviceFailure(
    deviceId: string
  ): Promise<{
    probability: number;
    timeToFailure: number; // days
    indicators: string[];
    recommendations: string[];
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ml/predict-failure/${deviceId}`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to predict device failure');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to predict device failure:', error);
      return {
        probability: 0,
        timeToFailure: 0,
        indicators: [],
        recommendations: [],
      };
    }
  }

  /**
   * Get energy optimization recommendations
   */
  public async getEnergyOptimization(): Promise<{
    currentUsage: number;
    optimizedUsage: number;
    savings: number;
    recommendations: Array<{
      deviceId: string;
      action: string;
      impact: number;
      reasoning: string;
    }>;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ml/energy-optimization`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get energy optimization');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get energy optimization:', error);
      return {
        currentUsage: 0,
        optimizedUsage: 0,
        savings: 0,
        recommendations: [],
      };
    }
  }

  /**
   * Detect usage anomalies
   */
  public async detectAnomalies(
    timeRange?: { start: Date; end: Date }
  ): Promise<Array<{
    deviceId: string;
    anomalyType: 'usage_spike' | 'unusual_timing' | 'setting_deviation' | 'failure_pattern';
    severity: 'low' | 'medium' | 'high';
    description: string;
    timestamp: Date;
    confidence: number;
  }>> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ml/anomalies`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ timeRange }),
      });

      if (!response.ok) {
        throw new Error('Failed to detect anomalies');
      }

      const data = await response.json();
      return data.anomalies;
    } catch (error) {
      console.error('Failed to detect anomalies:', error);
      return [];
    }
  }

  /**
   * Generate seasonal adaptation suggestions
   */
  public async getSeasonalAdaptations(): Promise<Array<{
    season: 'spring' | 'summer' | 'fall' | 'winter';
    suggestions: Array<{
      deviceId: string;
      currentSetting: any;
      suggestedSetting: any;
      reasoning: string;
      energyImpact: number;
    }>;
  }>> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ml/seasonal-adaptations`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get seasonal adaptations');
      }

      const data = await response.json();
      return data.adaptations;
    } catch (error) {
      console.error('Failed to get seasonal adaptations:', error);
      return [];
    }
  }

  /**
   * Train models with user feedback
   */
  public async provideFeedback(
    insightId: string,
    feedback: 'accepted' | 'rejected' | 'modified',
    modifications?: Record<string, any>
  ): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ml/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          insightId,
          feedback,
          modifications,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to provide feedback');
      }
    } catch (error) {
      console.error('Failed to provide feedback:', error);
    }
  }

  /**
   * Get ML model performance metrics
   */
  public async getModelMetrics(): Promise<Record<string, MLModelMetrics>> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ml/metrics`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get model metrics');
      }

      const data = await response.json();
      return data.metrics;
    } catch (error) {
      console.error('Failed to get model metrics:', error);
      return {};
    }
  }

  /**
   * Trigger model retraining
   */
  public async triggerRetraining(modelType?: string): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ml/retrain`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ modelType }),
      });

      if (!response.ok) {
        throw new Error('Failed to trigger retraining');
      }
    } catch (error) {
      console.error('Failed to trigger retraining:', error);
    }
  }

  // Private helper methods
  private async loadCachedData(): Promise<void> {
    try {
      const cachedPatterns = await AsyncStorage.getItem('ml_patterns');
      const cachedInsights = await AsyncStorage.getItem('ml_insights');

      if (cachedPatterns) {
        const patterns = JSON.parse(cachedPatterns);
        patterns.forEach((pattern: DeviceUsagePattern) => {
          this.patterns.set(pattern.deviceId, pattern);
        });
      }

      if (cachedInsights) {
        this.insights = JSON.parse(cachedInsights);
      }
    } catch (error) {
      console.error('Failed to load cached ML data:', error);
    }
  }

  private async updateLocalPatterns(deviceId: string): Promise<void> {
    try {
      const patterns = await this.getDevicePatterns(deviceId);
      
      // Cache updated patterns
      const allPatterns = Array.from(this.patterns.values());
      await AsyncStorage.setItem('ml_patterns', JSON.stringify(allPatterns));
    } catch (error) {
      console.error('Failed to update local patterns:', error);
    }
  }

  private startPatternAnalysis(): void {
    // Periodically refresh patterns and insights
    setInterval(async () => {
      try {
        await this.getDevicePatterns();
        await this.getPredictiveInsights();
        
        // Cache updated data
        const allPatterns = Array.from(this.patterns.values());
        await AsyncStorage.setItem('ml_patterns', JSON.stringify(allPatterns));
        await AsyncStorage.setItem('ml_insights', JSON.stringify(this.insights));
      } catch (error) {
        console.error('Pattern analysis error:', error);
      }
    }, 5 * 60 * 1000); // Every 5 minutes
  }

  /**
   * Get cached patterns (for offline use)
   */
  public getCachedPatterns(): DeviceUsagePattern[] {
    return Array.from(this.patterns.values());
  }

  /**
   * Get cached insights (for offline use)
   */
  public getCachedInsights(): PredictiveInsight[] {
    return this.insights;
  }

  /**
   * Clear all cached data
   */
  public async clearCache(): Promise<void> {
    try {
      await AsyncStorage.removeItem('ml_patterns');
      await AsyncStorage.removeItem('ml_insights');
      this.patterns.clear();
      this.insights = [];
      this.correlations = [];
    } catch (error) {
      console.error('Failed to clear ML cache:', error);
    }
  }
}

// Export singleton instance
export const mlService = new MLService();
export default mlService;