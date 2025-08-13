// Shared constants for RS Connect applications

export const APP_INFO = {
  NAME: 'RS Connect',
  VERSION: '1.0.0',
  DESCRIPTION: 'Universal Smart Home Management Platform',
  COMPANY: 'RS Connect Inc.',
  WEBSITE: 'https://rsconnect.com',
  SUPPORT_EMAIL: 'support@rsconnect.com'
} as const;

export const API_ENDPOINTS = {
  BASE_URL: '/api/v1',
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    REGISTER: '/auth/register',
    REFRESH: '/auth/refresh',
    PROFILE: '/auth/profile',
    CHANGE_PASSWORD: '/auth/change-password',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password'
  },
  DEVICES: {
    LIST: '/devices',
    DETAIL: '/devices/:id',
    COMMAND: '/devices/:id/command',
    STATE: '/devices/:id/state',
    DISCOVERY: '/devices/discovery'
  },
  ROOMS: {
    LIST: '/rooms',
    DETAIL: '/rooms/:id',
    DEVICES: '/rooms/:id/devices'
  },
  SCENES: {
    LIST: '/scenes',
    DETAIL: '/scenes/:id',
    ACTIVATE: '/scenes/:id/activate'
  },
  AUTOMATIONS: {
    LIST: '/automations',
    DETAIL: '/automations/:id',
    TRIGGER: '/automations/:id/trigger',
    TOGGLE: '/automations/:id/toggle'
  },
  HOMES: {
    LIST: '/homes',
    DETAIL: '/homes/:id',
    SWITCH: '/homes/:id/switch'
  },
  ANALYTICS: {
    DASHBOARD: '/analytics/dashboard',
    USAGE: '/analytics/usage',
    ENERGY: '/analytics/energy',
    REPORTS: '/analytics/reports'
  }
} as const;

export const WEBSOCKET_EVENTS = {
  // Connection events
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  RECONNECT: 'reconnect',
  ERROR: 'error',
  
  // Device events
  DEVICE_ADDED: 'device:added',
  DEVICE_REMOVED: 'device:removed',
  DEVICE_UPDATED: 'device:updated',
  DEVICE_STATE_CHANGED: 'device:state_changed',
  DEVICE_ONLINE: 'device:online',
  DEVICE_OFFLINE: 'device:offline',
  
  // Scene events
  SCENE_ACTIVATED: 'scene:activated',
  SCENE_UPDATED: 'scene:updated',
  
  // Automation events
  AUTOMATION_TRIGGERED: 'automation:triggered',
  AUTOMATION_UPDATED: 'automation:updated',
  
  // System events
  SYSTEM_STATUS: 'system:status',
  SYSTEM_UPDATE: 'system:update',
  SYNC_REQUIRED: 'sync:required',
  SYNC_COMPLETED: 'sync:completed'
} as const;

export const STORAGE_KEYS = {
  // Authentication
  AUTH_TOKEN: 'rs_connect_auth_token',
  REFRESH_TOKEN: 'rs_connect_refresh_token',
  USER_DATA: 'rs_connect_user_data',
  
  // Settings
  USER_PREFERENCES: 'rs_connect_user_preferences',
  APP_SETTINGS: 'rs_connect_app_settings',
  THEME_PREFERENCE: 'rs_connect_theme',
  LANGUAGE_PREFERENCE: 'rs_connect_language',
  
  // Data cache
  DEVICES_CACHE: 'rs_connect_devices_cache',
  ROOMS_CACHE: 'rs_connect_rooms_cache',
  SCENES_CACHE: 'rs_connect_scenes_cache',
  AUTOMATIONS_CACHE: 'rs_connect_automations_cache',
  
  // App state
  LAST_SYNC: 'rs_connect_last_sync',
  PENDING_COMMANDS: 'rs_connect_pending_commands',
  OFFLINE_ACTIONS: 'rs_connect_offline_actions',
  
  // Platform specific
  WIDGET_DATA: 'rs_connect_widget_data',
  SHORTCUTS: 'rs_connect_shortcuts',
  QUICK_ACTIONS: 'rs_connect_quick_actions'
} as const;

export const THEME_COLORS = {
  LIGHT: {
    PRIMARY: '#007AFF',
    SECONDARY: '#5856D6',
    SUCCESS: '#34C759',
    WARNING: '#FF9500',
    ERROR: '#FF3B30',
    INFO: '#5AC8FA',
    
    BACKGROUND: '#FFFFFF',
    SURFACE: '#F2F2F7',
    CARD: '#FFFFFF',
    
    TEXT_PRIMARY: '#000000',
    TEXT_SECONDARY: '#6D6D80',
    TEXT_TERTIARY: '#C7C7CC',
    
    BORDER: '#C6C6C8',
    SEPARATOR: '#E5E5EA',
    
    // Device status colors
    DEVICE_ONLINE: '#34C759',
    DEVICE_OFFLINE: '#8E8E93',
    DEVICE_WARNING: '#FF9500',
    DEVICE_ERROR: '#FF3B30'
  },
  DARK: {
    PRIMARY: '#0A84FF',
    SECONDARY: '#5E5CE6',
    SUCCESS: '#30D158',
    WARNING: '#FF9F0A',
    ERROR: '#FF453A',
    INFO: '#64D2FF',
    
    BACKGROUND: '#000000',
    SURFACE: '#1C1C1E',
    CARD: '#2C2C2E',
    
    TEXT_PRIMARY: '#FFFFFF',
    TEXT_SECONDARY: '#EBEBF5',
    TEXT_TERTIARY: '#8E8E93',
    
    BORDER: '#38383A',
    SEPARATOR: '#2C2C2E',
    
    // Device status colors
    DEVICE_ONLINE: '#30D158',
    DEVICE_OFFLINE: '#8E8E93',
    DEVICE_WARNING: '#FF9F0A',
    DEVICE_ERROR: '#FF453A'
  }
} as const;

export const DEVICE_ICONS = {
  // Device types
  LIGHT: 'lightbulb',
  SWITCH: 'switch',
  DIMMER: 'tune',
  OUTLET: 'power',
  SENSOR: 'sensors',
  THERMOSTAT: 'thermostat',
  LOCK: 'lock',
  CAMERA: 'videocam',
  SPEAKER: 'speaker',
  TV: 'tv',
  APPLIANCE: 'kitchen',
  UNKNOWN: 'device-unknown',
  
  // Protocol icons
  ZIGBEE: 'zigbee',
  ZWAVE: 'z-wave',
  MATTER: 'matter',
  THREAD: 'thread',
  WIFI: 'wifi',
  BLUETOOTH: 'bluetooth',
  PROPRIETARY: 'settings',
  
  // Status icons
  ONLINE: 'check-circle',
  OFFLINE: 'cancel',
  WARNING: 'warning',
  ERROR: 'error',
  BATTERY_LOW: 'battery-alert',
  
  // Room icons
  LIVING_ROOM: 'weekend',
  BEDROOM: 'bed',
  KITCHEN: 'kitchen',
  BATHROOM: 'bathtub',
  DINING_ROOM: 'restaurant',
  OFFICE: 'work',
  GARAGE: 'garage',
  OUTDOOR: 'nature'
} as const;

export const PLATFORM_LIMITS = {
  // Mobile platforms
  MOBILE: {
    MAX_WIDGETS: 10,
    MAX_SHORTCUTS: 20,
    MAX_QUICK_ACTIONS: 8,
    CACHE_SIZE_MB: 50
  },
  
  // Watch platforms
  WATCH: {
    MAX_COMPLICATIONS: 5,
    MAX_QUICK_ACTIONS: 4,
    CACHE_SIZE_MB: 10
  },
  
  // TV platforms
  TV: {
    MAX_DASHBOARD_ITEMS: 50,
    REFRESH_INTERVAL_MS: 30000,
    CACHE_SIZE_MB: 100
  },
  
  // Car platforms
  CAR: {
    MAX_QUICK_ACTIONS: 6,
    MAX_VOICE_COMMANDS: 20,
    RESPONSE_TIMEOUT_MS: 3000
  },
  
  // Smart display platforms
  SMART_DISPLAY: {
    MAX_DASHBOARD_ITEMS: 30,
    MAX_ROOMS: 10,
    REFRESH_INTERVAL_MS: 10000
  },
  
  // Web platform
  WEB: {
    MAX_DASHBOARD_ITEMS: 100,
    CACHE_SIZE_MB: 200,
    WEBSOCKET_TIMEOUT_MS: 30000
  },
  
  // Desktop platforms
  DESKTOP: {
    MAX_DASHBOARD_ITEMS: 200,
    MAX_WINDOWS: 10,
    CACHE_SIZE_MB: 500
  }
} as const;

export const ANIMATION_DURATIONS = {
  FAST: 150,
  NORMAL: 250,
  SLOW: 350,
  EXTRA_SLOW: 500
} as const;

export const REFRESH_INTERVALS = {
  REAL_TIME: 1000,      // 1 second
  FREQUENT: 5000,       // 5 seconds
  NORMAL: 15000,        // 15 seconds
  SLOW: 60000,          // 1 minute
  VERY_SLOW: 300000     // 5 minutes
} as const;

export const NETWORK_TIMEOUTS = {
  FAST: 3000,           // 3 seconds
  NORMAL: 10000,        // 10 seconds
  SLOW: 30000,          // 30 seconds
  DISCOVERY: 60000      // 1 minute
} as const;

export const ERROR_MESSAGES = {
  NETWORK: {
    OFFLINE: 'You are currently offline. Please check your internet connection.',
    TIMEOUT: 'Request timed out. Please try again.',
    SERVER_ERROR: 'Server error occurred. Please try again later.',
    UNAUTHORIZED: 'Your session has expired. Please log in again.'
  },
  DEVICE: {
    NOT_FOUND: 'Device not found or no longer available.',
    OFFLINE: 'Device is currently offline.',
    COMMAND_FAILED: 'Failed to execute command on device.',
    DISCOVERY_FAILED: 'Device discovery failed. Please try again.'
  },
  AUTOMATION: {
    NOT_FOUND: 'Automation not found.',
    DISABLED: 'Automation is currently disabled.',
    EXECUTION_FAILED: 'Failed to execute automation.',
    CONDITIONS_NOT_MET: 'Automation conditions are not met.'
  },
  SCENE: {
    NOT_FOUND: 'Scene not found.',
    ACTIVATION_FAILED: 'Failed to activate scene.',
    NO_DEVICES: 'Scene has no devices configured.'
  },
  VALIDATION: {
    REQUIRED_FIELD: 'This field is required.',
    INVALID_EMAIL: 'Please enter a valid email address.',
    WEAK_PASSWORD: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character.',
    PASSWORDS_DONT_MATCH: 'Passwords do not match.'
  }
} as const;

export const SUCCESS_MESSAGES = {
  AUTH: {
    LOGIN: 'Successfully logged in!',
    LOGOUT: 'Successfully logged out!',
    REGISTER: 'Account created successfully!',
    PASSWORD_CHANGED: 'Password changed successfully!'
  },
  DEVICE: {
    COMMAND_EXECUTED: 'Command executed successfully!',
    DISCOVERY_COMPLETED: 'Device discovery completed!',
    ADDED: 'Device added successfully!',
    REMOVED: 'Device removed successfully!'
  },
  AUTOMATION: {
    TRIGGERED: 'Automation triggered successfully!',
    CREATED: 'Automation created successfully!',
    UPDATED: 'Automation updated successfully!',
    DELETED: 'Automation deleted successfully!'
  },
  SCENE: {
    ACTIVATED: 'Scene activated successfully!',
    CREATED: 'Scene created successfully!',
    UPDATED: 'Scene updated successfully!',
    DELETED: 'Scene deleted successfully!'
  }
} as const;

export const FEATURE_FLAGS = {
  // Core features
  VOICE_CONTROL: true,
  AI_SUGGESTIONS: true,
  OFFLINE_MODE: true,
  CLOUD_SYNC: true,
  
  // Platform features
  WIDGETS: true,
  SHORTCUTS: true,
  COMPLICATIONS: true,
  CAR_INTEGRATION: true,
  
  // Advanced features
  MACHINE_LEARNING: true,
  PREDICTIVE_AUTOMATION: true,
  ENERGY_MONITORING: true,
  SECURITY_MONITORING: true,
  
  // Beta features
  GESTURE_CONTROL: false,
  MOOD_LIGHTING: false,
  BIOMETRIC_AUTH: false,
  NFC_TRIGGERS: false
} as const;

export const SUPPORTED_LANGUAGES = {
  en: { name: 'English', nativeName: 'English' },
  es: { name: 'Spanish', nativeName: 'Español' },
  fr: { name: 'French', nativeName: 'Français' },
  de: { name: 'German', nativeName: 'Deutsch' },
  it: { name: 'Italian', nativeName: 'Italiano' },
  pt: { name: 'Portuguese', nativeName: 'Português' },
  zh: { name: 'Chinese', nativeName: '中文' },
  ja: { name: 'Japanese', nativeName: '日本語' },
  ko: { name: 'Korean', nativeName: '한국어' },
  ru: { name: 'Russian', nativeName: 'Русский' }
} as const;

export const DEFAULT_SETTINGS = {
  theme: 'auto',
  language: 'en',
  units: 'metric',
  notifications: {
    push: true,
    email: false,
    deviceAlerts: true,
    automationAlerts: true,
    securityAlerts: true
  },
  privacy: {
    shareAnalytics: false,
    locationTracking: false,
    voiceRecording: true,
    cameraAccess: false
  },
  accessibility: {
    largeText: false,
    highContrast: false,
    voiceControl: false,
    screenReader: false
  }
} as const;