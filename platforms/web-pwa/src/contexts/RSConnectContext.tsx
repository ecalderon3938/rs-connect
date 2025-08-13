import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { 
  createRSConnectStore, 
  RSConnectStore, 
  createRSConnectCommunication,
  RSConnectCommunication,
  createPlatformAdapter,
  PlatformAdapter,
  Device,
  Room,
  Scene,
  Automation,
  User,
  Home,
  SyncState,
  WebSocketMessage
} from '@rs-connect/shared-core';
import { WebPlatformAdapter } from '../platform/WebPlatformAdapter';

interface RSConnectContextValue {
  // Store and communication
  store: RSConnectStore;
  communication: RSConnectCommunication;
  platform: PlatformAdapter;
  
  // Authentication state
  user: User | null;
  isAuthenticated: boolean;
  currentHome: Home | null;
  
  // Data
  devices: Device[];
  rooms: Room[];
  scenes: Scene[];
  automations: Automation[];
  
  // UI state
  isLoading: boolean;
  isOnline: boolean;
  syncState: SyncState;
  selectedDevice: string | null;
  selectedRoom: string | null;
  
  // Actions
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  selectDevice: (deviceId: string | null) => void;
  selectRoom: (roomId: string | null) => void;
  
  // Device actions
  executeDeviceCommand: (deviceId: string, action: string, parameters: any) => Promise<boolean>;
  activateScene: (sceneId: string) => Promise<boolean>;
  triggerAutomation: (automationId: string) => Promise<boolean>;
  
  // Settings
  updateUserPreferences: (preferences: Partial<User['preferences']>) => Promise<void>;
}

const RSConnectContext = createContext<RSConnectContextValue | null>(null);

interface RSConnectProviderProps {
  children: ReactNode;
}

export const RSConnectProvider: React.FC<RSConnectProviderProps> = ({ children }) => {
  // Initialize core services
  const [store] = useState(() => createRSConnectStore());
  const [communication] = useState(() => createRSConnectCommunication({
    apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api',
    wsUrl: import.meta.env.VITE_WS_URL || 'ws://localhost:3001/ws',
    retryAttempts: 5,
    retryDelay: 1000,
    heartbeatInterval: 30000,
    timeout: 10000
  }));
  const [platform] = useState(() => new WebPlatformAdapter());
  
  // State from store
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentHome, setCurrentHome] = useState<Home | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const [syncState, setSyncState] = useState<SyncState>({
    lastSync: new Date(0),
    pendingChanges: 0,
    conflicts: [],
    status: 'offline' as const
  });
  const [selectedDevice, setSelectedDevice] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);

  // Initialize services and load data
  useEffect(() => {
    const initializeApp = async () => {
      try {
        setIsLoading(true);
        
        // Check for stored auth token
        const token = await platform.getItem('auth_token');
        if (token) {
          communication.config.authToken = token;
          
          // Try to restore user session
          const userData = await platform.getItem('user_data');
          if (userData) {
            const parsedUser = JSON.parse(userData);
            setUser(parsedUser);
            setIsAuthenticated(true);
            store.setUser(parsedUser);
            
            // Connect to WebSocket
            await communication.connect();
            
            // Load initial data
            await refreshData();
          }
        }
      } catch (error) {
        console.error('Failed to initialize app:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeApp();
  }, []);

  // Subscribe to store changes
  useEffect(() => {
    const handleStateChange = (changes: any) => {
      if (changes.currentUser !== undefined) {
        setUser(changes.currentUser);
        setIsAuthenticated(changes.currentUser !== null);
      }
      if (changes.currentHome !== undefined) {
        setCurrentHome(changes.currentHome);
      }
      if (changes.devices !== undefined) {
        setDevices(store.getDevices());
      }
      if (changes.rooms !== undefined) {
        setRooms(store.getRooms());
      }
      if (changes.scenes !== undefined) {
        setScenes(store.getScenes());
      }
      if (changes.automations !== undefined) {
        setAutomations(store.getAutomations());
      }
      if (changes.isLoading !== undefined) {
        setIsLoading(changes.isLoading);
      }
      if (changes.isOnline !== undefined) {
        setIsOnline(changes.isOnline);
      }
      if (changes.syncState !== undefined) {
        setSyncState(changes.syncState);
      }
      if (changes.selectedDevice !== undefined) {
        setSelectedDevice(changes.selectedDevice);
      }
      if (changes.selectedRoom !== undefined) {
        setSelectedRoom(changes.selectedRoom);
      }
    };

    store.on('state-changed', handleStateChange);
    return () => store.off('state-changed', handleStateChange);
  }, [store]);

  // Subscribe to WebSocket messages
  useEffect(() => {
    const handleWebSocketMessage = (message: WebSocketMessage) => {
      store.handleWebSocketMessage(message);
    };

    communication.on('message', handleWebSocketMessage);
    return () => communication.off('message', handleWebSocketMessage);
  }, [communication, store]);

  // Monitor network status
  useEffect(() => {
    const handleNetworkChange = (online: boolean) => {
      store.setOnlineStatus(online);
      
      if (online) {
        // Reconnect WebSocket when coming back online
        communication.connect();
        // Sync any pending changes
        refreshData();
      }
    };

    platform.onNetworkStateChange(handleNetworkChange);
  }, [platform, communication, store]);

  // Actions
  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      setIsLoading(true);
      
      const response = await communication.post('/auth/login', {
        email,
        password
      });

      if (response.success && response.data) {
        const { user: userData, token } = response.data;
        
        // Store authentication data
        await platform.setItem('auth_token', token);
        await platform.setItem('user_data', JSON.stringify(userData));
        
        // Update communication token
        communication.config.authToken = token;
        
        // Update store
        store.setUser(userData);
        
        // Connect WebSocket
        await communication.connect();
        
        // Load initial data
        await refreshData();
        
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Login failed:', error);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async (): Promise<void> => {
    try {
      // Call logout API
      await communication.post('/auth/logout');
      
      // Clear stored data
      await platform.removeItem('auth_token');
      await platform.removeItem('user_data');
      
      // Disconnect WebSocket
      communication.disconnect();
      
      // Reset store
      store.reset();
      
      // Clear communication token
      delete communication.config.authToken;
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const refreshData = async (): Promise<void> => {
    try {
      if (!isAuthenticated) return;
      
      store.setLoading(true);
      
      // Load all data in parallel
      const [devicesRes, roomsRes, scenesRes, automationsRes] = await Promise.all([
        communication.getDevices(),
        communication.get('/rooms'),
        communication.getScenes(),
        communication.getAutomations()
      ]);

      // Update store with loaded data
      if (devicesRes.success && devicesRes.data) {
        store.setDevices(devicesRes.data);
      }
      
      if (roomsRes.success && roomsRes.data) {
        store.setRooms(roomsRes.data);
      }
      
      if (scenesRes.success && scenesRes.data) {
        store.setScenes(scenesRes.data);
      }
      
      if (automationsRes.success && automationsRes.data) {
        store.setAutomations(automationsRes.data);
      }
      
      // Mark sync as complete
      store.completeSync();
    } catch (error) {
      console.error('Failed to refresh data:', error);
      store.syncError(error as Error);
    } finally {
      store.setLoading(false);
    }
  };

  const selectDevice = (deviceId: string | null): void => {
    store.setSelectedDevice(deviceId);
  };

  const selectRoom = (roomId: string | null): void => {
    store.setSelectedRoom(roomId);
  };

  const executeDeviceCommand = async (
    deviceId: string, 
    action: string, 
    parameters: any
  ): Promise<boolean> => {
    try {
      const command = {
        id: `cmd_${Date.now()}`,
        deviceId,
        action,
        parameters,
        timestamp: new Date(),
        source: 'user' as const
      };

      const response = await communication.executeCommand(command);
      
      if (response.success) {
        // Update device state optimistically
        const device = store.getDevice(deviceId);
        if (device) {
          // Apply state changes based on command
          const newState = { ...device.state };
          
          switch (action) {
            case 'turnOn':
              newState.on = true;
              break;
            case 'turnOff':
              newState.on = false;
              break;
            case 'setBrightness':
              newState.brightness = parameters.brightness;
              break;
            case 'setColor':
              newState.hue = parameters.hue;
              newState.saturation = parameters.saturation;
              break;
          }
          
          store.updateDeviceState(deviceId, newState);
        }
        
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Failed to execute device command:', error);
      return false;
    }
  };

  const activateScene = async (sceneId: string): Promise<boolean> => {
    try {
      const response = await communication.activateScene(sceneId);
      
      if (response.success) {
        // Update scene as recently activated
        const scene = store.getScene(sceneId);
        if (scene) {
          // Apply scene actions to devices
          await store.activateScene(sceneId);
        }
        
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Failed to activate scene:', error);
      return false;
    }
  };

  const triggerAutomation = async (automationId: string): Promise<boolean> => {
    try {
      const response = await communication.triggerAutomation(automationId);
      
      if (response.success) {
        // Update automation as recently triggered
        await store.triggerAutomation(automationId);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Failed to trigger automation:', error);
      return false;
    }
  };

  const updateUserPreferences = async (preferences: Partial<User['preferences']>): Promise<void> => {
    try {
      if (!user) return;
      
      const updatedUser = {
        ...user,
        preferences: { ...user.preferences, ...preferences }
      };
      
      const response = await communication.put('/auth/profile', {
        preferences: updatedUser.preferences
      });
      
      if (response.success) {
        store.setUser(updatedUser);
        await platform.setItem('user_data', JSON.stringify(updatedUser));
      }
    } catch (error) {
      console.error('Failed to update user preferences:', error);
    }
  };

  const contextValue: RSConnectContextValue = {
    store,
    communication,
    platform,
    user,
    isAuthenticated,
    currentHome,
    devices,
    rooms,
    scenes,
    automations,
    isLoading,
    isOnline,
    syncState,
    selectedDevice,
    selectedRoom,
    login,
    logout,
    refreshData,
    selectDevice,
    selectRoom,
    executeDeviceCommand,
    activateScene,
    triggerAutomation,
    updateUserPreferences
  };

  return (
    <RSConnectContext.Provider value={contextValue}>
      {children}
    </RSConnectContext.Provider>
  );
};

export const useRSConnect = (): RSConnectContextValue => {
  const context = useContext(RSConnectContext);
  if (!context) {
    throw new Error('useRSConnect must be used within an RSConnectProvider');
  }
  return context;
};