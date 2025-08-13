/**
 * RSA AI Analytics Collector
 * Tracks AI assistant performance, user satisfaction, and learning metrics
 */

const EventEmitter = require('events');

class RSAAIAnalytics extends EventEmitter {
  constructor(analyticsEngine) {
    super();
    this.analytics = analyticsEngine;
    
    this.conversations = new Map();
    this.intents = new Map();
    this.satisfaction = new Map();
    this.voiceMetrics = new Map();
    this.learningMetrics = {
      totalInteractions: 0,
      successfulIntents: 0,
      failedIntents: 0,
      feedbackReceived: 0,
      improvementRate: 0
    };
    
    this.initialize();
  }

  initialize() {
    // Set up intent categories
    this.setupIntentCategories();
    
    // Initialize voice recognition metrics
    this.initializeVoiceMetrics();
  }

  /**
   * Track conversation start
   */
  async startConversation(userId, conversationId, properties = {}) {
    const conversation = {
      id: conversationId,
      userId,
      startTime: Date.now(),
      turns: [],
      intents: [],
      satisfaction: null,
      resolved: false,
      mode: properties.mode || 'text', // text, voice, mixed
      ...properties
    };
    
    this.conversations.set(conversationId, conversation);
    
    await this.analytics.track('ai:conversation:started', {
      conversation_id: conversationId,
      mode: conversation.mode,
      trigger: properties.trigger || 'user_initiated',
      ...properties
    }, userId);
    
    return conversationId;
  }

  /**
   * Track conversation turn
   */
  async trackTurn(conversationId, turn) {
    const conversation = this.conversations.get(conversationId);
    
    if (!conversation) {
      return null;
    }
    
    const turnData = {
      timestamp: Date.now(),
      type: turn.type, // user_input, ai_response
      content_length: turn.content?.length || 0,
      intent: turn.intent,
      confidence: turn.confidence,
      response_time: turn.responseTime,
      ...turn
    };
    
    conversation.turns.push(turnData);
    
    if (turn.intent) {
      conversation.intents.push(turn.intent);
      await this.trackIntent(conversation.userId, turn.intent, turn.confidence);
    }
    
    await this.analytics.track('ai:conversation:turn', {
      conversation_id: conversationId,
      turn_number: conversation.turns.length,
      type: turnData.type,
      intent: turnData.intent,
      confidence: turnData.confidence,
      response_time: turnData.response_time
    }, conversation.userId);
  }

  /**
   * Track intent classification
   */
  async trackIntent(userId, intent, confidence, properties = {}) {
    // Update intent statistics
    const intentStats = this.intents.get(intent) || {
      count: 0,
      totalConfidence: 0,
      successful: 0,
      failed: 0
    };
    
    intentStats.count++;
    intentStats.totalConfidence += confidence;
    
    this.intents.set(intent, intentStats);
    
    await this.analytics.track('ai:intent:classified', {
      intent,
      confidence,
      accuracy: intentStats.totalConfidence / intentStats.count,
      total_occurrences: intentStats.count,
      ...properties
    }, userId);
    
    this.learningMetrics.totalInteractions++;
  }

  /**
   * Track intent execution result
   */
  async trackIntentExecution(userId, intent, success, properties = {}) {
    const intentStats = this.intents.get(intent);
    
    if (intentStats) {
      if (success) {
        intentStats.successful++;
        this.learningMetrics.successfulIntents++;
      } else {
        intentStats.failed++;
        this.learningMetrics.failedIntents++;
      }
    }
    
    await this.analytics.track('ai:intent:executed', {
      intent,
      success,
      error: properties.error,
      execution_time: properties.executionTime,
      ...properties
    }, userId);
  }

  /**
   * End conversation
   */
  async endConversation(conversationId, properties = {}) {
    const conversation = this.conversations.get(conversationId);
    
    if (!conversation) {
      return null;
    }
    
    const duration = Date.now() - conversation.startTime;
    const metrics = this.calculateConversationMetrics(conversation);
    
    await this.analytics.track('ai:conversation:ended', {
      conversation_id: conversationId,
      duration,
      total_turns: conversation.turns.length,
      unique_intents: new Set(conversation.intents).size,
      resolved: properties.resolved || conversation.resolved,
      satisfaction: conversation.satisfaction,
      ...metrics,
      ...properties
    }, conversation.userId);
    
    // Clean up old conversation data
    setTimeout(() => {
      this.conversations.delete(conversationId);
    }, 60000); // Keep for 1 minute for late satisfaction feedback
    
    return metrics;
  }

  /**
   * Track user satisfaction
   */
  async trackSatisfaction(conversationId, rating, feedback = {}) {
    const conversation = this.conversations.get(conversationId);
    
    if (conversation) {
      conversation.satisfaction = rating;
      conversation.resolved = feedback.resolved !== false;
    }
    
    // Update satisfaction metrics
    const userId = conversation?.userId || feedback.userId;
    const userSatisfaction = this.satisfaction.get(userId) || {
      ratings: [],
      totalRating: 0,
      count: 0
    };
    
    userSatisfaction.ratings.push(rating);
    userSatisfaction.totalRating += rating;
    userSatisfaction.count++;
    
    this.satisfaction.set(userId, userSatisfaction);
    
    await this.analytics.track('ai:satisfaction:rated', {
      conversation_id: conversationId,
      rating,
      average_rating: userSatisfaction.totalRating / userSatisfaction.count,
      feedback_text: feedback.text,
      resolved: feedback.resolved,
      helpful: feedback.helpful,
      ...feedback
    }, userId);
    
    this.learningMetrics.feedbackReceived++;
  }

  /**
   * Track voice recognition performance
   */
  async trackVoiceRecognition(userId, properties = {}) {
    const metrics = {
      timestamp: Date.now(),
      audio_duration: properties.audioDuration,
      processing_time: properties.processingTime,
      confidence: properties.confidence,
      language: properties.language || 'en-US',
      noise_level: properties.noiseLevel,
      success: properties.success !== false,
      retry_count: properties.retryCount || 0,
      ...properties
    };
    
    // Update voice metrics
    const userVoiceMetrics = this.voiceMetrics.get(userId) || {
      totalCommands: 0,
      successfulCommands: 0,
      totalProcessingTime: 0,
      totalConfidence: 0
    };
    
    userVoiceMetrics.totalCommands++;
    if (metrics.success) {
      userVoiceMetrics.successfulCommands++;
    }
    userVoiceMetrics.totalProcessingTime += metrics.processing_time || 0;
    userVoiceMetrics.totalConfidence += metrics.confidence || 0;
    
    this.voiceMetrics.set(userId, userVoiceMetrics);
    
    await this.analytics.track('ai:voice:recognition', metrics, userId);
    
    return {
      success: metrics.success,
      successRate: userVoiceMetrics.successfulCommands / userVoiceMetrics.totalCommands
    };
  }

  /**
   * Track voice command execution
   */
  async trackVoiceCommand(userId, command, properties = {}) {
    await this.analytics.track('ai:voice:command', {
      command_text: command,
      intent: properties.intent,
      confidence: properties.confidence,
      execution_time: properties.executionTime,
      success: properties.success !== false,
      error: properties.error,
      ...properties
    }, userId);
  }

  /**
   * Track AI learning and improvement
   */
  async trackLearning(type, properties = {}) {
    const learningEvents = {
      'model_updated': 'AI model updated with new training data',
      'intent_added': 'New intent pattern learned',
      'entity_recognized': 'New entity type recognized',
      'feedback_processed': 'User feedback incorporated',
      'accuracy_improved': 'Classification accuracy improved'
    };
    
    await this.analytics.track('ai:learning:event', {
      type,
      description: learningEvents[type] || type,
      improvement_delta: properties.improvementDelta,
      current_accuracy: properties.currentAccuracy,
      training_samples: properties.trainingSamples,
      ...properties
    }, 'system');
    
    // Update improvement rate
    if (properties.improvementDelta) {
      this.learningMetrics.improvementRate = 
        (this.learningMetrics.improvementRate + properties.improvementDelta) / 2;
    }
  }

  /**
   * Track proactive AI suggestions
   */
  async trackProactiveSuggestion(userId, suggestion, properties = {}) {
    await this.analytics.track('ai:proactive:suggestion', {
      suggestion_type: suggestion.type,
      suggestion_text: suggestion.text,
      confidence: suggestion.confidence,
      context: suggestion.context,
      accepted: properties.accepted,
      dismissed: properties.dismissed,
      applied: properties.applied,
      ...properties
    }, userId);
  }

  /**
   * Setup intent categories
   */
  setupIntentCategories() {
    this.intentCategories = {
      'device_control': [
        'turn_on', 'turn_off', 'toggle', 'dim', 'brighten',
        'set_temperature', 'lock', 'unlock'
      ],
      'information': [
        'status', 'weather', 'energy_usage', 'device_list',
        'automation_status'
      ],
      'automation': [
        'create_automation', 'modify_automation', 'delete_automation',
        'enable_automation', 'disable_automation'
      ],
      'scene': [
        'activate_scene', 'create_scene', 'modify_scene'
      ],
      'help': [
        'help', 'tutorial', 'explain', 'troubleshoot'
      ],
      'settings': [
        'change_settings', 'preferences', 'notifications'
      ]
    };
  }

  /**
   * Initialize voice metrics
   */
  initializeVoiceMetrics() {
    this.voicePerformanceTargets = {
      recognitionAccuracy: 0.95, // 95% accuracy target
      processingTime: 1000, // 1 second max
      confidenceThreshold: 0.8, // 80% confidence minimum
      retryRate: 0.1 // 10% max retry rate
    };
  }

  /**
   * Calculate conversation metrics
   */
  calculateConversationMetrics(conversation) {
    const turns = conversation.turns;
    const userTurns = turns.filter(t => t.type === 'user_input');
    const aiTurns = turns.filter(t => t.type === 'ai_response');
    
    // Calculate average response time
    const responseTimes = aiTurns
      .map(t => t.response_time)
      .filter(t => t !== undefined);
    
    const avgResponseTime = responseTimes.length > 0
      ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
      : 0;
    
    // Calculate average confidence
    const confidences = turns
      .map(t => t.confidence)
      .filter(c => c !== undefined);
    
    const avgConfidence = confidences.length > 0
      ? confidences.reduce((a, b) => a + b, 0) / confidences.length
      : 0;
    
    // Determine conversation complexity
    const complexity = this.calculateConversationComplexity(conversation);
    
    return {
      user_turns: userTurns.length,
      ai_turns: aiTurns.length,
      avg_response_time: avgResponseTime,
      avg_confidence: avgConfidence,
      complexity,
      intent_variety: new Set(conversation.intents).size,
      conversation_flow: this.analyzeConversationFlow(turns)
    };
  }

  /**
   * Calculate conversation complexity
   */
  calculateConversationComplexity(conversation) {
    let complexity = 0;
    
    // Factor in number of turns
    complexity += Math.min(conversation.turns.length * 0.5, 10);
    
    // Factor in intent variety
    complexity += new Set(conversation.intents).size * 2;
    
    // Factor in mode (voice is more complex)
    if (conversation.mode === 'voice') complexity += 3;
    if (conversation.mode === 'mixed') complexity += 5;
    
    // Factor in resolution status
    if (!conversation.resolved) complexity += 2;
    
    return Math.min(complexity, 20); // Cap at 20
  }

  /**
   * Analyze conversation flow
   */
  analyzeConversationFlow(turns) {
    if (turns.length < 2) return 'single_turn';
    
    // Check for clarification patterns
    const clarifications = turns.filter(t => 
      t.intent === 'clarification' || 
      t.content?.includes('?')
    ).length;
    
    if (clarifications > turns.length * 0.3) {
      return 'clarification_heavy';
    }
    
    // Check for repetition
    const intents = turns.map(t => t.intent).filter(i => i);
    const uniqueIntents = new Set(intents).size;
    
    if (intents.length > 0 && uniqueIntents / intents.length < 0.5) {
      return 'repetitive';
    }
    
    // Check for successful flow
    const lastTurn = turns[turns.length - 1];
    if (lastTurn.type === 'ai_response' && lastTurn.confidence > 0.8) {
      return 'smooth';
    }
    
    return 'standard';
  }

  /**
   * Get AI performance metrics
   */
  getPerformanceMetrics() {
    // Calculate overall metrics
    const totalConversations = this.conversations.size;
    const satisfactionRatings = Array.from(this.satisfaction.values());
    
    const avgSatisfaction = satisfactionRatings.length > 0
      ? satisfactionRatings.reduce((sum, s) => sum + s.totalRating, 0) / 
        satisfactionRatings.reduce((sum, s) => sum + s.count, 0)
      : 0;
    
    // Calculate intent accuracy
    const intentAccuracy = this.learningMetrics.totalInteractions > 0
      ? this.learningMetrics.successfulIntents / this.learningMetrics.totalInteractions
      : 0;
    
    // Calculate voice success rate
    let voiceSuccessRate = 0;
    let totalVoiceCommands = 0;
    let successfulVoiceCommands = 0;
    
    for (const metrics of this.voiceMetrics.values()) {
      totalVoiceCommands += metrics.totalCommands;
      successfulVoiceCommands += metrics.successfulCommands;
    }
    
    if (totalVoiceCommands > 0) {
      voiceSuccessRate = successfulVoiceCommands / totalVoiceCommands;
    }
    
    return {
      conversations: {
        total: totalConversations,
        active: Array.from(this.conversations.values())
          .filter(c => Date.now() - c.startTime < 300000).length // Active in last 5 min
      },
      satisfaction: {
        average: avgSatisfaction,
        ratings_count: satisfactionRatings.reduce((sum, s) => sum + s.count, 0)
      },
      intents: {
        accuracy: intentAccuracy,
        total: this.learningMetrics.totalInteractions,
        successful: this.learningMetrics.successfulIntents,
        failed: this.learningMetrics.failedIntents
      },
      voice: {
        success_rate: voiceSuccessRate,
        total_commands: totalVoiceCommands,
        successful_commands: successfulVoiceCommands
      },
      learning: {
        improvement_rate: this.learningMetrics.improvementRate,
        feedback_received: this.learningMetrics.feedbackReceived
      }
    };
  }

  /**
   * Get intent statistics
   */
  getIntentStatistics() {
    const stats = {};
    
    for (const [intent, data] of this.intents.entries()) {
      stats[intent] = {
        count: data.count,
        average_confidence: data.totalConfidence / data.count,
        success_rate: data.count > 0 
          ? data.successful / (data.successful + data.failed)
          : 0,
        category: this.categorizeIntent(intent)
      };
    }
    
    return stats;
  }

  /**
   * Categorize intent
   */
  categorizeIntent(intent) {
    for (const [category, intents] of Object.entries(this.intentCategories)) {
      if (intents.includes(intent)) {
        return category;
      }
    }
    return 'other';
  }
}

module.exports = { RSAAIAnalytics };