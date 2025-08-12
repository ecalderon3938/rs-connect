import { io, Socket } from 'socket.io-client';
import { Device } from '../types';

class WebSocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect(token?: string) {
    const wsUrl = 'ws://localhost:3000';
    
    this.socket = io(wsUrl, {
      auth: token ? { token } : undefined,
      transports: ['websocket'],
      reconnectionAttempts: this.maxReconnectAttempts,
    });

    this.setupEventListeners();
  }

  private setupEventListeners() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('WebSocket connected');
      this.reconnectAttempts = 0;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
    });

    this.socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
      this.reconnectAttempts++;
    });
  }

  // Subscribe to device updates
  onDeviceUpdate(callback: (device: Device) => void) {
    if (!this.socket) return;
    this.socket.on('device:updated', callback);
  }

  // Subscribe to device status changes
  onDeviceStatus(callback: (data: { deviceId: string; isOnline: boolean }) => void) {
    if (!this.socket) return;
    this.socket.on('device:status', callback);
  }

  // Unsubscribe from events
  off(event: string, callback?: (...args: any[]) => void) {
    if (!this.socket) return;
    this.socket.off(event, callback);
  }

  // Send device command
  sendDeviceCommand(deviceId: string, command: Record<string, any>) {
    if (!this.socket) return;
    this.socket.emit('device:control', { deviceId, command });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
}

export const wsService = new WebSocketService();
export default wsService;