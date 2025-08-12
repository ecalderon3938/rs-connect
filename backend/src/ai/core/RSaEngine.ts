import * as natural from 'natural';
import Fuse from 'fuse.js';
import { EventEmitter } from 'eventemitter3';
import { 
  Intent, 
  Message, 
  AIResponse, 
  Device, 
  DeviceAction,
  SessionContext,
  TrainingData 
} from '../types';
import { Logger } from '../utils/Logger';
import { EnhancedIntentClassifier } from './EnhancedIntentClassifier';
import { EntityExtractor } from './EntityExtractor';
import { ResponseGenerator } from './ResponseGenerator';
import { ContextManager } from './ContextManager';

export class RSaEngine extends EventEmitter {
  private classifier: EnhancedIntentClassifier;
  private entityExtractor: EntityExtractor;
  private responseGenerator: ResponseGenerator;
  private contextManager: ContextManager;
  private logger: Logger;
  private isInitialized: boolean = false;

  constructor() {
    super();
    this.logger = new Logger('RSaEngine');
    this.classifier = new EnhancedIntentClassifier();
    this.entityExtractor = new EntityExtractor();
    this.responseGenerator = new ResponseGenerator();
    this.contextManager = new ContextManager();
  }

  async initialize(trainingData: TrainingData[]): Promise<void> {
    try {
      this.logger.info('Initializing RSa Engine...');
      
      // Enhanced classifier doesn't need training - patterns are pre-defined
      this.logger.info('Enhanced Intent Classifier loaded with pre-trained patterns');
      await this.entityExtractor.initialize();
      await this.responseGenerator.loadTemplates(trainingData);
      
      this.isInitialized = true;
      this.emit('initialized');
      this.logger.info('RSa Engine initialized successfully with Enhanced NLP');
    } catch (error) {
      this.logger.error('Failed to initialize RSa Engine', error);
      throw error;
    }
  }

  async processMessage(message: Message, context: SessionContext): Promise<AIResponse> {
    if (!this.isInitialized) {
      throw new Error('RSa Engine not initialized');
    }

    try {
      this.logger.debug('Processing message', { messageId: message.id });
      
      const classificationResult = this.classifier.classifyIntent(message.text);
      const intent: Intent = {
        name: classificationResult.name,
        confidence: classificationResult.confidence,
        entities: classificationResult.entities
      };
      
      // Enhanced classifier already extracts basic entities, but we can add more detail
      const additionalEntities = await this.entityExtractor.extract(message.text, intent.name);
      intent.entities = { ...intent.entities, ...additionalEntities };
      
      this.contextManager.updateContext(context, message, intent);
      
      const actions = await this.generateDeviceActions(intent, intent.entities, context);
      
      const response = await this.responseGenerator.generate(
        intent,
        intent.entities,
        actions,
        context
      );
      
      this.emit('messageProcessed', { message, response });
      
      return response;
    } catch (error) {
      this.logger.error('Error processing message', error);
      return this.generateErrorResponse();
    }
  }

  private async generateDeviceActions(
    intent: Intent,
    entities: Record<string, any>,
    context: SessionContext
  ): Promise<DeviceAction[]> {
    const actions: DeviceAction[] = [];

    switch (intent.name) {
      case 'control_light':
        actions.push(...this.generateLightActions(entities, context));
        break;
      case 'set_scene':
        actions.push(...this.generateSceneActions(entities, context));
        break;
      case 'adjust_temperature':
        actions.push(...this.generateThermostatActions(entities, context));
        break;
      case 'control_shade':
        actions.push(...this.generateShadeActions(entities, context));
        break;
      case 'query_status':
        break;
      default:
        break;
    }

    return actions;
  }

  private generateLightActions(entities: Record<string, any>, context: SessionContext): DeviceAction[] {
    const actions: DeviceAction[] = [];
    const { device, action, level, location } = entities;
    
    const targetDevices = this.findTargetDevices(context.devices, device, location, 'light');
    
    for (const targetDevice of targetDevices) {
      const deviceAction: DeviceAction = {
        deviceId: targetDevice.id,
        action: action || 'toggle',
        parameters: {}
      };
      
      if (level !== undefined) {
        deviceAction.parameters!.level = level;
      }
      
      actions.push(deviceAction);
    }
    
    return actions;
  }

  private generateSceneActions(entities: Record<string, any>, context: SessionContext): DeviceAction[] {
    const { scene, location } = entities;
    return [{
      deviceId: 'scene_controller',
      action: 'activate_scene',
      parameters: { scene, location }
    }];
  }

  private generateThermostatActions(entities: Record<string, any>, context: SessionContext): DeviceAction[] {
    const { temperature, mode, location } = entities;
    const thermostats = this.findTargetDevices(context.devices, undefined, location, 'thermostat');
    
    return thermostats.map(device => ({
      deviceId: device.id,
      action: 'set_temperature',
      parameters: { temperature, mode }
    }));
  }

  private generateShadeActions(entities: Record<string, any>, context: SessionContext): DeviceAction[] {
    const { position, location } = entities;
    const shades = this.findTargetDevices(context.devices, undefined, location, 'shade');
    
    return shades.map(device => ({
      deviceId: device.id,
      action: position === 'open' ? 'open' : position === 'close' ? 'close' : 'set_position',
      parameters: position !== 'open' && position !== 'close' ? { position } : {}
    }));
  }

  private findTargetDevices(
    devices: Device[],
    deviceName?: string,
    location?: string,
    type?: string
  ): Device[] {
    let filtered = devices;
    
    if (type) {
      filtered = filtered.filter(d => d.type === type);
    }
    
    if (location) {
      filtered = filtered.filter(d => d.location?.toLowerCase().includes(location.toLowerCase()));
    }
    
    if (deviceName) {
      const fuse = new Fuse(filtered, {
        keys: ['name'],
        threshold: 0.4
      });
      const results = fuse.search(deviceName);
      filtered = results.map(r => r.item);
    }
    
    return filtered;
  }

  private generateErrorResponse(): AIResponse {
    return {
      text: "I apologize, but I encountered an error processing your request. Please try again.",
      intent: { name: 'error', confidence: 0 },
      confidence: 0
    };
  }

  async updateTraining(newData: TrainingData[]): Promise<void> {
    // Enhanced classifier uses pre-defined patterns, no training needed
    await this.responseGenerator.loadTemplates(newData);
    this.logger.info('Response templates updated (Enhanced classifier uses pre-defined patterns)');
  }

  getConfidenceThreshold(): number {
    // Enhanced classifier uses built-in confidence calculation
    return 0.6; // Default threshold used by Enhanced classifier
  }

  setConfidenceThreshold(threshold: number): void {
    // Enhanced classifier uses built-in confidence calculation
    this.logger.info(`Enhanced classifier uses built-in confidence thresholds (requested: ${threshold})`);
  }
}