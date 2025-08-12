import NodeCache from 'node-cache';
import { SessionContext, Message, Intent } from '../types';
import { Logger } from '../utils/Logger';

export class ContextManager {
  private cache: NodeCache;
  private logger: Logger;
  private maxHistoryLength: number = 10;

  constructor() {
    this.cache = new NodeCache({ stdTTL: 3600, checkperiod: 120 });
    this.logger = new Logger('ContextManager');
  }

  updateContext(context: SessionContext, message: Message, intent: Intent): void {
    context.history.push(message);
    
    if (context.history.length > this.maxHistoryLength) {
      context.history = context.history.slice(-this.maxHistoryLength);
    }
    
    this.cache.set(context.sessionId, context);
    
    this.logger.debug('Context updated', { 
      sessionId: context.sessionId, 
      historyLength: context.history.length 
    });
  }

  getContext(sessionId: string): SessionContext | undefined {
    return this.cache.get<SessionContext>(sessionId);
  }

  clearContext(sessionId: string): void {
    this.cache.del(sessionId);
    this.logger.debug('Context cleared', { sessionId });
  }

  getRecentIntents(context: SessionContext, count: number = 3): Intent[] {
    return context.history
      .slice(-count)
      .map(msg => msg.intent)
      .filter((intent): intent is Intent => intent !== undefined);
  }

  hasRecentIntent(context: SessionContext, intentName: string, withinMessages: number = 5): boolean {
    const recentMessages = context.history.slice(-withinMessages);
    return recentMessages.some(msg => msg.intent?.name === intentName);
  }

  getLastDeviceInteraction(context: SessionContext): { deviceId?: string; action?: string } | null {
    for (let i = context.history.length - 1; i >= 0; i--) {
      const message = context.history[i];
      if (message.intent?.entities?.deviceId) {
        return {
          deviceId: message.intent.entities.deviceId,
          action: message.intent.entities.action
        };
      }
    }
    return null;
  }

  extractUserPreferences(context: SessionContext): void {
    const recentIntents = this.getRecentIntents(context, 10);
    
    const intentCounts = recentIntents.reduce((acc, intent) => {
      acc[intent.name] = (acc[intent.name] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const locations = context.history
      .map(msg => msg.intent?.entities?.location)
      .filter(Boolean);
    
    if (locations.length > 0) {
      const mostCommonLocation = this.getMostCommon(locations);
      if (context.preferences) {
        context.preferences.defaultLocation = mostCommonLocation;
      }
    }
    
    this.logger.debug('Extracted preferences', { 
      sessionId: context.sessionId,
      preferences: context.preferences 
    });
  }

  private getMostCommon<T>(arr: T[]): T {
    const counts = new Map<T, number>();
    for (const item of arr) {
      counts.set(item, (counts.get(item) || 0) + 1);
    }
    
    let maxCount = 0;
    let mostCommon = arr[0];
    
    counts.forEach((count, item) => {
      if (count > maxCount) {
        maxCount = count;
        mostCommon = item;
      }
    });
    
    return mostCommon;
  }

  getAllSessions(): string[] {
    return this.cache.keys();
  }

  cleanupExpiredSessions(): void {
    const expiredKeys = this.cache.keys().filter(key => !this.cache.has(key));
    this.logger.info(`Cleaned up ${expiredKeys.length} expired sessions`);
  }
}