import { EventEmitter } from 'events';
import { Logger } from 'winston';
import { Request, Response, NextFunction } from 'express';
import { DatabaseConnection } from '../database/DatabaseConnection';
import { TenantManager } from '../multi-tenant/TenantManager';
import { RoleManager } from '../access-control/RoleManager';
import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';

/**
 * Enterprise API Gateway
 * Provides secure, scalable API access with comprehensive monitoring
 */
export class EnterpriseAPIGateway extends EventEmitter {
  private logger: Logger;
  private db: DatabaseConnection;
  private tenantManager: TenantManager;
  private roleManager: RoleManager;
  private rateLimitCache: Map<string, RateLimitData> = new Map();
  private apiKeyCache: Map<string, APIKeyData> = new Map();
  private requestMetrics: Map<string, RequestMetrics> = new Map();

  constructor(
    logger: Logger,
    db: DatabaseConnection,
    tenantManager: TenantManager,
    roleManager: RoleManager
  ) {
    super();
    this.logger = logger;
    this.db = db;
    this.tenantManager = tenantManager;
    this.roleManager = roleManager;
  }

  /**
   * Initialize API Gateway
   */
  async initialize(): Promise<void> {
    this.logger.info('Initializing Enterprise API Gateway');
    
    try {
      await this.setupAPITables();
      await this.loadAPIKeys();
      await this.setupMonitoring();
      await this.startCleanupTasks();
      
      this.emit('initialized');
      this.logger.info('Enterprise API Gateway initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize API Gateway:', error);
      throw error;
    }
  }

  /**
   * Create enterprise API key
   */
  async createAPIKey(
    tenantId: string,
    config: CreateAPIKeyRequest
  ): Promise<APIKeyResponse> {
    this.logger.info('Creating API key:', { tenantId, name: config.name });

    try {
      // Validate tenant and permissions
      const tenant = await this.tenantManager.getTenant(tenantId);
      if (!tenant) {
        throw new Error(`Tenant not found: ${tenantId}`);
      }

      // Generate secure API key
      const keyId = crypto.randomUUID();
      const secretKey = this.generateSecureAPIKey();
      const hashedSecret = this.hashAPIKey(secretKey);

      // Create API key configuration
      const apiKeyData: APIKeyData = {
        keyId,
        tenantId,
        name: config.name,
        description: config.description,
        type: config.type,
        hashedSecret,
        permissions: config.permissions || [],
        rateLimits: config.rateLimits || this.getDefaultRateLimits(tenant.plan),
        allowedIPs: config.allowedIPs || [],
        allowedOrigins: config.allowedOrigins || [],
        propertyRestrictions: config.propertyRestrictions || [],
        expiresAt: config.expiresAt,
        isActive: true,
        createdAt: new Date(),
        createdBy: config.createdBy,
        lastUsed: null,
        usageCount: 0
      };

      // Store API key
      await this.storeAPIKey(apiKeyData);
      this.apiKeyCache.set(keyId, apiKeyData);

      // Generate public API key (keyId + secret)
      const publicAPIKey = `${keyId}.${secretKey}`;

      this.emit('apiKeyCreated', { tenantId, keyId, name: config.name });
      this.logger.info('API key created successfully:', { tenantId, keyId });

      return {
        keyId,
        apiKey: publicAPIKey,
        name: config.name,
        type: config.type,
        rateLimits: apiKeyData.rateLimits,
        expiresAt: config.expiresAt,
        createdAt: apiKeyData.createdAt
      };
    } catch (error) {
      this.logger.error('Failed to create API key:', { tenantId, error });
      throw error;
    }
  }

  /**
   * Middleware for API authentication
   */
  authenticateAPI() {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        const startTime = Date.now();
        const apiKey = this.extractAPIKey(req);
        
        if (!apiKey) {
          return this.sendError(res, 401, 'API_KEY_REQUIRED', 'API key is required');
        }

        // Validate API key
        const keyData = await this.validateAPIKey(apiKey);
        if (!keyData) {
          return this.sendError(res, 401, 'INVALID_API_KEY', 'Invalid API key');
        }

        // Check rate limits
        const rateLimitResult = await this.checkRateLimit(keyData, req);
        if (!rateLimitResult.allowed) {
          return this.sendError(res, 429, 'RATE_LIMIT_EXCEEDED', 
            `Rate limit exceeded. Try again in ${rateLimitResult.retryAfter} seconds`, {
              retryAfter: rateLimitResult.retryAfter,
              limit: rateLimitResult.limit,
              remaining: rateLimitResult.remaining
            });
        }

        // Validate IP restrictions
        if (!this.validateIPRestrictions(keyData, req)) {
          return this.sendError(res, 403, 'IP_NOT_ALLOWED', 'Request from unauthorized IP address');
        }

        // Validate origin restrictions
        if (!this.validateOriginRestrictions(keyData, req)) {
          return this.sendError(res, 403, 'ORIGIN_NOT_ALLOWED', 'Request from unauthorized origin');
        }

        // Set context for downstream middleware
        req.apiContext = {
          keyId: keyData.keyId,
          tenantId: keyData.tenantId,
          keyType: keyData.type,
          permissions: keyData.permissions,
          propertyRestrictions: keyData.propertyRestrictions,
          rateLimits: keyData.rateLimits
        };

        // Track request metrics
        this.trackRequestStart(keyData, req, startTime);

        // Hook into response to track completion
        this.trackResponseEnd(res, keyData, req, startTime);

        next();
      } catch (error) {
        this.logger.error('API authentication error:', error);
        return this.sendError(res, 500, 'AUTHENTICATION_ERROR', 'Internal authentication error');
      }
    };
  }

  /**
   * Middleware for API authorization
   */
  authorizeAPI(requiredPermission: string, resourceType?: string) {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        const apiContext = req.apiContext;
        if (!apiContext) {
          return this.sendError(res, 401, 'AUTHENTICATION_REQUIRED', 'Authentication required');
        }

        // Check if API key has required permission
        if (!this.hasPermission(apiContext.permissions, requiredPermission)) {
          return this.sendError(res, 403, 'INSUFFICIENT_PERMISSIONS', 
            `Required permission: ${requiredPermission}`);
        }

        // Check property restrictions if applicable
        if (resourceType === 'property' && apiContext.propertyRestrictions.length > 0) {
          const propertyId = req.params.propertyId || req.body.propertyId;
          if (propertyId && !apiContext.propertyRestrictions.includes(propertyId)) {
            return this.sendError(res, 403, 'PROPERTY_ACCESS_DENIED', 
              'Access to this property is not allowed');
          }
        }

        next();
      } catch (error) {
        this.logger.error('API authorization error:', error);
        return this.sendError(res, 500, 'AUTHORIZATION_ERROR', 'Internal authorization error');
      }
    };
  }

  /**
   * Middleware for request validation and transformation
   */
  validateRequest(schema?: any) {
    return (req: Request, res: Response, next: NextFunction) => {
      try {
        // Validate request format
        if (req.headers['content-type'] && 
            !req.headers['content-type'].includes('application/json')) {
          return this.sendError(res, 400, 'INVALID_CONTENT_TYPE', 
            'Content-Type must be application/json');
        }

        // Apply schema validation if provided
        if (schema && req.method !== 'GET') {
          const validationResult = this.validateSchema(req.body, schema);
          if (!validationResult.valid) {
            return this.sendError(res, 400, 'VALIDATION_ERROR', 
              'Request validation failed', {
                errors: validationResult.errors
              });
          }
        }

        // Add request ID for tracing
        req.requestId = crypto.randomUUID();
        res.setHeader('X-Request-ID', req.requestId);

        next();
      } catch (error) {
        this.logger.error('Request validation error:', error);
        return this.sendError(res, 500, 'VALIDATION_ERROR', 'Internal validation error');
      }
    };
  }

  /**
   * Get API usage analytics
   */
  async getAPIUsageAnalytics(
    tenantId: string,
    timeRange: TimeRange,
    options: AnalyticsOptions = {}
  ): Promise<APIUsageAnalytics> {
    try {
      const query = `
        SELECT 
          DATE_TRUNC($1, timestamp) as period,
          api_key_id,
          endpoint,
          method,
          COUNT(*) as request_count,
          COUNT(CASE WHEN status_code >= 200 AND status_code < 300 THEN 1 END) as success_count,
          COUNT(CASE WHEN status_code >= 400 THEN 1 END) as error_count,
          AVG(response_time_ms) as avg_response_time,
          SUM(request_size_bytes) as total_request_bytes,
          SUM(response_size_bytes) as total_response_bytes
        FROM api_request_logs
        WHERE tenant_id = $2
          AND timestamp >= $3
          AND timestamp <= $4
          ${options.keyId ? 'AND api_key_id = $5' : ''}
        GROUP BY period, api_key_id, endpoint, method
        ORDER BY period DESC, request_count DESC
      `;

      const params = [
        timeRange.granularity,
        tenantId,
        timeRange.startDate,
        timeRange.endDate
      ];

      if (options.keyId) {
        params.push(options.keyId);
      }

      const result = await this.db.query(query, params);
      
      return this.aggregateUsageAnalytics(result.rows, timeRange);
    } catch (error) {
      this.logger.error('Failed to get API usage analytics:', { tenantId, error });
      throw error;
    }
  }

  /**
   * List API keys for tenant
   */
  async listAPIKeys(
    tenantId: string,
    filter: APIKeyFilter = {}
  ): Promise<APIKeySummary[]> {
    try {
      const query = `
        SELECT key_id, name, type, created_at, expires_at, is_active, last_used, usage_count
        FROM api_keys
        WHERE tenant_id = $1
          ${filter.type ? 'AND type = $2' : ''}
          ${filter.isActive !== undefined ? `AND is_active = $${filter.type ? 3 : 2}` : ''}
        ORDER BY created_at DESC
        LIMIT $${filter.type && filter.isActive !== undefined ? 4 : filter.type || filter.isActive !== undefined ? 3 : 2}
      `;

      const params = [tenantId];
      if (filter.type) params.push(filter.type);
      if (filter.isActive !== undefined) params.push(filter.isActive);
      params.push(filter.limit || 50);

      const result = await this.db.query(query, params);
      
      return result.rows.map(row => ({
        keyId: row.key_id,
        name: row.name,
        type: row.type,
        isActive: row.is_active,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        lastUsed: row.last_used,
        usageCount: row.usage_count
      }));
    } catch (error) {
      this.logger.error('Failed to list API keys:', { tenantId, error });
      throw error;
    }
  }

  /**
   * Revoke API key
   */
  async revokeAPIKey(
    tenantId: string,
    keyId: string,
    revokedBy: string,
    reason?: string
  ): Promise<void> {
    this.logger.info('Revoking API key:', { tenantId, keyId, revokedBy });

    try {
      // Update API key status
      await this.db.query(
        'UPDATE api_keys SET is_active = false, revoked_at = NOW(), revoked_by = $1, revocation_reason = $2 WHERE tenant_id = $3 AND key_id = $4',
        [revokedBy, reason, tenantId, keyId]
      );

      // Remove from cache
      this.apiKeyCache.delete(keyId);

      this.emit('apiKeyRevoked', { tenantId, keyId, revokedBy, reason });
      this.logger.info('API key revoked successfully:', { tenantId, keyId });
    } catch (error) {
      this.logger.error('Failed to revoke API key:', { tenantId, keyId, error });
      throw error;
    }
  }

  // Private helper methods

  private extractAPIKey(req: Request): string | null {
    // Check Authorization header (Bearer token)
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }

    // Check X-API-Key header
    const apiKeyHeader = req.headers['x-api-key'] as string;
    if (apiKeyHeader) {
      return apiKeyHeader;
    }

    // Check query parameter (less secure, for development only)
    const queryKey = req.query.api_key as string;
    if (queryKey && process.env.NODE_ENV !== 'production') {
      return queryKey;
    }

    return null;
  }

  private async validateAPIKey(apiKey: string): Promise<APIKeyData | null> {
    try {
      // Parse API key (format: keyId.secret)
      const [keyId, secret] = apiKey.split('.');
      if (!keyId || !secret) {
        return null;
      }

      // Check cache first
      let keyData = this.apiKeyCache.get(keyId);
      if (!keyData) {
        // Load from database
        keyData = await this.loadAPIKeyFromDatabase(keyId);
        if (keyData) {
          this.apiKeyCache.set(keyId, keyData);
        }
      }

      if (!keyData || !keyData.isActive) {
        return null;
      }

      // Check expiration
      if (keyData.expiresAt && new Date() > keyData.expiresAt) {
        return null;
      }

      // Verify secret
      const hashedProvidedSecret = this.hashAPIKey(secret);
      if (hashedProvidedSecret !== keyData.hashedSecret) {
        return null;
      }

      // Update last used timestamp
      await this.updateAPIKeyLastUsed(keyId);

      return keyData;
    } catch (error) {
      this.logger.error('API key validation error:', error);
      return null;
    }
  }

  private async checkRateLimit(
    keyData: APIKeyData,
    req: Request
  ): Promise<RateLimitResult> {
    const now = Date.now();
    const rateLimitKey = `${keyData.keyId}:${req.method}:${req.route?.path || req.path}`;
    
    let rateLimitData = this.rateLimitCache.get(rateLimitKey);
    if (!rateLimitData) {
      rateLimitData = {
        requests: [],
        windowStart: now
      };
    }

    // Clean old requests outside the window
    const windowSize = this.getRateLimitWindow(keyData.rateLimits, req.method);
    const windowStart = now - windowSize;
    rateLimitData.requests = rateLimitData.requests.filter(timestamp => timestamp > windowStart);

    // Check rate limit
    const limit = this.getRateLimitValue(keyData.rateLimits, req.method);
    const currentRequests = rateLimitData.requests.length;

    if (currentRequests >= limit) {
      const oldestRequest = Math.min(...rateLimitData.requests);
      const retryAfter = Math.ceil((oldestRequest + windowSize - now) / 1000);

      return {
        allowed: false,
        limit,
        remaining: 0,
        retryAfter
      };
    }

    // Add current request
    rateLimitData.requests.push(now);
    this.rateLimitCache.set(rateLimitKey, rateLimitData);

    return {
      allowed: true,
      limit,
      remaining: limit - rateLimitData.requests.length,
      retryAfter: 0
    };
  }

  private generateSecureAPIKey(): string {
    // Generate 32-byte random key and encode as base64url
    return crypto.randomBytes(32)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  private hashAPIKey(secret: string): string {
    return crypto.createHash('sha256')
      .update(secret + process.env.API_KEY_SALT)
      .digest('hex');
  }

  private getDefaultRateLimits(tenantPlan: string): RateLimitConfig {
    const limits: Record<string, RateLimitConfig> = {
      basic: {
        requests: { GET: 1000, POST: 100, PUT: 100, DELETE: 50 },
        windowMs: 3600000 // 1 hour
      },
      professional: {
        requests: { GET: 5000, POST: 1000, PUT: 1000, DELETE: 500 },
        windowMs: 3600000
      },
      premium: {
        requests: { GET: 20000, POST: 5000, PUT: 5000, DELETE: 2000 },
        windowMs: 3600000
      },
      enterprise: {
        requests: { GET: 100000, POST: 20000, PUT: 20000, DELETE: 10000 },
        windowMs: 3600000
      }
    };

    return limits[tenantPlan] || limits.basic;
  }

  private sendError(res: Response, statusCode: number, errorCode: string, message: string, details?: any) {
    const error = {
      error: {
        code: errorCode,
        message,
        details,
        timestamp: new Date().toISOString()
      }
    };

    // Add rate limit headers if applicable
    if (statusCode === 429 && details?.retryAfter) {
      res.setHeader('Retry-After', details.retryAfter);
      res.setHeader('X-RateLimit-Limit', details.limit);
      res.setHeader('X-RateLimit-Remaining', details.remaining);
    }

    res.status(statusCode).json(error);
  }
}

// Type definitions for API Gateway
export interface CreateAPIKeyRequest {
  name: string;
  description?: string;
  type: 'service' | 'integration' | 'webhook' | 'temporary';
  permissions?: string[];
  rateLimits?: RateLimitConfig;
  allowedIPs?: string[];
  allowedOrigins?: string[];
  propertyRestrictions?: string[];
  expiresAt?: Date;
  createdBy: string;
}

export interface APIKeyResponse {
  keyId: string;
  apiKey: string;
  name: string;
  type: string;
  rateLimits: RateLimitConfig;
  expiresAt?: Date;
  createdAt: Date;
}

export interface APIKeyData {
  keyId: string;
  tenantId: string;
  name: string;
  description?: string;
  type: string;
  hashedSecret: string;
  permissions: string[];
  rateLimits: RateLimitConfig;
  allowedIPs: string[];
  allowedOrigins: string[];
  propertyRestrictions: string[];
  expiresAt?: Date;
  isActive: boolean;
  createdAt: Date;
  createdBy: string;
  lastUsed?: Date;
  usageCount: number;
  revokedAt?: Date;
  revokedBy?: string;
  revocationReason?: string;
}

export interface RateLimitConfig {
  requests: {
    GET: number;
    POST: number;
    PUT: number;
    DELETE: number;
  };
  windowMs: number;
}

export interface RateLimitData {
  requests: number[];
  windowStart: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfter: number;
}

export interface RequestMetrics {
  timestamp: Date;
  method: string;
  endpoint: string;
  statusCode: number;
  responseTimeMs: number;
  requestSizeBytes: number;
  responseSizeBytes: number;
}

export interface APIUsageAnalytics {
  totalRequests: number;
  successRate: number;
  averageResponseTime: number;
  topEndpoints: EndpointMetric[];
  errorBreakdown: ErrorMetric[];
  usageByPeriod: PeriodMetric[];
  bandwidthUsage: BandwidthMetric;
}

export interface TimeRange {
  startDate: Date;
  endDate: Date;
  granularity: 'hour' | 'day' | 'week' | 'month';
}

declare global {
  namespace Express {
    interface Request {
      apiContext?: {
        keyId: string;
        tenantId: string;
        keyType: string;
        permissions: string[];
        propertyRestrictions: string[];
        rateLimits: RateLimitConfig;
      };
      requestId?: string;
    }
  }
}