import { EventEmitter } from 'eventemitter3';
import { RSConnectEvent } from '../types';
import { Logger } from '../utils/Logger';

export class EventBus extends EventEmitter {
  private logger: Logger;
  private eventHistory: RSConnectEvent[] = [];
  private maxHistorySize: number = 100;

  constructor() {
    super();
    this.logger = new Logger('EventBus');
  }

  publishEvent(event: RSConnectEvent): void {
    this.emit(event.type, event);
    this.emit('*', event);
    
    this.addToHistory(event);
    this.logger.debug('Event published', { type: event.type, deviceId: event.deviceId });
  }

  subscribeToDevice(deviceId: string, handler: (event: RSConnectEvent) => void): void {
    this.on('*', (event: RSConnectEvent) => {
      if (event.deviceId === deviceId) {
        handler(event);
      }
    });
    
    this.logger.debug('Subscribed to device', { deviceId });
  }

  subscribeToEventType(eventType: string, handler: (event: RSConnectEvent) => void): void {
    this.on(eventType, handler);
    this.logger.debug('Subscribed to event type', { eventType });
  }

  unsubscribeFromDevice(deviceId: string, handler?: (event: RSConnectEvent) => void): void {
    if (handler) {
      this.off('*', handler);
    }
    this.logger.debug('Unsubscribed from device', { deviceId });
  }

  private addToHistory(event: RSConnectEvent): void {
    this.eventHistory.push(event);
    
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory = this.eventHistory.slice(-this.maxHistorySize);
    }
  }

  getEventHistory(deviceId?: string, limit: number = 10): RSConnectEvent[] {
    let history = this.eventHistory;
    
    if (deviceId) {
      history = history.filter(event => event.deviceId === deviceId);
    }
    
    return history.slice(-limit);
  }

  getRecentEvents(minutes: number = 5): RSConnectEvent[] {
    const cutoffTime = new Date(Date.now() - minutes * 60 * 1000);
    
    return this.eventHistory.filter(event => 
      event.timestamp >= cutoffTime
    );
  }

  clearHistory(): void {
    this.eventHistory = [];
    this.logger.info('Event history cleared');
  }

  getEventStatistics(): Record<string, any> {
    const stats: Record<string, any> = {
      totalEvents: this.eventHistory.length,
      eventTypes: {},
      deviceEvents: {},
      recentActivity: this.getRecentEvents(1).length
    };

    this.eventHistory.forEach(event => {
      stats.eventTypes[event.type] = (stats.eventTypes[event.type] || 0) + 1;
      stats.deviceEvents[event.deviceId] = (stats.deviceEvents[event.deviceId] || 0) + 1;
    });

    return stats;
  }
}