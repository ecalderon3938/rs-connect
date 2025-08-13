/**
 * Enterprise Platform Foundation Service
 * Multi-tenant architecture and enterprise management for RS Connect
 */

import { EventEmitter } from 'events';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Enterprise {
  id: string;
  name: string;
  type: 'corporation' | 'university' | 'hospital' | 'government' | 'retail' | 'hospitality' | 'manufacturing';
  industry: string;
  size: 'small' | 'medium' | 'large' | 'enterprise';
  headquarters: Address;
  contact: ContactInfo;
  subscription: Subscription;
  settings: EnterpriseSettings;
  buildings: string[];
  users: string[];
  departments: Department[];
  compliance: ComplianceRequirements;
  createdAt: Date;
  lastUpdated: Date;
}

export interface Address {
  street: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  coordinates?: { latitude: number; longitude: number };
  timezone: string;
}

export interface ContactInfo {
  primaryContact: Person;
  billingContact: Person;
  technicalContact: Person;
  emergencyContact: Person;
}

export interface Person {
  name: string;
  title: string;
  email: string;
  phone: string;
  mobile?: string;
}

export interface Subscription {
  plan: 'basic' | 'professional' | 'enterprise' | 'custom';
  startDate: Date;
  endDate: Date;
  status: 'active' | 'suspended' | 'cancelled' | 'trial';
  features: string[];
  limits: SubscriptionLimits;
  billing: BillingInfo;
}

export interface SubscriptionLimits {
  maxBuildings: number;
  maxDevices: number;
  maxUsers: number;
  dataRetentionDays: number;
  apiCallsPerMonth: number;
  supportLevel: 'basic' | 'standard' | 'premium' | '24x7';
  customIntegrations: boolean;
  advancedAnalytics: boolean;
}

export interface BillingInfo {
  billingCycle: 'monthly' | 'quarterly' | 'annual';
  currency: string;
  amount: number;
  lastPayment: Date;
  nextPayment: Date;
  paymentMethod: string;
  invoiceHistory: Invoice[];
}

export interface Invoice {
  id: string;
  date: Date;
  amount: number;
  currency: string;
  status: 'paid' | 'pending' | 'overdue' | 'cancelled';
  items: InvoiceItem[];
  pdfUrl?: string;
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface EnterpriseSettings {
  branding: BrandingSettings;
  security: SecuritySettings;
  integration: IntegrationSettings;
  notifications: NotificationSettings;
  dataPolicy: DataPolicySettings;
  operationalHours: OperationalHours;
  customizations: CustomizationSettings;
}

export interface BrandingSettings {
  logoUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  customCss?: string;
  whiteLabel: boolean;
}

export interface SecuritySettings {
  enforceSSO: boolean;
  ssoProvider?: 'azure_ad' | 'okta' | 'auth0' | 'google' | 'custom';
  ssoConfig?: Record<string, any>;
  mfaRequired: boolean;
  mfaMethods: string[];
  passwordPolicy: PasswordPolicy;
  sessionTimeout: number;
  ipWhitelist: string[];
  auditLogging: boolean;
  encryptionLevel: 'standard' | 'enhanced' | 'fips_140';
}

export interface PasswordPolicy {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSymbols: boolean;
  prohibitCommon: boolean;
  expirationDays: number;
  historyCount: number;
}

export interface IntegrationSettings {
  enabledIntegrations: string[];
  apiAccess: boolean;
  webhookEndpoints: string[];
  customConnectors: boolean;
  dataExportFormats: string[];
  realTimeSync: boolean;
}

export interface NotificationSettings {
  emailNotifications: boolean;
  smsNotifications: boolean;
  pushNotifications: boolean;
  slackIntegration?: SlackConfig;
  teamsIntegration?: TeamsConfig;
  customWebhooks: WebhookConfig[];
  escalationPolicies: EscalationPolicy[];
}

export interface SlackConfig {
  webhookUrl: string;
  channel: string;
  mentionUsers: string[];
}

export interface TeamsConfig {
  webhookUrl: string;
  channel: string;
}

export interface WebhookConfig {
  name: string;
  url: string;
  events: string[];
  headers: Record<string, string>;
  authentication?: AuthConfig;
}

export interface AuthConfig {
  type: 'bearer' | 'basic' | 'api_key' | 'oauth2';
  credentials: Record<string, string>;
}

export interface EscalationPolicy {
  name: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  steps: EscalationStep[];
  enabled: boolean;
}

export interface EscalationStep {
  order: number;
  delayMinutes: number;
  recipients: string[];
  method: 'email' | 'sms' | 'call' | 'slack' | 'teams';
  message: string;
}

export interface DataPolicySettings {
  retention: DataRetentionPolicy;
  privacy: PrivacySettings;
  backup: BackupSettings;
  archival: ArchivalSettings;
  compliance: string[];
}

export interface DataRetentionPolicy {
  deviceData: number; // days
  userActivity: number;
  systemLogs: number;
  auditLogs: number;
  reports: number;
  customRetention: Record<string, number>;
}

export interface PrivacySettings {
  dataMinimization: boolean;
  anonymization: boolean;
  pseudonymization: boolean;
  consentTracking: boolean;
  rightToForget: boolean;
  dataPortability: boolean;
  crossBorderTransfer: boolean;
  allowedRegions: string[];
}

export interface BackupSettings {
  frequency: 'hourly' | 'daily' | 'weekly';
  retention: number; // days
  offsite: boolean;
  encrypted: boolean;
  testRestores: boolean;
}

export interface ArchivalSettings {
  enabled: boolean;
  threshold: number; // days
  storage: 'cold' | 'glacier' | 'tape';
  compression: boolean;
  encryption: boolean;
}

export interface OperationalHours {
  timezone: string;
  businessHours: BusinessHours[];
  holidays: Holiday[];
  emergencyContacts: EmergencyContact[];
  maintenanceWindows: MaintenanceWindow[];
}

export interface BusinessHours {
  dayOfWeek: number; // 0-6, Sunday=0
  open: string; // HH:MM
  close: string; // HH:MM
  closed: boolean;
}

export interface Holiday {
  name: string;
  date: Date;
  recurring: boolean;
  affectsOperations: boolean;
}

export interface EmergencyContact {
  name: string;
  role: string;
  phone: string;
  email: string;
  priority: number;
  availability: '24x7' | 'business_hours' | 'on_call';
}

export interface MaintenanceWindow {
  name: string;
  description: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  dayOfWeek: number;
  frequency: 'weekly' | 'monthly' | 'quarterly';
  affectedSystems: string[];
}

export interface CustomizationSettings {
  dashboardLayout: string;
  defaultViews: Record<string, any>;
  customFields: CustomField[];
  automationTemplates: string[];
  reportTemplates: string[];
  customWidgets: string[];
}

export interface CustomField {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'select' | 'multiselect';
  required: boolean;
  options?: string[];
  validation?: string;
  description: string;
}

export interface Department {
  id: string;
  name: string;
  description: string;
  manager: string; // user ID
  members: string[]; // user IDs
  budget: DepartmentBudget;
  buildings: string[]; // building IDs
  devices: string[]; // device IDs
  permissions: DepartmentPermissions;
  costCenter: string;
  createdAt: Date;
}

export interface DepartmentBudget {
  annual: number;
  currency: string;
  spent: number;
  allocated: Record<string, number>; // category -> amount
  approvers: string[]; // user IDs
}

export interface DepartmentPermissions {
  canManageDevices: boolean;
  canViewReports: boolean;
  canConfigureAutomation: boolean;
  canManageBudget: boolean;
  canApproveExpenses: boolean;
  customPermissions: Record<string, boolean>;
}

export interface ComplianceRequirements {
  standards: ComplianceStandard[];
  certifications: Certification[];
  audits: Audit[];
  policies: Policy[];
  monitoring: ComplianceMonitoring;
}

export interface ComplianceStandard {
  name: string;
  version: string;
  required: boolean;
  status: 'compliant' | 'non_compliant' | 'in_progress' | 'not_applicable';
  lastAssessment: Date;
  nextAssessment: Date;
  requirements: ComplianceRequirement[];
}

export interface ComplianceRequirement {
  id: string;
  description: string;
  status: 'met' | 'not_met' | 'partial' | 'not_applicable';
  evidence: string[];
  controls: string[];
  responsible: string;
  dueDate?: Date;
}

export interface Certification {
  name: string;
  issuer: string;
  issueDate: Date;
  expirationDate: Date;
  status: 'active' | 'expired' | 'suspended' | 'pending';
  certificateUrl?: string;
  scope: string[];
}

export interface Audit {
  id: string;
  type: 'internal' | 'external' | 'regulatory' | 'certification';
  auditor: string;
  scope: string[];
  startDate: Date;
  endDate: Date;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  findings: AuditFinding[];
  report?: AuditReport;
}

export interface AuditFinding {
  id: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  description: string;
  evidence: string[];
  recommendation: string;
  status: 'open' | 'in_progress' | 'closed' | 'accepted_risk';
  responsible: string;
  dueDate: Date;
  closedDate?: Date;
}

export interface AuditReport {
  summary: string;
  overallRating: string;
  findings: number;
  recommendations: string[];
  documentUrl: string;
  publishedDate: Date;
}

export interface Policy {
  id: string;
  name: string;
  version: string;
  category: 'security' | 'privacy' | 'operational' | 'compliance' | 'hr';
  description: string;
  content: string;
  owner: string;
  approver: string;
  effectiveDate: Date;
  reviewDate: Date;
  status: 'draft' | 'under_review' | 'approved' | 'active' | 'archived';
  applicableRoles: string[];
  acknowledgmentRequired: boolean;
  acknowledgments: PolicyAcknowledgment[];
}

export interface PolicyAcknowledgment {
  userId: string;
  acknowledgedDate: Date;
  version: string;
  ipAddress: string;
}

export interface ComplianceMonitoring {
  automated: boolean;
  frequency: 'continuous' | 'daily' | 'weekly' | 'monthly';
  alertThreshold: number;
  dashboardEnabled: boolean;
  reportingFrequency: 'weekly' | 'monthly' | 'quarterly';
  stakeholders: string[];
}

export interface Building {
  id: string;
  enterpriseId: string;
  name: string;
  type: 'office' | 'warehouse' | 'retail' | 'hospital' | 'school' | 'hotel' | 'residential' | 'industrial';
  address: Address;
  specifications: BuildingSpecs;
  systems: BuildingSystems;
  occupancy: BuildingOccupancy;
  energy: BuildingEnergy;
  maintenance: BuildingMaintenance;
  security: BuildingSecurity;
  devices: string[];
  floors: Floor[];
  zones: Zone[];
  managers: string[];
  status: 'active' | 'inactive' | 'maintenance' | 'construction';
  createdAt: Date;
  lastUpdated: Date;
}

export interface BuildingSpecs {
  totalArea: number; // square feet
  floors: number;
  yearBuilt: number;
  yearRenovated?: number;
  occupancyType: string;
  maxOccupancy: number;
  construction: string;
  certifications: string[];
  accessibility: AccessibilityFeatures;
}

export interface AccessibilityFeatures {
  adaCompliant: boolean;
  wheelchairAccessible: boolean;
  elevators: number;
  ramps: number;
  accessibleParkingSpaces: number;
  accessibleRestrooms: number;
  hearingLoopSystems: boolean;
  brailleSignage: boolean;
}

export interface BuildingSystems {
  hvac: HVACSystem[];
  lighting: LightingSystem[];
  security: SecuritySystem[];
  fire: FireSafetySystem;
  elevator: ElevatorSystem[];
  plumbing: PlumbingSystem;
  electrical: ElectricalSystem;
  network: NetworkSystem;
  audioVisual: AudioVisualSystem[];
}

export interface HVACSystem {
  id: string;
  type: 'central' | 'split' | 'package' | 'vrf' | 'geothermal';
  manufacturer: string;
  model: string;
  capacity: number; // BTU
  efficiency: number; // SEER/EER
  zones: string[];
  installDate: Date;
  maintenanceSchedule: MaintenanceSchedule;
  controls: string[]; // device IDs
}

export interface LightingSystem {
  id: string;
  type: 'led' | 'fluorescent' | 'incandescent' | 'halogen';
  zones: string[];
  fixtures: number;
  totalWattage: number;
  controls: string[]; // device IDs
  sensors: string[]; // device IDs
  schedules: LightingSchedule[];
}

export interface LightingSchedule {
  name: string;
  zones: string[];
  schedule: { time: string; level: number; days: number[] }[];
  overrides: { date: Date; schedule: any }[];
}

export interface SecuritySystem {
  id: string;
  type: 'access_control' | 'video_surveillance' | 'intrusion_detection' | 'perimeter';
  manufacturer: string;
  model: string;
  coverage: string[];
  devices: string[]; // device IDs
  monitoring: '24x7' | 'business_hours' | 'none';
  responseProtocol: string;
}

export interface FireSafetySystem {
  detectors: number;
  sprinklers: number;
  alarms: number;
  exits: number;
  extinguishers: number;
  lastInspection: Date;
  nextInspection: Date;
  certificate: string;
}

export interface ElevatorSystem {
  id: string;
  type: 'passenger' | 'freight' | 'service';
  capacity: number; // lbs
  floors: number[];
  manufacturer: string;
  model: string;
  installDate: Date;
  lastInspection: Date;
  nextInspection: Date;
  maintenanceContract: string;
}

export interface PlumbingSystem {
  waterSupply: 'municipal' | 'well' | 'mixed';
  sewage: 'municipal' | 'septic' | 'treatment';
  fixtures: number;
  emergencyShutoffs: number;
  backflowPrevention: boolean;
  lastInspection: Date;
}

export interface ElectricalSystem {
  mainCapacity: number; // amps
  voltage: number;
  phases: number;
  panels: number;
  circuits: number;
  emergencyPower: boolean;
  generatorCapacity?: number; // kW
  lastInspection: Date;
  nextInspection: Date;
}

export interface NetworkSystem {
  wiredConnections: number;
  wifiAccessPoints: number;
  switches: number;
  routers: number;
  bandwidth: number; // Mbps
  redundancy: boolean;
  monitoring: boolean;
}

export interface AudioVisualSystem {
  id: string;
  type: 'conference' | 'presentation' | 'digital_signage' | 'background_music' | 'paging';
  rooms: string[];
  devices: string[];
  centralControl: boolean;
}

export interface MaintenanceSchedule {
  frequency: 'weekly' | 'monthly' | 'quarterly' | 'annually';
  tasks: MaintenanceTask[];
  contractor: string;
  cost: number;
  nextDue: Date;
}

export interface MaintenanceTask {
  name: string;
  description: string;
  duration: number; // minutes
  parts: string[];
  tools: string[];
  safety: string[];
}

export interface BuildingOccupancy {
  typical: OccupancyPattern[];
  current: number;
  capacity: number;
  peakTimes: PeakOccupancy[];
  tracking: OccupancyTracking;
}

export interface OccupancyPattern {
  dayOfWeek: number;
  hourly: number[]; // 24 hours
  seasonal: Record<string, number>;
}

export interface PeakOccupancy {
  time: string;
  occupancy: number;
  frequency: number;
  events: string[];
}

export interface OccupancyTracking {
  method: 'wifi' | 'bluetooth' | 'camera' | 'badge' | 'sensor' | 'combined';
  accuracy: number;
  privacy: boolean;
  realTime: boolean;
  zones: string[];
}

export interface BuildingEnergy {
  consumption: EnergyConsumption;
  generation: EnergyGeneration;
  storage: EnergyStorage;
  efficiency: EnergyEfficiency;
  monitoring: EnergyMonitoring;
}

export interface EnergyConsumption {
  total: number; // kWh/month
  breakdown: Record<string, number>;
  peak: number; // kW
  offPeak: number; // kW
  cost: number; // $/month
  carbon: number; // kg CO2/month
  trends: ConsumptionTrend[];
}

export interface ConsumptionTrend {
  period: 'hour' | 'day' | 'week' | 'month' | 'year';
  data: { timestamp: Date; value: number }[];
  trend: 'increasing' | 'decreasing' | 'stable';
}

export interface EnergyGeneration {
  solar?: SolarSystem;
  wind?: WindSystem;
  other?: OtherGeneration[];
}

export interface SolarSystem {
  capacity: number; // kW
  panels: number;
  efficiency: number;
  generation: number; // kWh/month
  savings: number; // $/month
}

export interface WindSystem {
  capacity: number; // kW
  turbines: number;
  generation: number; // kWh/month
}

export interface OtherGeneration {
  type: string;
  capacity: number;
  generation: number;
}

export interface EnergyStorage {
  batteries?: BatterySystem;
  thermal?: ThermalStorage;
}

export interface BatterySystem {
  capacity: number; // kWh
  power: number; // kW
  efficiency: number;
  cycles: number;
}

export interface ThermalStorage {
  type: 'ice' | 'chilled_water' | 'hot_water';
  capacity: number; // BTU
  efficiency: number;
}

export interface EnergyEfficiency {
  rating: string; // Energy Star, LEED, etc.
  score: number; // 0-100
  improvements: EfficiencyImprovement[];
  benchmarks: EfficiencyBenchmark[];
}

export interface EfficiencyImprovement {
  measure: string;
  savings: number; // kWh/year
  cost: number;
  payback: number; // years
  status: 'planned' | 'in_progress' | 'completed';
}

export interface EfficiencyBenchmark {
  metric: string;
  value: number;
  percentile: number;
  comparison: 'better' | 'average' | 'worse';
}

export interface EnergyMonitoring {
  realTime: boolean;
  granularity: 'minute' | '15min' | 'hour';
  submetering: boolean;
  analytics: boolean;
  forecasting: boolean;
}

export interface BuildingMaintenance {
  preventive: PreventiveMaintenance;
  corrective: CorrectiveMaintenance;
  predictive: PredictiveMaintenance;
  contracts: MaintenanceContract[];
  budget: MaintenanceBudget;
}

export interface PreventiveMaintenance {
  schedules: MaintenanceSchedule[];
  compliance: number; // %
  effectiveness: number; // %
  cost: number; // $/year
}

export interface CorrectiveMaintenance {
  workOrders: WorkOrder[];
  averageResponseTime: number; // hours
  averageResolutionTime: number; // hours
  cost: number; // $/year
  satisfaction: number; // 1-10
}

export interface WorkOrder {
  id: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'emergency';
  category: string;
  location: string;
  assignee: string;
  status: 'open' | 'in_progress' | 'completed' | 'cancelled';
  createdDate: Date;
  dueDate: Date;
  completedDate?: Date;
  cost: number;
  parts: string[];
  labor: number; // hours
}

export interface PredictiveMaintenance {
  enabled: boolean;
  algorithms: PredictiveAlgorithm[];
  predictions: MaintenancePrediction[];
  accuracy: number; // %
  savings: number; // $/year
}

export interface PredictiveAlgorithm {
  name: string;
  type: 'statistical' | 'machine_learning' | 'physics_based';
  systems: string[];
  accuracy: number;
  confidence: number;
}

export interface MaintenancePrediction {
  system: string;
  component: string;
  failureProbability: number;
  predictedDate: Date;
  confidence: number;
  recommendedAction: string;
  cost: number;
}

export interface MaintenanceContract {
  contractor: string;
  type: 'full_service' | 'preventive' | 'emergency' | 'specialty';
  systems: string[];
  startDate: Date;
  endDate: Date;
  cost: number;
  sla: ServiceLevelAgreement;
}

export interface ServiceLevelAgreement {
  responseTime: number; // hours
  resolutionTime: number; // hours
  availability: number; // %
  penalties: SLAPenalty[];
}

export interface SLAPenalty {
  metric: string;
  threshold: number;
  penalty: number;
}

export interface MaintenanceBudget {
  annual: number;
  spent: number;
  breakdown: Record<string, number>;
  variance: number; // %
  forecast: number;
}

export interface BuildingSecurity {
  level: 'basic' | 'standard' | 'high' | 'maximum';
  systems: SecuritySystem[];
  access: AccessControl;
  monitoring: SecurityMonitoring;
  incidents: SecurityIncident[];
  policies: SecurityPolicy[];
}

export interface AccessControl {
  methods: ('badge' | 'biometric' | 'pin' | 'mobile' | 'visitor')[];
  zones: SecurityZone[];
  schedules: AccessSchedule[];
  visitors: VisitorManagement;
}

export interface SecurityZone {
  id: string;
  name: string;
  level: 'public' | 'restricted' | 'secure' | 'classified';
  areas: string[];
  accessRequirements: string[];
  monitoring: boolean;
}

export interface AccessSchedule {
  name: string;
  zones: string[];
  users: string[];
  timeRanges: { start: string; end: string; days: number[] }[];
  exceptions: { date: Date; allowed: boolean }[];
}

export interface VisitorManagement {
  preRegistration: boolean;
  backgroundCheck: boolean;
  escort: boolean;
  badgeRequired: boolean;
  timeLimit: number; // hours
  restrictedAreas: string[];
}

export interface SecurityMonitoring {
  cameras: number;
  coverage: number; // %
  recording: boolean;
  analytics: boolean;
  alerts: boolean;
  centralStation: boolean;
}

export interface SecurityIncident {
  id: string;
  type: 'intrusion' | 'theft' | 'vandalism' | 'assault' | 'suspicious_activity' | 'policy_violation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  location: string;
  description: string;
  reportedBy: string;
  reportedDate: Date;
  investigatedBy?: string;
  resolution?: string;
  status: 'open' | 'investigating' | 'resolved' | 'closed';
  evidence: string[];
}

export interface SecurityPolicy {
  name: string;
  description: string;
  requirements: string[];
  enforcement: 'manual' | 'automated' | 'hybrid';
  violations: PolicyViolation[];
}

export interface PolicyViolation {
  id: string;
  policy: string;
  violator: string;
  description: string;
  date: Date;
  severity: 'minor' | 'major' | 'critical';
  action: string;
  resolved: boolean;
}

export interface Floor {
  id: string;
  number: number;
  name: string;
  area: number; // square feet
  ceiling: number; // feet
  occupancy: number;
  rooms: Room[];
  systems: string[];
  devices: string[];
  evacuation: EvacuationPlan;
}

export interface Room {
  id: string;
  number: string;
  name: string;
  type: 'office' | 'conference' | 'break_room' | 'storage' | 'bathroom' | 'server' | 'utility' | 'lobby';
  area: number;
  capacity: number;
  occupants: string[];
  devices: string[];
  systems: string[];
  booking: RoomBooking;
}

export interface RoomBooking {
  bookable: boolean;
  calendar: string;
  restrictions: BookingRestriction[];
  equipment: string[];
}

export interface BookingRestriction {
  type: 'time' | 'duration' | 'user' | 'department';
  constraint: any;
  message: string;
}

export interface EvacuationPlan {
  primaryExits: string[];
  alternateExits: string[];
  assemblyPoint: string;
  wardens: string[];
  specialNeeds: SpecialNeedsAssistance[];
}

export interface SpecialNeedsAssistance {
  userId: string;
  needs: string[];
  assistants: string[];
  equipment: string[];
}

export interface Zone {
  id: string;
  name: string;
  type: 'hvac' | 'lighting' | 'security' | 'fire' | 'custom';
  areas: string[]; // room/floor IDs
  devices: string[];
  settings: Record<string, any>;
  schedules: ZoneSchedule[];
  automation: ZoneAutomation[];
}

export interface ZoneSchedule {
  name: string;
  active: boolean;
  schedule: { time: string; settings: Record<string, any>; days: number[] }[];
  overrides: { date: Date; settings: Record<string, any> }[];
}

export interface ZoneAutomation {
  name: string;
  triggers: string[];
  conditions: string[];
  actions: string[];
  enabled: boolean;
}

export interface EnterpriseUser {
  id: string;
  enterpriseId: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  title: string;
  department: string;
  manager?: string;
  role: UserRole;
  permissions: UserPermissions;
  profile: UserProfile;
  authentication: UserAuth;
  preferences: UserPreferences;
  activity: UserActivity;
  status: 'active' | 'inactive' | 'suspended' | 'pending';
  createdAt: Date;
  lastLogin?: Date;
}

export interface UserRole {
  primary: 'super_admin' | 'admin' | 'manager' | 'operator' | 'user' | 'viewer';
  custom: string[];
  inherited: string[];
  temporary: TemporaryRole[];
}

export interface TemporaryRole {
  role: string;
  startDate: Date;
  endDate: Date;
  reason: string;
  grantedBy: string;
}

export interface UserPermissions {
  buildings: Record<string, BuildingPermission>;
  systems: Record<string, SystemPermission>;
  features: Record<string, boolean>;
  api: APIPermissions;
  reports: ReportPermissions;
}

export interface BuildingPermission {
  access: boolean;
  view: boolean;
  control: boolean;
  configure: boolean;
  manage: boolean;
  zones: string[];
}

export interface SystemPermission {
  view: boolean;
  control: boolean;
  configure: boolean;
  maintain: boolean;
}

export interface APIPermissions {
  enabled: boolean;
  methods: string[];
  rateLimit: number;
  ipRestrictions: string[];
}

export interface ReportPermissions {
  view: string[];
  create: boolean;
  schedule: boolean;
  share: boolean;
  export: string[];
}

export interface UserProfile {
  avatar?: string;
  phone: string;
  mobile?: string;
  address: Address;
  timezone: string;
  language: string;
  certifications: UserCertification[];
  skills: string[];
  clearance: SecurityClearance[];
}

export interface UserCertification {
  name: string;
  issuer: string;
  issueDate: Date;
  expirationDate?: Date;
  certificateNumber: string;
}

export interface SecurityClearance {
  level: string;
  issuer: string;
  issueDate: Date;
  expirationDate: Date;
  restrictions: string[];
}

export interface UserAuth {
  passwordHash: string;
  lastPasswordChange: Date;
  mfaEnabled: boolean;
  mfaSecret?: string;
  backupCodes: string[];
  ssoEnabled: boolean;
  ssoId?: string;
  apiKeys: APIKey[];
}

export interface APIKey {
  id: string;
  name: string;
  key: string;
  permissions: string[];
  lastUsed?: Date;
  expirationDate?: Date;
  active: boolean;
}

export interface UserPreferences {
  dashboard: DashboardPreferences;
  notifications: NotificationPreferences;
  display: DisplayPreferences;
  automation: AutomationPreferences;
  privacy: PrivacyPreferences;
}

export interface DashboardPreferences {
  layout: string;
  widgets: DashboardWidget[];
  defaultView: string;
  refreshInterval: number;
  theme: 'light' | 'dark' | 'auto';
}

export interface DashboardWidget {
  id: string;
  type: string;
  position: { x: number; y: number; width: number; height: number };
  config: Record<string, any>;
  visible: boolean;
}

export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
  inApp: boolean;
  categories: Record<string, boolean>;
  schedule: NotificationSchedule;
  digest: DigestPreferences;
}

export interface NotificationSchedule {
  enabled: boolean;
  quiet: { start: string; end: string }[];
  weekends: boolean;
  holidays: boolean;
}

export interface DigestPreferences {
  enabled: boolean;
  frequency: 'daily' | 'weekly' | 'monthly';
  time: string;
  categories: string[];
}

export interface DisplayPreferences {
  units: 'metric' | 'imperial';
  dateFormat: string;
  timeFormat: '12h' | '24h';
  currency: string;
  density: 'compact' | 'comfortable' | 'spacious';
}

export interface AutomationPreferences {
  enabled: boolean;
  aggressiveness: 'conservative' | 'moderate' | 'aggressive';
  categories: Record<string, boolean>;
  overrides: boolean;
}

export interface PrivacyPreferences {
  dataCollection: 'minimal' | 'standard' | 'comprehensive';
  analytics: boolean;
  tracking: boolean;
  sharing: boolean;
  marketing: boolean;
}

export interface UserActivity {
  loginCount: number;
  lastIpAddress: string;
  sessionHistory: UserSession[];
  actionHistory: UserAction[];
  deviceUsage: DeviceUsage[];
}

export interface UserSession {
  id: string;
  startTime: Date;
  endTime?: Date;
  ipAddress: string;
  userAgent: string;
  location?: string;
  active: boolean;
}

export interface UserAction {
  timestamp: Date;
  action: string;
  target: string;
  parameters: Record<string, any>;
  result: 'success' | 'failure' | 'partial';
  ipAddress: string;
}

export interface DeviceUsage {
  deviceId: string;
  interactions: number;
  lastUsed: Date;
  preferences: Record<string, any>;
  frequency: 'never' | 'rarely' | 'sometimes' | 'often' | 'always';
}

class EnterprisePlatformService extends EventEmitter {
  private isInitialized: boolean = false;
  private enterprises: Map<string, Enterprise> = new Map();
  private buildings: Map<string, Building> = new Map();
  private users: Map<string, EnterpriseUser> = new Map();
  private currentEnterprise: Enterprise | null = null;
  private currentUser: EnterpriseUser | null = null;

  constructor() {
    super();
    this.loadCachedData();
  }

  /**
   * Initialize enterprise platform
   */
  public async initialize(): Promise<boolean> {
    try {
      if (this.isInitialized) {
        return true;
      }

      // Load default enterprise data
      await this.loadDefaultData();
      
      this.isInitialized = true;
      this.emit('initialized');
      return true;
    } catch (error) {
      console.error('Failed to initialize enterprise platform:', error);
      return false;
    }
  }

  /**
   * Load default enterprise data
   */
  private async loadDefaultData(): Promise<void> {
    // Create demo enterprise if none exists
    if (this.enterprises.size === 0) {
      const demoEnterprise = await this.createDemoEnterprise();
      const demoBuilding = await this.createDemoBuilding(demoEnterprise.id);
      const adminUser = await this.createDemoAdmin(demoEnterprise.id);
    }
  }

  /**
   * Create demo enterprise
   */
  private async createDemoEnterprise(): Promise<Enterprise> {
    const enterprise: Enterprise = {
      id: this.generateId('enterprise'),
      name: 'Acme Corporation',
      type: 'corporation',
      industry: 'Technology',
      size: 'large',
      headquarters: {
        street: '123 Innovation Drive',
        city: 'San Francisco',
        state: 'CA',
        country: 'USA',
        postalCode: '94105',
        coordinates: { latitude: 37.7749, longitude: -122.4194 },
        timezone: 'America/Los_Angeles',
      },
      contact: {
        primaryContact: {
          name: 'John Smith',
          title: 'CTO',
          email: 'john.smith@acmecorp.com',
          phone: '+1-555-0123',
          mobile: '+1-555-0124',
        },
        billingContact: {
          name: 'Jane Doe',
          title: 'CFO',
          email: 'jane.doe@acmecorp.com',
          phone: '+1-555-0125',
        },
        technicalContact: {
          name: 'Bob Johnson',
          title: 'IT Director',
          email: 'bob.johnson@acmecorp.com',
          phone: '+1-555-0126',
        },
        emergencyContact: {
          name: 'Emergency Services',
          title: 'Security',
          email: 'emergency@acmecorp.com',
          phone: '+1-555-9999',
        },
      },
      subscription: {
        plan: 'enterprise',
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-12-31'),
        status: 'active',
        features: [
          'multi_building',
          'advanced_analytics',
          'predictive_maintenance',
          'custom_integrations',
          'api_access',
          '24x7_support',
        ],
        limits: {
          maxBuildings: 100,
          maxDevices: 10000,
          maxUsers: 1000,
          dataRetentionDays: 2555, // 7 years
          apiCallsPerMonth: 1000000,
          supportLevel: '24x7',
          customIntegrations: true,
          advancedAnalytics: true,
        },
        billing: {
          billingCycle: 'annual',
          currency: 'USD',
          amount: 120000,
          lastPayment: new Date('2024-01-01'),
          nextPayment: new Date('2025-01-01'),
          paymentMethod: 'ACH',
          invoiceHistory: [],
        },
      },
      settings: {
        branding: {
          primaryColor: '#007bff',
          secondaryColor: '#6c757d',
          fontFamily: 'Arial, sans-serif',
          whiteLabel: false,
        },
        security: {
          enforceSSO: true,
          ssoProvider: 'azure_ad',
          mfaRequired: true,
          mfaMethods: ['totp', 'sms'],
          passwordPolicy: {
            minLength: 12,
            requireUppercase: true,
            requireLowercase: true,
            requireNumbers: true,
            requireSymbols: true,
            prohibitCommon: true,
            expirationDays: 90,
            historyCount: 12,
          },
          sessionTimeout: 480, // 8 hours
          ipWhitelist: [],
          auditLogging: true,
          encryptionLevel: 'enhanced',
        },
        integration: {
          enabledIntegrations: ['bms', 'erp', 'cmms', 'scada'],
          apiAccess: true,
          webhookEndpoints: [],
          customConnectors: true,
          dataExportFormats: ['csv', 'json', 'xml'],
          realTimeSync: true,
        },
        notifications: {
          emailNotifications: true,
          smsNotifications: true,
          pushNotifications: true,
          customWebhooks: [],
          escalationPolicies: [],
        },
        dataPolicy: {
          retention: {
            deviceData: 2555, // 7 years
            userActivity: 365,
            systemLogs: 365,
            auditLogs: 2555,
            reports: 1825, // 5 years
            customRetention: {},
          },
          privacy: {
            dataMinimization: true,
            anonymization: true,
            pseudonymization: true,
            consentTracking: true,
            rightToForget: true,
            dataPortability: true,
            crossBorderTransfer: false,
            allowedRegions: ['US', 'CA'],
          },
          backup: {
            frequency: 'daily',
            retention: 30,
            offsite: true,
            encrypted: true,
            testRestores: true,
          },
          archival: {
            enabled: true,
            threshold: 365,
            storage: 'cold',
            compression: true,
            encryption: true,
          },
        },
        operationalHours: {
          timezone: 'America/Los_Angeles',
          businessHours: [
            { dayOfWeek: 1, open: '08:00', close: '17:00', closed: false },
            { dayOfWeek: 2, open: '08:00', close: '17:00', closed: false },
            { dayOfWeek: 3, open: '08:00', close: '17:00', closed: false },
            { dayOfWeek: 4, open: '08:00', close: '17:00', closed: false },
            { dayOfWeek: 5, open: '08:00', close: '17:00', closed: false },
            { dayOfWeek: 6, open: '00:00', close: '00:00', closed: true },
            { dayOfWeek: 0, open: '00:00', close: '00:00', closed: true },
          ],
          holidays: [
            { name: 'New Year\'s Day', date: new Date('2024-01-01'), recurring: true, affectsOperations: true },
            { name: 'Independence Day', date: new Date('2024-07-04'), recurring: true, affectsOperations: true },
            { name: 'Thanksgiving', date: new Date('2024-11-28'), recurring: true, affectsOperations: true },
            { name: 'Christmas Day', date: new Date('2024-12-25'), recurring: true, affectsOperations: true },
          ],
          emergencyContacts: [
            {
              name: 'Security Desk',
              role: 'Security',
              phone: '+1-555-0199',
              email: 'security@acmecorp.com',
              priority: 1,
              availability: '24x7',
            },
          ],
          maintenanceWindows: [
            {
              name: 'System Maintenance',
              description: 'Weekly system maintenance and updates',
              startTime: '02:00',
              endTime: '04:00',
              dayOfWeek: 0, // Sunday
              frequency: 'weekly',
              affectedSystems: ['network', 'servers'],
            },
          ],
        },
        customizations: {
          dashboardLayout: 'grid',
          defaultViews: {},
          customFields: [],
          automationTemplates: [],
          reportTemplates: [],
          customWidgets: [],
        },
      },
      buildings: [],
      users: [],
      departments: [
        {
          id: this.generateId('dept'),
          name: 'Information Technology',
          description: 'IT Department',
          manager: 'admin_user',
          members: [],
          budget: {
            annual: 500000,
            currency: 'USD',
            spent: 125000,
            allocated: {
              'hardware': 200000,
              'software': 150000,
              'services': 100000,
              'training': 50000,
            },
            approvers: ['admin_user'],
          },
          buildings: [],
          devices: [],
          permissions: {
            canManageDevices: true,
            canViewReports: true,
            canConfigureAutomation: true,
            canManageBudget: true,
            canApproveExpenses: true,
            customPermissions: {},
          },
          costCenter: 'IT-001',
          createdAt: new Date(),
        },
      ],
      compliance: {
        standards: [
          {
            name: 'ISO 27001',
            version: '2013',
            required: true,
            status: 'compliant',
            lastAssessment: new Date('2024-01-15'),
            nextAssessment: new Date('2025-01-15'),
            requirements: [],
          },
        ],
        certifications: [],
        audits: [],
        policies: [],
        monitoring: {
          automated: true,
          frequency: 'continuous',
          alertThreshold: 80,
          dashboardEnabled: true,
          reportingFrequency: 'monthly',
          stakeholders: ['admin_user'],
        },
      },
      createdAt: new Date(),
      lastUpdated: new Date(),
    };

    this.enterprises.set(enterprise.id, enterprise);
    this.currentEnterprise = enterprise;
    
    return enterprise;
  }

  /**
   * Create demo building
   */
  private async createDemoBuilding(enterpriseId: string): Promise<Building> {
    const building: Building = {
      id: this.generateId('building'),
      enterpriseId,
      name: 'Acme Headquarters',
      type: 'office',
      address: {
        street: '123 Innovation Drive',
        city: 'San Francisco',
        state: 'CA',
        country: 'USA',
        postalCode: '94105',
        coordinates: { latitude: 37.7749, longitude: -122.4194 },
        timezone: 'America/Los_Angeles',
      },
      specifications: {
        totalArea: 250000,
        floors: 15,
        yearBuilt: 2018,
        occupancyType: 'Business',
        maxOccupancy: 2500,
        construction: 'Steel and Glass',
        certifications: ['LEED Platinum', 'Energy Star'],
        accessibility: {
          adaCompliant: true,
          wheelchairAccessible: true,
          elevators: 6,
          ramps: 4,
          accessibleParkingSpaces: 25,
          accessibleRestrooms: 30,
          hearingLoopSystems: true,
          brailleSignage: true,
        },
      },
      systems: {
        hvac: [
          {
            id: this.generateId('hvac'),
            type: 'central',
            manufacturer: 'Trane',
            model: 'Intellipak',
            capacity: 500000, // BTU
            efficiency: 16, // SEER
            zones: ['floor_1', 'floor_2', 'floor_3'],
            installDate: new Date('2018-06-01'),
            maintenanceSchedule: {
              frequency: 'quarterly',
              tasks: [
                {
                  name: 'Filter Replacement',
                  description: 'Replace HVAC filters',
                  duration: 60,
                  parts: ['filters'],
                  tools: ['wrench_set'],
                  safety: ['ppe'],
                },
              ],
              contractor: 'HVAC Services Inc.',
              cost: 2500,
              nextDue: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            },
            controls: [],
          },
        ],
        lighting: [
          {
            id: this.generateId('lighting'),
            type: 'led',
            zones: ['all_floors'],
            fixtures: 5000,
            totalWattage: 150000,
            controls: [],
            sensors: [],
            schedules: [
              {
                name: 'Business Hours',
                zones: ['all_floors'],
                schedule: [
                  { time: '07:00', level: 80, days: [1, 2, 3, 4, 5] },
                  { time: '18:00', level: 20, days: [1, 2, 3, 4, 5] },
                  { time: '22:00', level: 10, days: [1, 2, 3, 4, 5] },
                ],
                overrides: [],
              },
            ],
          },
        ],
        security: [
          {
            id: this.generateId('security'),
            type: 'access_control',
            manufacturer: 'HID Global',
            model: 'iCLASS SE',
            coverage: ['all_floors'],
            devices: [],
            monitoring: '24x7',
            responseProtocol: 'Security desk notification and law enforcement contact',
          },
        ],
        fire: {
          detectors: 500,
          sprinklers: 1000,
          alarms: 100,
          exits: 20,
          extinguishers: 150,
          lastInspection: new Date('2024-01-15'),
          nextInspection: new Date('2024-07-15'),
          certificate: 'FIRE-2024-001',
        },
        elevator: [
          {
            id: this.generateId('elevator'),
            type: 'passenger',
            capacity: 3500,
            floors: Array.from({ length: 15 }, (_, i) => i + 1),
            manufacturer: 'Otis',
            model: 'Gen2',
            installDate: new Date('2018-05-01'),
            lastInspection: new Date('2024-02-01'),
            nextInspection: new Date('2024-08-01'),
            maintenanceContract: 'ELEV-2024-001',
          },
        ],
        plumbing: {
          waterSupply: 'municipal',
          sewage: 'municipal',
          fixtures: 300,
          emergencyShutoffs: 50,
          backflowPrevention: true,
          lastInspection: new Date('2024-01-01'),
        },
        electrical: {
          mainCapacity: 5000,
          voltage: 480,
          phases: 3,
          panels: 50,
          circuits: 2000,
          emergencyPower: true,
          generatorCapacity: 2000,
          lastInspection: new Date('2024-01-01'),
          nextInspection: new Date('2025-01-01'),
        },
        network: {
          wiredConnections: 2500,
          wifiAccessPoints: 150,
          switches: 25,
          routers: 5,
          bandwidth: 10000,
          redundancy: true,
          monitoring: true,
        },
        audioVisual: [
          {
            id: this.generateId('av'),
            type: 'conference',
            rooms: ['conf_rooms'],
            devices: [],
            centralControl: true,
          },
        ],
      },
      occupancy: {
        typical: Array.from({ length: 7 }, (_, i) => ({
          dayOfWeek: i,
          hourly: Array.from({ length: 24 }, (_, j) => {
            if (i === 0 || i === 6) return 0; // Weekends
            if (j < 7 || j > 19) return 0; // Outside business hours
            if (j >= 9 && j <= 17) return 80; // Peak hours
            return 40; // Early morning/evening
          }),
          seasonal: {
            spring: 85,
            summer: 75,
            fall: 90,
            winter: 80,
          },
        })),
        current: 1200,
        capacity: 2500,
        peakTimes: [
          { time: '09:00', occupancy: 2000, frequency: 80, events: ['Work start'] },
          { time: '12:00', occupancy: 1800, frequency: 60, events: ['Lunch time'] },
          { time: '14:00', occupancy: 2100, frequency: 90, events: ['Post-lunch peak'] },
        ],
        tracking: {
          method: 'combined',
          accuracy: 95,
          privacy: true,
          realTime: true,
          zones: ['all_floors'],
        },
      },
      energy: {
        consumption: {
          total: 500000, // kWh/month
          breakdown: {
            'hvac': 250000,
            'lighting': 100000,
            'equipment': 100000,
            'elevators': 30000,
            'other': 20000,
          },
          peak: 2000, // kW
          offPeak: 1200,
          cost: 75000, // $/month
          carbon: 200000, // kg CO2/month
          trends: [
            {
              period: 'month',
              data: Array.from({ length: 12 }, (_, i) => ({
                timestamp: new Date(2024, i, 1),
                value: 500000 + (Math.random() - 0.5) * 50000,
              })),
              trend: 'stable',
            },
          ],
        },
        generation: {
          solar: {
            capacity: 500, // kW
            panels: 2000,
            efficiency: 20,
            generation: 75000, // kWh/month
            savings: 11250, // $/month
          },
        },
        storage: {
          batteries: {
            capacity: 1000, // kWh
            power: 500, // kW
            efficiency: 95,
            cycles: 1500,
          },
        },
        efficiency: {
          rating: 'LEED Platinum',
          score: 85,
          improvements: [
            {
              measure: 'LED Lighting Upgrade',
              savings: 50000,
              cost: 100000,
              payback: 2,
              status: 'completed',
            },
          ],
          benchmarks: [
            {
              metric: 'EUI',
              value: 65,
              percentile: 75,
              comparison: 'better',
            },
          ],
        },
        monitoring: {
          realTime: true,
          granularity: '15min',
          submetering: true,
          analytics: true,
          forecasting: true,
        },
      },
      maintenance: {
        preventive: {
          schedules: [],
          compliance: 95,
          effectiveness: 88,
          cost: 150000,
        },
        corrective: {
          workOrders: [],
          averageResponseTime: 2,
          averageResolutionTime: 8,
          cost: 75000,
          satisfaction: 8.5,
        },
        predictive: {
          enabled: true,
          algorithms: [
            {
              name: 'HVAC Failure Prediction',
              type: 'machine_learning',
              systems: ['hvac'],
              accuracy: 85,
              confidence: 90,
            },
          ],
          predictions: [],
          accuracy: 85,
          savings: 50000,
        },
        contracts: [],
        budget: {
          annual: 300000,
          spent: 75000,
          breakdown: {
            'preventive': 150000,
            'corrective': 75000,
            'predictive': 25000,
            'contracts': 50000,
          },
          variance: -10,
          forecast: 280000,
        },
      },
      security: {
        level: 'high',
        systems: [],
        access: {
          methods: ['badge', 'biometric'],
          zones: [
            {
              id: this.generateId('zone'),
              name: 'Public Areas',
              level: 'public',
              areas: ['lobby', 'cafe'],
              accessRequirements: [],
              monitoring: false,
            },
            {
              id: this.generateId('zone'),
              name: 'Office Areas',
              level: 'restricted',
              areas: ['floors_2-14'],
              accessRequirements: ['employee_badge'],
              monitoring: true,
            },
            {
              id: this.generateId('zone'),
              name: 'Executive Floor',
              level: 'secure',
              areas: ['floor_15'],
              accessRequirements: ['executive_clearance'],
              monitoring: true,
            },
          ],
          schedules: [],
          visitors: {
            preRegistration: true,
            backgroundCheck: false,
            escort: true,
            badgeRequired: true,
            timeLimit: 8,
            restrictedAreas: ['floor_15'],
          },
        },
        monitoring: {
          cameras: 200,
          coverage: 95,
          recording: true,
          analytics: true,
          alerts: true,
          centralStation: true,
        },
        incidents: [],
        policies: [],
      },
      devices: [],
      floors: Array.from({ length: 15 }, (_, i) => ({
        id: this.generateId('floor'),
        number: i + 1,
        name: `Floor ${i + 1}`,
        area: 16667,
        ceiling: 12,
        occupancy: 150,
        rooms: [],
        systems: [],
        devices: [],
        evacuation: {
          primaryExits: [`exit_${i + 1}_a`, `exit_${i + 1}_b`],
          alternateExits: [`exit_${i + 1}_c`],
          assemblyPoint: 'parking_lot_a',
          wardens: [],
          specialNeeds: [],
        },
      })),
      zones: [],
      managers: [],
      status: 'active',
      createdAt: new Date(),
      lastUpdated: new Date(),
    };

    this.buildings.set(building.id, building);
    
    // Update enterprise buildings list
    const enterprise = this.enterprises.get(enterpriseId);
    if (enterprise) {
      enterprise.buildings.push(building.id);
    }
    
    return building;
  }

  /**
   * Create demo admin user
   */
  private async createDemoAdmin(enterpriseId: string): Promise<EnterpriseUser> {
    const adminUser: EnterpriseUser = {
      id: 'admin_user',
      enterpriseId,
      username: 'admin',
      email: 'admin@acmecorp.com',
      firstName: 'System',
      lastName: 'Administrator',
      title: 'System Administrator',
      department: 'Information Technology',
      role: {
        primary: 'super_admin',
        custom: [],
        inherited: [],
        temporary: [],
      },
      permissions: {
        buildings: {},
        systems: {},
        features: {
          'full_access': true,
        },
        api: {
          enabled: true,
          methods: ['GET', 'POST', 'PUT', 'DELETE'],
          rateLimit: 10000,
          ipRestrictions: [],
        },
        reports: {
          view: ['all'],
          create: true,
          schedule: true,
          share: true,
          export: ['pdf', 'csv', 'json'],
        },
      },
      profile: {
        phone: '+1-555-0100',
        address: {
          street: '123 Admin Street',
          city: 'San Francisco',
          state: 'CA',
          country: 'USA',
          postalCode: '94105',
          timezone: 'America/Los_Angeles',
        },
        timezone: 'America/Los_Angeles',
        language: 'en',
        certifications: [],
        skills: ['system_administration', 'building_automation', 'energy_management'],
        clearance: [],
      },
      authentication: {
        passwordHash: 'hashed_password',
        lastPasswordChange: new Date(),
        mfaEnabled: true,
        backupCodes: [],
        ssoEnabled: false,
        apiKeys: [],
      },
      preferences: {
        dashboard: {
          layout: 'grid',
          widgets: [],
          defaultView: 'overview',
          refreshInterval: 30000,
          theme: 'light',
        },
        notifications: {
          email: true,
          sms: false,
          push: true,
          inApp: true,
          categories: {
            'alerts': true,
            'maintenance': true,
            'energy': true,
            'security': true,
          },
          schedule: {
            enabled: true,
            quiet: [{ start: '22:00', end: '07:00' }],
            weekends: false,
            holidays: false,
          },
          digest: {
            enabled: true,
            frequency: 'daily',
            time: '08:00',
            categories: ['alerts', 'maintenance'],
          },
        },
        display: {
          units: 'imperial',
          dateFormat: 'MM/dd/yyyy',
          timeFormat: '12h',
          currency: 'USD',
          density: 'comfortable',
        },
        automation: {
          enabled: true,
          aggressiveness: 'moderate',
          categories: {
            'energy': true,
            'comfort': true,
            'security': true,
          },
          overrides: true,
        },
        privacy: {
          dataCollection: 'standard',
          analytics: true,
          tracking: true,
          sharing: false,
          marketing: false,
        },
      },
      activity: {
        loginCount: 156,
        lastIpAddress: '192.168.1.100',
        sessionHistory: [],
        actionHistory: [],
        deviceUsage: [],
      },
      status: 'active',
      createdAt: new Date(),
      lastLogin: new Date(),
    };

    this.users.set(adminUser.id, adminUser);
    this.currentUser = adminUser;
    
    // Update enterprise users list
    const enterprise = this.enterprises.get(enterpriseId);
    if (enterprise) {
      enterprise.users.push(adminUser.id);
    }
    
    return adminUser;
  }

  // Helper methods

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Public API

  /**
   * Get current enterprise
   */
  public getCurrentEnterprise(): Enterprise | null {
    return this.currentEnterprise;
  }

  /**
   * Get all enterprises
   */
  public getEnterprises(): Enterprise[] {
    return Array.from(this.enterprises.values());
  }

  /**
   * Get enterprise by ID
   */
  public getEnterprise(enterpriseId: string): Enterprise | undefined {
    return this.enterprises.get(enterpriseId);
  }

  /**
   * Get buildings for enterprise
   */
  public getEnterpriseBuildings(enterpriseId: string): Building[] {
    const enterprise = this.enterprises.get(enterpriseId);
    if (!enterprise) return [];
    
    return enterprise.buildings.map(id => this.buildings.get(id)).filter(Boolean) as Building[];
  }

  /**
   * Get building by ID
   */
  public getBuilding(buildingId: string): Building | undefined {
    return this.buildings.get(buildingId);
  }

  /**
   * Get users for enterprise
   */
  public getEnterpriseUsers(enterpriseId: string): EnterpriseUser[] {
    const enterprise = this.enterprises.get(enterpriseId);
    if (!enterprise) return [];
    
    return enterprise.users.map(id => this.users.get(id)).filter(Boolean) as EnterpriseUser[];
  }

  /**
   * Get user by ID
   */
  public getUser(userId: string): EnterpriseUser | undefined {
    return this.users.get(userId);
  }

  /**
   * Get current user
   */
  public getCurrentUser(): EnterpriseUser | null {
    return this.currentUser;
  }

  /**
   * Set current enterprise
   */
  public async setCurrentEnterprise(enterpriseId: string): Promise<boolean> {
    const enterprise = this.enterprises.get(enterpriseId);
    if (!enterprise) return false;
    
    this.currentEnterprise = enterprise;
    this.emit('enterpriseChanged', enterprise);
    
    await this.saveCachedData();
    return true;
  }

  /**
   * Set current user
   */
  public async setCurrentUser(userId: string): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user) return false;
    
    this.currentUser = user;
    this.emit('userChanged', user);
    
    await this.saveCachedData();
    return true;
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        enterprises: Array.from(this.enterprises.entries()),
        buildings: Array.from(this.buildings.entries()),
        users: Array.from(this.users.entries()),
        currentEnterpriseId: this.currentEnterprise?.id,
        currentUserId: this.currentUser?.id,
      };
      await AsyncStorage.setItem('enterprise_platform_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save enterprise platform data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('enterprise_platform_data');
      if (cached) {
        const data = JSON.parse(cached);
        
        this.enterprises = new Map(data.enterprises || []);
        this.buildings = new Map(data.buildings || []);
        this.users = new Map(data.users || []);
        
        if (data.currentEnterpriseId) {
          this.currentEnterprise = this.enterprises.get(data.currentEnterpriseId) || null;
        }
        
        if (data.currentUserId) {
          this.currentUser = this.users.get(data.currentUserId) || null;
        }
      }
    } catch (error) {
      console.error('Failed to load enterprise platform data:', error);
    }
  }

  /**
   * Cleanup and destroy
   */
  public destroy(): void {
    this.enterprises.clear();
    this.buildings.clear();
    this.users.clear();
    this.currentEnterprise = null;
    this.currentUser = null;
    
    this.removeAllListeners();
  }
}

export const enterprisePlatformService = new EnterprisePlatformService();
export default enterprisePlatformService;