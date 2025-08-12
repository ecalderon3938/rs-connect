import { Intent, AIResponse, DeviceAction, SessionContext, TrainingData } from '../types';
import { Logger } from '../utils/Logger';

export class ResponseGenerator {
  private logger: Logger;
  private templates: Map<string, string[]> = new Map();
  private defaultResponses: string[] = [
    "I'll help you with that.",
    "Let me assist you with your request.",
    "I understand what you need."
  ];

  constructor() {
    this.logger = new Logger('ResponseGenerator');
  }

  async loadTemplates(trainingData: TrainingData[]): Promise<void> {
    this.logger.info('Loading response templates...');
    
    for (const data of trainingData) {
      if (data.responses && data.responses.length > 0) {
        this.templates.set(data.intent, data.responses);
      }
    }
    
    this.loadDefaultTemplates();
    this.logger.info(`Loaded templates for ${this.templates.size} intents`);
  }

  private loadDefaultTemplates(): void {
    if (!this.templates.has('control_light')) {
      this.templates.set('control_light', [
        "I've {action} the {device} for you.",
        "The {device} has been {action}.",
        "{device} is now {action}."
      ]);
    }
    
    if (!this.templates.has('set_scene')) {
      this.templates.set('set_scene', [
        "I've activated the {scene} scene.",
        "The {scene} scene is now active.",
        "Your space has been set to {scene} mode."
      ]);
    }
    
    if (!this.templates.has('query_status')) {
      this.templates.set('query_status', [
        "Here's the current status: {status}",
        "The {device} is currently {status}.",
        "Let me check that for you. {status}"
      ]);
    }
    
    if (!this.templates.has('adjust_temperature')) {
      this.templates.set('adjust_temperature', [
        "I've set the temperature to {temperature} degrees.",
        "The thermostat has been adjusted to {temperature}°.",
        "Temperature is now set to {temperature}°."
      ]);
    }
    
    if (!this.templates.has('control_shade')) {
      this.templates.set('control_shade', [
        "I've {action} the shades for you.",
        "The shades are now {action}.",
        "Shades have been {action}."
      ]);
    }
    
    if (!this.templates.has('unknown')) {
      this.templates.set('unknown', [
        "I'm not sure I understand. Could you please rephrase that?",
        "I didn't quite catch that. Can you tell me more about what you'd like to do?",
        "I need a bit more information to help you with that."
      ]);
    }
    
    if (!this.templates.has('greeting')) {
      this.templates.set('greeting', [
        "Hello! How can I help you with your smart home today?",
        "Hi there! What can I do for you?",
        "Welcome! How may I assist you?"
      ]);
    }
    
    if (!this.templates.has('help')) {
      this.templates.set('help', [
        "I can help you control lights, adjust temperature, manage shades, and activate scenes. Just tell me what you'd like to do!",
        "You can ask me to turn lights on/off, dim them, set scenes, adjust temperature, or control shades. What would you like to do?",
        "I'm here to help with your smart home. Try commands like 'turn on the living room lights' or 'set temperature to 72 degrees'."
      ]);
    }
  }

  async generate(
    intent: Intent,
    entities: Record<string, any>,
    actions: DeviceAction[],
    context: SessionContext
  ): Promise<AIResponse> {
    let responseText: string;
    
    if (intent.confidence < 0.5) {
      responseText = this.selectTemplate('unknown', entities);
    } else {
      responseText = this.selectTemplate(intent.name, entities);
      
      if (actions.length > 0) {
        responseText = this.enhanceWithActionDetails(responseText, actions, entities);
      }
    }
    
    const suggestions = this.generateSuggestions(intent, context);
    
    const response: AIResponse = {
      text: responseText,
      intent: intent,
      actions: actions,
      suggestions: suggestions,
      confidence: intent.confidence
    };
    
    this.logger.debug('Generated response', { intent: intent.name, response: responseText });
    return response;
  }

  private selectTemplate(intentName: string, entities: Record<string, any>): string {
    const templates = this.templates.get(intentName) || this.defaultResponses;
    const template = templates[Math.floor(Math.random() * templates.length)];
    
    return this.fillTemplate(template, entities);
  }

  private fillTemplate(template: string, entities: Record<string, any>): string {
    let filled = template;
    
    filled = filled.replace(/{device}/g, entities.device || entities.deviceType || 'device');
    filled = filled.replace(/{action}/g, this.formatAction(entities.action));
    filled = filled.replace(/{location}/g, entities.location || 'room');
    filled = filled.replace(/{scene}/g, entities.scene || 'selected');
    filled = filled.replace(/{temperature}/g, entities.temperature || entities.numbers?.[0] || '72');
    filled = filled.replace(/{level}/g, entities.level || '');
    filled = filled.replace(/{status}/g, entities.status || 'checking...');
    
    return filled;
  }

  private formatAction(action?: string): string {
    if (!action) return 'adjusted';
    
    const actionMap: Record<string, string> = {
      'on': 'turned on',
      'off': 'turned off',
      'dim': 'dimmed',
      'brighten': 'brightened',
      'open': 'opened',
      'close': 'closed',
      'toggle': 'toggled'
    };
    
    return actionMap[action] || action;
  }

  private enhanceWithActionDetails(
    response: string,
    actions: DeviceAction[],
    entities: Record<string, any>
  ): string {
    if (actions.length > 1) {
      response += ` I've updated ${actions.length} devices.`;
    }
    
    if (entities.level !== undefined && entities.level !== null) {
      response += ` Level set to ${entities.level}%.`;
    }
    
    return response;
  }

  private generateSuggestions(intent: Intent, context: SessionContext): string[] {
    const suggestions: string[] = [];
    
    switch (intent.name) {
      case 'control_light':
        suggestions.push(
          'You can also dim the lights by saying "dim to 50%"',
          'Try setting a scene like "set evening scene"'
        );
        break;
      case 'set_scene':
        suggestions.push(
          'You can customize scenes in the settings',
          'Say "what scenes are available?" to see all options'
        );
        break;
      case 'unknown':
        suggestions.push(
          'Try "turn on the lights"',
          'Say "help" to see what I can do'
        );
        break;
    }
    
    return suggestions.slice(0, 2);
  }
}