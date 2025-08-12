/**
 * RS Connect AI Integration Service
 * Connects RSa AI with the main RS Connect backend
 */

import axios, { AxiosInstance } from 'axios';
import { EventEmitter } from 'events';
import { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';
import WebSocket from 'ws';

interface AICommand {
  id: string;
  userId: string;
  input: string;
  intent?: string;
  entities?: Record<string, any>;
  devices?: string[];
  response?: string;
  executed?: boolean;
  timestamp: Date;
}

interface AIRecommendation {
  id: string;
  type: 'automation' | 'optimization' | 'pattern' | 'alert';
  title: string;
  description: string;
  confidence: number;
  devices: string[];
  actions: any[];
  priority: 'low' | 'medium' | 'high';
}

interface VoicePattern {
  userId: string;
  pattern: string;
  frequency: number;
  lastUsed: Date;
  devices: string[];
  success: boolean;
}

export class AIIntegrationService extends EventEmitter {
  private aiClient: AxiosInstance;
  private wsClient: WebSocket | null = null;
  private io: SocketIOServer | null = null;
  private isConnected: boolean = false;
  private aiServerUrl: string;
  private wsUrl: string;

  constructor() {
    super();
    this.aiServerUrl = process.env.AI_SERVER_URL || 'http://localhost:3002';
    this.wsUrl = process.env.AI_WS_URL || 'ws://localhost:3002';
    
    // Initialize HTTP client for AI server
    this.aiClient = axios.create({
      baseURL: this.aiServerUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupErrorHandling();
  }

  /**
   * Initialize AI integration with Socket.IO server
   */
  public initialize(io: SocketIOServer): void {
    this.io = io;
    this.connectToAIServer();
    this.setupEventHandlers();
    logger.info('AI Integration Service initialized');
  }

  /**
   * Connect to RSa AI WebSocket server
   */
  private connectToAIServer(): void {
    try {
      this.wsClient = new WebSocket(this.wsUrl);

      this.wsClient.on('open', () => {
        this.isConnected = true;
        logger.info('Connected to RSa AI server');
        this.emit('ai:connected');
      });

      this.wsClient.on('message', (data: WebSocket.Data) => {
        this.handleAIMessage(data.toString());
      });

      this.wsClient.on('error', (error) => {
        logger.error('AI WebSocket error:', error);
        this.emit('ai:error', error);
      });

      this.wsClient.on('close', () => {
        this.isConnected = false;
        logger.warn('Disconnected from RSa AI server');
        this.emit('ai:disconnected');
        
        // Attempt reconnection after 5 seconds
        setTimeout(() => this.connectToAIServer(), 5000);
      });
    } catch (error) {
      logger.error('Failed to connect to AI server:', error);
    }
  }

  /**
   * Handle messages from AI server
   */
  private handleAIMessage(message: string): void {
    try {
      const data = JSON.parse(message);
      
      switch (data.type) {
        case 'device_control':
          this.handleDeviceControl(data);
          break;
        case 'recommendation':
          this.handleRecommendation(data);
          break;
        case 'pattern_detected':
          this.handlePatternDetection(data);
          break;
        case 'training_update':
          this.handleTrainingUpdate(data);
          break;
        default:
          logger.debug('Unknown AI message type:', data.type);
      }
    } catch (error) {
      logger.error('Error handling AI message:', error);
    }
  }

  /**
   * Process voice command through AI
   */
  public async processVoiceCommand(
    userId: string,
    input: string,
    context?: any
  ): Promise<any> {
    try {
      // Send to AI server for processing
      const response = await this.aiClient.post('/api/chat', {
        userId,
        message: input,
        context,
        sessionId: `user_${userId}`,
      });

      const { intent, entities, response: aiResponse, actions } = response.data;

      // Log command for learning
      await this.logAIInteraction({
        userId,
        input,
        intent,
        entities,
        response: aiResponse,
        success: true,
        timestamp: new Date(),
      });

      // Execute device actions if any
      if (actions && actions.length > 0) {
        await this.executeActions(userId, actions);
      }

      // Emit event for real-time updates
      if (this.io) {
        this.io.to(`user:${userId}`).emit('ai:command_processed', {
          input,
          response: aiResponse,
          actions,
          timestamp: new Date(),
        });
      }

      return {
        success: true,
        response: aiResponse,
        intent,
        entities,
        actions,
      };
    } catch (error) {
      logger.error('Error processing voice command:', error);
      
      await this.logAIInteraction({
        userId,
        input,
        success: false,
        error: error.message,
        timestamp: new Date(),
      });

      throw error;
    }
  }

  /**
   * Execute device control actions
   */
  private async executeActions(userId: string, actions: any[]): Promise<void> {
    for (const action of actions) {
      try {
        switch (action.type) {
          case 'device_control':
            await this.controlDevice(userId, action.deviceId, action.command);
            break;
          case 'scene_activation':
            await this.activateScene(userId, action.sceneId);
            break;
          case 'automation_trigger':
            await this.triggerAutomation(userId, action.automationId);
            break;
          default:
            logger.warn('Unknown action type:', action.type);
        }
      } catch (error) {
        logger.error('Error executing action:', error);
      }
    }
  }

  /**
   * Control a device through the main API
   */
  private async controlDevice(
    userId: string,
    deviceId: string,
    command: any
  ): Promise<void> {
    try {
      // Update device state in database
      const device = await prisma.device.update({
        where: { id: deviceId },
        data: {
          state: command,
          lastUpdated: new Date(),
        },
        include: {
          room: {
            include: {
              home: true,
            },
          },
        },
      });

      // Verify user has access to this device
      if (device.room.home.userId !== userId) {
        throw new Error('Unauthorized device access');
      }

      // Emit real-time update
      if (this.io) {
        this.io.to(`device:${deviceId}`).emit('device:updated', {
          deviceId,
          state: command,
          timestamp: new Date(),
        });
      }

      // Log successful control
      await prisma.event.create({
        data: {
          type: 'DEVICE_CONTROLLED',
          data: {
            deviceId,
            command,
            source: 'AI_VOICE',
          },
          userId,
        },
      });
    } catch (error) {
      logger.error('Error controlling device:', error);
      throw error;
    }
  }

  /**
   * Get AI recommendations for user
   */
  public async getRecommendations(userId: string): Promise<AIRecommendation[]> {
    try {
      // Get user's devices and usage patterns
      const userHomes = await prisma.home.findMany({
        where: { userId },
        include: {
          rooms: {
            include: {
              devices: true,
            },
          },
        },
      });

      // Get recent events for pattern analysis
      const recentEvents = await prisma.event.findMany({
        where: {
          userId,
          createdAt: {
            gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      // Request recommendations from AI server
      const response = await this.aiClient.post('/api/recommendations', {
        userId,
        homes: userHomes,
        events: recentEvents,
      });

      const recommendations = response.data.recommendations as AIRecommendation[];

      // Store recommendations for analytics
      for (const rec of recommendations) {
        await prisma.event.create({
          data: {
            type: 'AI_RECOMMENDATION',
            data: rec,
            userId,
          },
        });
      }

      return recommendations;
    } catch (error) {
      logger.error('Error getting AI recommendations:', error);
      return [];
    }
  }

  /**
   * Train AI with user feedback
   */
  public async trainWithFeedback(
    userId: string,
    commandId: string,
    feedback: 'positive' | 'negative',
    correction?: string
  ): Promise<void> {
    try {
      // Send feedback to AI server
      await this.aiClient.post('/api/train', {
        userId,
        commandId,
        feedback,
        correction,
        timestamp: new Date(),
      });

      // Log training data
      await prisma.event.create({
        data: {
          type: 'AI_TRAINING_FEEDBACK',
          data: {
            commandId,
            feedback,
            correction,
          },
          userId,
        },
      });

      logger.info(`AI training feedback received: ${feedback} for command ${commandId}`);
    } catch (error) {
      logger.error('Error training AI:', error);
    }
  }

  /**
   * Analyze user patterns for automation suggestions
   */
  public async analyzePatterns(userId: string): Promise<VoicePattern[]> {
    try {
      // Get user's command history
      const commandHistory = await prisma.event.findMany({
        where: {
          userId,
          type: 'DEVICE_CONTROLLED',
          data: {
            path: ['source'],
            equals: 'AI_VOICE',
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 500,
      });

      // Send to AI for pattern analysis
      const response = await this.aiClient.post('/api/analyze-patterns', {
        userId,
        commands: commandHistory,
      });

      const patterns = response.data.patterns as VoicePattern[];

      // Store patterns for future use
      for (const pattern of patterns) {
        await prisma.event.create({
          data: {
            type: 'AI_PATTERN_DETECTED',
            data: pattern,
            userId,
          },
        });
      }

      return patterns;
    } catch (error) {
      logger.error('Error analyzing patterns:', error);
      return [];
    }
  }

  /**
   * Handle device control from AI
   */
  private async handleDeviceControl(data: any): Promise<void> {
    try {
      await this.controlDevice(data.userId, data.deviceId, data.command);
    } catch (error) {
      logger.error('Error handling device control from AI:', error);
    }
  }

  /**
   * Handle AI recommendations
   */
  private async handleRecommendation(data: any): Promise<void> {
    try {
      if (this.io) {
        this.io.to(`user:${data.userId}`).emit('ai:recommendation', data.recommendation);
      }
    } catch (error) {
      logger.error('Error handling AI recommendation:', error);
    }
  }

  /**
   * Handle pattern detection
   */
  private async handlePatternDetection(data: any): Promise<void> {
    try {
      await prisma.event.create({
        data: {
          type: 'AI_PATTERN_DETECTED',
          data: data.pattern,
          userId: data.userId,
        },
      });

      if (this.io) {
        this.io.to(`user:${data.userId}`).emit('ai:pattern_detected', data.pattern);
      }
    } catch (error) {
      logger.error('Error handling pattern detection:', error);
    }
  }

  /**
   * Handle training updates
   */
  private async handleTrainingUpdate(data: any): Promise<void> {
    logger.info('AI training update:', data);
  }

  /**
   * Activate a scene
   */
  private async activateScene(userId: string, sceneId: string): Promise<void> {
    try {
      const scene = await prisma.scene.findUnique({
        where: { id: sceneId },
        include: {
          home: true,
          devices: true,
        },
      });

      if (!scene || scene.home.userId !== userId) {
        throw new Error('Scene not found or unauthorized');
      }

      // Apply scene to all devices
      for (const device of scene.devices) {
        await this.controlDevice(userId, device.id, scene.deviceStates[device.id]);
      }

      // Log scene activation
      await prisma.event.create({
        data: {
          type: 'SCENE_ACTIVATED',
          data: {
            sceneId,
            source: 'AI_VOICE',
          },
          userId,
        },
      });
    } catch (error) {
      logger.error('Error activating scene:', error);
      throw error;
    }
  }

  /**
   * Trigger an automation
   */
  private async triggerAutomation(userId: string, automationId: string): Promise<void> {
    try {
      const automation = await prisma.automation.findUnique({
        where: { id: automationId },
        include: {
          home: true,
        },
      });

      if (!automation || automation.home.userId !== userId) {
        throw new Error('Automation not found or unauthorized');
      }

      // Execute automation actions
      for (const action of automation.actions as any[]) {
        if (action.type === 'device_control') {
          await this.controlDevice(userId, action.deviceId, action.command);
        }
      }

      // Log automation trigger
      await prisma.event.create({
        data: {
          type: 'AUTOMATION_TRIGGERED',
          data: {
            automationId,
            source: 'AI_VOICE',
          },
          userId,
        },
      });
    } catch (error) {
      logger.error('Error triggering automation:', error);
      throw error;
    }
  }

  /**
   * Log AI interaction
   */
  private async logAIInteraction(data: any): Promise<void> {
    try {
      await prisma.event.create({
        data: {
          type: 'AI_INTERACTION',
          data,
          userId: data.userId,
        },
      });
    } catch (error) {
      logger.error('Error logging AI interaction:', error);
    }
  }

  /**
   * Setup error handling
   */
  private setupErrorHandling(): void {
    this.aiClient.interceptors.response.use(
      (response) => response,
      (error) => {
        logger.error('AI API error:', error.message);
        return Promise.reject(error);
      }
    );
  }

  /**
   * Setup event handlers
   */
  private setupEventHandlers(): void {
    this.on('ai:connected', () => {
      if (this.io) {
        this.io.emit('ai:status', { connected: true });
      }
    });

    this.on('ai:disconnected', () => {
      if (this.io) {
        this.io.emit('ai:status', { connected: false });
      }
    });
  }

  /**
   * Cleanup resources
   */
  public cleanup(): void {
    if (this.wsClient) {
      this.wsClient.close();
    }
    this.removeAllListeners();
  }
}

// Export singleton instance
export const aiIntegration = new AIIntegrationService();