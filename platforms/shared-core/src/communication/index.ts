// Shared communication layer for RS Connect applications

import { EventEmitter } from 'eventemitter3';
import { 
  APIResponse, 
  WebSocketMessage, 
  Device, 
  DeviceCommand, 
  Scene, 
  Automation,
  SyncStatus 
} from '../types';

export interface CommunicationEvents {
  'connected': () => void;
  'disconnected': () => void;
  'message': (message: WebSocketMessage) => void;
  'error': (error: Error) => void;
  'sync-status': (status: SyncStatus) => void;
}

export interface CommunicationConfig {
  apiBaseUrl: string;
  wsUrl: string;
  authToken?: string;
  retryAttempts: number;
  retryDelay: number;
  heartbeatInterval: number;
  timeout: number;
}

export class RSConnectCommunication extends EventEmitter<CommunicationEvents> {
  private config: CommunicationConfig;
  private ws: WebSocket | null = null;
  private isConnected: boolean = false;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private retryCount: number = 0;
  private requestQueue: Map<string, { resolve: Function; reject: Function }> = new Map();

  constructor(config: CommunicationConfig) {
    super();
    this.config = config;
  }

  // Connection management
  async connect(): Promise<void> {
    if (this.isConnected || this.ws?.readyState === WebSocket.CONNECTING) {
      return;
    }

    try {
      await this.connectWebSocket();
      this.startHeartbeat();
      this.retryCount = 0;
    } catch (error) {
      this.handleConnectionError(error as Error);
    }
  }

  disconnect(): void {
    this.clearTimers();
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    
    this.isConnected = false;
    this.emit('disconnected');
  }

  // API requests
  async get<T = any>(endpoint: string): Promise<APIResponse<T>> {
    return this.request('GET', endpoint);
  }

  async post<T = any>(endpoint: string, data?: any): Promise<APIResponse<T>> {
    return this.request('POST', endpoint, data);
  }

  async put<T = any>(endpoint: string, data?: any): Promise<APIResponse<T>> {
    return this.request('PUT', endpoint, data);
  }

  async delete<T = any>(endpoint: string): Promise<APIResponse<T>> {
    return this.request('DELETE', endpoint);
  }

  // Device operations
  async getDevices(): Promise<APIResponse<Device[]>> {
    return this.get<Device[]>('/devices');
  }

  async getDevice(id: string): Promise<APIResponse<Device>> {
    return this.get<Device>(`/devices/${id}`);
  }

  async updateDevice(id: string, updates: Partial<Device>): Promise<APIResponse<Device>> {
    return this.put<Device>(`/devices/${id}`, updates);
  }

  async executeCommand(command: DeviceCommand): Promise<APIResponse<any>> {
    return this.post('/devices/command', command);
  }

  async getScenes(): Promise<APIResponse<Scene[]>> {
    return this.get<Scene[]>('/scenes');
  }

  async activateScene(id: string): Promise<APIResponse<any>> {
    return this.post(`/scenes/${id}/activate`);
  }

  async getAutomations(): Promise<APIResponse<Automation[]>> {
    return this.get<Automation[]>('/automations');
  }

  async triggerAutomation(id: string): Promise<APIResponse<any>> {
    return this.post(`/automations/${id}/trigger`);
  }

  // WebSocket messaging
  sendMessage(type: string, payload: any): void {
    if (!this.isConnected || !this.ws) {
      throw new Error('WebSocket not connected');
    }

    const message: WebSocketMessage = {
      type,
      payload,
      timestamp: new Date(),
      id: this.generateMessageId()
    };

    this.ws.send(JSON.stringify(message));
  }

  sendRequest(type: string, payload: any): Promise<any> {
    return new Promise((resolve, reject) => {
      const messageId = this.generateMessageId();
      
      this.requestQueue.set(messageId, { resolve, reject });
      
      const message: WebSocketMessage = {
        type,
        payload,
        timestamp: new Date(),
        id: messageId
      };

      if (this.isConnected && this.ws) {
        this.ws.send(JSON.stringify(message));
      } else {
        reject(new Error('WebSocket not connected'));
      }

      // Timeout handling
      setTimeout(() => {
        if (this.requestQueue.has(messageId)) {
          this.requestQueue.delete(messageId);
          reject(new Error('Request timeout'));
        }
      }, this.config.timeout);
    });
  }

  // Connection status
  getConnectionStatus(): boolean {
    return this.isConnected;
  }

  // Private methods
  private async connectWebSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      const wsUrl = this.buildWebSocketUrl();
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.emit('connected');
        resolve();
      };

      this.ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.emit('disconnected');
        this.scheduleReconnect();
      };

      this.ws.onerror = (error) => {
        reject(new Error('WebSocket connection failed'));
      };
    });
  }

  private async request<T = any>(
    method: string, 
    endpoint: string, 
    data?: any
  ): Promise<APIResponse<T>> {
    const url = `${this.config.apiBaseUrl}${endpoint}`;
    
    const options: RequestInit = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(this.config.authToken && {
          'Authorization': `Bearer ${this.config.authToken}`
        })
      }
    };

    if (data && (method === 'POST' || method === 'PUT')) {
      options.body = JSON.stringify(data);
    }

    try {
      const response = await fetch(url, options);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || `HTTP ${response.status}`);
      }

      return {
        success: true,
        data: result,
        timestamp: new Date(),
        requestId: this.generateMessageId()
      };
    } catch (error) {
      return {
        success: false,
        error: (error as Error).message,
        timestamp: new Date(),
        requestId: this.generateMessageId()
      };
    }
  }

  private handleMessage(data: string): void {
    try {
      const message: WebSocketMessage = JSON.parse(data);
      
      // Handle request responses
      if (this.requestQueue.has(message.id)) {
        const { resolve } = this.requestQueue.get(message.id)!;
        this.requestQueue.delete(message.id);
        resolve(message.payload);
        return;
      }

      // Handle general messages
      this.emit('message', message);
    } catch (error) {
      this.emit('error', new Error('Failed to parse WebSocket message'));
    }
  }

  private buildWebSocketUrl(): string {
    const url = new URL(this.config.wsUrl);
    if (this.config.authToken) {
      url.searchParams.set('token', this.config.authToken);
    }
    return url.toString();
  }

  private handleConnectionError(error: Error): void {
    this.emit('error', error);
    this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (this.retryCount >= this.config.retryAttempts) {
      this.emit('error', new Error('Max retry attempts reached'));
      return;
    }

    const delay = this.config.retryDelay * Math.pow(2, this.retryCount);
    
    this.reconnectTimer = setTimeout(() => {
      this.retryCount++;
      this.connect();
    }, delay);
  }

  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      if (this.isConnected) {
        this.sendMessage('ping', { timestamp: Date.now() });
      }
    }, this.config.heartbeatInterval);
  }

  private clearTimers(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private generateMessageId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Factory function
export function createRSConnectCommunication(config: CommunicationConfig): RSConnectCommunication {
  return new RSConnectCommunication(config);
}

// Default configuration
export const defaultCommunicationConfig: CommunicationConfig = {
  apiBaseUrl: 'http://localhost:3000/api',
  wsUrl: 'ws://localhost:3000/ws',
  retryAttempts: 5,
  retryDelay: 1000,
  heartbeatInterval: 30000,
  timeout: 10000
};