export interface User {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'USER' | 'GUEST';
}

export interface Home {
  id: string;
  name: string;
  description?: string;
  address?: string;
  rooms: Room[];
  devices: Device[];
}

export interface Room {
  id: string;
  name: string;
  color: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  devices: Device[];
}

export interface Device {
  id: string;
  name: string;
  type: string;
  protocol: string;
  online: boolean;
  capabilities: string[];
  properties: Record<string, any>;
  room?: Room;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}
