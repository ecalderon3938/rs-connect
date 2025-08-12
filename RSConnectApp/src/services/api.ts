import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiResponse, Home, Device, User, AuthResponse, LoginCredentials } from '../types';
import developmentConfig from '../config/development';

const API_BASE_URL = developmentConfig.apiBaseUrl;

class ApiService {
  private api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 10000,
  });

  constructor() {
    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor to add auth token
    this.api.interceptors.request.use(
      async (config) => {
        const token = await AsyncStorage.getItem('authToken');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling
    this.api.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (error.response?.status === 401) {
          await AsyncStorage.removeItem('authToken');
          // Navigate to login screen
        }
        return Promise.reject(error);
      }
    );
  }

  // Auth methods
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    try {
      const response = await this.api.post<AuthResponse>('/auth/login', credentials);
      const { token } = response.data;
      await AsyncStorage.setItem('authToken', token);
      return response.data;
    } catch (error) {
      // Fallback to mock authentication for demo purposes
      console.log('Backend not available, using mock authentication');
      
      // Mock successful login with demo credentials
      if (credentials.email === 'demo@rsconnect.com' && credentials.password === 'password123') {
        const mockAuthResponse: AuthResponse = {
          user: {
            id: 'demo-user-1',
            email: 'demo@rsconnect.com',
            name: 'Demo User',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          token: 'mock-jwt-token-123456789',
        };
        
        await AsyncStorage.setItem('authToken', mockAuthResponse.token);
        return mockAuthResponse;
      } else {
        throw new Error('Invalid credentials');
      }
    }
  }

  async logout(): Promise<void> {
    await AsyncStorage.removeItem('authToken');
  }

  // Home methods
  async getHomes(): Promise<Home[]> {
    try {
      const response = await this.api.get<ApiResponse<Home[]>>('/homes');
      return response.data.data;
    } catch (error) {
      // Return mock data for demo purposes
      console.log('Backend not available, using mock home data');
      return this.getMockHomes();
    }
  }

  private getMockHomes(): Home[] {
    return [
      {
        id: 'home-1',
        name: 'Smart Home Demo',
        address: '123 Tech Street, Smart City',
        userId: 'demo-user-1',
        rooms: [
          {
            id: 'living-room-1',
            name: 'Living Room',
            homeId: 'home-1',
            devices: [
              {
                id: 'light-1',
                name: 'Main Light',
                type: 'light',
                roomId: 'living-room-1',
                isOnline: true,
                properties: { isOn: true, brightness: 75 },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                id: 'light-2',
                name: 'Side Lamp',
                type: 'light',
                roomId: 'living-room-1',
                isOnline: true,
                properties: { isOn: false, brightness: 50 },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          {
            id: 'kitchen-1',
            name: 'Kitchen',
            homeId: 'home-1',
            devices: [
              {
                id: 'light-3',
                name: 'Kitchen Light',
                type: 'light',
                roomId: 'kitchen-1',
                isOnline: true,
                properties: { isOn: true, brightness: 90 },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                id: 'sensor-1',
                name: 'Motion Sensor',
                type: 'sensor',
                roomId: 'kitchen-1',
                isOnline: true,
                properties: { motion: false },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          {
            id: 'bedroom-1',
            name: 'Bedroom',
            homeId: 'home-1',
            devices: [
              {
                id: 'thermostat-1',
                name: 'AC Control',
                type: 'thermostat',
                roomId: 'bedroom-1',
                isOnline: true,
                properties: { 
                  currentTemperature: 22,
                  targetTemperature: 24,
                  mode: 'cool'
                },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                id: 'switch-1',
                name: 'Fan',
                type: 'switch',
                roomId: 'bedroom-1',
                isOnline: true,
                properties: { isOn: false },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          {
            id: 'bathroom-1',
            name: 'Bathroom',
            homeId: 'home-1',
            devices: [
              {
                id: 'light-4',
                name: 'Bathroom Light',
                type: 'light',
                roomId: 'bathroom-1',
                isOnline: true,
                properties: { isOn: false, brightness: 60 },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          {
            id: 'dining-room-1',
            name: 'Dining Room',
            homeId: 'home-1',
            devices: [
              {
                id: 'light-5',
                name: 'Chandelier',
                type: 'light',
                roomId: 'dining-room-1',
                isOnline: true,
                properties: { isOn: true, brightness: 80 },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              {
                id: 'switch-2',
                name: 'Ceiling Fan',
                type: 'switch',
                roomId: 'dining-room-1',
                isOnline: false,
                properties: { isOn: false },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];
  }

  async getHome(homeId: string): Promise<Home> {
    const response = await this.api.get<ApiResponse<Home>>(`/homes/${homeId}`);
    return response.data.data;
  }

  // Device methods
  async getDevices(): Promise<Device[]> {
    const response = await this.api.get<ApiResponse<Device[]>>('/devices');
    return response.data.data;
  }

  async getDevice(deviceId: string): Promise<Device> {
    const response = await this.api.get<ApiResponse<Device>>(`/devices/${deviceId}`);
    return response.data.data;
  }

  async updateDevice(deviceId: string, updates: Partial<Device>): Promise<Device> {
    const response = await this.api.put<ApiResponse<Device>>(`/devices/${deviceId}`, updates);
    return response.data.data;
  }

  async controlDevice(deviceId: string, command: Record<string, any>): Promise<void> {
    try {
      await this.api.post(`/devices/${deviceId}/control`, command);
    } catch (error) {
      // Mock device control for demo purposes
      console.log(`Mock: Controlling device ${deviceId} with command:`, command);
      // In a real app, this would be handled by the actual backend
      // For now, we'll just simulate success
      await new Promise(resolve => setTimeout(resolve, 500)); // Simulate network delay
    }
  }

  // Health check
  async healthCheck(): Promise<boolean> {
    try {
      await this.api.get('/health');
      return true;
    } catch {
      return false;
    }
  }
}

export const apiService = new ApiService();
export default apiService;