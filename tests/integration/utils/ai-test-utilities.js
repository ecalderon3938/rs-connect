/**
 * AI Test Utilities for RS Connect Integration Testing
 * Provides utilities for testing AI features, predictions, and learning
 */

const tf = require('@tensorflow/tfjs-node');
const natural = require('natural');

class AITestUtilities {
  constructor() {
    this.testPatterns = [];
    this.mockPredictions = new Map();
    this.userActivityLog = [];
    this.modelMetrics = {
      accuracy: [],
      latency: [],
      confidence: []
    };
  }

  /**
   * Initialize AI test environment
   */
  async initialize() {
    console.log('🤖 Initializing AI test utilities...');
    
    // Initialize NLP tokenizer
    this.tokenizer = new natural.WordTokenizer();
    this.classifier = new natural.BayesClassifier();
    
    // Train basic classifier for testing
    await this.trainBasicClassifier();
    
    // Load test model
    await this.loadTestModel();
    
    console.log('✅ AI test utilities initialized');
  }

  /**
   * Train basic NLP classifier for testing
   */
  async trainBasicClassifier() {
    const trainingData = [
      { text: 'turn on the lights', label: 'device_control' },
      { text: 'switch on living room light', label: 'device_control' },
      { text: 'dim the lights to 50%', label: 'device_control' },
      { text: 'set temperature to 72', label: 'climate_control' },
      { text: 'make it warmer', label: 'climate_control' },
      { text: 'lock the door', label: 'security' },
      { text: 'is the door locked', label: 'query' },
      { text: 'what is the temperature', label: 'query' },
      { text: 'good morning', label: 'scene' },
      { text: 'movie time', label: 'scene' }
    ];

    for (const item of trainingData) {
      this.classifier.addDocument(item.text, item.label);
    }

    this.classifier.train();
  }

  /**
   * Load test AI model
   */
  async loadTestModel() {
    // Create a simple test model
    this.model = tf.sequential({
      layers: [
        tf.layers.dense({ inputShape: [10], units: 20, activation: 'relu' }),
        tf.layers.dense({ units: 10, activation: 'relu' }),
        tf.layers.dense({ units: 5, activation: 'softmax' })
      ]
    });

    this.model.compile({
      optimizer: 'adam',
      loss: 'categoricalCrossentropy',
      metrics: ['accuracy']
    });
  }

  /**
   * Generate test context
   */
  generateTestContext(options = {}) {
    return {
      occupancy: options.occupancy || ['living_room'],
      time: options.time || new Date().toTimeString().slice(0, 5),
      date: options.date || new Date().toISOString().split('T')[0],
      dayOfWeek: options.dayOfWeek || ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()],
      weather: options.weather || 'clear',
      temperature: options.temperature || 72,
      humidity: options.humidity || 45,
      userPreferences: options.userPreferences || {
        warmLighting: true,
        ecoMode: false,
        comfortTemp: 72
      },
      recentActivity: options.recentActivity || [],
      deviceStates: options.deviceStates || new Map()
    };
  }

  /**
   * Simulate user activity patterns
   */
  async simulateUserActivity(duration = 1000, interval = 100) {
    const activities = [
      { type: 'device_control', device: 'light-001', action: 'toggle' },
      { type: 'device_control', device: 'thermostat-001', action: 'adjust' },
      { type: 'scene_activation', scene: 'morning' },
      { type: 'voice_command', command: 'turn on lights' },
      { type: 'app_interaction', screen: 'dashboard' },
      { type: 'automation_trigger', automation: 'motion_lights' }
    ];

    const startTime = Date.now();
    
    while (Date.now() - startTime < duration) {
      const activity = activities[Math.floor(Math.random() * activities.length)];
      const timestamp = Date.now();
      
      this.userActivityLog.push({
        ...activity,
        timestamp,
        context: this.generateTestContext()
      });

      await this.delay(interval);
    }

    return this.userActivityLog;
  }

  /**
   * Generate mock AI prediction
   */
  async generatePrediction(context, options = {}) {
    const startTime = Date.now();

    // Simulate processing delay
    await this.delay(options.processingTime || 50);

    // Extract features from context
    const features = this.extractFeatures(context);
    
    // Generate prediction based on context
    const predictions = this.generatePredictions(features, context);
    
    const processingTime = Date.now() - startTime;

    const result = {
      predictions,
      confidence: options.confidence || 0.75 + Math.random() * 0.2,
      processedLocally: options.processedLocally !== false,
      processingTime,
      timestamp: Date.now(),
      context: context,
      method: options.method || 'neural_network',
      modelVersion: '1.0.0'
    };

    // Store for validation
    this.mockPredictions.set(Date.now(), result);

    // Track metrics
    this.modelMetrics.latency.push(processingTime);
    this.modelMetrics.confidence.push(result.confidence);

    return result;
  }

  /**
   * Extract features from context
   */
  extractFeatures(context) {
    return {
      timeFeatures: this.extractTimeFeatures(context.time),
      occupancyFeatures: this.extractOccupancyFeatures(context.occupancy),
      weatherFeatures: this.extractWeatherFeatures(context.weather),
      preferenceFeatures: this.extractPreferenceFeatures(context.userPreferences),
      activityFeatures: this.extractActivityFeatures(context.recentActivity)
    };
  }

  extractTimeFeatures(time) {
    const [hours, minutes] = time.split(':').map(Number);
    return {
      hour: hours,
      minute: minutes,
      isDay: hours >= 6 && hours < 18,
      isEvening: hours >= 18 && hours < 22,
      isNight: hours >= 22 || hours < 6,
      timeOfDay: this.getTimeOfDay(hours)
    };
  }

  extractOccupancyFeatures(occupancy) {
    return {
      occupied: occupancy.length > 0,
      roomCount: occupancy.length,
      mainAreas: occupancy.filter(r => ['living_room', 'kitchen'].includes(r)).length > 0,
      bedrooms: occupancy.filter(r => r.includes('bedroom')).length
    };
  }

  extractWeatherFeatures(weather) {
    return {
      isClear: weather === 'clear',
      isCloudy: weather === 'cloudy',
      isRainy: weather === 'rainy',
      needsExtraLight: ['cloudy', 'rainy', 'stormy'].includes(weather)
    };
  }

  extractPreferenceFeatures(preferences) {
    return {
      warmLighting: preferences.warmLighting || false,
      ecoMode: preferences.ecoMode || false,
      comfortTemp: preferences.comfortTemp || 72,
      automationEnabled: preferences.automationEnabled !== false
    };
  }

  extractActivityFeatures(recentActivity = []) {
    const recent = recentActivity.slice(-10); // Last 10 activities
    return {
      recentCount: recent.length,
      deviceControls: recent.filter(a => a.type === 'device_control').length,
      sceneActivations: recent.filter(a => a.type === 'scene_activation').length,
      lastActivityTime: recent.length > 0 ? recent[recent.length - 1].timestamp : null
    };
  }

  getTimeOfDay(hour) {
    if (hour >= 5 && hour < 12) return 'morning';
    if (hour >= 12 && hour < 17) return 'afternoon';
    if (hour >= 17 && hour < 21) return 'evening';
    return 'night';
  }

  /**
   * Generate predictions based on features
   */
  generatePredictions(features, context) {
    const predictions = [];

    // Time-based predictions
    if (features.timeFeatures.isEvening && features.occupancyFeatures.occupied) {
      predictions.push({
        type: 'lighting',
        action: 'dim_lights',
        device: 'living_room_lights',
        value: 60,
        reason: 'evening_ambiance',
        confidence: 0.8
      });
    }

    if (features.timeFeatures.isNight) {
      predictions.push({
        type: 'security',
        action: 'lock_doors',
        device: 'all_locks',
        reason: 'nighttime_security',
        confidence: 0.9
      });
    }

    // Weather-based predictions
    if (features.weatherFeatures.needsExtraLight) {
      predictions.push({
        type: 'lighting',
        action: 'increase_brightness',
        device: 'all_lights',
        value: 80,
        reason: 'low_natural_light',
        confidence: 0.75
      });
    }

    // Preference-based predictions
    if (features.preferenceFeatures.warmLighting && features.timeFeatures.isEvening) {
      predictions.push({
        type: 'lighting',
        action: 'set_color_temperature',
        device: 'all_lights',
        value: 2700,
        reason: 'user_preference',
        confidence: 0.85
      });
    }

    // Activity-based predictions
    if (features.activityFeatures.sceneActivations > 2) {
      predictions.push({
        type: 'suggestion',
        action: 'create_automation',
        reason: 'frequent_pattern',
        confidence: 0.7
      });
    }

    return predictions;
  }

  /**
   * Validate prediction accuracy
   */
  async validatePrediction(prediction, actualAction) {
    const match = prediction.predictions.some(p => 
      p.type === actualAction.type &&
      p.action === actualAction.action &&
      p.device === actualAction.device
    );

    const accuracy = match ? 1 : 0;
    this.modelMetrics.accuracy.push(accuracy);

    return {
      accurate: match,
      prediction,
      actual: actualAction,
      timestamp: Date.now()
    };
  }

  /**
   * Generate AI suggestions
   */
  async generateSuggestions(context, count = 5) {
    const suggestions = [];
    const features = this.extractFeatures(context);

    // Generate various types of suggestions
    const suggestionTypes = [
      { type: 'automation', generator: () => this.generateAutomationSuggestion(features, context) },
      { type: 'optimization', generator: () => this.generateOptimizationSuggestion(features, context) },
      { type: 'scene', generator: () => this.generateSceneSuggestion(features, context) },
      { type: 'energy', generator: () => this.generateEnergySuggestion(features, context) },
      { type: 'comfort', generator: () => this.generateComfortSuggestion(features, context) }
    ];

    for (let i = 0; i < count && i < suggestionTypes.length; i++) {
      const suggestionType = suggestionTypes[i];
      const suggestion = await suggestionType.generator();
      if (suggestion) {
        suggestions.push(suggestion);
      }
    }

    return suggestions.filter(s => s.confidence > 0.6);
  }

  generateAutomationSuggestion(features, context) {
    return {
      id: `suggestion-${Date.now()}-automation`,
      type: 'automation',
      title: 'Suggested Automation',
      description: `Automatically dim lights when watching TV in the evening`,
      trigger: { type: 'scene', value: 'movie_time' },
      actions: [
        { device: 'living_room_lights', action: 'dim', value: 20 }
      ],
      confidence: 0.75,
      reason: 'pattern_detected',
      benefits: ['comfort', 'ambiance'],
      priority: 'medium'
    };
  }

  generateOptimizationSuggestion(features, context) {
    return {
      id: `suggestion-${Date.now()}-optimization`,
      type: 'optimization',
      title: 'Optimize Device Settings',
      description: 'Adjust thermostat schedule for better efficiency',
      changes: [
        { device: 'thermostat', property: 'schedule', value: 'optimized' }
      ],
      confidence: 0.7,
      reason: 'usage_analysis',
      estimatedSavings: '15%',
      priority: 'high'
    };
  }

  generateSceneSuggestion(features, context) {
    return {
      id: `suggestion-${Date.now()}-scene`,
      type: 'scene',
      title: 'Create Evening Scene',
      description: 'Save current settings as "Relaxation" scene',
      devices: ['lights', 'thermostat', 'blinds'],
      confidence: 0.8,
      reason: 'frequent_configuration',
      usageCount: 5,
      priority: 'low'
    };
  }

  generateEnergySuggestion(features, context) {
    return {
      id: `suggestion-${Date.now()}-energy`,
      type: 'energy',
      title: 'Energy Saving Opportunity',
      description: 'Turn off devices in unoccupied rooms',
      devices: ['bedroom_light', 'guest_room_heater'],
      confidence: 0.85,
      reason: 'no_occupancy',
      potentialSavings: '$5/month',
      priority: 'medium'
    };
  }

  generateComfortSuggestion(features, context) {
    return {
      id: `suggestion-${Date.now()}-comfort`,
      type: 'comfort',
      title: 'Comfort Adjustment',
      description: 'Adjust temperature based on weather',
      adjustment: { device: 'thermostat', property: 'temperature', value: 70 },
      confidence: 0.65,
      reason: 'weather_change',
      priority: 'low'
    };
  }

  /**
   * Simulate AI learning
   */
  async simulateLearning(trainingData, epochs = 10) {
    console.log(`🧠 Training AI model with ${trainingData.length} samples...`);
    
    const startTime = Date.now();
    const history = {
      loss: [],
      accuracy: []
    };

    for (let epoch = 0; epoch < epochs; epoch++) {
      // Simulate training progress
      const loss = 1 / (epoch + 1) + Math.random() * 0.1;
      const accuracy = Math.min(0.95, 0.5 + (epoch * 0.05) + Math.random() * 0.05);
      
      history.loss.push(loss);
      history.accuracy.push(accuracy);
      
      await this.delay(100); // Simulate training time
    }

    const trainingTime = Date.now() - startTime;

    return {
      success: true,
      epochs,
      finalAccuracy: history.accuracy[history.accuracy.length - 1],
      finalLoss: history.loss[history.loss.length - 1],
      trainingTime,
      history,
      modelVersion: '1.0.1'
    };
  }

  /**
   * Generate performance metrics
   */
  getPerformanceMetrics() {
    const avg = (arr) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    const max = (arr) => arr.length > 0 ? Math.max(...arr) : 0;
    const min = (arr) => arr.length > 0 ? Math.min(...arr) : 0;

    return {
      accuracy: {
        average: avg(this.modelMetrics.accuracy),
        max: max(this.modelMetrics.accuracy),
        min: min(this.modelMetrics.accuracy),
        samples: this.modelMetrics.accuracy.length
      },
      latency: {
        average: avg(this.modelMetrics.latency),
        max: max(this.modelMetrics.latency),
        min: min(this.modelMetrics.latency),
        p95: this.calculatePercentile(this.modelMetrics.latency, 95),
        samples: this.modelMetrics.latency.length
      },
      confidence: {
        average: avg(this.modelMetrics.confidence),
        max: max(this.modelMetrics.confidence),
        min: min(this.modelMetrics.confidence),
        samples: this.modelMetrics.confidence.length
      },
      predictions: {
        total: this.mockPredictions.size,
        successful: this.modelMetrics.accuracy.filter(a => a === 1).length
      }
    };
  }

  calculatePercentile(arr, percentile) {
    if (arr.length === 0) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index];
  }

  /**
   * Utility methods
   */
  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  reset() {
    this.testPatterns = [];
    this.mockPredictions.clear();
    this.userActivityLog = [];
    this.modelMetrics = {
      accuracy: [],
      latency: [],
      confidence: []
    };
  }

  /**
   * Cleanup
   */
  async cleanup() {
    if (this.model) {
      this.model.dispose();
    }
    this.reset();
  }
}

/**
 * Mock AI Engine for testing
 */
class MockAIEngine {
  constructor(utilities) {
    this.utilities = utilities;
    this.predictions = new Map();
    this.learningEnabled = true;
    this.cloudFallback = false;
  }

  async predict(context) {
    return this.utilities.generatePrediction(context, {
      processedLocally: !this.cloudFallback,
      processingTime: this.cloudFallback ? 200 : 50
    });
  }

  async suggestActions(context) {
    return this.utilities.generateSuggestions(context);
  }

  async learn(data) {
    if (!this.learningEnabled) {
      return { success: false, reason: 'learning_disabled' };
    }
    return this.utilities.simulateLearning(data);
  }

  async getMetrics() {
    return this.utilities.getPerformanceMetrics();
  }

  setCloudFallback(enabled) {
    this.cloudFallback = enabled;
  }

  setLearningEnabled(enabled) {
    this.learningEnabled = enabled;
  }
}

module.exports = { AITestUtilities, MockAIEngine };