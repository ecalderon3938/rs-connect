import { EventEmitter } from 'events';
import { Logger } from 'winston';
import { DatabaseConnection } from '../database/DatabaseConnection';
import { TenantManager } from '../multi-tenant/TenantManager';
import { PropertyManager } from '../multi-site/PropertyManager';

/**
 * Role-Based Access Control (RBAC) System
 * Manages user permissions across tenants, properties, and resources
 */
export class RoleManager extends EventEmitter {
  private logger: Logger;
  private db: DatabaseConnection;
  private tenantManager: TenantManager;
  private propertyManager: PropertyManager;
  private roleDefinitions: Map<string, RoleDefinition> = new Map();
  private userRoles: Map<string, UserRole[]> = new Map();
  private permissionCache: Map<string, PermissionSet> = new Map();

  constructor(
    logger: Logger,
    db: DatabaseConnection,
    tenantManager: TenantManager,
    propertyManager: PropertyManager
  ) {
    super();
    this.logger = logger;
    this.db = db;
    this.tenantManager = tenantManager;
    this.propertyManager = propertyManager;
  }

  /**
   * Initialize RBAC system
   */
  async initialize(): Promise<void> {
    this.logger.info('Initializing Role-Based Access Control system');
    
    try {
      await this.loadBuiltInRoles();
      await this.loadCustomRoles();
      await this.loadUserRoles();
      await this.setupRBACTables();
      
      this.emit('initialized');
      this.logger.info('RBAC system initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize RBAC system:', error);
      throw error;
    }
  }

  /**
   * Create custom role for tenant
   */
  async createRole(
    tenantId: string,
    roleConfig: CreateRoleRequest
  ): Promise<RoleDefinition> {
    this.logger.info('Creating custom role:', { tenantId, roleName: roleConfig.name });

    try {
      // Validate tenant exists
      const tenant = await this.tenantManager.getTenant(tenantId);
      if (!tenant) {
        throw new Error(`Tenant not found: ${tenantId}`);
      }

      // Validate role configuration
      await this.validateRoleConfig(tenantId, roleConfig);

      // Create role definition
      const roleDefinition: RoleDefinition = {
        roleId: `${tenantId}_${roleConfig.name.toLowerCase().replace(/\s+/g, '_')}`,
        tenantId,
        name: roleConfig.name,
        description: roleConfig.description,
        type: 'custom',
        scope: roleConfig.scope,
        permissions: roleConfig.permissions,
        inheritsFrom: roleConfig.inheritsFrom,
        constraints: roleConfig.constraints || {},
        isActive: true,
        createdAt: new Date(),
        createdBy: roleConfig.createdBy
      };

      // Store role definition
      await this.storeRoleDefinition(roleDefinition);
      this.roleDefinitions.set(roleDefinition.roleId, roleDefinition);

      this.emit('roleCreated', roleDefinition);
      this.logger.info('Custom role created successfully:', { 
        tenantId, 
        roleId: roleDefinition.roleId 
      });

      return roleDefinition;
    } catch (error) {
      this.logger.error('Failed to create custom role:', { tenantId, error });
      throw error;
    }
  }

  /**
   * Assign role to user
   */
  async assignUserRole(
    tenantId: string,
    assignment: RoleAssignment
  ): Promise<UserRole> {
    this.logger.info('Assigning user role:', { 
      tenantId, 
      userId: assignment.userId, 
      roleId: assignment.roleId 
    });

    try {
      // Validate assignment
      await this.validateRoleAssignment(tenantId, assignment);

      // Create user role
      const userRole: UserRole = {
        userRoleId: `${assignment.userId}_${assignment.roleId}_${Date.now()}`,
        userId: assignment.userId,
        roleId: assignment.roleId,
        tenantId,
        scope: assignment.scope,
        resourceIds: assignment.resourceIds || [],
        conditions: assignment.conditions || {},
        assignedAt: new Date(),
        assignedBy: assignment.assignedBy,
        expiresAt: assignment.expiresAt,
        isActive: true
      };

      // Store user role
      await this.storeUserRole(userRole);
      
      // Update cache
      const userRoles = this.userRoles.get(assignment.userId) || [];
      userRoles.push(userRole);
      this.userRoles.set(assignment.userId, userRoles);

      // Clear permission cache for user
      this.clearUserPermissionCache(assignment.userId);

      this.emit('userRoleAssigned', userRole);
      this.logger.info('User role assigned successfully:', { 
        tenantId, 
        userId: assignment.userId, 
        roleId: assignment.roleId 
      });

      return userRole;
    } catch (error) {
      this.logger.error('Failed to assign user role:', { tenantId, error });
      throw error;
    }
  }

  /**
   * Revoke role from user
   */
  async revokeUserRole(
    userRoleId: string,
    revokedBy: string,
    reason?: string
  ): Promise<void> {
    this.logger.info('Revoking user role:', { userRoleId, revokedBy });

    try {
      const userRole = await this.getUserRoleById(userRoleId);
      if (!userRole) {
        throw new Error(`User role not found: ${userRoleId}`);
      }

      // Update user role status
      userRole.isActive = false;
      userRole.revokedAt = new Date();
      userRole.revokedBy = revokedBy;
      userRole.revocationReason = reason;

      // Update database
      await this.updateUserRole(userRole);

      // Update cache
      const userRoles = this.userRoles.get(userRole.userId) || [];
      const updatedRoles = userRoles.map(role => 
        role.userRoleId === userRoleId ? userRole : role
      );
      this.userRoles.set(userRole.userId, updatedRoles);

      // Clear permission cache for user
      this.clearUserPermissionCache(userRole.userId);

      this.emit('userRoleRevoked', userRole, revokedBy, reason);
      this.logger.info('User role revoked successfully:', { userRoleId, revokedBy });
    } catch (error) {
      this.logger.error('Failed to revoke user role:', { userRoleId, error });
      throw error;
    }
  }

  /**
   * Check if user has permission for specific action
   */
  async hasPermission(
    userId: string,
    tenantId: string,
    permission: string,
    context?: PermissionContext
  ): Promise<boolean> {
    try {
      const userPermissions = await this.getUserPermissions(userId, tenantId);
      
      // Check direct permission
      if (userPermissions.permissions.includes(permission)) {
        // Validate context-specific constraints
        return this.validatePermissionContext(userPermissions, permission, context);
      }

      // Check wildcard permissions
      const wildcardPermissions = userPermissions.permissions.filter(p => p.includes('*'));
      for (const wildcardPerm of wildcardPermissions) {
        if (this.matchesWildcardPermission(permission, wildcardPerm)) {
          return this.validatePermissionContext(userPermissions, wildcardPerm, context);
        }
      }

      return false;
    } catch (error) {
      this.logger.error('Failed to check permission:', { userId, tenantId, permission, error });
      return false;
    }
  }

  /**
   * Get effective permissions for user
   */
  async getUserPermissions(
    userId: string,
    tenantId: string,
    propertyId?: string
  ): Promise<PermissionSet> {
    const cacheKey = `${userId}_${tenantId}_${propertyId || 'all'}`;
    
    // Check cache first
    const cached = this.permissionCache.get(cacheKey);
    if (cached && this.isCacheValid(cached)) {
      return cached;
    }

    try {
      // Get user roles for tenant
      const userRoles = await this.getUserRoles(userId, tenantId);
      
      // Collect permissions from all roles
      const allPermissions: string[] = [];
      const roleConstraints: RoleConstraints[] = [];
      const resourceAccess: ResourceAccess[] = [];

      for (const userRole of userRoles) {
        if (!userRole.isActive || this.isRoleExpired(userRole)) {
          continue;
        }

        // Filter by property scope if specified
        if (propertyId && userRole.scope === 'property' && !userRole.resourceIds.includes(propertyId)) {
          continue;
        }

        const roleDefinition = this.roleDefinitions.get(userRole.roleId);
        if (!roleDefinition || !roleDefinition.isActive) {
          continue;
        }

        // Add role permissions
        allPermissions.push(...roleDefinition.permissions);
        
        // Add inherited permissions
        if (roleDefinition.inheritsFrom) {
          const inheritedPerms = await this.getInheritedPermissions(roleDefinition.inheritsFrom);
          allPermissions.push(...inheritedPerms);
        }

        // Add constraints
        roleConstraints.push({
          roleId: roleDefinition.roleId,
          constraints: roleDefinition.constraints
        });

        // Add resource access
        resourceAccess.push({
          roleId: roleDefinition.roleId,
          scope: userRole.scope,
          resourceIds: userRole.resourceIds,
          conditions: userRole.conditions
        });
      }

      // Remove duplicates and create permission set
      const uniquePermissions = [...new Set(allPermissions)];
      
      const permissionSet: PermissionSet = {
        userId,
        tenantId,
        propertyId,
        permissions: uniquePermissions,
        roleConstraints,
        resourceAccess,
        cachedAt: new Date(),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000) // 15 minutes cache
      };

      // Cache permissions
      this.permissionCache.set(cacheKey, permissionSet);

      return permissionSet;
    } catch (error) {
      this.logger.error('Failed to get user permissions:', { userId, tenantId, error });
      throw error;
    }
  }

  /**
   * List users with specific role
   */
  async getUsersWithRole(
    tenantId: string,
    roleId: string,
    includeInactive: boolean = false
  ): Promise<UserRoleSummary[]> {
    try {
      const query = `
        SELECT ur.user_role_id, ur.user_id, ur.assigned_at, ur.assigned_by, 
               ur.expires_at, ur.is_active, u.name, u.email
        FROM user_roles ur
        JOIN users u ON ur.user_id = u.user_id
        WHERE ur.tenant_id = $1 AND ur.role_id = $2
          ${includeInactive ? '' : 'AND ur.is_active = true'}
          ${includeInactive ? '' : 'AND (ur.expires_at IS NULL OR ur.expires_at > NOW())'}
        ORDER BY ur.assigned_at DESC
      `;

      const result = await this.db.query(query, [tenantId, roleId]);
      
      return result.rows.map(row => ({
        userRoleId: row.user_role_id,
        userId: row.user_id,
        userName: row.name,
        userEmail: row.email,
        assignedAt: row.assigned_at,
        assignedBy: row.assigned_by,
        expiresAt: row.expires_at,
        isActive: row.is_active
      }));
    } catch (error) {
      this.logger.error('Failed to get users with role:', { tenantId, roleId, error });
      throw error;
    }
  }

  /**
   * Audit user access
   */
  async auditUserAccess(
    userId: string,
    tenantId: string
  ): Promise<UserAccessAudit> {
    try {
      const userRoles = await this.getUserRoles(userId, tenantId);
      const permissions = await this.getUserPermissions(userId, tenantId);
      
      const accessDetails: AccessDetail[] = [];
      
      for (const userRole of userRoles) {
        const roleDefinition = this.roleDefinitions.get(userRole.roleId);
        if (!roleDefinition) continue;

        accessDetails.push({
          roleId: userRole.roleId,
          roleName: roleDefinition.name,
          scope: userRole.scope,
          resourceIds: userRole.resourceIds,
          permissions: roleDefinition.permissions,
          assignedAt: userRole.assignedAt,
          assignedBy: userRole.assignedBy,
          expiresAt: userRole.expiresAt,
          isActive: userRole.isActive,
          constraints: roleDefinition.constraints
        });
      }

      return {
        userId,
        tenantId,
        auditDate: new Date(),
        totalRoles: userRoles.length,
        activeRoles: userRoles.filter(r => r.isActive && !this.isRoleExpired(r)).length,
        totalPermissions: permissions.permissions.length,
        accessDetails
      };
    } catch (error) {
      this.logger.error('Failed to audit user access:', { userId, tenantId, error });
      throw error;
    }
  }

  // Private helper methods

  private async loadBuiltInRoles(): Promise<void> {
    const builtInRoles: RoleDefinition[] = [
      {
        roleId: 'global_admin',
        tenantId: '*',
        name: 'Global Administrator',
        description: 'Full system administration access',
        type: 'system',
        scope: 'global',
        permissions: ['*'],
        constraints: {},
        isActive: true,
        createdAt: new Date(),
        createdBy: 'system'
      },
      {
        roleId: 'tenant_admin',
        tenantId: '*',
        name: 'Tenant Administrator',
        description: 'Full tenant administration access',
        type: 'system',
        scope: 'tenant',
        permissions: [
          'tenant:*',
          'property:*',
          'user:*',
          'role:*',
          'device:*',
          'scene:*',
          'automation:*',
          'analytics:read',
          'audit:read'
        ],
        constraints: {},
        isActive: true,
        createdAt: new Date(),
        createdBy: 'system'
      },
      {
        roleId: 'property_manager',
        tenantId: '*',
        name: 'Property Manager',
        description: 'Property-level management access',
        type: 'system',
        scope: 'property',
        permissions: [
          'property:read',
          'property:update',
          'device:*',
          'scene:*',
          'automation:*',
          'user:read',
          'user:invite',
          'analytics:read'
        ],
        constraints: {
          resourceAccess: 'assigned_properties_only'
        },
        isActive: true,
        createdAt: new Date(),
        createdBy: 'system'
      },
      {
        roleId: 'device_operator',
        tenantId: '*',
        name: 'Device Operator',
        description: 'Device control and monitoring access',
        type: 'system',
        scope: 'property',
        permissions: [
          'device:read',
          'device:control',
          'scene:read',
          'scene:activate',
          'automation:read'
        ],
        constraints: {
          timeRestrictions: 'business_hours_only'
        },
        isActive: true,
        createdAt: new Date(),
        createdBy: 'system'
      },
      {
        roleId: 'viewer',
        tenantId: '*',
        name: 'Viewer',
        description: 'Read-only access to assigned resources',
        type: 'system',
        scope: 'property',
        permissions: [
          'device:read',
          'scene:read',
          'automation:read',
          'analytics:read'
        ],
        constraints: {},
        isActive: true,
        createdAt: new Date(),
        createdBy: 'system'
      }
    ];

    for (const role of builtInRoles) {
      this.roleDefinitions.set(role.roleId, role);
    }
  }

  private async validateRoleConfig(
    tenantId: string,
    config: CreateRoleRequest
  ): Promise<void> {
    // Check if role name already exists for tenant
    const existing = await this.db.query(
      'SELECT role_id FROM role_definitions WHERE tenant_id = $1 AND name = $2',
      [tenantId, config.name]
    );
    
    if (existing.rows.length > 0) {
      throw new Error(`Role name already exists: ${config.name}`);
    }

    // Validate permissions format
    for (const permission of config.permissions) {
      if (!this.isValidPermissionFormat(permission)) {
        throw new Error(`Invalid permission format: ${permission}`);
      }
    }
  }

  private isValidPermissionFormat(permission: string): boolean {
    // Permission format: resource:action or resource:* or *
    const permissionRegex = /^([a-z_]+|\*)(:([a-z_*]+))?$/;
    return permissionRegex.test(permission);
  }

  private matchesWildcardPermission(permission: string, wildcardPerm: string): boolean {
    const wildcardRegex = new RegExp(
      '^' + wildcardPerm.replace(/\*/g, '.*') + '$'
    );
    return wildcardRegex.test(permission);
  }

  private isRoleExpired(userRole: UserRole): boolean {
    return userRole.expiresAt ? new Date() > userRole.expiresAt : false;
  }

  private isCacheValid(permissionSet: PermissionSet): boolean {
    return new Date() < permissionSet.expiresAt;
  }

  private clearUserPermissionCache(userId: string): void {
    const keysToDelete = Array.from(this.permissionCache.keys())
      .filter(key => key.startsWith(`${userId}_`));
    
    for (const key of keysToDelete) {
      this.permissionCache.delete(key);
    }
  }
}

// Type definitions for RBAC system
export interface RoleDefinition {
  roleId: string;
  tenantId: string;
  name: string;
  description: string;
  type: 'system' | 'custom';
  scope: 'global' | 'tenant' | 'property' | 'device';
  permissions: string[];
  inheritsFrom?: string[];
  constraints: RoleConstraints;
  isActive: boolean;
  createdAt: Date;
  updatedAt?: Date;
  createdBy: string;
}

export interface CreateRoleRequest {
  name: string;
  description: string;
  scope: 'tenant' | 'property' | 'device';
  permissions: string[];
  inheritsFrom?: string[];
  constraints?: RoleConstraints;
  createdBy: string;
}

export interface UserRole {
  userRoleId: string;
  userId: string;
  roleId: string;
  tenantId: string;
  scope: 'global' | 'tenant' | 'property' | 'device';
  resourceIds: string[];
  conditions: Record<string, any>;
  assignedAt: Date;
  assignedBy: string;
  expiresAt?: Date;
  revokedAt?: Date;
  revokedBy?: string;
  revocationReason?: string;
  isActive: boolean;
}

export interface RoleAssignment {
  userId: string;
  roleId: string;
  scope: 'global' | 'tenant' | 'property' | 'device';
  resourceIds?: string[];
  conditions?: Record<string, any>;
  assignedBy: string;
  expiresAt?: Date;
}

export interface PermissionSet {
  userId: string;
  tenantId: string;
  propertyId?: string;
  permissions: string[];
  roleConstraints: RoleConstraints[];
  resourceAccess: ResourceAccess[];
  cachedAt: Date;
  expiresAt: Date;
}

export interface RoleConstraints {
  roleId?: string;
  constraints?: {
    timeRestrictions?: string;
    resourceAccess?: string;
    ipRestrictions?: string[];
    deviceTypes?: string[];
    maxDevices?: number;
    requireApproval?: boolean;
  };
}

export interface ResourceAccess {
  roleId: string;
  scope: string;
  resourceIds: string[];
  conditions: Record<string, any>;
}

export interface PermissionContext {
  propertyId?: string;
  deviceId?: string;
  sceneId?: string;
  timestamp?: Date;
  ipAddress?: string;
  userAgent?: string;
}

export interface UserRoleSummary {
  userRoleId: string;
  userId: string;
  userName: string;
  userEmail: string;
  assignedAt: Date;
  assignedBy: string;
  expiresAt?: Date;
  isActive: boolean;
}

export interface AccessDetail {
  roleId: string;
  roleName: string;
  scope: string;
  resourceIds: string[];
  permissions: string[];
  assignedAt: Date;
  assignedBy: string;
  expiresAt?: Date;
  isActive: boolean;
  constraints: RoleConstraints;
}

export interface UserAccessAudit {
  userId: string;
  tenantId: string;
  auditDate: Date;
  totalRoles: number;
  activeRoles: number;
  totalPermissions: number;
  accessDetails: AccessDetail[];
}