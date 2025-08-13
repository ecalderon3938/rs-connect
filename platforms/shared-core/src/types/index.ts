// Shared types for RS Connect cross-platform applications

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  protocol: Protocol;
  manufacturer: string;
  model: string;
  room?: string;
  online: boolean;
  capabilities: DeviceCapability[];
  state: DeviceState;
  lastSeen: Date;
  batteryLevel?: number;
  firmwareVersion?: string;
  metadata: Record<string, any>;
}

export enum DeviceType {
  LIGHT = 'light',
  SWITCH = 'switch',
  DIMMER = 'dimmer',
  OUTLET = 'outlet',
  SENSOR = 'sensor',
  THERMOSTAT = 'thermostat',
  LOCK = 'lock',
  CAMERA = 'camera',
  SPEAKER = 'speaker',
  TV = 'tv',
  APPLIANCE = 'appliance',
  UNKNOWN = 'unknown'
}

export enum Protocol {
  ZIGBEE = 'zigbee',
  ZWAVE = 'zwave',
  MATTER = 'matter',
  THREAD = 'thread',
  WIFI = 'wifi',
  BLUETOOTH = 'bluetooth',
  PROPRIETARY = 'proprietary'
}

export enum DeviceCapability {
  ON_OFF = 'onOff',
  DIMMING = 'dimming',
  COLOR = 'color',
  TEMPERATURE = 'temperature',
  HUMIDITY = 'humidity',
  MOTION = 'motion',
  CONTACT = 'contact',
  SMOKE = 'smoke',
  CO = 'carbonMonoxide',
  LOCK = 'lock',
  THERMOSTAT = 'thermostat',
  MEDIA = 'media',
  CAMERA = 'camera',
  ENERGY_MONITORING = 'energyMonitoring'
}

export interface DeviceState {
  [key: string]: any;
  // Common properties
  online?: boolean;
  
  // Lighting
  on?: boolean;
  brightness?: number;
  hue?: number;
  saturation?: number;
  colorTemp?: number;
  
  // Climate
  temperature?: number;
  humidity?: number;
  targetTemperature?: number;
  mode?: string;
  
  // Security
  locked?: boolean;
  contact?: boolean;
  motion?: boolean;
  
  // Media
  volume?: number;
  playing?: boolean;
  track?: string;
  
  // Energy
  power?: number;
  energy?: number;
}

export interface DeviceCommand {
  id: string;
  deviceId: string;
  action: string;
  parameters: Record<string, any>;
  timestamp: Date;
  userId?: string;
  source: CommandSource;
}

export enum CommandSource {
  USER = 'user',
  AUTOMATION = 'automation',
  SCHEDULE = 'schedule',
  AI = 'ai',
  VOICE = 'voice',
  API = 'api'
}

export interface Room {
  id: string;
  name: string;
  type: RoomType;
  devices: string[];
  automations: string[];
  scenes: string[];
  floorPlan?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export enum RoomType {
  LIVING_ROOM = 'living_room',
  BEDROOM = 'bedroom',
  KITCHEN = 'kitchen',
  BATHROOM = 'bathroom',
  DINING_ROOM = 'dining_room',
  OFFICE = 'office',
  GARAGE = 'garage',
  BASEMENT = 'basement',
  ATTIC = 'attic',
  HALLWAY = 'hallway',
  OUTDOOR = 'outdoor',
  OTHER = 'other'
}

export interface Scene {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  actions: SceneAction[];
  rooms: string[];
  schedule?: Schedule;
  enabled: boolean;
}

export interface SceneAction {
  deviceId: string;
  state: Partial<DeviceState>;
  delay?: number;
}

export interface Automation {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  triggers: AutomationTrigger[];
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  schedule?: Schedule;
  lastTriggered?: Date;
}

export interface AutomationTrigger {
  type: TriggerType;
  deviceId?: string;
  condition?: string;
  value?: any;
  schedule?: string;
}

export enum TriggerType {
  DEVICE_STATE = 'device_state',
  TIME = 'time',
  SUNRISE = 'sunrise',
  SUNSET = 'sunset',
  GEOFENCE = 'geofence',
  WEBHOOK = 'webhook',
  MANUAL = 'manual'
}

export interface AutomationCondition {
  type: ConditionType;
  deviceId?: string;
  property?: string;
  operator: ConditionOperator;
  value: any;
  logicalOperator?: LogicalOperator;
}

export enum ConditionType {
  DEVICE_STATE = 'device_state',
  TIME = 'time',
  DAY_OF_WEEK = 'day_of_week',
  WEATHER = 'weather',
  PRESENCE = 'presence'
}

export enum ConditionOperator {
  EQUALS = 'equals',
  NOT_EQUALS = 'not_equals',
  GREATER_THAN = 'greater_than',
  LESS_THAN = 'less_than',
  CONTAINS = 'contains'
}

export enum LogicalOperator {
  AND = 'and',
  OR = 'or',
  NOT = 'not'
}

export interface AutomationAction {
  type: ActionType;
  deviceId?: string;
  sceneId?: string;
  parameters?: Record<string, any>;
  delay?: number;
}

export enum ActionType {
  DEVICE_CONTROL = 'device_control',
  SCENE_ACTIVATE = 'scene_activate',
  NOTIFICATION = 'notification',
  EMAIL = 'email',
  WEBHOOK = 'webhook',
  DELAY = 'delay'
}

export interface Schedule {
  type: ScheduleType;
  cron?: string;
  days?: number[];
  time?: string;
  timezone?: string;
}

export enum ScheduleType {
  ONCE = 'once',
  DAILY = 'daily',
  WEEKLY = 'weekly',
  CRON = 'cron'
}

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  role: UserRole;
  preferences: UserPreferences;
  permissions: Permission[];
  homes: string[];
}

export enum UserRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  MEMBER = 'member',
  GUEST = 'guest'
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'auto';
  language: string;
  units: 'metric' | 'imperial';
  notifications: NotificationPreferences;
  privacy: PrivacyPreferences;
  accessibility: AccessibilityPreferences;
}

export interface NotificationPreferences {
  email: boolean;
  push: boolean;
  sms: boolean;
  deviceAlerts: boolean;
  automationAlerts: boolean;
  securityAlerts: boolean;
}

export interface PrivacyPreferences {
  shareAnalytics: boolean;
  locationTracking: boolean;
  voiceRecording: boolean;
  cameraAccess: boolean;
}

export interface AccessibilityPreferences {
  largeText: boolean;
  highContrast: boolean;
  voiceControl: boolean;
  screenReader: boolean;
}

export enum Permission {
  READ_DEVICES = 'read:devices',
  WRITE_DEVICES = 'write:devices',
  READ_AUTOMATIONS = 'read:automations',
  WRITE_AUTOMATIONS = 'write:automations',
  READ_SCENES = 'read:scenes',
  WRITE_SCENES = 'write:scenes',
  READ_USERS = 'read:users',
  WRITE_USERS = 'write:users',
  ADMIN = 'admin'
}

export interface Home {
  id: string;
  name: string;
  address?: string;
  location?: {
    latitude: number;
    longitude: number;
  };
  timezone: string;
  owner: string;
  members: string[];
  rooms: Room[];
  devices: string[];
  scenes: string[];
  automations: string[];
  settings: HomeSettings;
}

export interface HomeSettings {
  awayMode: boolean;
  sleepMode: boolean;
  vacationMode: boolean;
  securityArmed: boolean;
  guestMode: boolean;
  energySavingMode: boolean;
  autoLighting: boolean;
  climateCcontrol: boolean;
}

// Platform-specific types
export interface PlatformCapabilities {
  supportsVoiceCommands: boolean;
  supportsNotifications: boolean;
  supportsBackgroundExecution: boolean;
  supportsWidgets: boolean;
  supportsCompanionDevice: boolean;
  supportsHapticFeedback: boolean;
  supportsLocalStorage: boolean;
  supportsCloudSync: boolean;
  supportsBiometrics: boolean;
  supportsCamera: boolean;
  supportsMicrophone: boolean;
  supportsLocation: boolean;
}

export interface PlatformInfo {
  name: string;
  version: string;
  capabilities: PlatformCapabilities;
  deviceType: PlatformDeviceType;
  screenSize: ScreenSize;
  networkType?: NetworkType;
}

export enum PlatformDeviceType {
  MOBILE = 'mobile',
  TABLET = 'tablet',
  DESKTOP = 'desktop',
  WATCH = 'watch',
  TV = 'tv',
  CAR = 'car',
  SMART_DISPLAY = 'smart_display',
  SPEAKER = 'speaker',
  WEB = 'web'
}

export interface ScreenSize {
  width: number;
  height: number;
  density: number;
}

export enum NetworkType {
  WIFI = 'wifi',
  CELLULAR = 'cellular',
  ETHERNET = 'ethernet',
  UNKNOWN = 'unknown'
}

// API and Communication types
export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: Date;
  requestId: string;
}

export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp: Date;
  id: string;
}

export interface SyncState {
  lastSync: Date;
  pendingChanges: number;
  conflicts: SyncConflict[];
  status: SyncStatus;
}

export enum SyncStatus {
  SYNCED = 'synced',
  PENDING = 'pending',
  SYNCING = 'syncing',
  ERROR = 'error',
  OFFLINE = 'offline'
}

export interface SyncConflict {
  id: string;
  type: 'device' | 'automation' | 'scene' | 'user';
  localVersion: any;
  remoteVersion: any;
  timestamp: Date;
}