// Advanced Device Type Definitions for RS Connect Platform

export interface BaseAdvancedDevice {
  id: string;
  name: string;
  roomId: string;
  homeId: string;
  isOnline: boolean;
  manufacturer: string;
  model: string;
  firmwareVersion: string;
  energyUsage: number; // watts
  lastUpdated: string;
  installationDate: string;
  warrantyExpiry: string;
  maintenanceSchedule?: MaintenanceSchedule;
  aiLearningEnabled: boolean;
  securityLevel: 'basic' | 'standard' | 'professional' | 'enterprise';
}

export interface MaintenanceSchedule {
  nextMaintenance: string;
  maintenanceType: 'routine' | 'filter_change' | 'calibration' | 'repair';
  predictedFailureDate?: string;
  healthScore: number; // 0-100
  recommendations: string[];
}

// ADVANCED LIGHTING SYSTEM
export interface AdvancedLightingDevice extends BaseAdvancedDevice {
  type: 'advanced_lighting';
  capabilities: LightingCapabilities;
  currentState: LightingState;
  scenes: LightingScene[];
  circadianSettings: CircadianSettings;
  energyProfile: EnergyProfile;
  colorProfiles: ColorProfile[];
  automationRules: LightingAutomationRule[];
}

export interface LightingCapabilities {
  dimmable: boolean;
  colorChanging: boolean;
  whiteTemperature: boolean;
  rgbColors: boolean;
  effects: string[];
  maxBrightness: number;
  minColorTemp: number; // Kelvin
  maxColorTemp: number; // Kelvin
  powerModes: PowerMode[];
  musicSync: boolean;
  motionSensitive: boolean;
}

export interface LightingState {
  isOn: boolean;
  brightness: number; // 0-100
  colorTemp: number; // Kelvin
  rgbColor?: RGBColor;
  activeScene?: string;
  effect?: string;
  powerMode: PowerMode;
  adaptiveMode: boolean;
}

export interface LightingScene {
  id: string;
  name: string;
  description: string;
  category: 'work' | 'relax' | 'entertainment' | 'sleep' | 'custom';
  settings: LightingState;
  transitionDuration: number; // seconds
  scheduleTriggers?: ScheduleTrigger[];
  aiOptimized: boolean;
}

export interface CircadianSettings {
  enabled: boolean;
  sunrise: string; // HH:MM
  sunset: string; // HH:MM
  adaptToWeather: boolean;
  personalizedCurve: boolean;
  sleepOptimization: boolean;
  productivityBoost: boolean;
}

// CLIMATE & HVAC INTELLIGENCE
export interface AdvancedClimateDevice extends BaseAdvancedDevice {
  type: 'advanced_climate';
  climateCapabilities: ClimateCapabilities;
  currentClimate: ClimateState;
  zones: ClimateZone[];
  predictiveSettings: PredictiveClimateSettings;
  airQuality: AirQualityData;
  energyOptimization: ClimateEnergySettings;
  occupancyLearning: OccupancyPattern[];
}

export interface ClimateCapabilities {
  heating: boolean;
  cooling: boolean;
  dehumidification: boolean;
  humidification: boolean;
  airPurification: boolean;
  ventilation: boolean;
  zoneControl: boolean;
  smartVents: boolean;
  weatherIntegration: boolean;
  occupancyDetection: boolean;
}

export interface ClimateState {
  currentTemp: number;
  targetTemp: number;
  humidity: number;
  targetHumidity: number;
  mode: 'off' | 'heat' | 'cool' | 'auto' | 'eco' | 'sleep';
  fanSpeed: number;
  airQualityIndex: number;
  energyMode: 'standard' | 'eco' | 'performance';
  weatherAdaptation: boolean;
}

export interface ClimateZone {
  id: string;
  name: string;
  rooms: string[];
  independentControl: boolean;
  currentTemp: number;
  targetTemp: number;
  occupancyStatus: 'occupied' | 'vacant' | 'sleeping';
  priority: number; // 1-10
}

export interface PredictiveClimateSettings {
  enabled: boolean;
  learningPeriod: number; // days
  weatherForecasting: boolean;
  occupancyPrediction: boolean;
  energyOptimization: boolean;
  comfortPriority: number; // 1-10, 10 = comfort over energy
  adaptationSpeed: 'conservative' | 'moderate' | 'aggressive';
}

// SECURITY & ACCESS CONTROL
export interface AdvancedSecurityDevice extends BaseAdvancedDevice {
  type: 'advanced_security';
  securityCapabilities: SecurityCapabilities;
  currentSecurity: SecurityState;
  accessControl: AccessControlSettings;
  aiAnalysis: SecurityAIAnalysis;
  alerts: SecurityAlert[];
  behaviorLearning: BehaviorPattern[];
  threatAssessment: ThreatAssessment;
}

export interface SecurityCapabilities {
  cameras: boolean;
  motionDetection: boolean;
  faceRecognition: boolean;
  voiceRecognition: boolean;
  biometricAccess: boolean;
  smartLocks: boolean;
  glassBreakDetection: boolean;
  perimeter: boolean;
  nightVision: boolean;
  twoWayAudio: boolean;
}

export interface SecurityState {
  armingState: 'disarmed' | 'home' | 'away' | 'night' | 'custom';
  activeZones: string[];
  bypassedZones: string[];
  lastTriggered?: string;
  recordingActive: boolean;
  livestreamActive: boolean;
  aiAnalysisActive: boolean;
}

export interface AccessControlSettings {
  familyMembers: FamilyMember[];
  guestAccess: GuestAccess[];
  automatedLocking: boolean;
  geofencing: boolean;
  temporaryAccess: TemporaryAccess[];
  emergencyOverride: boolean;
}

export interface FamilyMember {
  id: string;
  name: string;
  accessLevel: 'admin' | 'standard' | 'limited' | 'child';
  biometricData?: BiometricData;
  schedule?: AccessSchedule;
  devices: string[];
  notifications: boolean;
}

// ENTERTAINMENT & MEDIA INTELLIGENCE
export interface AdvancedEntertainmentDevice extends BaseAdvancedDevice {
  type: 'advanced_entertainment';
  entertainmentCapabilities: EntertainmentCapabilities;
  currentMedia: MediaState;
  scenes: EntertainmentScene[];
  multiRoom: MultiRoomSettings;
  gamingOptimization: GamingOptimization;
  partyMode: PartyModeSettings;
  contentAwareness: ContentAwarenessSettings;
}

export interface EntertainmentCapabilities {
  audioZones: number;
  videoDisplays: number;
  immersiveLighting: boolean;
  surround: string; // '2.1', '5.1', '7.1', 'atmos'
  hdr: boolean;
  gameMode: boolean;
  voiceControl: boolean;
  musicServices: string[];
  streamingPlatforms: string[];
  wirelessConnectivity: string[];
}

export interface MediaState {
  playing: boolean;
  source: string;
  content: ContentInfo;
  volume: number;
  activeScene: string;
  audioMode: string;
  videoMode: string;
  gamingMode: boolean;
  partyMode: boolean;
}

export interface ContentInfo {
  title?: string;
  type: 'movie' | 'tv' | 'music' | 'game' | 'podcast' | 'audiobook';
  genre?: string;
  duration?: number;
  position?: number;
  platform?: string;
  quality?: string;
  aiRecommended: boolean;
}

// ADVANCED AI INTEGRATION
export interface AIIntegrationSettings {
  voiceAssistant: VoiceAssistantSettings;
  predictiveMaintenance: PredictiveMaintenanceSettings;
  crossDeviceLearning: CrossDeviceLearningSettings;
  ecosystemAnalysis: EcosystemAnalysisSettings;
  performanceOptimization: PerformanceOptimizationSettings;
}

export interface VoiceAssistantSettings {
  enabled: boolean;
  wakeWord: string;
  language: string;
  personalizedVoice: boolean;
  contextualUnderstanding: boolean;
  proactiveRecommendations: boolean;
  privacyMode: boolean;
  offlineProcessing: boolean;
}

export interface PredictiveMaintenanceSettings {
  enabled: boolean;
  alertThreshold: number; // days before predicted failure
  automaticOrdering: boolean;
  serviceTechScheduling: boolean;
  performanceBaseline: boolean;
  usagePatternAnalysis: boolean;
}

// PROFESSIONAL FEATURES
export interface ProfessionalFeatures {
  energyOptimization: EnergyOptimizationSettings;
  healthWellness: HealthWellnessSettings;
  installationTools: InstallationToolsSettings;
  analytics: AnalyticsSettings;
  communityAutomation: CommunityAutomationSettings;
}

export interface EnergyOptimizationSettings {
  smartGridIntegration: boolean;
  solarBatteryIntegration: boolean;
  timeOfUseOptimization: boolean;
  loadBalancing: boolean;
  demandResponse: boolean;
  carbonFootprintTracking: boolean;
  roiTracking: boolean;
  utilityRebateTracking: boolean;
}

export interface HealthWellnessSettings {
  airQualityOptimization: boolean;
  circadianLighting: boolean;
  sleepOptimization: boolean;
  allergenReduction: boolean;
  uvSanitization: boolean;
  soundTherapy: boolean;
  temperatureTherapy: boolean;
  aromatherapyIntegration: boolean;
}

export interface AnalyticsSettings {
  realTimeMonitoring: boolean;
  historicalTrends: boolean;
  predictiveAnalytics: boolean;
  energyReports: boolean;
  usagePatterns: boolean;
  performanceMetrics: boolean;
  roi: boolean;
  benchmarking: boolean;
}

// SUPPORTING INTERFACES
export interface RGBColor {
  red: number;
  green: number;
  blue: number;
  alpha?: number;
}

export interface ColorProfile {
  id: string;
  name: string;
  category: 'warm' | 'cool' | 'party' | 'reading' | 'cinema' | 'custom';
  colors: RGBColor[];
  description: string;
  energyEfficient: boolean;
}

export interface PowerMode {
  id: string;
  name: string;
  powerConsumption: number; // percentage of max
  performance: number; // percentage of max performance
  description: string;
}

export interface EnergyProfile {
  dailyConsumption: number; // kWh
  peakConsumption: number; // watts
  efficiencyRating: string;
  costPerDay: number;
  carbonFootprint: number; // kg CO2
  optimizationRecommendations: string[];
}

export interface ScheduleTrigger {
  type: 'time' | 'sunrise' | 'sunset' | 'occupancy' | 'weather';
  value: string | number;
  condition?: string;
}

export interface LightingAutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  triggers: ScheduleTrigger[];
  actions: LightingState;
  priority: number;
  aiLearned: boolean;
}

export interface AirQualityData {
  pm25: number;
  pm10: number;
  co2: number;
  voc: number;
  humidity: number;
  temperature: number;
  aqi: number;
  recommendations: string[];
}

export interface ClimateEnergySettings {
  smartScheduling: boolean;
  occupancyBased: boolean;
  weatherAdaptive: boolean;
  loadShifting: boolean;
  preconditioning: boolean;
  ecoMode: boolean;
  peakAvoidance: boolean;
  gridIntegration: boolean;
}

export interface OccupancyPattern {
  roomId: string;
  dayOfWeek: number; // 0-6
  hourlyOccupancy: number[]; // 24 hour array of 0-1 probability
  seasonal: boolean;
  confidence: number;
  lastLearned: string;
}

export interface SecurityAlert {
  id: string;
  timestamp: string;
  type: 'breach' | 'anomaly' | 'maintenance' | 'system';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  acknowledged: boolean;
  resolved: boolean;
  deviceId?: string;
  location?: string;
  aiAnalysis?: string;
}

export interface BehaviorPattern {
  id: string;
  type: 'access' | 'movement' | 'routine' | 'anomaly';
  pattern: string;
  confidence: number;
  lastSeen: string;
  frequency: number;
  normal: boolean;
}

export interface ThreatAssessment {
  currentLevel: 'green' | 'yellow' | 'orange' | 'red';
  factors: ThreatFactor[];
  recommendations: string[];
  lastUpdated: string;
  aiConfidence: number;
}

export interface ThreatFactor {
  type: string;
  description: string;
  severity: number; // 1-10
  likelihood: number; // 1-10
  mitigation?: string;
}

export interface BiometricData {
  fingerprint: boolean;
  faceId: boolean;
  voiceprint: boolean;
  iris: boolean;
  palmprint: boolean;
}

export interface AccessSchedule {
  allowedHours: TimeRange[];
  allowedDays: number[]; // 0-6
  exceptions: DateTimeRange[];
}

export interface TimeRange {
  start: string; // HH:MM
  end: string; // HH:MM
}

export interface DateTimeRange {
  start: string; // ISO date
  end: string; // ISO date
  reason: string;
}

export interface GuestAccess {
  id: string;
  name: string;
  accessCode?: string;
  validFrom: string;
  validUntil: string;
  allowedAreas: string[];
  restrictions: string[];
  notifyOnUse: boolean;
}

export interface TemporaryAccess {
  id: string;
  purpose: string;
  grantedBy: string;
  grantedTo: string;
  validFrom: string;
  validUntil: string;
  accessLevel: string;
  autoRevoke: boolean;
}

export interface EntertainmentScene {
  id: string;
  name: string;
  description: string;
  category: 'movie' | 'music' | 'gaming' | 'party' | 'relaxation';
  audioSettings: AudioSettings;
  videoSettings: VideoSettings;
  lightingSync: boolean;
  environmentalSync: boolean;
}

export interface AudioSettings {
  volume: number;
  bass: number;
  treble: number;
  balance: number;
  surround: boolean;
  dynamicRange: boolean;
  nightMode: boolean;
}

export interface VideoSettings {
  brightness: number;
  contrast: number;
  saturation: number;
  sharpness: number;
  colorMode: string;
  hdr: boolean;
  gameMode: boolean;
}

export interface MultiRoomSettings {
  enabled: boolean;
  syncedRooms: string[];
  individualControl: boolean;
  followMe: boolean;
  zoneGrouping: boolean;
  handoff: boolean;
}

export interface GamingOptimization {
  lowLatencyMode: boolean;
  frameRateOptimization: boolean;
  hdrGaming: boolean;
  immersiveLighting: boolean;
  hapticsSync: boolean;
  networkOptimization: boolean;
}

export interface PartyModeSettings {
  guestCount: number;
  eventType: string;
  musicSync: boolean;
  lightingSync: boolean;
  climateAdjustment: boolean;
  securityAdjustment: boolean;
  duration: number; // hours
}

export interface ContentAwarenessSettings {
  genreBasedOptimization: boolean;
  moodDetection: boolean;
  automaticSceneSelection: boolean;
  contentRecommendations: boolean;
  parentalControls: boolean;
  accessibilityEnhancements: boolean;
}

export interface CrossDeviceLearningSettings {
  enabled: boolean;
  sharePatterns: boolean;
  privacyLevel: 'anonymous' | 'household' | 'personal';
  learningSpeed: 'slow' | 'moderate' | 'fast';
  manualOverride: boolean;
}

export interface EcosystemAnalysisSettings {
  deviceInteractionMapping: boolean;
  bottleneckDetection: boolean;
  optimizationRecommendations: boolean;
  performanceBaseline: boolean;
  networkAnalysis: boolean;
}

export interface PerformanceOptimizationSettings {
  realtimeMonitoring: boolean;
  automaticTuning: boolean;
  resourceAllocation: boolean;
  priorityManagement: boolean;
  loadBalancing: boolean;
}

export interface InstallationToolsSettings {
  diagnosticMode: boolean;
  calibrationTools: boolean;
  networkTesting: boolean;
  commissioningWizard: boolean;
  technicalSupport: boolean;
}

export interface CommunityAutomationSettings {
  shareAutomations: boolean;
  downloadCommunityAutomations: boolean;
  aiCurationEnabled: boolean;
  ratingsAndReviews: boolean;
  privacyLevel: string;
}

// Union type for all advanced devices
export type AnyAdvancedDevice = 
  | AdvancedLightingDevice
  | AdvancedClimateDevice
  | AdvancedSecurityDevice
  | AdvancedEntertainmentDevice;

// Device control commands
export interface DeviceCommand {
  deviceId: string;
  command: string;
  parameters: Record<string, any>;
  timestamp: string;
  userId: string;
  source: 'manual' | 'scheduled' | 'ai' | 'automation';
}

// Real-time update events
export interface DeviceUpdateEvent {
  deviceId: string;
  deviceType: string;
  updateType: 'state' | 'config' | 'status' | 'alert';
  data: Partial<AnyAdvancedDevice>;
  timestamp: string;
}