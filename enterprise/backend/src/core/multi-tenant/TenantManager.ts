import { EventEmitter } from 'events';
import { Logger } from 'winston';
import { DatabaseConnection } from '../database/DatabaseConnection';
import { CacheManager } from '../cache/CacheManager';
import { SecurityManager } from '../security/SecurityManager';

/**
 * Multi-Tenant Architecture Manager
 * Handles tenant isolation, resource management, and scaling
 */
export class TenantManager extends EventEmitter {
  private logger: Logger;
  private db: DatabaseConnection;
  private cache: CacheManager;
  private security: SecurityManager;
  private tenantConfigs: Map<string, TenantConfiguration> = new Map();
  private activeConnections: Map<string, number> = new Map();

  constructor(
    logger: Logger,
    db: DatabaseConnection,
    cache: CacheManager,
    security: SecurityManager
  ) {
    super();
    this.logger = logger;
    this.db = db;
    this.cache = cache;
    this.security = security;
  }

  /**
   * Initialize tenant management system
   */
  async initialize(): Promise<void> {
    this.logger.info('Initializing multi-tenant architecture');
    
    try {
      await this.loadTenantConfigurations();
      await this.setupTenantDatabases();
      await this.initializeResourcePools();
      
      this.emit('initialized');
      this.logger.info('Multi-tenant system initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize multi-tenant system:', error);
      throw error;
    }
  }

  /**
   * Create new enterprise tenant
   */
  async createTenant(config: CreateTenantRequest): Promise<TenantConfiguration> {
    this.logger.info('Creating new tenant:', { tenantId: config.tenantId });
    
    try {
      // Validate tenant configuration
      await this.validateTenantConfig(config);
      
      // Create tenant database schema
      const dbConfig = await this.createTenantDatabase(config);
      
      // Setup tenant-specific resources
      const resourceConfig = await this.allocateResources(config);
      
      // Configure security policies
      const securityConfig = await this.setupTenantSecurity(config);
      
      // Create tenant configuration
      const tenantConfig: TenantConfiguration = {
        tenantId: config.tenantId,
        name: config.name,
        domain: config.domain,
        plan: config.plan,
        features: config.features,
        limits: this.calculateResourceLimits(config.plan),
        database: dbConfig,
        resources: resourceConfig,
        security: securityConfig,
        createdAt: new Date(),
        status: 'active'
      };
      
      // Store configuration
      await this.storeTenantConfiguration(tenantConfig);
      this.tenantConfigs.set(config.tenantId, tenantConfig);
      
      // Initialize tenant data
      await this.initializeTenantData(tenantConfig);
      
      // Setup monitoring
      await this.setupTenantMonitoring(tenantConfig);
      
      this.emit('tenantCreated', tenantConfig);
      this.logger.info('Tenant created successfully:', { tenantId: config.tenantId });
      
      return tenantConfig;
    } catch (error) {
      this.logger.error('Failed to create tenant:', { tenantId: config.tenantId, error });
      throw error;
    }
  }

  /**
   * Get tenant configuration with caching
   */
  async getTenant(tenantId: string): Promise<TenantConfiguration | null> {
    // Check cache first
    const cached = this.tenantConfigs.get(tenantId);
    if (cached) {
      return cached;
    }

    // Load from database
    try {
      const config = await this.loadTenantFromDatabase(tenantId);
      if (config) {
        this.tenantConfigs.set(tenantId, config);
      }
      return config;
    } catch (error) {
      this.logger.error('Failed to load tenant:', { tenantId, error });
      return null;
    }
  }

  /**
   * Resolve tenant from request context
   */
  async resolveTenant(context: RequestContext): Promise<TenantContext> {
    let tenantId: string;

    // Try different resolution strategies
    if (context.subdomain) {
      tenantId = await this.resolveTenantBySubdomain(context.subdomain);
    } else if (context.domain) {
      tenantId = await this.resolveTenantByDomain(context.domain);
    } else if (context.apiKey) {
      tenantId = await this.resolveTenantByApiKey(context.apiKey);
    } else if (context.headers?.['x-tenant-id']) {
      tenantId = context.headers['x-tenant-id'];
    } else {
      throw new Error('Unable to resolve tenant from request context');
    }

    const tenant = await this.getTenant(tenantId);
    if (!tenant) {
      throw new Error(`Tenant not found: ${tenantId}`);
    }

    if (tenant.status !== 'active') {
      throw new Error(`Tenant not active: ${tenantId} (status: ${tenant.status})`);
    }

    return {
      tenant,
      database: await this.getTenantDatabase(tenantId),
      cache: await this.getTenantCache(tenantId),
      limits: tenant.limits,
      features: tenant.features
    };
  }

  /**
   * Update tenant configuration
   */
  async updateTenant(
    tenantId: string, 
    updates: Partial<TenantConfiguration>
  ): Promise<TenantConfiguration> {
    this.logger.info('Updating tenant configuration:', { tenantId });

    const tenant = await this.getTenant(tenantId);
    if (!tenant) {
      throw new Error(`Tenant not found: ${tenantId}`);
    }

    try {
      // Validate updates
      await this.validateTenantUpdates(tenant, updates);

      // Apply updates
      const updatedConfig = { ...tenant, ...updates, updatedAt: new Date() };

      // Handle plan changes
      if (updates.plan && updates.plan !== tenant.plan) {
        await this.handlePlanChange(tenant, updates.plan);
        updatedConfig.limits = this.calculateResourceLimits(updates.plan);
      }

      // Handle feature changes
      if (updates.features) {
        await this.handleFeatureChanges(tenant, updates.features);
      }

      // Update database
      await this.updateTenantInDatabase(tenantId, updatedConfig);
      
      // Update cache
      this.tenantConfigs.set(tenantId, updatedConfig);

      this.emit('tenantUpdated', updatedConfig, tenant);
      this.logger.info('Tenant updated successfully:', { tenantId });

      return updatedConfig;
    } catch (error) {
      this.logger.error('Failed to update tenant:', { tenantId, error });
      throw error;
    }
  }

  /**
   * Suspend tenant (soft delete)
   */
  async suspendTenant(tenantId: string, reason: string): Promise<void> {
    this.logger.warn('Suspending tenant:', { tenantId, reason });

    const tenant = await this.getTenant(tenantId);
    if (!tenant) {
      throw new Error(`Tenant not found: ${tenantId}`);
    }

    try {
      // Update status
      tenant.status = 'suspended';
      tenant.suspendedAt = new Date();
      tenant.suspensionReason = reason;

      // Disable active connections
      await this.disableTenantConnections(tenantId);

      // Update database
      await this.updateTenantInDatabase(tenantId, tenant);
      
      // Update cache
      this.tenantConfigs.set(tenantId, tenant);

      this.emit('tenantSuspended', tenant, reason);
      this.logger.warn('Tenant suspended:', { tenantId, reason });
    } catch (error) {
      this.logger.error('Failed to suspend tenant:', { tenantId, error });
      throw error;
    }
  }

  /**
   * Delete tenant (hard delete with data retention)
   */
  async deleteTenant(tenantId: string, options: DeleteTenantOptions = {}): Promise<void> {
    this.logger.warn('Deleting tenant:', { tenantId, options });

    const tenant = await this.getTenant(tenantId);
    if (!tenant) {
      throw new Error(`Tenant not found: ${tenantId}`);
    }

    try {
      // Create backup if required
      if (options.createBackup) {
        await this.createTenantBackup(tenant);
      }

      // Disable all connections
      await this.disableTenantConnections(tenantId);

      // Delete tenant data based on retention policy
      await this.deleteTenantData(tenant, options.retentionDays || 90);

      // Remove from cache
      this.tenantConfigs.delete(tenantId);

      this.emit('tenantDeleted', tenant);
      this.logger.warn('Tenant deleted:', { tenantId });
    } catch (error) {
      this.logger.error('Failed to delete tenant:', { tenantId, error });
      throw error;
    }
  }

  /**
   * Get tenant metrics and usage
   */
  async getTenantMetrics(tenantId: string): Promise<TenantMetrics> {
    const tenant = await this.getTenant(tenantId);
    if (!tenant) {
      throw new Error(`Tenant not found: ${tenantId}`);
    }

    try {
      const metrics = await this.collectTenantMetrics(tenantId);
      return {
        tenantId,
        connections: this.activeConnections.get(tenantId) || 0,
        resourceUsage: metrics.resources,
        apiUsage: metrics.api,
        storageUsage: metrics.storage,
        billingUsage: metrics.billing,
        healthStatus: await this.getTenantHealth(tenantId),
        lastUpdated: new Date()
      };
    } catch (error) {
      this.logger.error('Failed to get tenant metrics:', { tenantId, error });
      throw error;
    }
  }

  /**
   * List all tenants with filtering
   */
  async listTenants(filter: TenantListFilter = {}): Promise<TenantSummary[]> {
    try {
      const tenants = await this.db.query(`
        SELECT tenant_id, name, domain, plan, status, created_at, updated_at
        FROM tenants 
        WHERE ($1 IS NULL OR status = $1)
          AND ($2 IS NULL OR plan = $2)
          AND ($3 IS NULL OR created_at >= $3)
          AND ($4 IS NULL OR created_at <= $4)
        ORDER BY created_at DESC
        LIMIT $5 OFFSET $6
      `, [
        filter.status,
        filter.plan,
        filter.createdAfter,
        filter.createdBefore,
        filter.limit || 50,
        filter.offset || 0
      ]);

      return tenants.rows.map(row => ({
        tenantId: row.tenant_id,
        name: row.name,
        domain: row.domain,
        plan: row.plan,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));
    } catch (error) {
      this.logger.error('Failed to list tenants:', { filter, error });
      throw error;
    }
  }

  // Private helper methods

  private async loadTenantConfigurations(): Promise<void> {
    const configs = await this.db.query('SELECT * FROM tenants WHERE status = $1', ['active']);
    
    for (const row of configs.rows) {
      const config: TenantConfiguration = {
        tenantId: row.tenant_id,
        name: row.name,
        domain: row.domain,
        plan: row.plan,
        features: row.features,
        limits: row.limits,
        database: row.database_config,
        resources: row.resource_config,
        security: row.security_config,
        createdAt: row.created_at,
        status: row.status
      };
      
      this.tenantConfigs.set(row.tenant_id, config);
    }
  }

  private async createTenantDatabase(config: CreateTenantRequest): Promise<DatabaseConfig> {
    const dbName = `rsconnect_${config.tenantId}`;
    
    // Create dedicated database for enterprise plans
    if (config.plan === 'enterprise' || config.plan === 'premium') {
      await this.db.createDatabase(dbName);
      return {
        type: 'dedicated',
        host: process.env.DB_HOST!,
        port: parseInt(process.env.DB_PORT!),
        database: dbName,
        schema: 'public'
      };
    } else {
      // Use shared database with tenant-specific schema
      await this.db.createSchema(config.tenantId);
      return {
        type: 'shared',
        host: process.env.DB_HOST!,
        port: parseInt(process.env.DB_PORT!),
        database: process.env.DB_NAME!,
        schema: config.tenantId
      };
    }
  }

  private calculateResourceLimits(plan: string): ResourceLimits {
    const limits: Record<string, ResourceLimits> = {
      basic: {
        maxDevices: 50,
        maxUsers: 5,
        maxSites: 1,
        maxApiCalls: 10000,
        maxStorage: 1024 * 1024 * 1024, // 1GB
        maxConnections: 10
      },
      professional: {
        maxDevices: 500,
        maxUsers: 25,
        maxSites: 5,
        maxApiCalls: 100000,
        maxStorage: 10 * 1024 * 1024 * 1024, // 10GB
        maxConnections: 50
      },
      premium: {
        maxDevices: 2000,
        maxUsers: 100,
        maxSites: 20,
        maxApiCalls: 500000,
        maxStorage: 50 * 1024 * 1024 * 1024, // 50GB
        maxConnections: 200
      },
      enterprise: {
        maxDevices: 10000,
        maxUsers: 1000,
        maxSites: 100,
        maxApiCalls: 2000000,
        maxStorage: 200 * 1024 * 1024 * 1024, // 200GB
        maxConnections: 1000
      }
    };

    return limits[plan] || limits.basic;
  }

  private async validateTenantConfig(config: CreateTenantRequest): Promise<void> {
    // Check if tenant ID is unique
    const existing = await this.getTenant(config.tenantId);
    if (existing) {
      throw new Error(`Tenant ID already exists: ${config.tenantId}`);
    }

    // Validate domain uniqueness
    if (config.domain) {
      const domainExists = await this.checkDomainExists(config.domain);
      if (domainExists) {
        throw new Error(`Domain already registered: ${config.domain}`);
      }
    }

    // Validate tenant ID format
    if (!/^[a-z0-9-]+$/.test(config.tenantId)) {
      throw new Error('Tenant ID must contain only lowercase letters, numbers, and hyphens');
    }
  }

  private async setupTenantSecurity(config: CreateTenantRequest): Promise<SecurityConfig> {
    return {
      encryption: {
        enabled: true,
        algorithm: 'AES-256-GCM',
        keyRotationDays: 90
      },
      authentication: {
        mfa: config.features.includes('mfa'),
        sso: config.features.includes('sso'),
        sessionTimeout: 3600000 // 1 hour
      },
      access: {
        ipWhitelist: config.ipWhitelist || [],
        allowedOrigins: config.allowedOrigins || [],
        rateLimiting: true
      }
    };
  }

  private async disableTenantConnections(tenantId: string): Promise<void> {
    // Close active WebSocket connections
    this.emit('disconnectTenant', tenantId);
    
    // Clear connection count
    this.activeConnections.set(tenantId, 0);
  }
}

// Type definitions
export interface TenantConfiguration {
  tenantId: string;
  name: string;
  domain?: string;
  plan: string;
  features: string[];
  limits: ResourceLimits;
  database: DatabaseConfig;
  resources: ResourceConfig;
  security: SecurityConfig;
  createdAt: Date;
  updatedAt?: Date;
  suspendedAt?: Date;
  suspensionReason?: string;
  status: 'active' | 'suspended' | 'deleted';
}

export interface CreateTenantRequest {
  tenantId: string;
  name: string;
  domain?: string;
  plan: string;
  features: string[];
  ipWhitelist?: string[];
  allowedOrigins?: string[];
}

export interface TenantContext {
  tenant: TenantConfiguration;
  database: any;
  cache: any;
  limits: ResourceLimits;
  features: string[];
}

export interface ResourceLimits {
  maxDevices: number;
  maxUsers: number;
  maxSites: number;
  maxApiCalls: number;
  maxStorage: number;
  maxConnections: number;
}

export interface DatabaseConfig {
  type: 'shared' | 'dedicated';
  host: string;
  port: number;
  database: string;
  schema: string;
}

export interface ResourceConfig {
  cpu: number;
  memory: number;
  storage: number;
  bandwidth: number;
}

export interface SecurityConfig {
  encryption: {
    enabled: boolean;
    algorithm: string;
    keyRotationDays: number;
  };
  authentication: {
    mfa: boolean;
    sso: boolean;
    sessionTimeout: number;
  };
  access: {
    ipWhitelist: string[];
    allowedOrigins: string[];
    rateLimiting: boolean;
  };
}

export interface RequestContext {
  subdomain?: string;
  domain?: string;
  apiKey?: string;
  headers?: Record<string, string>;
}

export interface TenantMetrics {
  tenantId: string;
  connections: number;
  resourceUsage: any;
  apiUsage: any;
  storageUsage: any;
  billingUsage: any;
  healthStatus: string;
  lastUpdated: Date;
}

export interface TenantSummary {
  tenantId: string;
  name: string;
  domain?: string;
  plan: string;
  status: string;
  createdAt: Date;
  updatedAt?: Date;
}

export interface TenantListFilter {
  status?: string;
  plan?: string;
  createdAfter?: Date;
  createdBefore?: Date;
  limit?: number;
  offset?: number;
}

export interface DeleteTenantOptions {
  createBackup?: boolean;
  retentionDays?: number;
}