import { EventEmitter } from 'events';
import { Logger } from 'winston';
import { DatabaseConnection } from '../database/DatabaseConnection';
import { TenantManager } from '../multi-tenant/TenantManager';
import * as sharp from 'sharp';
import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * White-Label Branding Manager
 * Enables enterprise clients to customize RS Connect with their own branding
 */
export class BrandingManager extends EventEmitter {
  private logger: Logger;
  private db: DatabaseConnection;
  private tenantManager: TenantManager;
  private brandingConfigs: Map<string, BrandingConfiguration> = new Map();
  private assetCache: Map<string, ProcessedAsset> = new Map();
  private templateCache: Map<string, CompiledTemplate> = new Map();

  private readonly ASSET_UPLOAD_PATH = process.env.BRANDING_UPLOAD_PATH || './uploads/branding';
  private readonly CDN_BASE_URL = process.env.CDN_BASE_URL || 'https://assets.rsconnect.com';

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
   * Initialize branding manager
   */
  async initialize(): Promise<void> {
    this.logger.info('Initializing White-Label Branding Manager');
    
    try {
      await this.setupBrandingTables();
      await this.loadBrandingConfigurations();
      await this.setupAssetStorage();
      await this.initializeTemplateEngine();
      
      this.emit('initialized');
      this.logger.info('Branding manager initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize branding manager:', error);
      throw error;
    }
  }

  /**
   * Create or update tenant branding configuration
   */
  async updateBrandingConfiguration(
    tenantId: string,
    config: BrandingConfigurationRequest,
    updatedBy: string
  ): Promise<BrandingConfiguration> {
    this.logger.info('Updating branding configuration:', { tenantId });

    try {
      // Validate tenant exists and has white-label feature
      const tenant = await this.tenantManager.getTenant(tenantId);
      if (!tenant) {
        throw new Error(`Tenant not found: ${tenantId}`);
      }

      if (!tenant.features.includes('white_label')) {
        throw new Error('White-label branding not available for this tenant plan');
      }

      // Validate branding configuration
      await this.validateBrandingConfig(config);

      // Process and upload assets
      const processedAssets = await this.processUploadedAssets(tenantId, config.assets);

      // Generate CSS variables and themes
      const generatedCSS = await this.generateCustomCSS(config.theme);

      // Create branding configuration
      const brandingConfig: BrandingConfiguration = {
        tenantId,
        companyName: config.companyName,
        displayName: config.displayName || config.companyName,
        domain: config.customDomain,
        theme: {
          ...config.theme,
          generatedCSS
        },
        assets: processedAssets,
        customization: {
          hideRSConnectBranding: config.customization?.hideRSConnectBranding || false,
          customFooter: config.customization?.customFooter,
          customHeader: config.customization?.customHeader,
          customCSS: config.customization?.customCSS,
          customJavaScript: config.customization?.customJavaScript,
          customMetaTags: config.customization?.customMetaTags || [],
          favicon: processedAssets.favicon?.url,
          touchIcon: processedAssets.touchIcon?.url
        },
        localization: config.localization || {},
        features: {
          customLogin: config.features?.customLogin || false,
          customDashboard: config.features?.customDashboard || false,
          customReports: config.features?.customReports || false,
          customEmails: config.features?.customEmails || false,
          customMobileApp: config.features?.customMobileApp || false
        },
        seo: {
          title: config.seo?.title || config.companyName,
          description: config.seo?.description,
          keywords: config.seo?.keywords || [],
          ogImage: processedAssets.ogImage?.url
        },
        version: await this.generateConfigVersion(tenantId),
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        updatedBy
      };

      // Store configuration
      await this.storeBrandingConfiguration(brandingConfig);
      this.brandingConfigs.set(tenantId, brandingConfig);

      // Generate and deploy custom build
      await this.generateCustomBuild(brandingConfig);

      // Update CDN and clear caches
      await this.deployBrandingAssets(brandingConfig);
      await this.clearBrandingCaches(tenantId);

      this.emit('brandingUpdated', { tenantId, version: brandingConfig.version });
      this.logger.info('Branding configuration updated successfully:', { 
        tenantId, 
        version: brandingConfig.version 
      });

      return brandingConfig;
    } catch (error) {
      this.logger.error('Failed to update branding configuration:', { tenantId, error });
      throw error;
    }
  }

  /**
   * Get tenant branding configuration
   */
  async getBrandingConfiguration(tenantId: string): Promise<BrandingConfiguration | null> {
    // Check cache first
    const cached = this.brandingConfigs.get(tenantId);
    if (cached) {
      return cached;
    }

    // Load from database
    try {
      const config = await this.loadBrandingFromDatabase(tenantId);
      if (config) {
        this.brandingConfigs.set(tenantId, config);
      }
      return config;
    } catch (error) {
      this.logger.error('Failed to load branding configuration:', { tenantId, error });
      return null;
    }
  }

  /**
   * Generate custom application build for tenant
   */
  async generateCustomBuild(
    config: BrandingConfiguration,
    buildType: 'web' | 'mobile' | 'all' = 'all'
  ): Promise<CustomBuildResult> {
    this.logger.info('Generating custom build:', { 
      tenantId: config.tenantId, 
      buildType, 
      version: config.version 
    });

    try {
      const buildResults: CustomBuildResult = {
        tenantId: config.tenantId,
        version: config.version,
        buildType,
        builds: [],
        generatedAt: new Date()
      };

      // Generate web build
      if (buildType === 'web' || buildType === 'all') {
        const webBuild = await this.generateWebBuild(config);
        buildResults.builds.push(webBuild);
      }

      // Generate mobile build (if enabled)
      if ((buildType === 'mobile' || buildType === 'all') && config.features.customMobileApp) {
        const mobileBuild = await this.generateMobileBuild(config);
        buildResults.builds.push(mobileBuild);
      }

      // Store build metadata
      await this.storeBuildMetadata(buildResults);

      this.emit('customBuildGenerated', buildResults);
      return buildResults;
    } catch (error) {
      this.logger.error('Failed to generate custom build:', { 
        tenantId: config.tenantId, 
        error 
      });
      throw error;
    }
  }

  /**
   * Upload and process branding assets
   */
  async uploadBrandingAsset(
    tenantId: string,
    assetType: BrandingAssetType,
    file: Express.Multer.File,
    options: AssetProcessingOptions = {}
  ): Promise<ProcessedAsset> {
    this.logger.info('Uploading branding asset:', { 
      tenantId, 
      assetType, 
      filename: file.originalname 
    });

    try {
      // Validate file type and size
      this.validateAssetFile(assetType, file);

      // Generate unique filename
      const fileExtension = path.extname(file.originalname);
      const filename = `${tenantId}_${assetType}_${Date.now()}${fileExtension}`;
      const filePath = path.join(this.ASSET_UPLOAD_PATH, tenantId, filename);

      // Ensure directory exists
      await fs.mkdir(path.dirname(filePath), { recursive: true });

      // Process asset based on type
      const processedAsset = await this.processAsset(assetType, file, filePath, options);

      // Store asset metadata
      await this.storeAssetMetadata(tenantId, processedAsset);
      this.assetCache.set(`${tenantId}:${assetType}`, processedAsset);

      this.emit('assetUploaded', { tenantId, assetType, asset: processedAsset });
      return processedAsset;
    } catch (error) {
      this.logger.error('Failed to upload branding asset:', { 
        tenantId, 
        assetType, 
        error 
      });
      throw error;
    }
  }

  /**
   * Preview branding configuration
   */
  async previewBranding(
    tenantId: string,
    config: BrandingConfigurationRequest
  ): Promise<BrandingPreview> {
    try {
      // Generate preview CSS
      const previewCSS = await this.generatePreviewCSS(config.theme);

      // Create preview URLs for assets
      const previewAssets = await this.generatePreviewAssets(config.assets);

      // Generate preview HTML
      const previewHTML = await this.generatePreviewHTML(config, previewCSS, previewAssets);

      const preview: BrandingPreview = {
        tenantId,
        previewId: crypto.randomUUID(),
        previewURL: await this.deployPreview(tenantId, previewHTML, previewCSS),
        css: previewCSS,
        assets: previewAssets,
        generatedAt: new Date(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
      };

      this.emit('previewGenerated', { tenantId, previewId: preview.previewId });
      return preview;
    } catch (error) {
      this.logger.error('Failed to generate branding preview:', { tenantId, error });
      throw error;
    }
  }

  /**
   * Get branding configuration for domain
   */
  async getBrandingForDomain(domain: string): Promise<BrandingConfiguration | null> {
    try {
      const query = `
        SELECT tenant_id, config_data
        FROM tenant_branding
        WHERE custom_domain = $1 AND is_active = true
      `;

      const result = await this.db.query(query, [domain]);
      
      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      const config = JSON.parse(row.config_data) as BrandingConfiguration;
      
      // Cache configuration
      this.brandingConfigs.set(row.tenant_id, config);
      
      return config;
    } catch (error) {
      this.logger.error('Failed to get branding for domain:', { domain, error });
      return null;
    }
  }

  /**
   * Generate themed email template
   */
  async generateThemedEmail(
    tenantId: string,
    templateType: EmailTemplateType,
    data: any
  ): Promise<string> {
    try {
      const brandingConfig = await this.getBrandingConfiguration(tenantId);
      
      // Load base email template
      const baseTemplate = await this.loadEmailTemplate(templateType);
      
      // Apply branding customization
      const themedTemplate = await this.applyEmailBranding(baseTemplate, brandingConfig, data);
      
      return themedTemplate;
    } catch (error) {
      this.logger.error('Failed to generate themed email:', { tenantId, templateType, error });
      throw error;
    }
  }

  // Private helper methods

  private async validateBrandingConfig(config: BrandingConfigurationRequest): Promise<void> {
    // Validate company name
    if (!config.companyName || config.companyName.trim().length === 0) {
      throw new Error('Company name is required');
    }

    // Validate domain format if provided
    if (config.customDomain) {
      const domainRegex = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]\.[a-zA-Z]{2,}$/;
      if (!domainRegex.test(config.customDomain)) {
        throw new Error('Invalid custom domain format');
      }

      // Check domain availability
      const existingDomain = await this.checkDomainExists(config.customDomain);
      if (existingDomain) {
        throw new Error(`Domain already in use: ${config.customDomain}`);
      }
    }

    // Validate theme colors
    if (config.theme) {
      this.validateThemeColors(config.theme);
    }

    // Validate custom CSS/JS
    if (config.customization?.customCSS) {
      await this.validateCustomCSS(config.customization.customCSS);
    }

    if (config.customization?.customJavaScript) {
      await this.validateCustomJavaScript(config.customization.customJavaScript);
    }
  }

  private validateThemeColors(theme: ThemeConfiguration): void {
    const colorProperties = ['primaryColor', 'secondaryColor', 'backgroundColor', 'textColor'];
    
    for (const property of colorProperties) {
      const color = theme[property as keyof ThemeConfiguration];
      if (color && !this.isValidColor(color as string)) {
        throw new Error(`Invalid color format for ${property}: ${color}`);
      }
    }
  }

  private isValidColor(color: string): boolean {
    // Validate hex colors, rgb, rgba, hsl, hsla
    const colorRegex = /^(#[0-9A-Fa-f]{3,8}|rgb\([\d,\s]+\)|rgba\([\d,\s,\.]+\)|hsl\([\d,\s%]+\)|hsla\([\d,\s%,\.]+\))$/;
    return colorRegex.test(color);
  }

  private async processAsset(
    assetType: BrandingAssetType,
    file: Express.Multer.File,
    filePath: string,
    options: AssetProcessingOptions
  ): Promise<ProcessedAsset> {
    let processedBuffer = file.buffer;
    const variants: AssetVariant[] = [];

    // Process based on asset type
    switch (assetType) {
      case 'logo':
        variants.push(...await this.processLogoAsset(file.buffer, options));
        break;
        
      case 'favicon':
        variants.push(...await this.processFaviconAsset(file.buffer));
        break;
        
      case 'background':
        variants.push(...await this.processBackgroundAsset(file.buffer, options));
        break;
        
      case 'ogImage':
        variants.push(...await this.processOGImageAsset(file.buffer));
        break;
        
      default:
        // Standard image processing
        variants.push({
          size: 'original',
          width: 0,
          height: 0,
          buffer: processedBuffer,
          mimeType: file.mimetype
        });
    }

    // Save all variants
    const urls: Record<string, string> = {};
    for (const variant of variants) {
      const variantPath = filePath.replace(/(\.[^.]+)$/, `_${variant.size}$1`);
      await fs.writeFile(variantPath, variant.buffer);
      
      const cdnUrl = `${this.CDN_BASE_URL}/${path.relative(this.ASSET_UPLOAD_PATH, variantPath)}`;
      urls[variant.size] = cdnUrl;
    }

    return {
      assetType,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      url: urls.original || urls.large || Object.values(urls)[0],
      variants: urls,
      uploadedAt: new Date(),
      processedAt: new Date()
    };
  }

  private async processLogoAsset(buffer: Buffer, options: AssetProcessingOptions): Promise<AssetVariant[]> {
    const variants: AssetVariant[] = [];
    
    // Generate different sizes for responsive use
    const sizes = [
      { name: 'small', width: 100, height: 50 },
      { name: 'medium', width: 200, height: 100 },
      { name: 'large', width: 400, height: 200 },
      { name: 'original', width: null, height: null }
    ];

    for (const size of sizes) {
      let processor = sharp(buffer).png({ quality: 90 });
      
      if (size.width && size.height) {
        processor = processor.resize(size.width, size.height, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 0 }
        });
      }

      const processedBuffer = await processor.toBuffer();
      const metadata = await sharp(processedBuffer).metadata();
      
      variants.push({
        size: size.name,
        width: metadata.width || 0,
        height: metadata.height || 0,
        buffer: processedBuffer,
        mimeType: 'image/png'
      });
    }

    return variants;
  }

  private async generateCustomCSS(theme: ThemeConfiguration): Promise<string> {
    const cssVariables = `
      :root {
        --primary-color: ${theme.primaryColor || '#007bff'};
        --secondary-color: ${theme.secondaryColor || '#6c757d'};
        --success-color: ${theme.successColor || '#28a745'};
        --warning-color: ${theme.warningColor || '#ffc107'};
        --danger-color: ${theme.dangerColor || '#dc3545'};
        --info-color: ${theme.infoColor || '#17a2b8'};
        --background-color: ${theme.backgroundColor || '#ffffff'};
        --surface-color: ${theme.surfaceColor || '#f8f9fa'};
        --text-color: ${theme.textColor || '#333333'};
        --text-secondary: ${theme.textSecondaryColor || '#666666'};
        --border-color: ${theme.borderColor || '#dee2e6'};
        --border-radius: ${theme.borderRadius || '4px'};
        --font-family: ${theme.fontFamily || 'Inter, sans-serif'};
        --header-height: ${theme.headerHeight || '60px'};
        --sidebar-width: ${theme.sidebarWidth || '250px'};
      }

      /* Apply theme colors */
      .btn-primary {
        background-color: var(--primary-color);
        border-color: var(--primary-color);
      }

      .navbar-brand {
        color: var(--primary-color) !important;
      }

      .sidebar {
        background-color: var(--surface-color);
        width: var(--sidebar-width);
      }

      .main-content {
        background-color: var(--background-color);
        color: var(--text-color);
        font-family: var(--font-family);
      }

      /* Custom scrollbar */
      ::-webkit-scrollbar {
        width: 8px;
      }

      ::-webkit-scrollbar-track {
        background: var(--surface-color);
      }

      ::-webkit-scrollbar-thumb {
        background: var(--primary-color);
        border-radius: var(--border-radius);
      }
    `;

    return cssVariables;
  }
}

// Type definitions for branding system
export interface BrandingConfiguration {
  tenantId: string;
  companyName: string;
  displayName: string;
  domain?: string;
  theme: ThemeConfiguration;
  assets: BrandingAssets;
  customization: CustomizationSettings;
  localization: LocalizationSettings;
  features: FeatureSettings;
  seo: SEOSettings;
  version: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  updatedBy: string;
}

export interface BrandingConfigurationRequest {
  companyName: string;
  displayName?: string;
  customDomain?: string;
  theme: ThemeConfiguration;
  assets?: AssetUploadData;
  customization?: CustomizationSettings;
  localization?: LocalizationSettings;
  features?: FeatureSettings;
  seo?: SEOSettings;
}

export interface ThemeConfiguration {
  primaryColor: string;
  secondaryColor: string;
  successColor?: string;
  warningColor?: string;
  dangerColor?: string;
  infoColor?: string;
  backgroundColor: string;
  surfaceColor?: string;
  textColor: string;
  textSecondaryColor?: string;
  borderColor?: string;
  borderRadius?: string;
  fontFamily?: string;
  headerHeight?: string;
  sidebarWidth?: string;
  generatedCSS?: string;
}

export interface BrandingAssets {
  logo?: ProcessedAsset;
  logoWhite?: ProcessedAsset;
  favicon?: ProcessedAsset;
  touchIcon?: ProcessedAsset;
  ogImage?: ProcessedAsset;
  background?: ProcessedAsset;
  loginBackground?: ProcessedAsset;
}

export interface ProcessedAsset {
  assetType: BrandingAssetType;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  variants: Record<string, string>;
  uploadedAt: Date;
  processedAt: Date;
}

export interface CustomizationSettings {
  hideRSConnectBranding?: boolean;
  customFooter?: string;
  customHeader?: string;
  customCSS?: string;
  customJavaScript?: string;
  customMetaTags?: MetaTag[];
  favicon?: string;
  touchIcon?: string;
}

export interface LocalizationSettings {
  defaultLanguage?: string;
  supportedLanguages?: string[];
  customTranslations?: Record<string, Record<string, string>>;
}

export interface FeatureSettings {
  customLogin: boolean;
  customDashboard: boolean;
  customReports: boolean;
  customEmails: boolean;
  customMobileApp: boolean;
}

export interface SEOSettings {
  title: string;
  description?: string;
  keywords?: string[];
  ogImage?: string;
}

export interface BrandingPreview {
  tenantId: string;
  previewId: string;
  previewURL: string;
  css: string;
  assets: Record<string, string>;
  generatedAt: Date;
  expiresAt: Date;
}

export interface CustomBuildResult {
  tenantId: string;
  version: string;
  buildType: 'web' | 'mobile' | 'all';
  builds: BuildArtifact[];
  generatedAt: Date;
}

export interface BuildArtifact {
  type: 'web' | 'mobile';
  platform?: string;
  version: string;
  downloadURL: string;
  size: number;
  checksum: string;
}

export type BrandingAssetType = 'logo' | 'logoWhite' | 'favicon' | 'touchIcon' | 'ogImage' | 'background' | 'loginBackground';
export type EmailTemplateType = 'welcome' | 'password_reset' | 'alert' | 'report' | 'invitation';