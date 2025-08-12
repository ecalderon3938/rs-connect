/**
 * AI Service for RS Connect React Native App
 * Handles voice commands, recommendations, and AI interactions
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import Voice from '@react-native-voice/voice';
import { developmentConfig } from '../config/development';
import { unifiedAI } from './ai';

const API_BASE_URL = developmentConfig.apiBaseUrl;

export interface VoiceCommandResult {
  success: boolean;
  response: string;
  intent?: string;
  entities?: Record<string, any>;
  actions?: any[];
}

export interface AIRecommendation {
  id: string;
  type: 'automation' | 'optimization' | 'pattern' | 'alert';
  title: string;
  description: string;
  confidence: number;
  devices: string[];
  actions: any[];
  priority: 'low' | 'medium' | 'high';
}

export interface AIInsight {
  stats: {
    totalCommands: number;
    successRate: number;
    mostUsedIntents: Record<string, number>;
    peakUsageHours: number[];
  };
  recentInteractions: any[];
  patterns: any[];
  recommendations: any[];
}

class AIService {
  private isListening: boolean = false;
  private voiceHandlers: Map<string, Function[]> = new Map();
  private authToken: string | null = null;

  constructor() {
    this.initializeVoice();
    this.loadAuthToken();
  }

  /**
   * Initialize voice recognition
   */
  private async initializeVoice() {
    try {
      Voice.onSpeechStart = this.onSpeechStart.bind(this);
      Voice.onSpeechEnd = this.onSpeechEnd.bind(this);
      Voice.onSpeechResults = this.onSpeechResults.bind(this);
      Voice.onSpeechError = this.onSpeechError.bind(this);
      Voice.onSpeechPartialResults = this.onSpeechPartialResults.bind(this);
    } catch (error) {
      console.error('Failed to initialize voice recognition:', error);
    }
  }

  /**
   * Load auth token from storage
   */
  private async loadAuthToken() {
    try {
      this.authToken = await AsyncStorage.getItem('authToken');
    } catch (error) {
      console.error('Failed to load auth token:', error);
    }
  }

  /**
   * Start voice recognition
   */
  public async startListening(language: string = 'en-US'): Promise<void> {
    try {
      if (this.isListening) {
        await this.stopListening();
      }

      await Voice.start(language);
      this.isListening = true;
      this.emit('voiceStart');
    } catch (error) {
      console.error('Failed to start voice recognition:', error);
      throw error;
    }
  }

  /**
   * Stop voice recognition
   */
  public async stopListening(): Promise<void> {
    try {
      await Voice.stop();
      this.isListening = false;
      this.emit('voiceEnd');
    } catch (error) {
      console.error('Failed to stop voice recognition:', error);
    }
  }

  /**
   * Cancel voice recognition
   */
  public async cancelListening(): Promise<void> {
    try {
      await Voice.cancel();
      this.isListening = false;
      this.emit('voiceCancel');
    } catch (error) {
      console.error('Failed to cancel voice recognition:', error);
    }
  }

  /**
   * Process voice command with advanced AI integration
   */
  public async processVoiceCommand(
    input: string,
    context?: any
  ): Promise<VoiceCommandResult> {
    try {
      // Use unified AI system for enhanced processing
      const aiResult = await unifiedAI.processCommand(input, {
        ...context,
        triggerType: 'voice',
      });

      // Convert to legacy format for compatibility
      const result: VoiceCommandResult = {
        success: aiResult.success,
        response: aiResult.response,
        intent: aiResult.source,
        entities: {},
        actions: aiResult.actions,
      };

      // Emit enhanced events
      this.emit('commandProcessed', {
        ...result,
        confidence: aiResult.confidence,
        followUp: aiResult.followUp,
        learning: aiResult.learning,
      });

      return result;
    } catch (error) {
      console.error('Voice command processing error:', error);
      
      // Fallback to basic processing
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/ai/voice-command`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.authToken}`,
          },
          body: JSON.stringify({ input, context }),
        });

        if (!response.ok) {
          throw new Error('Failed to process voice command');
        }

        const result = await response.json();
        return result;
      } catch (fallbackError) {
        console.error('Fallback processing also failed:', fallbackError);
        throw error;
      }
    }
  }

  /**
   * Get AI recommendations with enhanced intelligence
   */
  public async getRecommendations(): Promise<AIRecommendation[]> {
    try {
      // Get intelligent recommendations from unified AI system
      const intelligentRecommendations = await unifiedAI.getIntelligentRecommendations();
      
      // Convert to legacy format for compatibility
      const recommendations: AIRecommendation[] = intelligentRecommendations.map(rec => ({
        id: rec.id,
        type: rec.type as any,
        title: rec.title,
        description: rec.description,
        confidence: rec.confidence,
        devices: rec.actions.map(action => action.deviceId).filter(Boolean),
        actions: rec.actions,
        priority: rec.priority,
      }));

      return recommendations;
    } catch (error) {
      console.error('Failed to get enhanced recommendations, falling back:', error);
      
      // Fallback to basic recommendations
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/ai/recommendations`, {
          headers: {
            'Authorization': `Bearer ${this.authToken}`,
          },
        });

        if (!response.ok) {
          throw new Error('Failed to get recommendations');
        }

        const data = await response.json();
        return data.recommendations;
      } catch (fallbackError) {
        console.error('Failed to get AI recommendations:', fallbackError);
        return [];
      }
    }
  }

  /**
   * Provide training feedback
   */
  public async trainWithFeedback(
    commandId: string,
    feedback: 'positive' | 'negative',
    correction?: string
  ): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ai/train`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ commandId, feedback, correction }),
      });

      if (!response.ok) {
        throw new Error('Failed to submit training feedback');
      }
    } catch (error) {
      console.error('Training feedback error:', error);
    }
  }

  /**
   * Natural language search for devices
   */
  public async naturalSearch(query: string): Promise<any> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ai/natural-search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ query }),
      });

      if (!response.ok) {
        throw new Error('Failed to perform natural search');
      }

      return await response.json();
    } catch (error) {
      console.error('Natural search error:', error);
      throw error;
    }
  }

  /**
   * Get AI insights
   */
  public async getInsights(): Promise<AIInsight> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ai/insights`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to get AI insights');
      }

      const data = await response.json();
      return data.insights;
    } catch (error) {
      console.error('Failed to get AI insights:', error);
      throw error;
    }
  }

  /**
   * Execute complex scene command
   */
  public async executeSceneCommand(
    command: string,
    devices?: string[]
  ): Promise<VoiceCommandResult> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ai/scene-command`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ command, devices }),
      });

      if (!response.ok) {
        throw new Error('Failed to execute scene command');
      }

      return await response.json();
    } catch (error) {
      console.error('Scene command error:', error);
      throw error;
    }
  }

  /**
   * Get voice command history
   */
  public async getVoiceHistory(limit: number = 50, offset: number = 0): Promise<any> {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/ai/voice-history?limit=${limit}&offset=${offset}`,
        {
          headers: {
            'Authorization': `Bearer ${this.authToken}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error('Failed to get voice history');
      }

      return await response.json();
    } catch (error) {
      console.error('Voice history error:', error);
      throw error;
    }
  }

  /**
   * Update conversation context
   */
  public async updateContext(context: any): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ai/context-update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({ context }),
      });

      if (!response.ok) {
        throw new Error('Failed to update context');
      }
    } catch (error) {
      console.error('Context update error:', error);
    }
  }

  // Voice event handlers
  private onSpeechStart(e: any) {
    console.log('Speech started');
    this.emit('speechStart', e);
  }

  private onSpeechEnd(e: any) {
    console.log('Speech ended');
    this.emit('speechEnd', e);
  }

  private onSpeechResults(e: any) {
    console.log('Speech results:', e.value);
    if (e.value && e.value.length > 0) {
      const transcript = e.value[0];
      this.emit('speechResults', transcript);
      
      // Automatically process the command
      this.processVoiceCommand(transcript)
        .then(result => {
          this.emit('commandProcessed', result);
        })
        .catch(error => {
          this.emit('commandError', error);
        });
    }
  }

  private onSpeechPartialResults(e: any) {
    console.log('Partial results:', e.value);
    if (e.value && e.value.length > 0) {
      this.emit('speechPartialResults', e.value[0]);
    }
  }

  private onSpeechError(e: any) {
    console.error('Speech error:', e.error);
    this.emit('speechError', e.error);
    this.isListening = false;
  }

  // Event emitter functionality
  public on(event: string, handler: Function) {
    if (!this.voiceHandlers.has(event)) {
      this.voiceHandlers.set(event, []);
    }
    this.voiceHandlers.get(event)!.push(handler);
  }

  public off(event: string, handler: Function) {
    const handlers = this.voiceHandlers.get(event);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  private emit(event: string, ...args: any[]) {
    const handlers = this.voiceHandlers.get(event);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(...args);
        } catch (error) {
          console.error(`Error in ${event} handler:`, error);
        }
      });
    }
  }

  /**
   * Check if voice recognition is available
   */
  public async isAvailable(): Promise<boolean> {
    try {
      const available = await Voice.isAvailable();
      return available;
    } catch (error) {
      console.error('Voice availability check failed:', error);
      return false;
    }
  }

  /**
   * Get supported languages
   */
  public async getSupportedLanguages(): Promise<string[]> {
    try {
      const languages = await Voice.getSpeechRecognitionServices();
      return languages || ['en-US'];
    } catch (error) {
      console.error('Failed to get supported languages:', error);
      return ['en-US'];
    }
  }

  /**
   * Cleanup resources
   */
  public async destroy() {
    try {
      await Voice.destroy();
      this.voiceHandlers.clear();
    } catch (error) {
      console.error('Failed to destroy voice service:', error);
    }
  }
}

// Export singleton instance
export const aiService = new AIService();
export default aiService;