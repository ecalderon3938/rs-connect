/**
 * Multimodal Interaction Service
 * Combines voice, visual, and contextual inputs for intelligent control
 */

import { EventEmitter } from 'events';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { visionService, DetectedPerson, DetectedGesture, SceneAnalysis } from './visionService';
import { protocolTranslationLayer } from '../protocols/translationLayer';
import { deviceCommunicationManager } from '../protocols/communicationManager';

export interface VoiceCommand {
  id: string;
  text: string;
  intent: string;
  entities: VoiceEntity[];
  confidence: number;
  timestamp: Date;
  speaker?: string;
  emotion?: string;
  language: string;
}

export interface VoiceEntity {
  type: 'device' | 'room' | 'action' | 'value' | 'time' | 'color' | 'scene';
  value: string;
  confidence: number;
  position: { start: number; end: number };
}

export interface MultimodalCommand {
  id: string;
  type: 'voice_only' | 'gesture_only' | 'combined' | 'contextual';
  voiceCommand?: VoiceCommand;
  gesture?: DetectedGesture;
  visualContext?: VisualContext;
  screenContext?: ScreenContext;
  environmentalContext?: EnvironmentalContext;
  interpretation: CommandInterpretation;
  confidence: number;
  timestamp: Date;
}

export interface VisualContext {
  scene: SceneAnalysis;
  pointingTarget?: { object: string; location: BoundingBox };
  gazeFocus?: { target: string; duration: number };
  userPosition?: { x: number; y: number; z: number };
  userOrientation?: { yaw: number; pitch: number; roll: number };
}

export interface ScreenContext {
  activeApp?: string;
  currentScreen?: string;
  selectedDevice?: string;
  recentActions?: string[];
  clipboardContent?: string;
}

export interface EnvironmentalContext {
  location: string;
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
  weather?: string;
  temperature?: number;
  lighting?: number;
  noise?: number;
  occupancy?: number;
}

export interface CommandInterpretation {
  action: string;
  targets: CommandTarget[];
  parameters: Record<string, any>;
  constraints?: CommandConstraint[];
  fallbackActions?: string[];
  requiresConfirmation: boolean;
  ambiguityScore: number;
}

export interface CommandTarget {
  type: 'device' | 'room' | 'group' | 'scene' | 'automation';
  id: string;
  name: string;
  confidence: number;
  alternativeTargets?: { id: string; name: string; confidence: number }[];
}

export interface CommandConstraint {
  type: 'time' | 'location' | 'permission' | 'safety' | 'energy';
  constraint: string;
  value: any;
  enforced: boolean;
}

export interface ContextualSuggestion {
  id: string;
  type: 'action' | 'automation' | 'optimization' | 'reminder';
  suggestion: string;
  reason: string;
  confidence: number;
  priority: 'low' | 'medium' | 'high';
  actions?: SuggestedAction[];
}

export interface SuggestedAction {
  type: string;
  target: string;
  parameters: Record<string, any>;
  description: string;
}

export interface InteractionSession {
  id: string;
  userId?: string;
  startTime: Date;
  endTime?: Date;
  commands: MultimodalCommand[];
  context: {
    initial: EnvironmentalContext;
    current: EnvironmentalContext;
  };
  satisfaction?: number;
  feedbackProvided?: boolean;
}

export interface VisualFeedback {
  type: 'highlight' | 'animation' | 'overlay' | 'notification';
  target?: string;
  content: any;
  duration?: number;
  style?: Record<string, any>;
}

export interface CombinedIntent {
  primary: string;
  modifiers: string[];
  confidence: number;
  requiresClarification: boolean;
  suggestedClarifications?: string[];
}

interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

class MultimodalInteractionService extends EventEmitter {
  private isInitialized: boolean = false;
  private activeSession: InteractionSession | null = null;
  private commandHistory: Map<string, MultimodalCommand> = new Map();
  private contextHistory: Map<string, EnvironmentalContext> = new Map();
  private suggestions: Map<string, ContextualSuggestion> = new Map();
  private visualFeedbackQueue: VisualFeedback[] = [];
  
  // Context tracking
  private currentContext: EnvironmentalContext | null = null;
  private screenContext: ScreenContext | null = null;
  private lastVoiceCommand: VoiceCommand | null = null;
  private lastGesture: DetectedGesture | null = null;
  
  // Learning and adaptation
  private userPreferences: Map<string, any> = new Map();
  private commandPatterns: Map<string, any> = new Map();
  private disambiguationHistory: Map<string, any> = new Map();
  
  // Timing and fusion
  private fusionWindow: number = 3000; // 3 seconds to combine inputs
  private pendingInputs: Map<string, any> = new Map();
  private fusionTimer: NodeJS.Timeout | null = null;

  constructor() {
    super();
    this.loadCachedData();
    this.initializeContextTracking();
  }

  /**
   * Initialize multimodal service
   */
  public async initialize(): Promise<boolean> {
    try {
      if (this.isInitialized) {
        return true;
      }

      this.subscribeToVisionService();
      this.startContextMonitoring();
      this.initializeVoiceProcessing();
      
      this.isInitialized = true;
      this.emit('initialized');
      return true;
    } catch (error) {
      console.error('Failed to initialize multimodal service:', error);
      return false;
    }
  }

  /**
   * Process voice command
   */
  public async processVoiceCommand(audio: ArrayBuffer, metadata?: any): Promise<MultimodalCommand> {
    // Convert audio to text (would use speech recognition API)
    const voiceCommand = await this.recognizeSpeech(audio, metadata);
    this.lastVoiceCommand = voiceCommand;
    
    // Check for pending gestures to fuse
    const pendingGesture = this.checkPendingGestures();
    
    // Get current contexts
    const visualContext = await this.getCurrentVisualContext();
    const environmentalContext = await this.getCurrentEnvironmentalContext();
    
    // Create multimodal command
    const command: MultimodalCommand = {
      id: this.generateId('cmd'),
      type: pendingGesture ? 'combined' : 'voice_only',
      voiceCommand,
      gesture: pendingGesture || undefined,
      visualContext,
      screenContext: this.screenContext || undefined,
      environmentalContext,
      interpretation: await this.interpretCommand(voiceCommand, pendingGesture, visualContext),
      confidence: this.calculateConfidence(voiceCommand, pendingGesture, visualContext),
      timestamp: new Date(),
    };
    
    // Process the command
    await this.executeMultimodalCommand(command);
    
    // Store in history
    this.commandHistory.set(command.id, command);
    if (this.activeSession) {
      this.activeSession.commands.push(command);
    }
    
    this.emit('commandProcessed', command);
    return command;
  }

  /**
   * Process gesture input
   */
  public async processGesture(gesture: DetectedGesture, person?: DetectedPerson): Promise<MultimodalCommand | null> {
    this.lastGesture = gesture;
    
    // Check if we should wait for voice
    if (this.shouldWaitForVoice(gesture)) {
      this.addToPendingInputs('gesture', { gesture, person });
      this.startFusionTimer();
      return null;
    }
    
    // Get contexts
    const visualContext = await this.getCurrentVisualContext();
    const environmentalContext = await this.getCurrentEnvironmentalContext();
    
    // Create gesture-only command
    const command: MultimodalCommand = {
      id: this.generateId('cmd'),
      type: 'gesture_only',
      gesture,
      visualContext,
      screenContext: this.screenContext || undefined,
      environmentalContext,
      interpretation: await this.interpretGesture(gesture, visualContext),
      confidence: gesture.confidence,
      timestamp: new Date(),
    };
    
    await this.executeMultimodalCommand(command);
    
    this.commandHistory.set(command.id, command);
    this.emit('gestureCommandProcessed', command);
    
    return command;
  }

  /**
   * Process combined inputs
   */
  public async processCombinedInput(
    voice: VoiceCommand,
    gesture: DetectedGesture,
    visualContext?: VisualContext
  ): Promise<MultimodalCommand> {
    // Fuse voice and gesture inputs
    const fusedInterpretation = await this.fuseInputs(voice, gesture, visualContext);
    
    const command: MultimodalCommand = {
      id: this.generateId('cmd'),
      type: 'combined',
      voiceCommand: voice,
      gesture,
      visualContext,
      screenContext: this.screenContext || undefined,
      environmentalContext: await this.getCurrentEnvironmentalContext(),
      interpretation: fusedInterpretation,
      confidence: this.calculateFusedConfidence(voice, gesture, fusedInterpretation),
      timestamp: new Date(),
    };
    
    await this.executeMultimodalCommand(command);
    
    this.commandHistory.set(command.id, command);
    this.emit('combinedCommandProcessed', command);
    
    return command;
  }

  /**
   * Interpret multimodal command
   */
  private async interpretCommand(
    voice: VoiceCommand,
    gesture?: DetectedGesture,
    context?: VisualContext
  ): Promise<CommandInterpretation> {
    // Extract intent and entities
    const intent = voice.intent;
    const entities = voice.entities;
    
    // Enhance with gesture if available
    let targets = await this.resolveTargets(entities, gesture, context);
    
    // Disambiguate if needed
    if (targets.some(t => t.confidence < 0.7)) {
      targets = await this.disambiguateTargets(targets, context);
    }
    
    // Extract parameters
    const parameters = this.extractParameters(entities, gesture);
    
    // Check constraints
    const constraints = await this.checkConstraints(intent, targets, parameters);
    
    return {
      action: intent,
      targets,
      parameters,
      constraints,
      fallbackActions: this.getFallbackActions(intent),
      requiresConfirmation: this.needsConfirmation(intent, targets),
      ambiguityScore: this.calculateAmbiguity(targets, parameters),
    };
  }

  /**
   * Interpret gesture
   */
  private async interpretGesture(
    gesture: DetectedGesture,
    context?: VisualContext
  ): Promise<CommandInterpretation> {
    // Map gesture to action
    const action = this.mapGestureToAction(gesture);
    
    // Determine targets from context
    const targets = await this.getGestureTargets(gesture, context);
    
    // Extract parameters from gesture properties
    const parameters = this.extractGestureParameters(gesture);
    
    return {
      action,
      targets,
      parameters,
      requiresConfirmation: false,
      ambiguityScore: gesture.confidence < 0.8 ? 0.5 : 0,
    };
  }

  /**
   * Fuse voice and gesture inputs
   */
  private async fuseInputs(
    voice: VoiceCommand,
    gesture: DetectedGesture,
    context?: VisualContext
  ): Promise<CommandInterpretation> {
    // Combine intents
    const combinedIntent = this.combineIntents(voice.intent, gesture.type);
    
    // Merge targets (gesture pointing overrides voice ambiguity)
    const voiceTargets = await this.resolveTargets(voice.entities, undefined, context);
    const gestureTargets = await this.getGestureTargets(gesture, context);
    const mergedTargets = this.mergeTargets(voiceTargets, gestureTargets);
    
    // Combine parameters (gesture can modify voice parameters)
    const voiceParams = this.extractParameters(voice.entities);
    const gestureParams = this.extractGestureParameters(gesture);
    const mergedParams = { ...voiceParams, ...gestureParams };
    
    return {
      action: combinedIntent.primary,
      targets: mergedTargets,
      parameters: mergedParams,
      requiresConfirmation: combinedIntent.requiresClarification,
      ambiguityScore: 1 - combinedIntent.confidence,
    };
  }

  /**
   * Execute multimodal command
   */
  private async executeMultimodalCommand(command: MultimodalCommand): Promise<void> {
    const { interpretation } = command;
    
    // Check if confirmation is needed
    if (interpretation.requiresConfirmation) {
      await this.requestConfirmation(command);
      return;
    }
    
    // Generate visual feedback
    await this.generateVisualFeedback(command);
    
    // Execute actions on targets
    for (const target of interpretation.targets) {
      try {
        await this.executeAction(
          interpretation.action,
          target,
          interpretation.parameters
        );
      } catch (error) {
        console.error(`Failed to execute action on ${target.name}:`, error);
        
        // Try fallback actions
        if (interpretation.fallbackActions) {
          for (const fallback of interpretation.fallbackActions) {
            try {
              await this.executeAction(fallback, target, interpretation.parameters);
              break;
            } catch (fallbackError) {
              console.error(`Fallback action ${fallback} also failed:`, fallbackError);
            }
          }
        }
      }
    }
    
    // Update context
    await this.updateContext(command);
    
    // Generate suggestions based on action
    await this.generateContextualSuggestions(command);
  }

  /**
   * Execute action on target
   */
  private async executeAction(
    action: string,
    target: CommandTarget,
    parameters: Record<string, any>
  ): Promise<void> {
    switch (target.type) {
      case 'device':
        await this.controlDevice(target.id, action, parameters);
        break;
      case 'room':
        await this.controlRoom(target.id, action, parameters);
        break;
      case 'group':
        await this.controlGroup(target.id, action, parameters);
        break;
      case 'scene':
        await this.activateScene(target.id, parameters);
        break;
      case 'automation':
        await this.triggerAutomation(target.id, parameters);
        break;
    }
  }

  /**
   * Control device
   */
  private async controlDevice(deviceId: string, action: string, parameters: any): Promise<void> {
    const device = protocolTranslationLayer.getDevice(deviceId);
    if (!device) throw new Error(`Device ${deviceId} not found`);
    
    const command = this.mapActionToDeviceCommand(action, parameters);
    await deviceCommunicationManager.queueRequest(
      deviceId,
      device.protocol,
      command,
      { priority: 'high' }
    );
  }

  /**
   * Control room
   */
  private async controlRoom(roomId: string, action: string, parameters: any): Promise<void> {
    const devices = protocolTranslationLayer.getAllDevices()
      .filter(device => device.room === roomId);
    
    for (const device of devices) {
      try {
        await this.controlDevice(device.id, action, parameters);
      } catch (error) {
        console.error(`Failed to control device ${device.name} in room ${roomId}:`, error);
      }
    }
  }

  /**
   * Generate visual feedback
   */
  private async generateVisualFeedback(command: MultimodalCommand): Promise<void> {
    const feedback: VisualFeedback[] = [];
    
    // Highlight affected devices
    for (const target of command.interpretation.targets) {
      feedback.push({
        type: 'highlight',
        target: target.id,
        content: { color: '#4CAF50', duration: 2000 },
      });
    }
    
    // Show confirmation animation
    if (command.type === 'combined') {
      feedback.push({
        type: 'animation',
        content: { type: 'success', message: 'Command executed' },
        duration: 1500,
      });
    }
    
    // Display notification
    feedback.push({
      type: 'notification',
      content: {
        title: 'Command Executed',
        message: `${command.interpretation.action} on ${command.interpretation.targets.map(t => t.name).join(', ')}`,
      },
      duration: 3000,
    });
    
    for (const fb of feedback) {
      this.visualFeedbackQueue.push(fb);
      this.emit('visualFeedback', fb);
    }
  }

  /**
   * Generate contextual suggestions
   */
  private async generateContextualSuggestions(command: MultimodalCommand): Promise<void> {
    const suggestions: ContextualSuggestion[] = [];
    
    // Suggest related actions
    if (command.interpretation.action === 'turn_on' && command.interpretation.targets[0]?.type === 'device') {
      const device = protocolTranslationLayer.getDevice(command.interpretation.targets[0].id);
      if (device?.type === 'light') {
        suggestions.push({
          id: this.generateId('suggestion'),
          type: 'action',
          suggestion: 'Adjust brightness to match time of day?',
          reason: 'Optimize lighting for current conditions',
          confidence: 0.8,
          priority: 'medium',
          actions: [{
            type: 'brightness',
            target: device.id,
            parameters: { level: this.getOptimalBrightness() },
            description: 'Set optimal brightness',
          }],
        });
      }
    }
    
    // Suggest automations
    if (this.commandHistory.size > 10) {
      const pattern = this.detectCommandPattern();
      if (pattern) {
        suggestions.push({
          id: this.generateId('suggestion'),
          type: 'automation',
          suggestion: `Create automation for ${pattern.description}?`,
          reason: 'You frequently perform this action',
          confidence: pattern.confidence,
          priority: 'high',
          actions: [{
            type: 'create_automation',
            target: 'automation_service',
            parameters: pattern.automation,
            description: 'Create suggested automation',
          }],
        });
      }
    }
    
    // Energy optimization suggestions
    const energyWaste = await this.detectEnergyWaste();
    if (energyWaste) {
      suggestions.push({
        id: this.generateId('suggestion'),
        type: 'optimization',
        suggestion: energyWaste.suggestion,
        reason: energyWaste.reason,
        confidence: energyWaste.confidence,
        priority: 'low',
        actions: energyWaste.actions,
      });
    }
    
    for (const suggestion of suggestions) {
      this.suggestions.set(suggestion.id, suggestion);
      this.emit('suggestionGenerated', suggestion);
    }
  }

  // Context tracking and monitoring

  /**
   * Initialize context tracking
   */
  private initializeContextTracking(): void {
    this.currentContext = {
      location: 'unknown',
      timeOfDay: this.getTimeOfDay(),
      occupancy: 0,
    };
  }

  /**
   * Start context monitoring
   */
  private startContextMonitoring(): void {
    setInterval(() => {
      this.updateEnvironmentalContext();
    }, 30000); // Update every 30 seconds
  }

  /**
   * Update environmental context
   */
  private async updateEnvironmentalContext(): Promise<void> {
    const context: EnvironmentalContext = {
      location: await this.detectUserLocation(),
      timeOfDay: this.getTimeOfDay(),
      weather: await this.getWeatherCondition(),
      temperature: await this.getAmbientTemperature(),
      lighting: await this.getAmbientLighting(),
      noise: await this.getNoiseLevel(),
      occupancy: await this.getOccupancy(),
    };
    
    this.currentContext = context;
    this.contextHistory.set(new Date().toISOString(), context);
    
    this.emit('contextUpdated', context);
  }

  /**
   * Get current visual context
   */
  private async getCurrentVisualContext(): Promise<VisualContext | undefined> {
    const cameras = visionService.getCameras();
    if (cameras.length === 0) return undefined;
    
    // Get scene from primary camera
    const primaryCamera = cameras[0];
    const scene = visionService.getSceneAnalysis(primaryCamera.id);
    if (!scene) return undefined;
    
    return {
      scene,
      // Additional visual context would be populated from vision service
    };
  }

  /**
   * Get current environmental context
   */
  private async getCurrentEnvironmentalContext(): Promise<EnvironmentalContext> {
    return this.currentContext || {
      location: 'unknown',
      timeOfDay: this.getTimeOfDay(),
    };
  }

  // Voice processing

  /**
   * Initialize voice processing
   */
  private initializeVoiceProcessing(): void {
    // Would initialize speech recognition and NLU models
    console.log('Initializing voice processing...');
  }

  /**
   * Recognize speech from audio
   */
  private async recognizeSpeech(audio: ArrayBuffer, metadata?: any): Promise<VoiceCommand> {
    // In production, would use speech recognition API
    return {
      id: this.generateId('voice'),
      text: 'turn on the lights',
      intent: 'turn_on',
      entities: [
        { type: 'device', value: 'lights', confidence: 0.9, position: { start: 12, end: 18 } }
      ],
      confidence: 0.85,
      timestamp: new Date(),
      language: 'en',
    };
  }

  // Subscription and event handling

  /**
   * Subscribe to vision service events
   */
  private subscribeToVisionService(): void {
    visionService.on('gestureRecognized', ({ person, gesture }) => {
      this.processGesture(gesture, person);
    });
    
    visionService.on('sceneAnalyzed', (analysis) => {
      this.updateScreenContext(analysis);
    });
  }

  /**
   * Update screen context from scene analysis
   */
  private updateScreenContext(analysis: SceneAnalysis): void {
    // Extract relevant screen context from visual analysis
    // This would be enhanced with actual screen capture analysis
  }

  // Helper methods for input fusion

  /**
   * Check for pending gestures
   */
  private checkPendingGestures(): DetectedGesture | null {
    const pendingGesture = this.pendingInputs.get('gesture');
    if (pendingGesture && Date.now() - pendingGesture.timestamp < this.fusionWindow) {
      this.pendingInputs.delete('gesture');
      return pendingGesture.gesture;
    }
    return null;
  }

  /**
   * Should wait for voice input
   */
  private shouldWaitForVoice(gesture: DetectedGesture): boolean {
    // Pointing and some other gestures should wait for voice
    return gesture.type === 'point' || gesture.type === 'circle';
  }

  /**
   * Add to pending inputs
   */
  private addToPendingInputs(type: string, input: any): void {
    this.pendingInputs.set(type, {
      ...input,
      timestamp: Date.now(),
    });
  }

  /**
   * Start fusion timer
   */
  private startFusionTimer(): void {
    if (this.fusionTimer) {
      clearTimeout(this.fusionTimer);
    }
    
    this.fusionTimer = setTimeout(() => {
      this.processPendingInputs();
    }, this.fusionWindow);
  }

  /**
   * Process pending inputs
   */
  private async processPendingInputs(): Promise<void> {
    const pendingGesture = this.pendingInputs.get('gesture');
    const pendingVoice = this.pendingInputs.get('voice');
    
    if (pendingGesture && !pendingVoice) {
      // Process gesture alone after timeout
      await this.processGesture(pendingGesture.gesture, pendingGesture.person);
    }
    
    this.pendingInputs.clear();
  }

  // Target resolution and disambiguation

  /**
   * Resolve targets from entities
   */
  private async resolveTargets(
    entities: VoiceEntity[],
    gesture?: DetectedGesture,
    context?: VisualContext
  ): Promise<CommandTarget[]> {
    const targets: CommandTarget[] = [];
    
    for (const entity of entities) {
      if (entity.type === 'device' || entity.type === 'room') {
        const resolved = await this.resolveEntityToTarget(entity, context);
        if (resolved) {
          targets.push(resolved);
        }
      }
    }
    
    // If gesture is pointing, use that as primary target
    if (gesture?.type === 'point' && context?.pointingTarget) {
      targets.unshift({
        type: 'device',
        id: context.pointingTarget.object,
        name: context.pointingTarget.object,
        confidence: gesture.confidence,
      });
    }
    
    return targets;
  }

  /**
   * Resolve entity to target
   */
  private async resolveEntityToTarget(
    entity: VoiceEntity,
    context?: VisualContext
  ): Promise<CommandTarget | null> {
    // Find matching devices
    const devices = protocolTranslationLayer.getAllDevices();
    const matches = devices.filter(device => 
      device.name.toLowerCase().includes(entity.value.toLowerCase()) ||
      device.type === entity.value.toLowerCase()
    );
    
    if (matches.length === 0) return null;
    
    if (matches.length === 1) {
      return {
        type: 'device',
        id: matches[0].id,
        name: matches[0].name,
        confidence: entity.confidence,
      };
    }
    
    // Multiple matches - use context to disambiguate
    const contextMatch = matches.find(device => 
      device.room === context?.scene.location
    );
    
    if (contextMatch) {
      return {
        type: 'device',
        id: contextMatch.id,
        name: contextMatch.name,
        confidence: entity.confidence * 0.9,
        alternativeTargets: matches
          .filter(d => d.id !== contextMatch.id)
          .map(d => ({ id: d.id, name: d.name, confidence: 0.5 })),
      };
    }
    
    // Return first match with alternatives
    return {
      type: 'device',
      id: matches[0].id,
      name: matches[0].name,
      confidence: entity.confidence * 0.7,
      alternativeTargets: matches.slice(1).map(d => ({
        id: d.id,
        name: d.name,
        confidence: 0.5,
      })),
    };
  }

  /**
   * Get gesture targets
   */
  private async getGestureTargets(
    gesture: DetectedGesture,
    context?: VisualContext
  ): Promise<CommandTarget[]> {
    if (gesture.type === 'point' && context?.pointingTarget) {
      return [{
        type: 'device',
        id: context.pointingTarget.object,
        name: context.pointingTarget.object,
        confidence: gesture.confidence,
      }];
    }
    
    // For other gestures, use current room
    if (context?.scene.location) {
      return [{
        type: 'room',
        id: context.scene.location,
        name: context.scene.location,
        confidence: 0.8,
      }];
    }
    
    return [];
  }

  // Utility methods

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private getTimeOfDay(): EnvironmentalContext['timeOfDay'] {
    const hour = new Date().getHours();
    if (hour < 12) return 'morning';
    if (hour < 17) return 'afternoon';
    if (hour < 21) return 'evening';
    return 'night';
  }

  private calculateConfidence(
    voice: VoiceCommand,
    gesture?: DetectedGesture,
    context?: VisualContext
  ): number {
    let confidence = voice.confidence;
    
    if (gesture) {
      // Combined inputs increase confidence
      confidence = Math.min(1, confidence * 1.2);
    }
    
    if (context) {
      // Context availability increases confidence
      confidence = Math.min(1, confidence * 1.1);
    }
    
    return confidence;
  }

  private calculateFusedConfidence(
    voice: VoiceCommand,
    gesture: DetectedGesture,
    interpretation: CommandInterpretation
  ): number {
    const avgInputConfidence = (voice.confidence + gesture.confidence) / 2;
    const ambiguityPenalty = interpretation.ambiguityScore * 0.3;
    return Math.max(0, Math.min(1, avgInputConfidence - ambiguityPenalty));
  }

  private mapGestureToAction(gesture: DetectedGesture): string {
    const gestureActionMap: Record<string, string> = {
      'thumbs_up': 'turn_on',
      'thumbs_down': 'turn_off',
      'swipe_up': 'increase',
      'swipe_down': 'decrease',
      'circle': 'cycle_scene',
      'stop': 'stop',
      'wave': 'activate',
    };
    
    return gestureActionMap[gesture.type] || 'unknown';
  }

  private extractParameters(entities: VoiceEntity[], gesture?: DetectedGesture): Record<string, any> {
    const params: Record<string, any> = {};
    
    for (const entity of entities) {
      if (entity.type === 'value') {
        params.value = entity.value;
      } else if (entity.type === 'color') {
        params.color = entity.value;
      } else if (entity.type === 'time') {
        params.time = entity.value;
      }
    }
    
    return params;
  }

  private extractGestureParameters(gesture: DetectedGesture): Record<string, any> {
    const params: Record<string, any> = {};
    
    if (gesture.direction) {
      params.direction = gesture.direction;
    }
    
    if (gesture.speed) {
      params.intensity = gesture.speed;
    }
    
    return params;
  }

  private combineIntents(voiceIntent: string, gestureType: string): CombinedIntent {
    // Logic to combine voice and gesture intents
    return {
      primary: voiceIntent,
      modifiers: [gestureType],
      confidence: 0.9,
      requiresClarification: false,
    };
  }

  private mergeTargets(voiceTargets: CommandTarget[], gestureTargets: CommandTarget[]): CommandTarget[] {
    // Gesture targets take precedence for spatial references
    if (gestureTargets.length > 0) {
      return gestureTargets;
    }
    return voiceTargets;
  }

  private async checkConstraints(
    action: string,
    targets: CommandTarget[],
    parameters: any
  ): Promise<CommandConstraint[]> {
    const constraints: CommandConstraint[] = [];
    
    // Check time constraints
    const hour = new Date().getHours();
    if (hour >= 22 || hour < 6) {
      constraints.push({
        type: 'time',
        constraint: 'quiet_hours',
        value: { start: 22, end: 6 },
        enforced: action === 'play_music',
      });
    }
    
    return constraints;
  }

  private getFallbackActions(action: string): string[] {
    const fallbacks: Record<string, string[]> = {
      'turn_on': ['activate', 'enable'],
      'turn_off': ['deactivate', 'disable'],
      'increase': ['raise', 'up'],
      'decrease': ['lower', 'down'],
    };
    
    return fallbacks[action] || [];
  }

  private needsConfirmation(action: string, targets: CommandTarget[]): boolean {
    // Critical actions need confirmation
    const criticalActions = ['delete', 'reset', 'emergency', 'security'];
    if (criticalActions.includes(action)) return true;
    
    // Multiple targets with low confidence need confirmation
    if (targets.length > 3 && targets.some(t => t.confidence < 0.7)) return true;
    
    return false;
  }

  private calculateAmbiguity(targets: CommandTarget[], parameters: any): number {
    let ambiguity = 0;
    
    // Check target ambiguity
    for (const target of targets) {
      if (target.alternativeTargets && target.alternativeTargets.length > 0) {
        ambiguity += 0.3;
      }
      if (target.confidence < 0.8) {
        ambiguity += 0.2;
      }
    }
    
    return Math.min(1, ambiguity);
  }

  private disambiguateTargets(
    targets: CommandTarget[],
    context?: VisualContext
  ): Promise<CommandTarget[]> {
    // Use context and history to disambiguate
    return Promise.resolve(targets);
  }

  private async requestConfirmation(command: MultimodalCommand): Promise<void> {
    this.emit('confirmationRequired', command);
  }

  private async updateContext(command: MultimodalCommand): Promise<void> {
    // Update context based on command execution
  }

  private mapActionToDeviceCommand(action: string, parameters: any): any {
    return { action, ...parameters };
  }

  private async controlGroup(groupId: string, action: string, parameters: any): Promise<void> {
    // Control device group
  }

  private async activateScene(sceneId: string, parameters: any): Promise<void> {
    this.emit('activateScene', { sceneId, parameters });
  }

  private async triggerAutomation(automationId: string, parameters: any): Promise<void> {
    this.emit('triggerAutomation', { automationId, parameters });
  }

  private getOptimalBrightness(): number {
    const hour = new Date().getHours();
    if (hour < 6 || hour > 22) return 20;
    if (hour < 9 || hour > 20) return 50;
    return 80;
  }

  private detectCommandPattern(): any {
    // Analyze command history for patterns
    return null;
  }

  private async detectEnergyWaste(): Promise<any> {
    // Detect energy waste from device states
    return null;
  }

  private async detectUserLocation(): Promise<string> {
    return 'living_room';
  }

  private async getWeatherCondition(): Promise<string> {
    return 'sunny';
  }

  private async getAmbientTemperature(): Promise<number> {
    return 22;
  }

  private async getAmbientLighting(): Promise<number> {
    return 500;
  }

  private async getNoiseLevel(): Promise<number> {
    return 45;
  }

  private async getOccupancy(): Promise<number> {
    const scenes = visionService.getCameras()
      .map(cam => visionService.getSceneAnalysis(cam.id))
      .filter(scene => scene !== undefined);
    
    return scenes.reduce((total, scene) => total + (scene?.occupancy.count || 0), 0);
  }

  // Public API

  /**
   * Start interaction session
   */
  public startSession(userId?: string): InteractionSession {
    const session: InteractionSession = {
      id: this.generateId('session'),
      userId,
      startTime: new Date(),
      commands: [],
      context: {
        initial: this.currentContext || { location: 'unknown', timeOfDay: this.getTimeOfDay() },
        current: this.currentContext || { location: 'unknown', timeOfDay: this.getTimeOfDay() },
      },
    };
    
    this.activeSession = session;
    this.emit('sessionStarted', session);
    return session;
  }

  /**
   * End interaction session
   */
  public endSession(satisfaction?: number): void {
    if (this.activeSession) {
      this.activeSession.endTime = new Date();
      this.activeSession.satisfaction = satisfaction;
      this.emit('sessionEnded', this.activeSession);
      this.activeSession = null;
    }
  }

  /**
   * Get command history
   */
  public getCommandHistory(): MultimodalCommand[] {
    return Array.from(this.commandHistory.values())
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  /**
   * Get suggestions
   */
  public getSuggestions(): ContextualSuggestion[] {
    return Array.from(this.suggestions.values())
      .sort((a, b) => {
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      });
  }

  /**
   * Accept suggestion
   */
  public async acceptSuggestion(suggestionId: string): Promise<boolean> {
    const suggestion = this.suggestions.get(suggestionId);
    if (!suggestion || !suggestion.actions) return false;
    
    for (const action of suggestion.actions) {
      try {
        await this.executeAction(action.type, {
          type: 'device',
          id: action.target,
          name: action.target,
          confidence: 1,
        }, action.parameters);
      } catch (error) {
        console.error(`Failed to execute suggestion action:`, error);
        return false;
      }
    }
    
    this.emit('suggestionAccepted', suggestion);
    return true;
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        commandHistory: Array.from(this.commandHistory.entries()).slice(-100),
        userPreferences: Array.from(this.userPreferences.entries()),
        commandPatterns: Array.from(this.commandPatterns.entries()),
      };
      await AsyncStorage.setItem('multimodal_service_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save multimodal service data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('multimodal_service_data');
      if (cached) {
        const data = JSON.parse(cached);
        this.commandHistory = new Map(data.commandHistory || []);
        this.userPreferences = new Map(data.userPreferences || []);
        this.commandPatterns = new Map(data.commandPatterns || []);
      }
    } catch (error) {
      console.error('Failed to load multimodal service data:', error);
    }
  }

  /**
   * Cleanup and destroy
   */
  public destroy(): void {
    if (this.fusionTimer) {
      clearTimeout(this.fusionTimer);
    }
    
    this.commandHistory.clear();
    this.contextHistory.clear();
    this.suggestions.clear();
    this.pendingInputs.clear();
    this.userPreferences.clear();
    this.commandPatterns.clear();
    
    this.removeAllListeners();
  }
}

export const multimodalService = new MultimodalInteractionService();
export default multimodalService;