import { EventEmitter } from 'events';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface DecisionContext {
  id: string;
  timestamp: Date;
  category: 'safety' | 'efficiency' | 'comfort' | 'security' | 'maintenance' | 'emergency';
  urgency: 'immediate' | 'high' | 'medium' | 'low';
  stakeholders: {
    affected: string[];
    preferences: { [userId: string]: any };
  };
  environmentalFactors: {
    time: string;
    weather: string;
    occupancy: number;
    energy: number;
  };
  historicalData: {
    similarDecisions: Decision[];
    outcomes: DecisionOutcome[];
  };
  constraints: {
    budget?: number;
    energy?: number;
    time?: number;
    safety: string[];
  };
}

export interface Decision {
  id: string;
  contextId: string;
  timestamp: Date;
  type: 'action' | 'adjustment' | 'delegation' | 'monitoring' | 'learning';
  category: DecisionContext['category'];
  description: string;
  reasoning: {
    factors: { name: string; weight: number; value: any }[];
    alternatives: Alternative[];
    selectedRationale: string;
    confidenceScore: number;
  };
  actions: DecisionAction[];
  expectedOutcome: {
    benefits: string[];
    risks: string[];
    metrics: { [metric: string]: number };
  };
  status: 'pending' | 'executing' | 'completed' | 'failed' | 'overridden';
  autonomyLevel: 1 | 2 | 3 | 4 | 5;
}

export interface Alternative {
  id: string;
  description: string;
  score: number;
  pros: string[];
  cons: string[];
  rejectionReason?: string;
}

export interface DecisionAction {
  id: string;
  type: 'device_control' | 'notification' | 'scheduling' | 'learning' | 'delegation';
  target: string;
  command: string;
  parameters: any;
  timing: 'immediate' | 'scheduled' | 'conditional';
  reversible: boolean;
  rollbackPlan?: DecisionAction[];
}

export interface DecisionOutcome {
  decisionId: string;
  timestamp: Date;
  success: boolean;
  actualMetrics: { [metric: string]: number };
  userFeedback?: {
    rating: number;
    comment?: string;
    correctionMade?: boolean;
  };
  learnings: {
    insight: string;
    applicability: 'specific' | 'general';
    confidence: number;
  }[];
  sideEffects: string[];
}

export interface ReasoningRule {
  id: string;
  name: string;
  category: string;
  condition: string;
  weight: number;
  action: string;
  exceptions: string[];
  enabled: boolean;
  learnedFrom?: string;
  successRate?: number;
}

export interface AutonomyPolicy {
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  description: string;
  permissions: {
    deviceControl: boolean;
    financialTransactions: boolean;
    emergencyResponse: boolean;
    systemModification: boolean;
    dataSharing: boolean;
  };
  requiresApproval: string[];
  maxAutonomousActions: number;
  reviewFrequency: number;
}

export interface LearningInsight {
  id: string;
  timestamp: Date;
  pattern: string;
  confidence: number;
  occurrences: number;
  recommendation: string;
  category: string;
  validation: 'pending' | 'validated' | 'rejected';
  impact: {
    area: string;
    improvement: number;
    metric: string;
  };
}

export interface ConflictResolution {
  id: string;
  conflictType: 'preference' | 'resource' | 'timing' | 'safety' | 'ethical';
  parties: string[];
  description: string;
  resolution: {
    strategy: 'compromise' | 'priority' | 'delay' | 'alternative' | 'escalate';
    decision: string;
    rationale: string;
    satisfaction: { [party: string]: number };
  };
  timestamp: Date;
}

class AutonomousDecisionEngine extends EventEmitter {
  private decisions: Map<string, Decision> = new Map();
  private outcomes: Map<string, DecisionOutcome[]> = new Map();
  private reasoningRules: Map<string, ReasoningRule> = new Map();
  private autonomyPolicies: Map<number, AutonomyPolicy> = new Map();
  private learningInsights: LearningInsight[] = [];
  private conflictResolutions: ConflictResolution[] = [];
  private currentAutonomyLevel: number = 3;
  private decisionQueue: Decision[] = [];
  private executionInterval: NodeJS.Timeout | null = null;
  private learningInterval: NodeJS.Timeout | null = null;

  async initialize(): Promise<void> {
    await this.loadPersistedData();
    await this.initializeReasoningRules();
    await this.initializeAutonomyPolicies();
    await this.startDecisionProcessing();
    await this.startContinuousLearning();
    this.emit('decisionEngineInitialized');
  }

  async makeDecision(context: DecisionContext): Promise<Decision> {
    const alternatives = await this.generateAlternatives(context);
    const evaluatedAlternatives = await this.evaluateAlternatives(alternatives, context);
    const selectedAlternative = this.selectBestAlternative(evaluatedAlternatives);
    
    const decision: Decision = {
      id: `decision_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      contextId: context.id,
      timestamp: new Date(),
      type: this.determineDecisionType(context),
      category: context.category,
      description: selectedAlternative.description,
      reasoning: {
        factors: this.extractDecisionFactors(context),
        alternatives: evaluatedAlternatives,
        selectedRationale: this.generateRationale(selectedAlternative, context),
        confidenceScore: this.calculateConfidence(selectedAlternative, context)
      },
      actions: await this.generateActions(selectedAlternative, context),
      expectedOutcome: this.predictOutcome(selectedAlternative, context),
      status: 'pending',
      autonomyLevel: this.determineAutonomyLevel(context)
    };

    if (this.requiresApproval(decision)) {
      await this.requestApproval(decision);
    } else {
      await this.executeDecision(decision);
    }

    this.decisions.set(decision.id, decision);
    await this.persistData();
    this.emit('decisionMade', decision);
    
    return decision;
  }

  async handleComplexScenario(scenario: {
    description: string;
    constraints: any[];
    objectives: string[];
    stakeholders: string[];
  }): Promise<Decision[]> {
    const subDecisions: Decision[] = [];
    
    const decomposedTasks = this.decomposeComplexScenario(scenario);
    
    for (const task of decomposedTasks) {
      const context: DecisionContext = {
        id: `context_${Date.now()}_${task.id}`,
        timestamp: new Date(),
        category: task.category as any,
        urgency: task.urgency as any,
        stakeholders: {
          affected: scenario.stakeholders,
          preferences: await this.gatherPreferences(scenario.stakeholders)
        },
        environmentalFactors: await this.getCurrentEnvironment(),
        historicalData: await this.getHistoricalData(task.type),
        constraints: scenario.constraints.reduce((acc, c) => ({ ...acc, ...c }), {})
      };
      
      const decision = await this.makeDecision(context);
      subDecisions.push(decision);
      
      if (task.dependencies.length > 0) {
        await this.coordinateDependencies(decision, task.dependencies);
      }
    }

    await this.optimizeDecisionSequence(subDecisions);
    this.emit('complexScenarioHandled', { scenario, decisions: subDecisions });
    
    return subDecisions;
  }

  async resolveConflict(conflict: {
    type: ConflictResolution['conflictType'];
    parties: string[];
    issue: string;
    context: any;
  }): Promise<ConflictResolution> {
    const alternatives = await this.generateConflictResolutions(conflict);
    const resolution = await this.selectOptimalResolution(alternatives, conflict);
    
    const conflictResolution: ConflictResolution = {
      id: `conflict_${Date.now()}`,
      conflictType: conflict.type,
      parties: conflict.parties,
      description: conflict.issue,
      resolution: {
        strategy: resolution.strategy,
        decision: resolution.decision,
        rationale: resolution.rationale,
        satisfaction: await this.estimateSatisfaction(resolution, conflict.parties)
      },
      timestamp: new Date()
    };

    this.conflictResolutions.push(conflictResolution);
    await this.implementResolution(conflictResolution);
    this.emit('conflictResolved', conflictResolution);
    
    return conflictResolution;
  }

  async learnFromOutcome(outcome: DecisionOutcome): Promise<void> {
    const decision = this.decisions.get(outcome.decisionId);
    if (!decision) return;

    if (!this.outcomes.has(outcome.decisionId)) {
      this.outcomes.set(outcome.decisionId, []);
    }
    this.outcomes.get(outcome.decisionId)!.push(outcome);

    const insights = await this.extractInsights(decision, outcome);
    
    for (const insight of insights) {
      this.learningInsights.push(insight);
      
      if (insight.confidence > 0.8 && insight.occurrences > 5) {
        await this.updateReasoningRules(insight);
      }
    }

    await this.adjustDecisionWeights(decision, outcome);
    await this.persistData();
    this.emit('learningCompleted', { outcome, insights });
  }

  async setAutonomyLevel(level: 1 | 2 | 3 | 4 | 5): Promise<void> {
    const policy = this.autonomyPolicies.get(level);
    if (!policy) {
      throw new Error(`Invalid autonomy level: ${level}`);
    }

    this.currentAutonomyLevel = level;
    await this.applyAutonomyPolicy(policy);
    this.emit('autonomyLevelChanged', { level, policy });
  }

  async predictFutureNeeds(timeframe: number): Promise<{
    predictions: Array<{
      need: string;
      probability: number;
      timing: Date;
      preparation: string[];
    }>;
  }> {
    const historicalPatterns = await this.analyzeHistoricalPatterns();
    const environmentalTrends = await this.analyzeEnvironmentalTrends();
    const userBehavior = await this.analyzeUserBehavior();
    
    const predictions = this.synthesizePredictions(
      historicalPatterns,
      environmentalTrends,
      userBehavior,
      timeframe
    );

    for (const prediction of predictions.predictions) {
      if (prediction.probability > 0.7) {
        await this.prepareForPredictedNeed(prediction);
      }
    }

    this.emit('futureNeedsPredicted', predictions);
    return predictions;
  }

  private async generateAlternatives(context: DecisionContext): Promise<Alternative[]> {
    const alternatives: Alternative[] = [];
    
    alternatives.push({
      id: 'alt_1',
      description: 'Optimize for energy efficiency',
      score: 0,
      pros: ['Reduces costs', 'Environmental benefit'],
      cons: ['May impact comfort slightly']
    });

    alternatives.push({
      id: 'alt_2',
      description: 'Prioritize user comfort',
      score: 0,
      pros: ['Maximum comfort', 'User satisfaction'],
      cons: ['Higher energy usage']
    });

    alternatives.push({
      id: 'alt_3',
      description: 'Balanced approach',
      score: 0,
      pros: ['Good compromise', 'Acceptable to all'],
      cons: ['Not optimal for any single metric']
    });

    const historicalAlternatives = await this.findHistoricalAlternatives(context);
    alternatives.push(...historicalAlternatives);

    return alternatives;
  }

  private async evaluateAlternatives(alternatives: Alternative[], context: DecisionContext): Promise<Alternative[]> {
    for (const alternative of alternatives) {
      let score = 0;
      
      const rules = Array.from(this.reasoningRules.values())
        .filter(r => r.enabled && r.category === context.category);
      
      for (const rule of rules) {
        if (this.evaluateRule(rule, alternative, context)) {
          score += rule.weight * (rule.successRate || 0.5);
        }
      }
      
      score *= this.calculateContextualMultiplier(context);
      
      alternative.score = score;
    }

    return alternatives.sort((a, b) => b.score - a.score);
  }

  private selectBestAlternative(alternatives: Alternative[]): Alternative {
    if (alternatives.length === 0) {
      throw new Error('No alternatives available for decision');
    }

    const topAlternatives = alternatives.slice(0, 3);
    
    if (topAlternatives[0].score - topAlternatives[1]?.score > 20) {
      return topAlternatives[0];
    }

    return this.applyTieBreaker(topAlternatives);
  }

  private determineDecisionType(context: DecisionContext): Decision['type'] {
    switch (context.category) {
      case 'emergency':
        return 'action';
      case 'maintenance':
        return 'delegation';
      case 'efficiency':
        return 'adjustment';
      default:
        return 'monitoring';
    }
  }

  private extractDecisionFactors(context: DecisionContext): Decision['reasoning']['factors'] {
    return [
      { name: 'Urgency', weight: context.urgency === 'immediate' ? 10 : 5, value: context.urgency },
      { name: 'Occupancy', weight: 7, value: context.environmentalFactors.occupancy },
      { name: 'Energy', weight: 6, value: context.environmentalFactors.energy },
      { name: 'Historical Success', weight: 8, value: context.historicalData.outcomes.filter(o => o.success).length }
    ];
  }

  private generateRationale(alternative: Alternative, context: DecisionContext): string {
    return `Selected "${alternative.description}" based on ${context.category} priority with urgency level ${context.urgency}. ` +
           `Key advantages: ${alternative.pros.join(', ')}. Score: ${alternative.score.toFixed(2)}.`;
  }

  private calculateConfidence(alternative: Alternative, context: DecisionContext): number {
    const historicalSuccess = context.historicalData.outcomes.filter(o => o.success).length / 
                             Math.max(1, context.historicalData.outcomes.length);
    const alternativeScore = alternative.score / 100;
    const dataCompleteness = Object.keys(context.environmentalFactors).length / 4;
    
    return Math.min(0.95, (historicalSuccess + alternativeScore + dataCompleteness) / 3);
  }

  private async generateActions(alternative: Alternative, context: DecisionContext): Promise<DecisionAction[]> {
    const actions: DecisionAction[] = [];
    
    actions.push({
      id: `action_${Date.now()}_1`,
      type: 'device_control',
      target: 'climate_system',
      command: 'adjust_settings',
      parameters: { mode: 'auto', target: 22 },
      timing: context.urgency === 'immediate' ? 'immediate' : 'scheduled',
      reversible: true,
      rollbackPlan: [{
        id: `rollback_${Date.now()}_1`,
        type: 'device_control',
        target: 'climate_system',
        command: 'restore_previous',
        parameters: {},
        timing: 'immediate',
        reversible: false
      }]
    });

    if (context.urgency === 'immediate' || context.category === 'emergency') {
      actions.push({
        id: `action_${Date.now()}_2`,
        type: 'notification',
        target: 'all_users',
        command: 'send_alert',
        parameters: { message: alternative.description, priority: 'high' },
        timing: 'immediate',
        reversible: false
      });
    }

    return actions;
  }

  private predictOutcome(alternative: Alternative, context: DecisionContext): Decision['expectedOutcome'] {
    return {
      benefits: alternative.pros,
      risks: alternative.cons,
      metrics: {
        energySavings: alternative.description.includes('efficiency') ? 15 : 5,
        comfortScore: alternative.description.includes('comfort') ? 90 : 75,
        responseTime: context.urgency === 'immediate' ? 1 : 10
      }
    };
  }

  private determineAutonomyLevel(context: DecisionContext): 1 | 2 | 3 | 4 | 5 {
    if (context.category === 'emergency') return 5;
    if (context.category === 'safety') return 4;
    if (context.urgency === 'immediate') return 4;
    if (context.category === 'efficiency') return 3;
    return 2;
  }

  private requiresApproval(decision: Decision): boolean {
    const policy = this.autonomyPolicies.get(this.currentAutonomyLevel);
    if (!policy) return true;

    if (decision.autonomyLevel > this.currentAutonomyLevel) return true;
    if (policy.requiresApproval.includes(decision.category)) return true;
    
    return false;
  }

  private async requestApproval(decision: Decision): Promise<void> {
    this.emit('approvalRequired', decision);
    decision.status = 'pending';
  }

  private async executeDecision(decision: Decision): Promise<void> {
    decision.status = 'executing';
    this.decisionQueue.push(decision);
    
    for (const action of decision.actions) {
      if (action.timing === 'immediate') {
        await this.executeAction(action);
      }
    }
    
    decision.status = 'completed';
    this.emit('decisionExecuted', decision);
  }

  private async executeAction(action: DecisionAction): Promise<void> {
    this.emit('actionExecuted', action);
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  private decomposeComplexScenario(scenario: any): any[] {
    return [
      { id: '1', type: 'analysis', category: 'efficiency', urgency: 'low', dependencies: [] },
      { id: '2', type: 'planning', category: 'comfort', urgency: 'medium', dependencies: ['1'] },
      { id: '3', type: 'execution', category: 'safety', urgency: 'high', dependencies: ['1', '2'] }
    ];
  }

  private async gatherPreferences(stakeholders: string[]): Promise<any> {
    const preferences: any = {};
    for (const stakeholder of stakeholders) {
      preferences[stakeholder] = { comfort: 22, energySaving: true };
    }
    return preferences;
  }

  private async getCurrentEnvironment(): Promise<any> {
    return {
      time: new Date().toLocaleTimeString(),
      weather: 'sunny',
      occupancy: Math.floor(Math.random() * 5) + 1,
      energy: Math.floor(Math.random() * 1000) + 500
    };
  }

  private async getHistoricalData(type: string): Promise<any> {
    const similarDecisions = Array.from(this.decisions.values())
      .filter(d => d.type === type)
      .slice(-10);
    
    const outcomes = similarDecisions
      .map(d => this.outcomes.get(d.id) || [])
      .flat();
    
    return { similarDecisions, outcomes };
  }

  private async coordinateDependencies(decision: Decision, dependencies: string[]): Promise<void> {
    for (const dep of dependencies) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  private async optimizeDecisionSequence(decisions: Decision[]): Promise<void> {
    decisions.sort((a, b) => {
      const urgencyMap = { immediate: 4, high: 3, medium: 2, low: 1 };
      return urgencyMap[b.category] - urgencyMap[a.category];
    });
  }

  private async findHistoricalAlternatives(context: DecisionContext): Promise<Alternative[]> {
    return context.historicalData.similarDecisions
      .map(d => ({
        id: `hist_${d.id}`,
        description: d.description,
        score: 0,
        pros: d.expectedOutcome.benefits,
        cons: d.expectedOutcome.risks
      }))
      .slice(0, 2);
  }

  private evaluateRule(rule: ReasoningRule, alternative: Alternative, context: DecisionContext): boolean {
    return Math.random() > 0.5;
  }

  private calculateContextualMultiplier(context: DecisionContext): number {
    const urgencyMultipliers = { immediate: 1.5, high: 1.3, medium: 1.1, low: 1.0 };
    return urgencyMultipliers[context.urgency];
  }

  private applyTieBreaker(alternatives: Alternative[]): Alternative {
    return alternatives.reduce((best, current) => 
      current.pros.length > best.pros.length ? current : best
    );
  }

  private async generateConflictResolutions(conflict: any): Promise<any[]> {
    return [
      { strategy: 'compromise', decision: 'Split the difference', rationale: 'Fair to all parties' },
      { strategy: 'priority', decision: 'Prioritize safety', rationale: 'Safety first principle' },
      { strategy: 'delay', decision: 'Postpone decision', rationale: 'Gather more information' }
    ];
  }

  private async selectOptimalResolution(alternatives: any[], conflict: any): Promise<any> {
    return alternatives[0];
  }

  private async estimateSatisfaction(resolution: any, parties: string[]): Promise<any> {
    const satisfaction: any = {};
    for (const party of parties) {
      satisfaction[party] = 0.6 + Math.random() * 0.3;
    }
    return satisfaction;
  }

  private async implementResolution(resolution: ConflictResolution): Promise<void> {
    this.emit('resolutionImplemented', resolution);
  }

  private async extractInsights(decision: Decision, outcome: DecisionOutcome): Promise<LearningInsight[]> {
    const insights: LearningInsight[] = [];
    
    if (outcome.success && decision.reasoning.confidenceScore > 0.8) {
      insights.push({
        id: `insight_${Date.now()}`,
        timestamp: new Date(),
        pattern: `${decision.category} decisions with ${decision.type} type are successful`,
        confidence: decision.reasoning.confidenceScore,
        occurrences: 1,
        recommendation: `Continue using ${decision.description} for similar scenarios`,
        category: decision.category,
        validation: 'pending',
        impact: {
          area: decision.category,
          improvement: 10,
          metric: 'success_rate'
        }
      });
    }

    return insights;
  }

  private async updateReasoningRules(insight: LearningInsight): Promise<void> {
    const newRule: ReasoningRule = {
      id: `rule_${Date.now()}`,
      name: `Learned from ${insight.pattern}`,
      category: insight.category,
      condition: insight.pattern,
      weight: insight.confidence * 10,
      action: insight.recommendation,
      exceptions: [],
      enabled: true,
      learnedFrom: insight.id,
      successRate: insight.confidence
    };

    this.reasoningRules.set(newRule.id, newRule);
    this.emit('ruleLearn', newRule);
  }

  private async adjustDecisionWeights(decision: Decision, outcome: DecisionOutcome): Promise<void> {
    const adjustment = outcome.success ? 1.1 : 0.9;
    
    for (const factor of decision.reasoning.factors) {
      factor.weight *= adjustment;
    }
  }

  private async applyAutonomyPolicy(policy: AutonomyPolicy): Promise<void> {
    this.emit('policyApplied', policy);
  }

  private async analyzeHistoricalPatterns(): Promise<any> {
    return { patterns: ['Morning routine', 'Evening shutdown', 'Weekend changes'] };
  }

  private async analyzeEnvironmentalTrends(): Promise<any> {
    return { trends: ['Temperature rising', 'Humidity stable'] };
  }

  private async analyzeUserBehavior(): Promise<any> {
    return { behaviors: ['Early riser', 'Energy conscious'] };
  }

  private synthesizePredictions(historical: any, environmental: any, behavioral: any, timeframe: number): any {
    return {
      predictions: [
        {
          need: 'Pre-cooling before arrival',
          probability: 0.85,
          timing: new Date(Date.now() + timeframe * 0.7),
          preparation: ['Check HVAC status', 'Monitor weather']
        },
        {
          need: 'Energy optimization opportunity',
          probability: 0.72,
          timing: new Date(Date.now() + timeframe * 0.3),
          preparation: ['Analyze consumption patterns', 'Prepare optimization plan']
        }
      ]
    };
  }

  private async prepareForPredictedNeed(prediction: any): Promise<void> {
    this.emit('preparingForNeed', prediction);
  }

  private async initializeReasoningRules(): Promise<void> {
    const defaultRules: ReasoningRule[] = [
      {
        id: 'rule_safety_1',
        name: 'Safety Override',
        category: 'safety',
        condition: 'emergency_detected',
        weight: 10,
        action: 'immediate_response',
        exceptions: [],
        enabled: true,
        successRate: 0.95
      },
      {
        id: 'rule_efficiency_1',
        name: 'Energy Optimization',
        category: 'efficiency',
        condition: 'low_occupancy',
        weight: 7,
        action: 'reduce_consumption',
        exceptions: ['guest_mode'],
        enabled: true,
        successRate: 0.82
      }
    ];

    for (const rule of defaultRules) {
      this.reasoningRules.set(rule.id, rule);
    }
  }

  private async initializeAutonomyPolicies(): Promise<void> {
    const policies: AutonomyPolicy[] = [
      {
        level: 1,
        name: 'Manual Control',
        description: 'All decisions require user approval',
        permissions: {
          deviceControl: false,
          financialTransactions: false,
          emergencyResponse: false,
          systemModification: false,
          dataSharing: false
        },
        requiresApproval: ['safety', 'efficiency', 'comfort', 'security', 'maintenance'],
        maxAutonomousActions: 0,
        reviewFrequency: 86400
      },
      {
        level: 3,
        name: 'Balanced Autonomy',
        description: 'Autonomous for routine tasks, approval for significant changes',
        permissions: {
          deviceControl: true,
          financialTransactions: false,
          emergencyResponse: true,
          systemModification: false,
          dataSharing: true
        },
        requiresApproval: ['maintenance'],
        maxAutonomousActions: 50,
        reviewFrequency: 3600
      },
      {
        level: 5,
        name: 'Full Autonomy',
        description: 'Complete autonomous operation with learning',
        permissions: {
          deviceControl: true,
          financialTransactions: true,
          emergencyResponse: true,
          systemModification: true,
          dataSharing: true
        },
        requiresApproval: [],
        maxAutonomousActions: -1,
        reviewFrequency: 300
      }
    ];

    for (const policy of policies) {
      this.autonomyPolicies.set(policy.level, policy);
    }
  }

  private async startDecisionProcessing(): Promise<void> {
    this.executionInterval = setInterval(async () => {
      const pendingDecisions = this.decisionQueue.filter(d => d.status === 'pending');
      
      for (const decision of pendingDecisions) {
        if (!this.requiresApproval(decision)) {
          await this.executeDecision(decision);
        }
      }
    }, 5000);
  }

  private async startContinuousLearning(): Promise<void> {
    this.learningInterval = setInterval(async () => {
      const recentDecisions = Array.from(this.decisions.values())
        .filter(d => d.status === 'completed')
        .slice(-20);
      
      for (const decision of recentDecisions) {
        const outcomes = this.outcomes.get(decision.id);
        if (outcomes && outcomes.length > 0) {
          const latestOutcome = outcomes[outcomes.length - 1];
          await this.learnFromOutcome(latestOutcome);
        }
      }

      await this.consolidateLearnings();
    }, 60000);
  }

  private async consolidateLearnings(): Promise<void> {
    const validatedInsights = this.learningInsights.filter(i => i.validation === 'validated');
    
    for (const insight of validatedInsights) {
      if (insight.occurrences > 10 && insight.confidence > 0.9) {
        await this.promoteInsightToRule(insight);
      }
    }
  }

  private async promoteInsightToRule(insight: LearningInsight): Promise<void> {
    const rule: ReasoningRule = {
      id: `promoted_${insight.id}`,
      name: `Promoted: ${insight.pattern}`,
      category: insight.category,
      condition: insight.pattern,
      weight: Math.min(10, insight.confidence * 12),
      action: insight.recommendation,
      exceptions: [],
      enabled: true,
      learnedFrom: insight.id,
      successRate: insight.confidence
    };

    this.reasoningRules.set(rule.id, rule);
    this.emit('insightPromoted', { insight, rule });
  }

  private async loadPersistedData(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem('autonomousDecisions');
      if (data) {
        const parsed = JSON.parse(data);
        
        if (parsed.decisions) {
          parsed.decisions.forEach((decision: Decision) => {
            this.decisions.set(decision.id, decision);
          });
        }
        
        if (parsed.reasoningRules) {
          parsed.reasoningRules.forEach((rule: ReasoningRule) => {
            this.reasoningRules.set(rule.id, rule);
          });
        }
        
        this.learningInsights = parsed.learningInsights || [];
        this.conflictResolutions = parsed.conflictResolutions || [];
        this.currentAutonomyLevel = parsed.currentAutonomyLevel || 3;
      }
    } catch (error) {
      console.error('Failed to load persisted decision data:', error);
    }
  }

  private async persistData(): Promise<void> {
    try {
      const data = {
        decisions: Array.from(this.decisions.values()).slice(-100),
        reasoningRules: Array.from(this.reasoningRules.values()),
        learningInsights: this.learningInsights.slice(-50),
        conflictResolutions: this.conflictResolutions.slice(-20),
        currentAutonomyLevel: this.currentAutonomyLevel,
        lastUpdated: new Date().toISOString()
      };
      await AsyncStorage.setItem('autonomousDecisions', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to persist decision data:', error);
    }
  }

  async shutdown(): Promise<void> {
    if (this.executionInterval) {
      clearInterval(this.executionInterval);
      this.executionInterval = null;
    }
    
    if (this.learningInterval) {
      clearInterval(this.learningInterval);
      this.learningInterval = null;
    }
    
    await this.persistData();
    this.emit('decisionEngineShutdown');
  }

  getDecisions(): Decision[] {
    return Array.from(this.decisions.values());
  }

  getInsights(): LearningInsight[] {
    return this.learningInsights;
  }

  getRules(): ReasoningRule[] {
    return Array.from(this.reasoningRules.values());
  }

  getAutonomyLevel(): number {
    return this.currentAutonomyLevel;
  }

  getConflictResolutions(): ConflictResolution[] {
    return this.conflictResolutions;
  }
}

export const autonomousDecisionEngine = new AutonomousDecisionEngine();