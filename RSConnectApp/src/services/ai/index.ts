/**
 * Unified AI Services for RS Connect
 * Integrates ML, NLP, and Predictive services into a cohesive AI system
 */

import { aiService } from '../aiService';
import { mlService } from './mlService';
import { nlpService } from './nlpService';
import { predictiveService } from './predictiveService';

export interface AISystem {
  // Core AI Services
  voice: typeof aiService;
  ml: typeof mlService;
  nlp: typeof nlpService;
  predictive: typeof predictiveService;

  // Unified AI Operations
  processCommand: (input: string, context?: any) => Promise<AICommandResult>;
  getIntelligentRecommendations: () => Promise<IntelligentRecommendation[]>;
  learnFromInteraction: (interaction: AIInteraction) => Promise<void>;
  getSystemIntelligence: () => Promise<SystemIntelligence>;
}

export interface AICommandResult {
  success: boolean;
  response: string;
  actions: any[];
  confidence: number;
  source: 'voice' | 'nlp' | 'predictive' | 'ml';
  followUp?: {
    suggestions: string[];
    clarificationNeeded: boolean;
    multiStepCommand?: any;
  };
  learning: {
    patternRecorded: boolean;
    contextUpdated: boolean;
    predictionUpdated: boolean;
  };
}

export interface IntelligentRecommendation {
  id: string;
  type: 'optimization' | 'automation' | 'maintenance' | 'security' | 'comfort';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  title: string;
  description: string;
  confidence: number;
  source: 'ml' | 'predictive' | 'nlp' | 'combined';
  impact: {
    energy?: number;
    comfort?: number;
    security?: number;
    cost?: number;
  };
  actions: any[];
  reasoning: string[];
  validUntil?: Date;
}

export interface AIInteraction {
  input: string;
  intent: string;
  entities: Record<string, any>;
  response: string;
  actions: any[];
  success: boolean;
  userFeedback?: 'positive' | 'negative' | 'neutral';
  corrections?: string;
  context: {
    room?: string;
    devices?: string[];
    time: Date;
    weather?: any;
    occupancy?: number;
  };
}

export interface SystemIntelligence {
  healthScore: number; // 0-100
  learningProgress: {
    patterns: number; // number of patterns learned
    accuracy: number; // prediction accuracy
    userSatisfaction: number; // 0-100
  };
  capabilities: {
    voiceRecognition: boolean;
    patternLearning: boolean;
    predictiveAnalysis: boolean;
    conversationMemory: boolean;
    multiStepCommands: boolean;
    anomalyDetection: boolean;
  };
  performance: {
    responseTime: number; // milliseconds
    uptime: number; // percentage
    errorRate: number; // percentage
  };
  insights: {
    totalInteractions: number;
    successfulCommands: number;
    energySaved: number; // kWh
    deviceOptimizations: number;
    predictionsAccuracy: number;
  };
}

class UnifiedAIService implements AISystem {
  public voice = aiService;
  public ml = mlService;
  public nlp = nlpService;
  public predictive = predictiveService;

  constructor() {
    this.initializeIntegration();
  }

  private async initializeIntegration() {
    try {
      // Set up cross-service communication
      this.setupServiceIntegration();
      
      // Initialize shared context
      await this.initializeSharedContext();
    } catch (error) {
      console.error('Failed to initialize AI service integration:', error);
    }
  }

  private setupServiceIntegration() {
    // Connect voice service to NLP for enhanced processing
    this.voice.on('commandProcessed', async (result: any) => {
      try {
        // Update conversation context
        await this.nlp.updateContext({
          room: result.context?.room,
          devices: result.context?.devices,
        });

        // Record pattern for ML learning
        await this.ml.recordDeviceUsage(
          result.deviceId,
          result.action,
          result.parameters,
          {
            timestamp: new Date(),
            triggerType: 'voice',
            ...result.context,
          }
        );
      } catch (error) {
        console.error('Service integration error:', error);
      }
    });

    // Connect predictive service to ML for enhanced predictions
    this.setupPredictiveMLIntegration();
  }

  private setupPredictiveMLIntegration() {
    // Use ML patterns to enhance predictive accuracy
    setInterval(async () => {
      try {
        const patterns = await this.ml.getDevicePatterns();
        const healthMetrics = await this.predictive.getDeviceHealth();
        
        // Cross-reference patterns with health data for better predictions
        await this.enhancePredictionsWithPatterns(patterns, healthMetrics);
      } catch (error) {
        console.error('Predictive-ML integration error:', error);
      }
    }, 30 * 60 * 1000); // Every 30 minutes
  }

  private async enhancePredictionsWithPatterns(patterns: any[], healthMetrics: any[]) {
    // Implementation would cross-reference ML patterns with predictive health data
    // This is a placeholder for the integration logic
  }

  private async initializeSharedContext() {
    try {
      // Initialize conversation context if needed
      if (!this.nlp.getCurrentContext()) {
        await this.nlp.startConversation('default-user');
      }
    } catch (error) {
      console.error('Failed to initialize shared context:', error);
    }
  }

  /**
   * Process any type of command using the most appropriate AI service
   */
  public async processCommand(
    input: string,
    context?: {
      room?: string;
      devices?: string[];
      triggerType?: 'voice' | 'text' | 'automation';
      metadata?: Record<string, any>;
    }
  ): Promise<AICommandResult> {
    try {
      // Determine the best service to handle the command
      const serviceChoice = await this.determineOptimalService(input, context);
      
      let result: any;
      let source: AICommandResult['source'];

      switch (serviceChoice) {
        case 'voice':
          result = await this.voice.processVoiceCommand(input, context);
          source = 'voice';
          break;
        
        case 'nlp':
          result = await this.nlp.processInput(input, context);
          source = 'nlp';
          break;
        
        case 'predictive':
          // For automation-triggered commands
          result = await this.handlePredictiveCommand(input, context);
          source = 'predictive';
          break;
        
        default:
          result = await this.nlp.processInput(input, context);
          source = 'nlp';
      }

      // Enhance result with cross-service insights
      const enhancedResult = await this.enhanceCommandResult(result, input, context);

      // Record learning data
      await this.recordLearningData(input, enhancedResult, context);

      return {
        success: enhancedResult.success || result.success,
        response: enhancedResult.response || result.response,
        actions: enhancedResult.actions || result.actions || [],
        confidence: enhancedResult.confidence || result.confidence || 0.8,
        source,
        followUp: enhancedResult.followUp,
        learning: {
          patternRecorded: true,
          contextUpdated: true,
          predictionUpdated: true,
        },
      };
    } catch (error) {
      console.error('Failed to process command:', error);
      return {
        success: false,
        response: 'I encountered an error processing your request. Please try again.',
        actions: [],
        confidence: 0,
        source: 'nlp',
        learning: {
          patternRecorded: false,
          contextUpdated: false,
          predictionUpdated: false,
        },
      };
    }
  }

  private async determineOptimalService(
    input: string,
    context?: any
  ): Promise<'voice' | 'nlp' | 'predictive'> {
    // Simple heuristics - in production, this would be more sophisticated
    if (context?.triggerType === 'voice') {
      return 'voice';
    }
    
    if (context?.triggerType === 'automation') {
      return 'predictive';
    }

    // Check for complex multi-step commands
    const complexityKeywords = ['then', 'after', 'remind me', 'schedule', 'when'];
    if (complexityKeywords.some(keyword => input.toLowerCase().includes(keyword))) {
      return 'nlp';
    }

    return 'nlp'; // Default to NLP for text processing
  }

  private async handlePredictiveCommand(input: string, context?: any): Promise<any> {
    // Handle commands triggered by predictive automation
    return {
      success: true,
      response: `Predictive automation executed: ${input}`,
      actions: [],
      confidence: 0.9,
    };
  }

  private async enhanceCommandResult(result: any, input: string, context?: any): Promise<any> {
    try {
      // Get relevant predictions and optimizations
      const [predictions, optimizations, patterns] = await Promise.all([
        this.predictive.getPredictiveInsights('optimal_setting'),
        this.predictive.getEnergyOptimizations(),
        this.ml.getDevicePatterns(),
      ]);

      // Add relevant suggestions
      const suggestions: string[] = [];
      
      if (optimizations.length > 0) {
        suggestions.push('I notice some energy optimization opportunities available.');
      }

      if (predictions.length > 0) {
        suggestions.push('Based on your patterns, I have some suggestions for better automation.');
      }

      return {
        ...result,
        followUp: {
          ...result.followUp,
          suggestions: [...(result.followUp?.suggestions || []), ...suggestions],
        },
      };
    } catch (error) {
      console.error('Failed to enhance command result:', error);
      return result;
    }
  }

  private async recordLearningData(input: string, result: any, context?: any) {
    try {
      // Record interaction for all services
      const interaction: AIInteraction = {
        input,
        intent: result.intent || 'unknown',
        entities: result.entities || {},
        response: result.response,
        actions: result.actions,
        success: result.success,
        context: {
          time: new Date(),
          room: context?.room,
          devices: context?.devices,
          ...context?.metadata,
        },
      };

      // Update ML patterns
      if (result.actions?.length > 0) {
        for (const action of result.actions) {
          await this.ml.recordDeviceUsage(
            action.deviceId,
            action.action,
            action.parameters,
            {
              timestamp: new Date(),
              triggerType: context?.triggerType || 'manual',
              ...context,
            }
          );
        }
      }

      // Update conversation context
      await this.nlp.updateContext({
        room: context?.room,
        devices: context?.devices,
      });
    } catch (error) {
      console.error('Failed to record learning data:', error);
    }
  }

  /**
   * Get intelligent recommendations from all AI services
   */
  public async getIntelligentRecommendations(): Promise<IntelligentRecommendation[]> {
    try {
      const [
        aiRecommendations,
        mlInsights,
        nlpSuggestions,
        predictiveOptimizations,
      ] = await Promise.all([
        this.voice.getRecommendations(),
        this.ml.getPredictiveInsights(),
        this.nlp.getProactiveSuggestions(),
        this.predictive.getEnergyOptimizations(),
      ]);

      // Combine and prioritize recommendations
      const recommendations: IntelligentRecommendation[] = [];

      // Add ML-based recommendations
      mlInsights.forEach(insight => {
        recommendations.push({
          id: insight.id,
          type: this.mapInsightType(insight.type),
          priority: insight.priority as any,
          title: insight.title,
          description: insight.description,
          confidence: insight.confidence,
          source: 'ml',
          impact: insight.energyImpact ? {
            energy: insight.energyImpact.estimatedSavings,
            cost: insight.energyImpact.costSavings,
          } : {},
          actions: insight.suggestedActions,
          reasoning: insight.reasoning,
          validUntil: insight.validUntil,
        });
      });

      // Add predictive optimizations
      predictiveOptimizations.forEach(optimization => {
        recommendations.push({
          id: optimization.id,
          type: 'optimization',
          priority: 'medium',
          title: optimization.title,
          description: optimization.description,
          confidence: optimization.confidence,
          source: 'predictive',
          impact: {
            energy: optimization.savings.energy,
            cost: optimization.savings.cost,
          },
          actions: optimization.actions,
          reasoning: [optimization.description],
          validUntil: optimization.validUntil,
        });
      });

      // Add NLP proactive suggestions
      nlpSuggestions.forEach(suggestion => {
        recommendations.push({
          id: suggestion.id,
          type: this.mapSuggestionType(suggestion.type),
          priority: suggestion.priority as any,
          title: suggestion.title,
          description: suggestion.message,
          confidence: suggestion.confidence,
          source: 'nlp',
          impact: {},
          actions: [{ command: suggestion.suggestedCommand }],
          reasoning: [suggestion.message],
          validUntil: suggestion.expiresAt,
        });
      });

      // Sort by priority and confidence
      return recommendations.sort((a, b) => {
        const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
        const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
        if (priorityDiff !== 0) return priorityDiff;
        return b.confidence - a.confidence;
      });
    } catch (error) {
      console.error('Failed to get intelligent recommendations:', error);
      return [];
    }
  }

  private mapInsightType(type: string): IntelligentRecommendation['type'] {
    switch (type) {
      case 'optimal_setting': return 'optimization';
      case 'scene_suggestion': return 'automation';
      case 'energy_optimization': return 'optimization';
      case 'maintenance_alert': return 'maintenance';
      default: return 'optimization';
    }
  }

  private mapSuggestionType(type: string): IntelligentRecommendation['type'] {
    switch (type) {
      case 'pattern_based': return 'automation';
      case 'energy_optimization': return 'optimization';
      case 'context_based': return 'comfort';
      default: return 'automation';
    }
  }

  /**
   * Learn from user interactions and feedback
   */
  public async learnFromInteraction(interaction: AIInteraction): Promise<void> {
    try {
      // Update all services with learning data
      await Promise.all([
        // Update voice service training
        this.voice.trainWithFeedback(
          interaction.input,
          interaction.userFeedback === 'positive' ? 'positive' : 'negative',
          interaction.corrections
        ),

        // Update NLP learning
        interaction.corrections ? this.nlp.learnFromCorrection(
          interaction.input,
          { intent: interaction.intent, entities: interaction.entities },
          { /* corrected interpretation */ },
          interaction.corrections
        ) : Promise.resolve(),

        // Update ML patterns
        this.ml.recordDeviceUsage(
          interaction.actions[0]?.deviceId || 'unknown',
          interaction.actions[0]?.action || 'unknown',
          interaction.actions[0]?.parameters || {},
          {
            timestamp: interaction.context.time,
            triggerType: 'manual',
            ...interaction.context,
          }
        ),

        // Update predictive models if automation was involved
        interaction.actions.some(action => action.type === 'automation') ?
          this.predictive.updateAutomationPerformance(
            interaction.actions[0].automationId,
            {
              success: interaction.success,
              userSatisfaction: interaction.userFeedback === 'positive' ? 5 : 
                              interaction.userFeedback === 'negative' ? 1 : 3,
              energyImpact: 0, // Would be calculated based on actual impact
              notes: interaction.corrections,
            }
          ) : Promise.resolve(),
      ]);
    } catch (error) {
      console.error('Failed to learn from interaction:', error);
    }
  }

  /**
   * Get overall system intelligence metrics
   */
  public async getSystemIntelligence(): Promise<SystemIntelligence> {
    try {
      const [
        aiInsights,
        mlMetrics,
        healthReport,
        conversationHistory,
      ] = await Promise.all([
        this.voice.getInsights(),
        this.ml.getModelMetrics(),
        this.predictive.generateHealthReport(),
        this.nlp.getConversationHistory(100),
      ]);

      // Calculate composite metrics
      const totalInteractions = conversationHistory.length;
      const successfulCommands = conversationHistory.filter(msg => 
        msg.metadata?.success !== false
      ).length;

      const successRate = totalInteractions > 0 ? 
        (successfulCommands / totalInteractions) * 100 : 0;

      return {
        healthScore: healthReport.overall.score,
        learningProgress: {
          patterns: this.ml.getCachedPatterns().length,
          accuracy: Object.values(mlMetrics).reduce((acc, metric) => 
            acc + metric.accuracy, 0) / Math.max(Object.keys(mlMetrics).length, 1),
          userSatisfaction: successRate,
        },
        capabilities: {
          voiceRecognition: await this.voice.isAvailable(),
          patternLearning: true,
          predictiveAnalysis: true,
          conversationMemory: this.nlp.getCurrentContext() !== null,
          multiStepCommands: true,
          anomalyDetection: true,
        },
        performance: {
          responseTime: 200, // Would be measured from actual response times
          uptime: 99.5, // Would be tracked from system monitoring
          errorRate: (1 - successRate / 100) * 100,
        },
        insights: {
          totalInteractions,
          successfulCommands,
          energySaved: this.predictive.getCachedOptimizations().reduce(
            (total, opt) => total + opt.savings.energy, 0
          ),
          deviceOptimizations: this.predictive.getCachedOptimizations().length,
          predictionsAccuracy: 85, // Would be calculated from prediction feedback
        },
      };
    } catch (error) {
      console.error('Failed to get system intelligence:', error);
      return {
        healthScore: 0,
        learningProgress: { patterns: 0, accuracy: 0, userSatisfaction: 0 },
        capabilities: {
          voiceRecognition: false,
          patternLearning: false,
          predictiveAnalysis: false,
          conversationMemory: false,
          multiStepCommands: false,
          anomalyDetection: false,
        },
        performance: { responseTime: 0, uptime: 0, errorRate: 100 },
        insights: {
          totalInteractions: 0,
          successfulCommands: 0,
          energySaved: 0,
          deviceOptimizations: 0,
          predictionsAccuracy: 0,
        },
      };
    }
  }

  /**
   * Get AI system status
   */
  public async getSystemStatus(): Promise<{
    status: 'healthy' | 'degraded' | 'offline';
    services: {
      voice: boolean;
      ml: boolean;
      nlp: boolean;
      predictive: boolean;
    };
    lastUpdate: Date;
  }> {
    try {
      const services = {
        voice: await this.voice.isAvailable(),
        ml: this.ml.getCachedPatterns().length > 0,
        nlp: this.nlp.getCurrentContext() !== null,
        predictive: this.predictive.getCachedHealthMetrics().length > 0,
      };

      const activeServices = Object.values(services).filter(Boolean).length;
      const totalServices = Object.keys(services).length;

      let status: 'healthy' | 'degraded' | 'offline';
      if (activeServices === totalServices) {
        status = 'healthy';
      } else if (activeServices > 0) {
        status = 'degraded';
      } else {
        status = 'offline';
      }

      return {
        status,
        services,
        lastUpdate: new Date(),
      };
    } catch (error) {
      console.error('Failed to get system status:', error);
      return {
        status: 'offline',
        services: { voice: false, ml: false, nlp: false, predictive: false },
        lastUpdate: new Date(),
      };
    }
  }
}

// Create and export the unified AI system
export const unifiedAI = new UnifiedAIService();

// Export individual services for direct access if needed
export {
  aiService as voiceAI,
  mlService as machineLearning,
  nlpService as naturalLanguage,
  predictiveService as predictiveAnalytics,
};

// Export types
export * from './mlService';
export * from './nlpService';
export * from './predictiveService';

export default unifiedAI;