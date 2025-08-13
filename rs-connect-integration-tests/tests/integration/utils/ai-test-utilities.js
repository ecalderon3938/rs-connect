/**
 * AI Test Utilities for RS Connect
 * Provides AI and ML testing helpers for integration tests
 */

class AITestUtilities {
  constructor() {
    this.predictions = [];
    this.learningHistory = [];
    this.modelState = 'ready';
    this.inferenceTime = 0;
  }

  /**
   * Initialize AI utilities
   */
  async initialize() {
    // Initialize mock AI model
    this.modelState = 'ready';
    this.predictions = [];
    this.learningHistory = [];
    return this;
  }

  /**
   * Generate AI prediction
   */
  async generatePrediction(context, options = {}) {
    const startTime = Date.now();
    
    // Simulate model processing time
    await this.delay(options.processingTime || 50);
    
    // Generate prediction based on context
    const prediction = this.createPrediction(context);
    
    // Record inference time
    this.inferenceTime = Date.now() - startTime;
    
    // Store prediction
    this.predictions.push({
      id: `pred-${Date.now()}`,
      context,
      prediction,
      confidence: prediction.confidence,
      inferenceTime: this.inferenceTime,
      timestamp: Date.now()
    });
    
    return prediction;
  }

  /**
   * Create prediction based on context
   */
  createPrediction(context) {
    const predictions = {
      'user_behavior': {
        action: 'toggle_lights',
        probability: 0.85,
        confidence: 0.92,
        reasoning: 'Based on time of day and user patterns'
      },
      'energy_optimization': {
        action: 'reduce_thermostat',
        probability: 0.72,
        confidence: 0.88,
        reasoning: 'Predicted based on weather and occupancy'
      },
      'security': {
        action: 'arm_system',
        probability: 0.95,
        confidence: 0.98,
        reasoning: 'No motion detected and typical schedule'
      },
      'comfort': {
        action: 'adjust_temperature',
        probability: 0.68,
        confidence: 0.82,
        reasoning: 'User preferences and current conditions'
      }
    };

    // Return prediction based on context type
    const contextType = context.type || 'user_behavior';
    return predictions[contextType] || predictions['user_behavior'];
  }

  /**
   * Learn from user feedback
   */
  async learnFromFeedback(predictionId, feedback) {
    const prediction = this.predictions.find(p => p.id === predictionId);
    
    if (!prediction) {
      throw new Error(`Prediction ${predictionId} not found`);
    }
    
    // Simulate learning process
    await this.delay(100);
    
    // Record learning history
    this.learningHistory.push({
      predictionId,
      feedback,
      originalConfidence: prediction.confidence,
      adjustedConfidence: this.adjustConfidence(prediction.confidence, feedback),
      timestamp: Date.now()
    });
    
    // Update model state
    this.modelState = 'learning';
    await this.delay(200);
    this.modelState = 'ready';
    
    return {
      success: true,
      learningApplied: true,
      newConfidence: this.adjustConfidence(prediction.confidence, feedback)
    };
  }

  /**
   * Adjust confidence based on feedback
   */
  adjustConfidence(originalConfidence, feedback) {
    if (feedback === 'correct') {
      return Math.min(1, originalConfidence + 0.05);
    } else if (feedback === 'incorrect') {
      return Math.max(0, originalConfidence - 0.10);
    }
    return originalConfidence;
  }

  /**
   * Generate UI suggestions
   */
  async generateUISuggestions(userContext) {
    const startTime = Date.now();
    
    // Simulate processing
    await this.delay(30);
    
    const suggestions = [];
    
    // Time-based suggestions
    const hour = new Date().getHours();
    if (hour >= 22 || hour < 6) {
      suggestions.push({
        type: 'quick_action',
        action: 'night_mode',
        label: 'Activate Night Mode',
        confidence: 0.9
      });
    } else if (hour >= 6 && hour < 9) {
      suggestions.push({
        type: 'quick_action',
        action: 'morning_routine',
        label: 'Start Morning Routine',
        confidence: 0.85
      });
    }
    
    // Context-based suggestions
    if (userContext.location === 'living_room') {
      suggestions.push({
        type: 'device_control',
        device: 'tv',
        action: 'power_on',
        label: 'Turn on TV',
        confidence: 0.75
      });
    }
    
    // Weather-based suggestions
    if (userContext.weather === 'hot') {
      suggestions.push({
        type: 'climate',
        action: 'cool_down',
        label: 'Lower Temperature',
        confidence: 0.82
      });
    }
    
    this.inferenceTime = Date.now() - startTime;
    
    return {
      suggestions,
      inferenceTime: this.inferenceTime,
      context: userContext
    };
  }

  /**
   * Process natural language command
   */
  async processNaturalLanguage(command) {
    const startTime = Date.now();
    
    // Simulate NLP processing
    await this.delay(75);
    
    // Extract intent and entities
    const intent = this.extractIntent(command);
    const entities = this.extractEntities(command);
    
    this.inferenceTime = Date.now() - startTime;
    
    return {
      command,
      intent,
      entities,
      confidence: 0.88,
      inferenceTime: this.inferenceTime
    };
  }

  /**
   * Extract intent from command
   */
  extractIntent(command) {
    const lowerCommand = command.toLowerCase();
    
    if (lowerCommand.includes('turn on') || lowerCommand.includes('switch on')) {
      return 'device.on';
    } else if (lowerCommand.includes('turn off') || lowerCommand.includes('switch off')) {
      return 'device.off';
    } else if (lowerCommand.includes('set') || lowerCommand.includes('adjust')) {
      return 'device.set';
    } else if (lowerCommand.includes('what') || lowerCommand.includes('status')) {
      return 'query.status';
    } else if (lowerCommand.includes('create') || lowerCommand.includes('add')) {
      return 'automation.create';
    }
    
    return 'unknown';
  }

  /**
   * Extract entities from command
   */
  extractEntities(command) {
    const entities = [];
    const lowerCommand = command.toLowerCase();
    
    // Device entities
    const devices = ['light', 'lights', 'thermostat', 'lock', 'camera', 'tv'];
    devices.forEach(device => {
      if (lowerCommand.includes(device)) {
        entities.push({ type: 'device', value: device });
      }
    });
    
    // Room entities
    const rooms = ['living room', 'bedroom', 'kitchen', 'bathroom'];
    rooms.forEach(room => {
      if (lowerCommand.includes(room)) {
        entities.push({ type: 'room', value: room });
      }
    });
    
    // Value entities
    const tempMatch = command.match(/(\d+)\s*degrees/i);
    if (tempMatch) {
      entities.push({ type: 'temperature', value: parseInt(tempMatch[1]) });
    }
    
    const percentMatch = command.match(/(\d+)\s*%/);
    if (percentMatch) {
      entities.push({ type: 'percentage', value: parseInt(percentMatch[1]) });
    }
    
    return entities;
  }

  /**
   * Simulate edge AI processing
   */
  async processOnEdge(data, options = {}) {
    const startTime = Date.now();
    
    // Ensure processing happens locally (< 500ms requirement)
    const processingTime = Math.min(options.maxTime || 400, 400);
    await this.delay(processingTime);
    
    const result = {
      processed: true,
      location: 'edge',
      inputSize: JSON.stringify(data).length,
      outputSize: 256,
      processingTime: Date.now() - startTime,
      confidence: 0.91
    };
    
    this.inferenceTime = result.processingTime;
    
    return result;
  }

  /**
   * Get AI metrics
   */
  getMetrics() {
    const inferenceTimes = this.predictions.map(p => p.inferenceTime);
    
    if (inferenceTimes.length === 0) {
      return {
        totalPredictions: 0,
        avgInferenceTime: 0,
        minInferenceTime: 0,
        maxInferenceTime: 0,
        learningEvents: 0,
        modelState: this.modelState
      };
    }
    
    return {
      totalPredictions: this.predictions.length,
      avgInferenceTime: inferenceTimes.reduce((a, b) => a + b, 0) / inferenceTimes.length,
      minInferenceTime: Math.min(...inferenceTimes),
      maxInferenceTime: Math.max(...inferenceTimes),
      learningEvents: this.learningHistory.length,
      modelState: this.modelState
    };
  }

  /**
   * Reset AI state
   */
  reset() {
    this.predictions = [];
    this.learningHistory = [];
    this.modelState = 'ready';
    this.inferenceTime = 0;
  }

  /**
   * Delay helper
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = { AITestUtilities };