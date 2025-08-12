export interface Intent {
  name: string;
  confidence: number;
  entities?: Record<string, any>;
}

export interface Message {
  id: string;
  userId: string;
  text: string;
  timestamp: Date;
  intent?: Intent;
  response?: string;
}

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  status: DeviceStatus;
  capabilities: string[];
  location?: string;
  metadata?: Record<string, any>;
}

export enum DeviceType {
  LIGHT = 'light',
  SWITCH = 'switch',
  DIMMER = 'dimmer',
  SHADE = 'shade',
  THERMOSTAT = 'thermostat',
  SENSOR = 'sensor',
  KEYPAD = 'keypad',
  AUDIO = 'audio',
  VIDEO = 'video'
}

export enum DeviceStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  ERROR = 'error',
  UPDATING = 'updating'
}

export interface RSConnectEvent {
  type: string;
  deviceId: string;
  data: any;
  timestamp: Date;
}

export interface TrainingData {
  patterns: string[];
  intent: string;
  responses: string[];
  entities?: string[];
}

export interface AIResponse {
  text: string;
  intent: Intent;
  actions?: DeviceAction[];
  suggestions?: string[];
  confidence: number;
}

export interface DeviceAction {
  deviceId: string;
  action: string;
  parameters?: Record<string, any>;
}

export interface SessionContext {
  userId: string;
  sessionId: string;
  history: Message[];
  devices: Device[];
  preferences?: UserPreferences;
}

export interface UserPreferences {
  language?: string;
  responseStyle?: 'brief' | 'detailed' | 'technical';
  defaultLocation?: string;
  favoriteDevices?: string[];
}