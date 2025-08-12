/**
 * Advanced Natural Language Processing Service for RS Connect
 * Handles conversation memory, context awareness, multi-step commands, and intent recognition
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { developmentConfig } from '../../config/development';

const API_BASE_URL = developmentConfig.apiBaseUrl;

export interface ConversationContext {
  id: string;
  userId: string;
  sessionId: string;
  startTime: Date;
  lastInteraction: Date;
  messages: ConversationMessage[];
  activeIntents: IntentContext[];
  entityMemory: EntityMemory;
  preferences: UserPreferences;
  currentRoom?: string;
  currentDevices?: string[];
  multiStepCommand?: MultiStepCommand;
}

export interface ConversationMessage {
  id: string;
  timestamp: Date;
  type: 'user' | 'assistant' | 'system';
  content: string;
  intent?: string;
  entities?: Record<string, any>;
  confidence?: number;
  response?: string;
  actions?: any[];
  metadata?: Record<string, any>;
}

export interface IntentContext {
  intent: string;
  confidence: number;
  entities: Record<string, any>;
  clarificationNeeded?: boolean;
  clarificationQuestions?: string[];
  requiredEntities?: string[];
  optionalEntities?: string[];
  expiresAt?: Date;
}

export interface EntityMemory {
  locations: Record<string, {
    room: string;
    aliases: string[];
    lastMentioned: Date;
  }>;
  devices: Record<string, {
    id: string;
    name: string;
    type: string;
    room: string;
    aliases: string[];
    lastMentioned: Date;
    preferredSettings: Record<string, any>;
  }>;
  preferences: Record<string, {
    value: any;
    confidence: number;
    lastUpdated: Date;
  }>;
  routines: Record<string, {
    name: string;
    steps: any[];
    triggers: string[];
    lastUsed: Date;
  }>;
}

export interface UserPreferences {
  language: string;
  responseStyle: 'concise' | 'detailed' | 'casual' | 'formal';
  confirmationLevel: 'none' | 'minimal' | 'always';
  defaultRoom?: string;
  voiceSettings: {
    speakResponses: boolean;
    voice: string;
    speed: number;
  };
  privacySettings: {
    rememberPreferences: boolean;
    shareUsageData: boolean;
  };
}

export interface MultiStepCommand {
  id: string;
  originalCommand: string;
  steps: CommandStep[];
  currentStep: number;
  context: Record<string, any>;
  createdAt: Date;
  expiresAt: Date;
  reminderScheduled?: Date;
}

export interface CommandStep {
  id: string;
  description: string;
  intent: string;
  entities: Record<string, any>;
  actions: any[];
  condition?: string;
  delay?: number; // milliseconds
  status: 'pending' | 'executing' | 'completed' | 'failed' | 'skipped';
  executedAt?: Date;
  result?: any;
}

export interface IntentRecognitionResult {
  intent: string;
  confidence: number;
  entities: Record<string, any>;
  clarificationNeeded: boolean;
  clarificationMessage?: string;
  suggestedActions?: any[];
  contextualInfo?: {
    ambiguousEntities: string[];
    missingEntities: string[];
    conflictingEntities: string[];
  };
}

export interface ProactiveSuggestion {
  id: string;
  type: 'pattern_based' | 'time_based' | 'context_based' | 'energy_optimization';
  title: string;
  message: string;
  confidence: number;
  trigger: {
    type: string;
    conditions: Record<string, any>;
  };
  suggestedCommand: string;
  expectedResponse: string;
  expiresAt: Date;
  priority: 'low' | 'medium' | 'high';
}

class NLPService {
  private authToken: string | null = null;
  private currentContext: ConversationContext | null = null;
  private contextHistory: ConversationContext[] = [];
  private proactiveSuggestions: ProactiveSuggestion[] = [];
  private entityCache: Map<string, any> = new Map();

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
      await this.loadConversationHistory();
      await this.startProactiveSuggestionEngine();
    } catch (error) {
      console.error('Failed to initialize NLP service:', error);
    }
  }

  /**
   * Start a new conversation session
   */
  public async startConversation(
    userId: string,
    initialContext?: {
      room?: string;
      devices?: string[];
      preferences?: Partial<UserPreferences>;
    }
  ): Promise<ConversationContext> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/nlp/start-conversation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          userId,
          initialContext,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to start conversation');
      }

      const data = await response.json();
      this.currentContext = data.context;
      return this.currentContext;
    } catch (error) {
      console.error('Failed to start conversation:', error);
      throw error;
    }
  }

  /**
   * Process natural language input with advanced context awareness
   */
  public async processInput(
    input: string,
    context?: {
      room?: string;
      devices?: string[];
      metadata?: Record<string, any>;
    }
  ): Promise<{
    intent: IntentRecognitionResult;
    response: string;
    actions: any[];
    contextUpdated: boolean;
    multiStepCommand?: MultiStepCommand;
    clarificationNeeded: boolean;
    suggestions?: string[];
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/nlp/process`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          input,
          contextId: this.currentContext?.id,
          additionalContext: context,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to process input');
      }

      const result = await response.json();
      
      // Update local context
      if (result.contextUpdated && result.updatedContext) {
        this.currentContext = result.updatedContext;
        await this.saveConversationContext();
      }

      return result;
    } catch (error) {
      console.error('Failed to process input:', error);
      throw error;
    }
  }

  /**
   * Handle multi-step command processing
   */
  public async processMultiStepCommand(input: string): Promise<{
    command: MultiStepCommand;
    firstStepResponse: string;
    totalSteps: number;
    estimatedDuration: number;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/nlp/multi-step-command`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          input,
          contextId: this.currentContext?.id,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to process multi-step command');
      }

      const result = await response.json();
      
      // Update context with multi-step command
      if (this.currentContext) {
        this.currentContext.multiStepCommand = result.command;
        await this.saveConversationContext();
      }

      return result;
    } catch (error) {
      console.error('Failed to process multi-step command:', error);
      throw error;
    }
  }

  /**
   * Continue multi-step command execution
   */
  public async continueMultiStepCommand(
    commandId: string,
    userResponse?: string
  ): Promise<{
    currentStep: CommandStep;
    stepResponse: string;
    isComplete: boolean;
    nextStepPreview?: string;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/nlp/continue-multi-step`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          commandId,
          userResponse,
          contextId: this.currentContext?.id,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to continue multi-step command');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to continue multi-step command:', error);
      throw error;
    }
  }

  /**
   * Request clarification for ambiguous input
   */
  public async requestClarification(
    originalInput: string,
    ambiguity: {
      type: 'ambiguous_device' | 'ambiguous_room' | 'missing_parameter' | 'conflicting_intent';
      options: string[];
      question: string;
    }
  ): Promise<{
    clarificationId: string;
    question: string;
    options: Array<{
      text: string;
      value: any;
      confidence: number;
    }>;
    suggestedResponse?: string;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/nlp/request-clarification`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          originalInput,
          ambiguity,
          contextId: this.currentContext?.id,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to request clarification');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to request clarification:', error);
      throw error;
    }
  }

  /**
   * Respond to clarification request
   */
  public async respondToClarification(
    clarificationId: string,
    response: string | any
  ): Promise<{
    intent: IntentRecognitionResult;
    response: string;
    actions: any[];
    resolved: boolean;
  }> {
    try {
      const apiResponse = await fetch(`${API_BASE_URL}/api/v1/nlp/clarification-response`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          clarificationId,
          response,
          contextId: this.currentContext?.id,
        }),
      });

      if (!apiResponse.ok) {
        throw new Error('Failed to respond to clarification');
      }

      return await apiResponse.json();
    } catch (error) {
      console.error('Failed to respond to clarification:', error);
      throw error;
    }
  }

  /**
   * Get proactive suggestions based on patterns and context
   */
  public async getProactiveSuggestions(): Promise<ProactiveSuggestion[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/nlp/proactive-suggestions`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get proactive suggestions');
      }

      const data = await response.json();
      this.proactiveSuggestions = data.suggestions;
      return this.proactiveSuggestions;
    } catch (error) {
      console.error('Failed to get proactive suggestions:', error);
      return [];
    }
  }

  /**
   * Update conversation context with new information
   */
  public async updateContext(
    updates: {
      room?: string;
      devices?: string[];
      preferences?: Partial<UserPreferences>;
      entityMemory?: Partial<EntityMemory>;
    }
  ): Promise<void> {
    try {
      if (!this.currentContext) {
        throw new Error('No active conversation context');
      }

      const response = await fetch(`${API_BASE_URL}/api/v1/nlp/update-context`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          contextId: this.currentContext.id,
          updates,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update context');
      }

      const data = await response.json();
      this.currentContext = data.context;
      await this.saveConversationContext();
    } catch (error) {
      console.error('Failed to update context:', error);
    }
  }

  /**
   * Learn from user corrections and feedback
   */
  public async learnFromCorrection(
    originalInput: string,
    incorrectInterpretation: any,
    correctInterpretation: any,
    feedback: string
  ): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/nlp/learn-correction`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          originalInput,
          incorrectInterpretation,
          correctInterpretation,
          feedback,
          contextId: this.currentContext?.id,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to learn from correction');
      }
    } catch (error) {
      console.error('Failed to learn from correction:', error);
    }
  }

  /**
   * Get conversation history
   */
  public async getConversationHistory(
    limit: number = 50,
    offset: number = 0
  ): Promise<ConversationMessage[]> {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/nlp/conversation-history?limit=${limit}&offset=${offset}`,
        {
          headers: {
            'Authorization': `Bearer ${this.authToken}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error('Failed to get conversation history');
      }

      const data = await response.json();
      return data.messages;
    } catch (error) {
      console.error('Failed to get conversation history:', error);
      return [];
    }
  }

  /**
   * Search conversation history
   */
  public async searchConversationHistory(
    query: string,
    filters?: {
      dateRange?: { start: Date; end: Date };
      intent?: string;
      room?: string;
    }
  ): Promise<ConversationMessage[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/nlp/search-history`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          query,
          filters,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to search conversation history');
      }

      const data = await response.json();
      return data.messages;
    } catch (error) {
      console.error('Failed to search conversation history:', error);
      return [];
    }
  }

  /**
   * Get intent suggestions based on partial input
   */
  public async getIntentSuggestions(
    partialInput: string
  ): Promise<Array<{
    intent: string;
    completion: string;
    confidence: number;
    example: string;
  }>> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/nlp/intent-suggestions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          partialInput,
          contextId: this.currentContext?.id,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get intent suggestions');
      }

      const data = await response.json();
      return data.suggestions;
    } catch (error) {
      console.error('Failed to get intent suggestions:', error);
      return [];
    }
  }

  /**
   * End current conversation session
   */
  public async endConversation(): Promise<void> {
    try {
      if (!this.currentContext) {
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/v1/nlp/end-conversation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          contextId: this.currentContext.id,
        }),
      });

      if (response.ok) {
        // Archive current context
        this.contextHistory.push(this.currentContext);
        this.currentContext = null;
        await this.saveConversationContext();
      }
    } catch (error) {
      console.error('Failed to end conversation:', error);
    }
  }

  // Private helper methods
  private async loadConversationHistory(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('nlp_conversation_context');
      if (cached) {
        const data = JSON.parse(cached);
        this.currentContext = data.currentContext;
        this.contextHistory = data.contextHistory || [];
      }
    } catch (error) {
      console.error('Failed to load conversation history:', error);
    }
  }

  private async saveConversationContext(): Promise<void> {
    try {
      const data = {
        currentContext: this.currentContext,
        contextHistory: this.contextHistory.slice(-10), // Keep last 10 sessions
      };
      await AsyncStorage.setItem('nlp_conversation_context', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save conversation context:', error);
    }
  }

  private async startProactiveSuggestionEngine(): Promise<void> {
    // Periodically check for proactive suggestions
    setInterval(async () => {
      try {
        await this.getProactiveSuggestions();
      } catch (error) {
        console.error('Proactive suggestion engine error:', error);
      }
    }, 2 * 60 * 1000); // Every 2 minutes
  }

  // Getters for current state
  public getCurrentContext(): ConversationContext | null {
    return this.currentContext;
  }

  public getContextHistory(): ConversationContext[] {
    return this.contextHistory;
  }

  public getCachedSuggestions(): ProactiveSuggestion[] {
    return this.proactiveSuggestions;
  }

  /**
   * Clear all conversation data
   */
  public async clearAllData(): Promise<void> {
    try {
      await AsyncStorage.removeItem('nlp_conversation_context');
      this.currentContext = null;
      this.contextHistory = [];
      this.proactiveSuggestions = [];
      this.entityCache.clear();
    } catch (error) {
      console.error('Failed to clear NLP data:', error);
    }
  }
}

// Export singleton instance
export const nlpService = new NLPService();
export default nlpService;