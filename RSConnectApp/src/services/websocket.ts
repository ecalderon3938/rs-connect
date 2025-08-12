import { io, Socket } from 'socket.io-client';
import { DeviceUpdateEvent, AnyAdvancedDevice } from '../types/advanced-devices';

export interface WebSocketEvents {
  deviceUpdate: (event: DeviceUpdateEvent) => void;
  deviceOnline: (deviceId: string) => void;
  deviceOffline: (deviceId: string) => void;
  securityAlert: (alert: any) => void;
  energyAlert: (alert: any) => void;
  aiRecommendation: (recommendation: any) => void;
  systemStatus: (status: any) => void;
}

class WebSocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectInterval = 5000; // 5 seconds
  private isConnected = false;
  private listeners: Map<keyof WebSocketEvents, Function[]> = new Map();
  private mockIntervals: NodeJS.Timeout[] = [];

  constructor() {
    this.initializeEventListeners();
  }

  /**
   * Connect to the WebSocket server
   */
  connect(url?: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const socketUrl = url || 'ws://127.0.0.1:3001'; // Development fallback
        
        this.socket = io(socketUrl, {
          transports: ['websocket'],
          timeout: 10000,
          reconnection: true,
          reconnectionAttempts: this.maxReconnectAttempts,
          reconnectionDelay: this.reconnectInterval,
        });

        this.socket.on('connect', () => {
          console.log('WebSocket connected');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          this.setupEventHandlers();
          resolve();
        });

        this.socket.on('disconnect', (reason) => {
          console.log('WebSocket disconnected:', reason);
          this.isConnected = false;
        });

        this.socket.on('connect_error', (error) => {
          console.log('WebSocket connection error:', error);
          this.isConnected = false;
          
          if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            reject(new Error('Failed to connect to WebSocket server'));
          }
        });

        this.socket.on('reconnect', (attemptNumber) => {
          console.log('WebSocket reconnected after', attemptNumber, 'attempts');
          this.isConnected = true;
          this.reconnectAttempts = 0;
        });

        this.socket.on('reconnect_failed', () => {
          console.log('WebSocket reconnection failed');
          this.isConnected = false;
          reject(new Error('WebSocket reconnection failed'));
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Disconnect from the WebSocket server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
    this.stopMockUpdates();
  }

  /**
   * Check if WebSocket is connected
   */
  getConnectionStatus(): boolean {
    return this.isConnected && this.socket?.connected === true;
  }

  /**
   * Subscribe to device updates for a specific device
   */
  subscribeToDevice(deviceId: string): void {
    if (this.socket) {
      this.socket.emit('subscribe_device', { deviceId });
    }
  }

  /**
   * Unsubscribe from device updates
   */
  unsubscribeFromDevice(deviceId: string): void {
    if (this.socket) {
      this.socket.emit('unsubscribe_device', { deviceId });
    }
  }

  /**
   * Subscribe to home updates
   */
  subscribeToHome(homeId: string): void {
    if (this.socket) {
      this.socket.emit('subscribe_home', { homeId });
    }
  }

  /**
   * Send a device command through WebSocket
   */
  sendDeviceCommand(deviceId: string, command: string, parameters: any): void {
    if (this.socket && this.isConnected) {
      this.socket.emit('device_command', {
        deviceId,
        command,
        parameters,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Send device state update
   */
  sendDeviceUpdate(deviceId: string, updates: Partial<AnyAdvancedDevice>): void {
    if (this.socket && this.isConnected) {
      this.socket.emit('device_update', {
        deviceId,
        updates,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Add event listener
   */
  addEventListener<T extends keyof WebSocketEvents>(
    event: T,
    listener: WebSocketEvents[T]
  ): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(listener);
  }

  /**
   * Remove event listener
   */
  removeEventListener<T extends keyof WebSocketEvents>(
    event: T,
    listener: WebSocketEvents[T]
  ): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      const index = eventListeners.indexOf(listener);
      if (index > -1) {
        eventListeners.splice(index, 1);
      }
    }
  }

  /**
   * Emit event to listeners
   */
  private emitToListeners<T extends keyof WebSocketEvents>(
    event: T,
    ...args: Parameters<WebSocketEvents[T]>
  ): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.forEach(listener => {
        try {
          (listener as any)(...args);
        } catch (error) {
          console.error('Error in WebSocket event listener:', error);
        }
      });
    }
  }

  /**
   * Setup WebSocket event handlers
   */
  private setupEventHandlers(): void {
    if (!this.socket) return;

    // Device update events
    this.socket.on('device_update', (data: DeviceUpdateEvent) => {
      console.log('Device update received:', data);
      this.emitToListeners('deviceUpdate', data);
    });

    // Device status events
    this.socket.on('device_online', (data: { deviceId: string }) => {
      console.log('Device online:', data.deviceId);
      this.emitToListeners('deviceOnline', data.deviceId);
    });

    this.socket.on('device_offline', (data: { deviceId: string }) => {
      console.log('Device offline:', data.deviceId);
      this.emitToListeners('deviceOffline', data.deviceId);
    });

    // Security alerts
    this.socket.on('security_alert', (alert: any) => {
      console.log('Security alert received:', alert);
      this.emitToListeners('securityAlert', alert);
    });

    // Energy alerts
    this.socket.on('energy_alert', (alert: any) => {
      console.log('Energy alert received:', alert);
      this.emitToListeners('energyAlert', alert);
    });

    // AI recommendations
    this.socket.on('ai_recommendation', (recommendation: any) => {
      console.log('AI recommendation received:', recommendation);
      this.emitToListeners('aiRecommendation', recommendation);
    });

    // System status updates
    this.socket.on('system_status', (status: any) => {
      console.log('System status update:', status);
      this.emitToListeners('systemStatus', status);
    });

    // Error handling
    this.socket.on('error', (error: any) => {
      console.error('WebSocket error:', error);
    });
  }

  /**
   * Initialize default event listeners
   */
  private initializeEventListeners(): void {
    // Default error handling
    this.addEventListener('deviceUpdate', (event: DeviceUpdateEvent) => {
      // Default device update handling can be implemented here
    });
  }

  /**
   * Simulate real-time updates for development/demo purposes
   */
  startMockUpdates(): void {
    this.simulateDeviceUpdates();
    this.simulateSystemEvents();
  }

  /**
   * Stop mock updates
   */
  stopMockUpdates(): void {
    this.mockIntervals.forEach(interval => clearInterval(interval));
    this.mockIntervals = [];
  }

  /**
   * Simulate device updates for demonstration
   */
  private simulateDeviceUpdates(): void {
    // Simulate lighting device updates
    const lightingInterval = setInterval(() => {
      const mockLightingUpdate: DeviceUpdateEvent = {
        deviceId: 'light_living_room_1',
        deviceType: 'advanced_lighting',
        updateType: 'state',
        data: {
          currentState: {
            brightness: Math.floor(Math.random() * 100),
            colorTemp: 2700 + Math.floor(Math.random() * 3800),
          },
          energyUsage: Math.floor(Math.random() * 50),
        },
        timestamp: new Date().toISOString(),
      };
      this.emitToListeners('deviceUpdate', mockLightingUpdate);
    }, 5000);
    this.mockIntervals.push(lightingInterval);

    // Simulate climate device updates
    const climateInterval = setInterval(() => {
      const mockClimateUpdate: DeviceUpdateEvent = {
        deviceId: 'climate_main_1',
        deviceType: 'advanced_climate',
        updateType: 'state',
        data: {
          currentClimate: {
            currentTemp: 68 + Math.floor(Math.random() * 10),
            humidity: 40 + Math.floor(Math.random() * 30),
            airQualityIndex: 20 + Math.floor(Math.random() * 80),
          },
          energyUsage: 800 + Math.floor(Math.random() * 400),
        },
        timestamp: new Date().toISOString(),
      };
      this.emitToListeners('deviceUpdate', mockClimateUpdate);
    }, 8000);
    this.mockIntervals.push(climateInterval);

    // Simulate security updates
    const securityInterval = setInterval(() => {
      if (Math.random() > 0.7) { // 30% chance of security event
        const securityAlert = {
          id: Date.now().toString(),
          type: 'motion_detected',
          severity: 'low',
          message: 'Motion detected in front yard',
          timestamp: new Date().toISOString(),
          location: 'Front Yard Camera',
          acknowledged: false,
        };
        this.emitToListeners('securityAlert', securityAlert);
      }
    }, 15000);
    this.mockIntervals.push(securityInterval);
  }

  /**
   * Simulate system events
   */
  private simulateSystemEvents(): void {
    // Simulate AI recommendations
    const aiInterval = setInterval(() => {
      if (Math.random() > 0.8) { // 20% chance
        const recommendations = [
          'Consider reducing HVAC temperature by 2°F to save energy during peak hours',
          'Your lighting usage pattern suggests you could benefit from automated scheduling',
          'Air quality is optimal - great time to open windows for natural ventilation',
          'Based on weather forecast, pre-cooling recommended before 3 PM',
        ];
        
        const aiRecommendation = {
          id: Date.now().toString(),
          title: 'Energy Optimization Tip',
          message: recommendations[Math.floor(Math.random() * recommendations.length)],
          type: 'energy_optimization',
          priority: 'medium',
          timestamp: new Date().toISOString(),
        };
        
        this.emitToListeners('aiRecommendation', aiRecommendation);
      }
    }, 20000);
    this.mockIntervals.push(aiInterval);

    // Simulate system status updates
    const statusInterval = setInterval(() => {
      const systemStatus = {
        overallHealth: 85 + Math.floor(Math.random() * 15),
        networkLatency: 50 + Math.floor(Math.random() * 100),
        activeDevices: 23 + Math.floor(Math.random() * 5),
        energyEfficiency: 80 + Math.floor(Math.random() * 20),
        timestamp: new Date().toISOString(),
      };
      
      this.emitToListeners('systemStatus', systemStatus);
    }, 30000);
    this.mockIntervals.push(statusInterval);
  }

  // Legacy methods for backward compatibility
  onDeviceUpdate(callback: (device: any) => void) {
    this.addEventListener('deviceUpdate', callback as any);
  }

  onDeviceStatus(callback: (data: { deviceId: string; isOnline: boolean }) => void) {
    this.addEventListener('deviceOnline', (deviceId: string) => callback({ deviceId, isOnline: true }));
    this.addEventListener('deviceOffline', (deviceId: string) => callback({ deviceId, isOnline: false }));
  }

  off(event: string, callback?: (...args: any[]) => void) {
    if (callback) {
      this.removeEventListener(event as any, callback as any);
    }
  }

  isConnected(): boolean {
    return this.getConnectionStatus();
  }
}

// Export singleton instance
export const webSocketService = new WebSocketService();

// Connection utility functions
export const connectWebSocket = async (url?: string): Promise<void> => {
  try {
    await webSocketService.connect(url);
    console.log('WebSocket service connected successfully');
    
    // Start mock updates for development
    webSocketService.startMockUpdates();
  } catch (error) {
    console.error('Failed to connect WebSocket service:', error);
    
    // Start mock updates even if connection fails for development
    webSocketService.startMockUpdates();
    
    throw error;
  }
};

export const disconnectWebSocket = (): void => {
  webSocketService.disconnect();
  console.log('WebSocket service disconnected');
};

// Legacy export for backward compatibility
export const wsService = webSocketService;
export default webSocketService;