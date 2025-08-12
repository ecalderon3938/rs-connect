// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

// Device Types
export interface Device {
  id: string;
  name: string;
  type: 'light' | 'thermostat' | 'sensor' | 'switch';
  roomId: string;
  isOnline: boolean;
  properties: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

// Room Types
export interface Room {
  id: string;
  name: string;
  homeId: string;
  devices: Device[];
  createdAt: string;
  updatedAt: string;
}

// Home Types
export interface Home {
  id: string;
  name: string;
  address: string;
  userId: string;
  rooms: Room[];
  createdAt: string;
  updatedAt: string;
}

// User Types
export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

// Auth Types
export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

// Navigation Types
export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Devices: undefined;
  Enhanced: undefined;
  Settings: undefined;
};