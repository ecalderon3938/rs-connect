import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiResponse, Home, Device, User, AuthResponse, LoginCredentials } from '../types';

const API_BASE_URL = 'http://localhost:3000/api/v1';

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
    const response = await this.api.post<AuthResponse>('/auth/login', credentials);
    const { token } = response.data;
    await AsyncStorage.setItem('authToken', token);
    return response.data;
  }

  async logout(): Promise<void> {
    await AsyncStorage.removeItem('authToken');
  }

  // Home methods
  async getHomes(): Promise<Home[]> {
    const response = await this.api.get<ApiResponse<Home[]>>('/homes');
    return response.data.data;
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
    await this.api.post(`/devices/${deviceId}/control`, command);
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