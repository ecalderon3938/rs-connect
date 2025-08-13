import { EventEmitter } from 'events';
import { Logger } from 'winston';
import { DatabaseConnection } from '../database/DatabaseConnection';
import { TenantManager, TenantConfiguration } from '../multi-tenant/TenantManager';

/**
 * Multi-Site Property Management System
 * Enables enterprise tenants to manage multiple physical locations
 */
export class PropertyManager extends EventEmitter {
  private logger: Logger;
  private db: DatabaseConnection;
  private tenantManager: TenantManager;
  private propertyConfigs: Map<string, PropertyConfiguration> = new Map();

  constructor(
    logger: Logger,
    db: DatabaseConnection,
    tenantManager: TenantManager
  ) {
    super();
    this.logger = logger;
    this.db = db;
    this.tenantManager = tenantManager;
  }

  /**
   * Initialize property management system
   */
  async initialize(): Promise<void> {
    this.logger.info('Initializing multi-site property management');
    
    try {
      await this.loadPropertyConfigurations();
      await this.setupPropertyTables();
      
      this.emit('initialized');
      this.logger.info('Multi-site property management initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize property management:', error);
      throw error;
    }
  }

  /**
   * Create new property/site for a tenant
   */
  async createProperty(
    tenantId: string, 
    config: CreatePropertyRequest
  ): Promise<PropertyConfiguration> {
    this.logger.info('Creating new property:', { tenantId, propertyId: config.propertyId });
    
    try {
      // Validate tenant exists and has permission
      const tenant = await this.tenantManager.getTenant(tenantId);
      if (!tenant) {
        throw new Error(`Tenant not found: ${tenantId}`);
      }

      // Check property limits
      await this.validatePropertyLimits(tenant, config);

      // Validate property configuration
      await this.validatePropertyConfig(tenantId, config);

      // Create property database schema
      const dbConfig = await this.createPropertyDatabase(tenant, config);

      // Setup property-specific resources
      const resourceConfig = await this.allocatePropertyResources(tenant, config);

      // Configure property security
      const securityConfig = await this.setupPropertySecurity(tenant, config);

      // Create property configuration
      const propertyConfig: PropertyConfiguration = {
        propertyId: config.propertyId,
        tenantId,
        name: config.name,
        address: config.address,
        type: config.type,
        timezone: config.timezone,
        features: config.features || [],
        limits: this.calculatePropertyLimits(tenant, config),
        database: dbConfig,
        resources: resourceConfig,
        security: securityConfig,
        managers: config.managers || [],
        contactInfo: config.contactInfo,
        operatingHours: config.operatingHours,
        emergencyContacts: config.emergencyContacts || [],
        createdAt: new Date(),
        status: 'active'
      };

      // Store configuration
      await this.storePropertyConfiguration(propertyConfig);
      this.propertyConfigs.set(config.propertyId, propertyConfig);

      // Initialize property data
      await this.initializePropertyData(propertyConfig);

      // Setup property monitoring
      await this.setupPropertyMonitoring(propertyConfig);

      this.emit('propertyCreated', propertyConfig);
      this.logger.info('Property created successfully:', { 
        tenantId, 
        propertyId: config.propertyId 
      });

      return propertyConfig;
    } catch (error) {
      this.logger.error('Failed to create property:', { 
        tenantId, 
        propertyId: config.propertyId, 
        error 
      });
      throw error;
    }
  }

  /**
   * Get property configuration
   */
  async getProperty(propertyId: string): Promise<PropertyConfiguration | null> {
    // Check cache first
    const cached = this.propertyConfigs.get(propertyId);
    if (cached) {
      return cached;
    }

    // Load from database
    try {
      const config = await this.loadPropertyFromDatabase(propertyId);
      if (config) {
        this.propertyConfigs.set(propertyId, config);
      }
      return config;
    } catch (error) {
      this.logger.error('Failed to load property:', { propertyId, error });
      return null;
    }
  }

  /**
   * List properties for a tenant
   */
  async listTenantProperties(
    tenantId: string,
    filter: PropertyListFilter = {}
  ): Promise<PropertySummary[]> {
    try {
      const properties = await this.db.query(`
        SELECT property_id, name, address, type, status, created_at, updated_at
        FROM properties 
        WHERE tenant_id = $1
          AND ($2 IS NULL OR type = $2)
          AND ($3 IS NULL OR status = $3)
          AND ($4 IS NULL OR created_at >= $4)
          AND ($5 IS NULL OR created_at <= $5)
        ORDER BY created_at DESC
        LIMIT $6 OFFSET $7
      `, [
        tenantId,
        filter.type,
        filter.status,
        filter.createdAfter,
        filter.createdBefore,
        filter.limit || 50,
        filter.offset || 0
      ]);

      return properties.rows.map(row => ({
        propertyId: row.property_id,
        name: row.name,
        address: row.address,
        type: row.type,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));
    } catch (error) {
      this.logger.error('Failed to list tenant properties:', { tenantId, filter, error });
      throw error;
    }
  }

  /**
   * Update property configuration
   */
  async updateProperty(
    propertyId: string,
    updates: Partial<PropertyConfiguration>
  ): Promise<PropertyConfiguration> {
    this.logger.info('Updating property configuration:', { propertyId });

    const property = await this.getProperty(propertyId);
    if (!property) {
      throw new Error(`Property not found: ${propertyId}`);
    }

    try {
      // Validate updates
      await this.validatePropertyUpdates(property, updates);

      // Apply updates
      const updatedConfig = { ...property, ...updates, updatedAt: new Date() };

      // Handle feature changes
      if (updates.features) {
        await this.handlePropertyFeatureChanges(property, updates.features);
      }

      // Handle manager changes
      if (updates.managers) {
        await this.handleManagerChanges(property, updates.managers);
      }

      // Update database
      await this.updatePropertyInDatabase(propertyId, updatedConfig);
      
      // Update cache
      this.propertyConfigs.set(propertyId, updatedConfig);

      this.emit('propertyUpdated', updatedConfig, property);
      this.logger.info('Property updated successfully:', { propertyId });

      return updatedConfig;
    } catch (error) {
      this.logger.error('Failed to update property:', { propertyId, error });
      throw error;
    }
  }

  /**
   * Transfer property ownership/management
   */
  async transferProperty(
    propertyId: string,
    newTenantId: string,
    options: TransferPropertyOptions = {}
  ): Promise<PropertyConfiguration> {
    this.logger.info('Transferring property:', { propertyId, newTenantId });

    const property = await this.getProperty(propertyId);
    if (!property) {
      throw new Error(`Property not found: ${propertyId}`);
    }

    const newTenant = await this.tenantManager.getTenant(newTenantId);
    if (!newTenant) {
      throw new Error(`Target tenant not found: ${newTenantId}`);
    }

    try {
      // Validate transfer permissions
      await this.validatePropertyTransfer(property, newTenant, options);

      // Create backup if required
      if (options.createBackup) {
        await this.createPropertyBackup(property);
      }

      // Transfer data if required
      if (options.transferData) {
        await this.transferPropertyData(property, newTenantId);
      }

      // Update property configuration
      const updatedConfig = {
        ...property,
        tenantId: newTenantId,
        transferredAt: new Date(),
        transferHistory: [
          ...(property.transferHistory || []),
          {
            fromTenantId: property.tenantId,
            toTenantId: newTenantId,
            transferredAt: new Date(),
            reason: options.reason
          }
        ]
      };

      // Update database
      await this.updatePropertyInDatabase(propertyId, updatedConfig);
      
      // Update cache
      this.propertyConfigs.set(propertyId, updatedConfig);

      this.emit('propertyTransferred', updatedConfig, property.tenantId, newTenantId);
      this.logger.info('Property transferred successfully:', { 
        propertyId, 
        fromTenant: property.tenantId, 
        toTenant: newTenantId 
      });

      return updatedConfig;
    } catch (error) {
      this.logger.error('Failed to transfer property:', { propertyId, error });
      throw error;
    }
  }

  /**
   * Delete property (soft delete with data retention)
   */
  async deleteProperty(
    propertyId: string, 
    options: DeletePropertyOptions = {}
  ): Promise<void> {
    this.logger.warn('Deleting property:', { propertyId, options });

    const property = await this.getProperty(propertyId);
    if (!property) {
      throw new Error(`Property not found: ${propertyId}`);
    }

    try {
      // Create backup if required
      if (options.createBackup) {
        await this.createPropertyBackup(property);
      }

      // Disable property connections
      await this.disablePropertyConnections(propertyId);

      // Delete property data based on retention policy
      await this.deletePropertyData(property, options.retentionDays || 90);

      // Remove from cache
      this.propertyConfigs.delete(propertyId);

      this.emit('propertyDeleted', property);
      this.logger.warn('Property deleted:', { propertyId });
    } catch (error) {
      this.logger.error('Failed to delete property:', { propertyId, error });
      throw error;
    }
  }

  /**
   * Get property metrics and usage
   */
  async getPropertyMetrics(propertyId: string): Promise<PropertyMetrics> {
    const property = await this.getProperty(propertyId);
    if (!property) {
      throw new Error(`Property not found: ${propertyId}`);
    }

    try {
      const metrics = await this.collectPropertyMetrics(propertyId);
      return {
        propertyId,
        deviceCount: metrics.devices,
        onlineDevices: metrics.onlineDevices,
        energyUsage: metrics.energy,
        securityStatus: metrics.security,
        activeScenes: metrics.scenes,
        alertCount: metrics.alerts,
        lastActivity: metrics.lastActivity,
        healthStatus: await this.getPropertyHealth(propertyId),
        lastUpdated: new Date()
      };
    } catch (error) {
      this.logger.error('Failed to get property metrics:', { propertyId, error });
      throw error;
    }
  }

  // Private helper methods

  private async validatePropertyLimits(
    tenant: TenantConfiguration,
    config: CreatePropertyRequest
  ): Promise<void> {
    const existingProperties = await this.listTenantProperties(tenant.tenantId);
    
    if (existingProperties.length >= tenant.limits.maxSites) {
      throw new Error(`Property limit exceeded. Maximum ${tenant.limits.maxSites} properties allowed for ${tenant.plan} plan`);
    }
  }

  private async validatePropertyConfig(
    tenantId: string,
    config: CreatePropertyRequest
  ): Promise<void> {
    // Check if property ID is unique within tenant
    const existing = await this.db.query(
      'SELECT property_id FROM properties WHERE tenant_id = $1 AND property_id = $2',
      [tenantId, config.propertyId]
    );
    
    if (existing.rows.length > 0) {
      throw new Error(`Property ID already exists: ${config.propertyId}`);
    }

    // Validate property ID format
    if (!/^[a-zA-Z0-9_-]+$/.test(config.propertyId)) {
      throw new Error('Property ID must contain only letters, numbers, underscores, and hyphens');
    }

    // Validate address format
    if (!config.address || !config.address.city || !config.address.country) {
      throw new Error('Property address must include city and country');
    }
  }

  private async createPropertyDatabase(
    tenant: TenantConfiguration,
    config: CreatePropertyRequest
  ): Promise<PropertyDatabaseConfig> {
    const schemaName = `${tenant.tenantId}_${config.propertyId}`;
    
    // Create property-specific schema within tenant database
    if (tenant.database.type === 'dedicated') {
      await this.db.createSchema(schemaName, tenant.database.database);
    } else {
      await this.db.createSchema(schemaName);
    }

    return {
      type: tenant.database.type,
      host: tenant.database.host,
      port: tenant.database.port,
      database: tenant.database.database,
      schema: schemaName
    };
  }

  private calculatePropertyLimits(
    tenant: TenantConfiguration,
    config: CreatePropertyRequest
  ): PropertyResourceLimits {
    // Distribute tenant limits across properties
    const existingPropertyCount = 1; // This property + existing ones
    const baseDevicesPerProperty = Math.floor(tenant.limits.maxDevices / tenant.limits.maxSites);
    
    return {
      maxDevices: baseDevicesPerProperty,
      maxUsers: Math.floor(tenant.limits.maxUsers / 2), // Allow managers across multiple properties
      maxApiCalls: Math.floor(tenant.limits.maxApiCalls / tenant.limits.maxSites),
      maxStorage: Math.floor(tenant.limits.maxStorage / tenant.limits.maxSites),
      maxConnections: Math.floor(tenant.limits.maxConnections / tenant.limits.maxSites)
    };
  }

  private async setupPropertySecurity(
    tenant: TenantConfiguration,
    config: CreatePropertyRequest
  ): Promise<PropertySecurityConfig> {
    return {
      encryption: {
        enabled: true,
        algorithm: tenant.security.encryption.algorithm,
        keyRotationDays: tenant.security.encryption.keyRotationDays
      },
      access: {
        managers: config.managers || [],
        ipWhitelist: config.ipWhitelist || [],
        allowedOrigins: config.allowedOrigins || [],
        requireMFA: tenant.features.includes('mfa'),
        sessionTimeout: tenant.security.authentication.sessionTimeout
      },
      monitoring: {
        enabled: true,
        auditLogs: true,
        alertThresholds: {
          failedLoginAttempts: 5,
          suspiciousActivity: 3
        }
      }
    };
  }
}

// Type definitions
export interface PropertyConfiguration {
  propertyId: string;
  tenantId: string;
  name: string;
  address: PropertyAddress;
  type: PropertyType;
  timezone: string;
  features: string[];
  limits: PropertyResourceLimits;
  database: PropertyDatabaseConfig;
  resources: PropertyResourceConfig;
  security: PropertySecurityConfig;
  managers: PropertyManager[];
  contactInfo: ContactInfo;
  operatingHours?: OperatingHours;
  emergencyContacts: EmergencyContact[];
  createdAt: Date;
  updatedAt?: Date;
  transferredAt?: Date;
  transferHistory?: PropertyTransfer[];
  status: 'active' | 'suspended' | 'deleted';
}

export interface CreatePropertyRequest {
  propertyId: string;
  name: string;
  address: PropertyAddress;
  type: PropertyType;
  timezone: string;
  features?: string[];
  managers?: PropertyManager[];
  contactInfo: ContactInfo;
  operatingHours?: OperatingHours;
  emergencyContacts?: EmergencyContact[];
  ipWhitelist?: string[];
  allowedOrigins?: string[];
}

export interface PropertyAddress {
  street: string;
  city: string;
  state?: string;
  postalCode?: string;
  country: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
}

export interface PropertyManager {
  userId: string;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'viewer';
  permissions: string[];
  addedAt: Date;
}

export interface ContactInfo {
  primaryContact: {
    name: string;
    email: string;
    phone: string;
  };
  billingContact?: {
    name: string;
    email: string;
    phone: string;
  };
}

export interface OperatingHours {
  monday: DaySchedule;
  tuesday: DaySchedule;
  wednesday: DaySchedule;
  thursday: DaySchedule;
  friday: DaySchedule;
  saturday: DaySchedule;
  sunday: DaySchedule;
  timezone: string;
}

export interface DaySchedule {
  isOpen: boolean;
  openTime?: string; // HH:MM format
  closeTime?: string; // HH:MM format
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  priority: number;
}

export interface PropertyResourceLimits {
  maxDevices: number;
  maxUsers: number;
  maxApiCalls: number;
  maxStorage: number;
  maxConnections: number;
}

export interface PropertyDatabaseConfig {
  type: 'shared' | 'dedicated';
  host: string;
  port: number;
  database: string;
  schema: string;
}

export interface PropertyResourceConfig {
  cpu: number;
  memory: number;
  storage: number;
  bandwidth: number;
}

export interface PropertySecurityConfig {
  encryption: {
    enabled: boolean;
    algorithm: string;
    keyRotationDays: number;
  };
  access: {
    managers: PropertyManager[];
    ipWhitelist: string[];
    allowedOrigins: string[];
    requireMFA: boolean;
    sessionTimeout: number;
  };
  monitoring: {
    enabled: boolean;
    auditLogs: boolean;
    alertThresholds: {
      failedLoginAttempts: number;
      suspiciousActivity: number;
    };
  };
}

export interface PropertyMetrics {
  propertyId: string;
  deviceCount: number;
  onlineDevices: number;
  energyUsage: any;
  securityStatus: any;
  activeScenes: number;
  alertCount: number;
  lastActivity: Date;
  healthStatus: string;
  lastUpdated: Date;
}

export interface PropertySummary {
  propertyId: string;
  name: string;
  address: PropertyAddress;
  type: PropertyType;
  status: string;
  createdAt: Date;
  updatedAt?: Date;
}

export interface PropertyListFilter {
  type?: PropertyType;
  status?: string;
  createdAfter?: Date;
  createdBefore?: Date;
  limit?: number;
  offset?: number;
}

export interface TransferPropertyOptions {
  createBackup?: boolean;
  transferData?: boolean;
  reason?: string;
}

export interface DeletePropertyOptions {
  createBackup?: boolean;
  retentionDays?: number;
}

export interface PropertyTransfer {
  fromTenantId: string;
  toTenantId: string;
  transferredAt: Date;
  reason?: string;
}

export enum PropertyType {
  RESIDENTIAL = 'residential',
  OFFICE = 'office',
  RETAIL = 'retail',
  WAREHOUSE = 'warehouse',
  MANUFACTURING = 'manufacturing',
  HEALTHCARE = 'healthcare',
  EDUCATION = 'education',
  HOSPITALITY = 'hospitality',
  MIXED_USE = 'mixed_use',
  OTHER = 'other'
}