/**
 * Voice Processing Test Utilities
 * Provides utilities for testing local voice processing and command execution
 */

const natural = require('natural');
const EventEmitter = require('events');

class VoiceTestUtilities {
  constructor() {
    this.eventBus = new EventEmitter();
    this.commandHistory = [];
    this.intentPatterns = new Map();
    this.deviceMappings = new Map();
    this.voiceMetrics = {
      totalCommands: 0,
      localProcessing: 0,
      cloudProcessing: 0,
      successfulExecutions: 0,
      failedExecutions: 0,
      averageConfidence: [],
      processingTimes: []
    };
    
    this.initializeIntentPatterns();
    this.initializeDeviceMappings();
  }

  /**
   * Initialize NLP components
   */
  async initialize() {
    console.log('🎤 Initializing voice test utilities...');
    
    // Initialize NLP tokenizer
    this.tokenizer = new natural.WordTokenizer();
    
    // Initialize classifier
    this.classifier = new natural.BayesClassifier();
    
    // Train classifier with basic commands
    await this.trainClassifier();
    
    // Initialize sentiment analyzer for confidence
    this.sentimentAnalyzer = new natural.SentimentAnalyzer('English', 
      natural.PorterStemmer, 'afinn');
    
    console.log('✅ Voice test utilities initialized');
  }

  /**
   * Initialize intent patterns
   */
  initializeIntentPatterns() {
    // Device control patterns
    this.intentPatterns.set('device_control', [
      /turn (on|off) (?:the )?(.+)/i,
      /switch (on|off) (?:the )?(.+)/i,
      /(activate|deactivate) (?:the )?(.+)/i,
      /set (.+) to (.+)/i,
      /dim (?:the )?(.+) to (.+)%?/i,
      /brighten (?:the )?(.+)/i
    ]);
    
    // Temperature control patterns
    this.intentPatterns.set('temperature_control', [
      /set (?:the )?temperature to (\d+) ?(?:degrees)?/i,
      /make it (warmer|cooler|colder|hotter)/i,
      /increase temperature by (\d+) ?(?:degrees)?/i,
      /decrease temperature by (\d+) ?(?:degrees)?/i,
      /set (?:the )?thermostat to (\d+)/i
    ]);
    
    // Scene activation patterns
    this.intentPatterns.set('scene_activation', [
      /activate (.+) (?:mode|scene)/i,
      /start (.+) (?:mode|scene)/i,
      /enable (.+) (?:mode|scene)/i,
      /(?:it's|its) (.+) time/i,
      /good (morning|night|evening)/i
    ]);
    
    // Query patterns
    this.intentPatterns.set('query', [
      /what(?:'s| is) (?:the )?(.+)/i,
      /how (?:is|are) (?:the )?(.+)/i,
      /is (?:the )?(.+) (on|off|locked|unlocked)/i,
      /tell me (?:about )?(?:the )?(.+)/i
    ]);
    
    // Security patterns
    this.intentPatterns.set('security', [
      /lock (?:the )?(.+)/i,
      /unlock (?:the )?(.+)/i,
      /secure (?:the )?(.+)/i,
      /arm (?:the )?(.+)/i,
      /disarm (?:the )?(.+)/i
    ]);
  }

  /**
   * Initialize device name mappings
   */
  initializeDeviceMappings() {
    // Room mappings
    this.deviceMappings.set('living room', ['living-room', 'livingroom', 'lounge']);
    this.deviceMappings.set('bedroom', ['bed room', 'master bedroom', 'guest room']);
    this.deviceMappings.set('kitchen', ['kitchen area', 'cooking area']);
    this.deviceMappings.set('bathroom', ['bath room', 'washroom', 'restroom']);
    
    // Device type mappings
    this.deviceMappings.set('lights', ['light', 'lamp', 'bulb', 'lighting']);
    this.deviceMappings.set('thermostat', ['temperature', 'heating', 'cooling', 'hvac']);
    this.deviceMappings.set('door', ['front door', 'back door', 'main door']);
    this.deviceMappings.set('lock', ['door lock', 'smart lock', 'deadbolt']);
    
    // Scene mappings
    this.deviceMappings.set('movie', ['movie time', 'cinema', 'theater', 'film']);
    this.deviceMappings.set('sleep', ['bedtime', 'night', 'sleeping']);
    this.deviceMappings.set('wake', ['morning', 'wake up', 'sunrise']);
  }

  /**
   * Train NLP classifier
   */
  async trainClassifier() {
    const trainingData = [
      // Device control
      { text: 'turn on the lights', label: 'device_on' },
      { text: 'turn off the lights', label: 'device_off' },
      { text: 'switch on living room light', label: 'device_on' },
      { text: 'dim the lights to 50%', label: 'device_dim' },
      { text: 'brighten the lights', label: 'device_brighten' },
      
      // Temperature
      { text: 'set temperature to 22 degrees', label: 'temperature_set' },
      { text: 'make it warmer', label: 'temperature_increase' },
      { text: 'make it cooler', label: 'temperature_decrease' },
      { text: 'set thermostat to 72', label: 'temperature_set' },
      
      // Scenes
      { text: 'activate movie mode', label: 'scene_activate' },
      { text: 'good morning', label: 'scene_morning' },
      { text: 'good night', label: 'scene_night' },
      { text: 'start bedtime scene', label: 'scene_bedtime' },
      
      // Security
      { text: 'lock the door', label: 'security_lock' },
      { text: 'unlock the front door', label: 'security_unlock' },
      { text: 'arm the security system', label: 'security_arm' },
      
      // Queries
      { text: 'what is the temperature', label: 'query_temperature' },
      { text: 'are the lights on', label: 'query_device_state' },
      { text: 'is the door locked', label: 'query_security' }
    ];
    
    for (const item of trainingData) {
      this.classifier.addDocument(item.text, item.label);
    }
    
    this.classifier.train();
  }

  /**
   * Process voice command
   */
  async processCommand(command, options = {}) {
    const startTime = Date.now();
    this.voiceMetrics.totalCommands++;
    
    // Check if processing locally
    const processedLocally = options.forceLocal || !options.useCloud;
    
    if (processedLocally) {
      this.voiceMetrics.localProcessing++;
    } else {
      this.voiceMetrics.cloudProcessing++;
    }
    
    // Tokenize command
    const tokens = this.tokenizer.tokenize(command.toLowerCase());
    
    // Classify intent
    const classification = this.classifier.classify(command.toLowerCase());
    const classifications = this.classifier.getClassifications(command.toLowerCase());
    
    // Extract intent and entities
    const intent = this.extractIntent(command, classification);
    const entities = this.extractEntities(command, tokens);
    
    // Calculate confidence
    const confidence = this.calculateConfidence(classifications, tokens);
    
    // Build result
    const result = {
      command,
      processedLocally,
      intent,
      entities,
      confidence,
      classification,
      processingTime: Date.now() - startTime,
      timestamp: Date.now()
    };
    
    // Store in history
    this.commandHistory.push(result);
    
    // Track metrics
    this.voiceMetrics.averageConfidence.push(confidence);
    this.voiceMetrics.processingTimes.push(result.processingTime);
    
    // Emit event
    this.eventBus.emit('voice_command_processed', result);
    
    return result;
  }

  /**
   * Extract intent from command
   */
  extractIntent(command, classification) {
    const intent = {
      type: null,
      action: null,
      target: null,
      value: null
    };
    
    // Check against intent patterns
    for (const [intentType, patterns] of this.intentPatterns) {
      for (const pattern of patterns) {
        const match = command.match(pattern);
        if (match) {
          intent.type = intentType;
          
          // Extract details based on intent type
          switch (intentType) {
            case 'device_control':
              intent.action = match[1]; // on/off
              intent.target = this.normalizeDeviceName(match[2]);
              break;
            
            case 'temperature_control':
              if (match[1] && !isNaN(match[1])) {
                intent.action = 'set';
                intent.value = parseInt(match[1]);
              } else {
                intent.action = match[1]; // warmer/cooler
              }
              intent.target = 'thermostat';
              break;
            
            case 'scene_activation':
              intent.action = 'activate';
              intent.target = this.normalizeSceneName(match[1]);
              break;
            
            case 'security':
              intent.action = match[0].includes('lock') ? 'lock' : 'unlock';
              intent.target = this.normalizeDeviceName(match[1]);
              break;
            
            case 'query':
              intent.action = 'query';
              intent.target = match[1];
              break;
          }
          
          return intent;
        }
      }
    }
    
    // Fallback to classification
    if (classification) {
      const parts = classification.split('_');
      intent.type = parts[0];
      intent.action = parts[1];
    }
    
    return intent;
  }

  /**
   * Extract entities from command
   */
  extractEntities(command, tokens) {
    const entities = {
      devices: [],
      rooms: [],
      values: [],
      times: []
    };
    
    // Extract devices
    for (const [device, synonyms] of this.deviceMappings) {
      if (command.includes(device)) {
        entities.devices.push(device);
      } else {
        for (const synonym of synonyms) {
          if (command.includes(synonym)) {
            entities.devices.push(device);
            break;
          }
        }
      }
    }
    
    // Extract numbers
    const numbers = command.match(/\d+/g);
    if (numbers) {
      entities.values = numbers.map(n => parseInt(n));
    }
    
    // Extract rooms
    const rooms = ['living room', 'bedroom', 'kitchen', 'bathroom', 'office'];
    for (const room of rooms) {
      if (command.includes(room)) {
        entities.rooms.push(room);
      }
    }
    
    // Extract times
    const timePattern = /(\d{1,2}):(\d{2})\s*(am|pm)?/gi;
    const times = command.match(timePattern);
    if (times) {
      entities.times = times;
    }
    
    return entities;
  }

  /**
   * Calculate confidence score
   */
  calculateConfidence(classifications, tokens) {
    if (!classifications || classifications.length === 0) {
      return 0.5;
    }
    
    // Get top classification confidence
    const topConfidence = classifications[0].value;
    
    // Adjust based on token count (more specific commands = higher confidence)
    const tokenBonus = Math.min(tokens.length * 0.02, 0.1);
    
    // Adjust based on classification spread
    const spread = classifications.length > 1 
      ? classifications[0].value - classifications[1].value
      : 0.3;
    
    // Calculate final confidence
    let confidence = topConfidence + tokenBonus + (spread * 0.5);
    
    // Ensure confidence is between 0 and 1
    confidence = Math.max(0, Math.min(1, confidence));
    
    // Add some randomness for testing (±5%)
    confidence += (Math.random() - 0.5) * 0.1;
    confidence = Math.max(0, Math.min(1, confidence));
    
    return confidence;
  }

  /**
   * Normalize device name
   */
  normalizeDeviceName(name) {
    if (!name) return null;
    
    name = name.toLowerCase().trim();
    
    // Check mappings
    for (const [normalized, synonyms] of this.deviceMappings) {
      if (name === normalized || synonyms.includes(name)) {
        return normalized;
      }
    }
    
    // Remove common words
    name = name.replace(/^the |^a |^an /g, '');
    
    return name;
  }

  /**
   * Normalize scene name
   */
  normalizeSceneName(name) {
    if (!name) return null;
    
    name = name.toLowerCase().trim();
    
    const sceneMappings = {
      'movie': ['movie time', 'cinema', 'theater'],
      'sleep': ['bedtime', 'night', 'sleep time'],
      'morning': ['wake up', 'sunrise', 'good morning'],
      'evening': ['sunset', 'dinner', 'good evening'],
      'party': ['celebration', 'guests', 'entertaining'],
      'work': ['office', 'focus', 'productivity']
    };
    
    for (const [scene, synonyms] of Object.entries(sceneMappings)) {
      if (name === scene || synonyms.includes(name)) {
        return scene;
      }
    }
    
    return name;
  }

  /**
   * Execute command based on intent
   */
  async executeCommand(intent, deviceRegistry) {
    const execution = {
      intent,
      success: false,
      actions: [],
      errors: [],
      timestamp: Date.now()
    };
    
    try {
      switch (intent.type) {
        case 'device_control':
          execution.success = await this.executeDeviceControl(
            intent,
            deviceRegistry,
            execution
          );
          break;
        
        case 'temperature_control':
          execution.success = await this.executeTemperatureControl(
            intent,
            deviceRegistry,
            execution
          );
          break;
        
        case 'scene_activation':
          execution.success = await this.executeSceneActivation(
            intent,
            deviceRegistry,
            execution
          );
          break;
        
        case 'security':
          execution.success = await this.executeSecurityControl(
            intent,
            deviceRegistry,
            execution
          );
          break;
        
        case 'query':
          execution.success = await this.executeQuery(
            intent,
            deviceRegistry,
            execution
          );
          break;
        
        default:
          execution.errors.push('Unknown intent type');
      }
    } catch (error) {
      execution.errors.push(error.message);
    }
    
    // Track metrics
    if (execution.success) {
      this.voiceMetrics.successfulExecutions++;
    } else {
      this.voiceMetrics.failedExecutions++;
    }
    
    // Emit event
    this.eventBus.emit('command_executed', execution);
    
    return execution;
  }

  /**
   * Execute device control command
   */
  async executeDeviceControl(intent, deviceRegistry, execution) {
    const devices = this.findDevices(intent.target, deviceRegistry);
    
    if (devices.length === 0) {
      execution.errors.push(`No devices found for: ${intent.target}`);
      return false;
    }
    
    for (const device of devices) {
      const action = {
        deviceId: device.id,
        command: intent.action === 'on' ? 'turn_on' : 'turn_off',
        timestamp: Date.now()
      };
      
      // Simulate execution
      device.state = { on: intent.action === 'on' };
      execution.actions.push(action);
    }
    
    return true;
  }

  /**
   * Execute temperature control command
   */
  async executeTemperatureControl(intent, deviceRegistry, execution) {
    const thermostats = deviceRegistry.filter(d => d.type === 'thermostat');
    
    if (thermostats.length === 0) {
      execution.errors.push('No thermostat found');
      return false;
    }
    
    for (const thermostat of thermostats) {
      const action = {
        deviceId: thermostat.id,
        command: 'set_temperature',
        value: intent.value || 22,
        timestamp: Date.now()
      };
      
      thermostat.state = { temperature: action.value };
      execution.actions.push(action);
    }
    
    return true;
  }

  /**
   * Execute scene activation
   */
  async executeSceneActivation(intent, deviceRegistry, execution) {
    const scene = this.getSceneConfiguration(intent.target);
    
    if (!scene) {
      execution.errors.push(`Unknown scene: ${intent.target}`);
      return false;
    }
    
    for (const action of scene.actions) {
      const device = deviceRegistry.find(d => d.id === action.deviceId);
      if (device) {
        device.state = { ...device.state, ...action.state };
        execution.actions.push(action);
      }
    }
    
    return true;
  }

  /**
   * Execute security control
   */
  async executeSecurityControl(intent, deviceRegistry, execution) {
    const locks = this.findDevices('lock', deviceRegistry);
    
    for (const lock of locks) {
      const action = {
        deviceId: lock.id,
        command: intent.action,
        timestamp: Date.now()
      };
      
      lock.state = { locked: intent.action === 'lock' };
      execution.actions.push(action);
    }
    
    return execution.actions.length > 0;
  }

  /**
   * Execute query
   */
  async executeQuery(intent, deviceRegistry, execution) {
    const queryResult = {
      target: intent.target,
      result: null,
      timestamp: Date.now()
    };
    
    // Simulate query execution
    if (intent.target.includes('temperature')) {
      const thermostat = deviceRegistry.find(d => d.type === 'thermostat');
      queryResult.result = thermostat ? thermostat.state.temperature : 'unknown';
    }
    
    execution.actions.push(queryResult);
    return true;
  }

  /**
   * Find devices by name or type
   */
  findDevices(target, deviceRegistry) {
    if (!target || !Array.isArray(deviceRegistry)) {
      return [];
    }
    
    return deviceRegistry.filter(device => {
      return device.name?.includes(target) ||
             device.type === target ||
             device.id?.includes(target);
    });
  }

  /**
   * Get scene configuration
   */
  getSceneConfiguration(sceneName) {
    const scenes = {
      'movie': {
        name: 'Movie Mode',
        actions: [
          { deviceId: 'light-001', state: { on: true, brightness: 20 } },
          { deviceId: 'thermostat-001', state: { temperature: 70 } }
        ]
      },
      'sleep': {
        name: 'Sleep Mode',
        actions: [
          { deviceId: 'light-001', state: { on: false } },
          { deviceId: 'lock-001', state: { locked: true } }
        ]
      },
      'morning': {
        name: 'Morning Mode',
        actions: [
          { deviceId: 'light-001', state: { on: true, brightness: 100 } },
          { deviceId: 'thermostat-001', state: { temperature: 72 } }
        ]
      }
    };
    
    return scenes[sceneName];
  }

  /**
   * Generate voice feedback
   */
  generateFeedback(execution) {
    if (execution.success) {
      if (execution.actions.length === 1) {
        return 'Command executed successfully';
      } else {
        return `Executed ${execution.actions.length} actions`;
      }
    } else {
      return `Failed: ${execution.errors[0] || 'Unknown error'}`;
    }
  }

  /**
   * Get voice metrics
   */
  getMetrics() {
    const avgConfidence = this.voiceMetrics.averageConfidence.length > 0
      ? this.voiceMetrics.averageConfidence.reduce((a, b) => a + b, 0) / 
        this.voiceMetrics.averageConfidence.length
      : 0;
    
    const avgProcessingTime = this.voiceMetrics.processingTimes.length > 0
      ? this.voiceMetrics.processingTimes.reduce((a, b) => a + b, 0) / 
        this.voiceMetrics.processingTimes.length
      : 0;
    
    return {
      totalCommands: this.voiceMetrics.totalCommands,
      localProcessing: this.voiceMetrics.localProcessing,
      cloudProcessing: this.voiceMetrics.cloudProcessing,
      localProcessingRate: this.voiceMetrics.totalCommands > 0
        ? this.voiceMetrics.localProcessing / this.voiceMetrics.totalCommands
        : 0,
      successRate: this.voiceMetrics.totalCommands > 0
        ? this.voiceMetrics.successfulExecutions / this.voiceMetrics.totalCommands
        : 0,
      averageConfidence: avgConfidence,
      averageProcessingTime: avgProcessingTime
    };
  }

  /**
   * Reset utilities
   */
  reset() {
    this.commandHistory = [];
    this.voiceMetrics = {
      totalCommands: 0,
      localProcessing: 0,
      cloudProcessing: 0,
      successfulExecutions: 0,
      failedExecutions: 0,
      averageConfidence: [],
      processingTimes: []
    };
  }

  /**
   * Cleanup
   */
  cleanup() {
    this.reset();
    this.eventBus.removeAllListeners();
  }
}

/**
 * Mock Voice Engine for testing
 */
class MockVoiceEngine {
  constructor(utilities) {
    this.utilities = utilities;
    this.enabled = true;
    this.localOnly = false;
  }

  async process(command, options = {}) {
    if (!this.enabled) {
      throw new Error('Voice engine disabled');
    }
    
    const processOptions = {
      ...options,
      forceLocal: this.localOnly || options.forceLocal
    };
    
    return this.utilities.processCommand(command, processOptions);
  }

  async execute(intent, deviceRegistry) {
    return this.utilities.executeCommand(intent, deviceRegistry);
  }

  setLocalOnly(enabled) {
    this.localOnly = enabled;
  }

  enable() {
    this.enabled = true;
  }

  disable() {
    this.enabled = false;
  }
}

module.exports = { VoiceTestUtilities, MockVoiceEngine };