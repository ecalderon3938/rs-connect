/**
 * Privacy Consent Manager for RS Connect Analytics
 * GDPR and CCPA compliant consent management
 */

const EventEmitter = require('events');
const crypto = require('crypto');

class ConsentManager extends EventEmitter {
  constructor(config = {}) {
    super();
    
    this.config = {
      requireExplicitConsent: config.requireExplicitConsent !== false,
      granularConsent: config.granularConsent !== false,
      defaultConsent: config.defaultConsent || false,
      consentExpiry: config.consentExpiry || 365, // days
      minAge: config.minAge || 16,
      ...config
    };
    
    this.consents = new Map();
    this.consentHistory = new Map();
    this.preferences = new Map();
    
    this.initialize();
  }

  initialize() {
    // Set up consent categories
    this.setupConsentCategories();
    
    // Set up legal basis
    this.setupLegalBasis();
  }

  /**
   * Setup consent categories
   */
  setupConsentCategories() {
    this.consentCategories = {
      necessary: {
        name: 'Necessary',
        description: 'Essential for the service to function',
        required: true,
        defaultEnabled: true
      },
      functional: {
        name: 'Functional',
        description: 'Enable enhanced functionality and personalization',
        required: false,
        defaultEnabled: false
      },
      analytics: {
        name: 'Analytics',
        description: 'Help us understand how you use the service',
        required: false,
        defaultEnabled: false
      },
      performance: {
        name: 'Performance',
        description: 'Monitor and improve service performance',
        required: false,
        defaultEnabled: false
      },
      marketing: {
        name: 'Marketing',
        description: 'Personalized recommendations and offers',
        required: false,
        defaultEnabled: false
      }
    };
  }

  /**
   * Setup legal basis for processing
   */
  setupLegalBasis() {
    this.legalBasis = {
      consent: 'User has given explicit consent',
      contract: 'Processing is necessary for contract performance',
      legal_obligation: 'Processing is necessary for legal compliance',
      vital_interests: 'Processing is necessary to protect vital interests',
      public_task: 'Processing is necessary for public interest',
      legitimate_interests: 'Processing is necessary for legitimate interests'
    };
  }

  /**
   * Request user consent
   */
  async requestConsent(userId, options = {}) {
    const consentRequest = {
      id: this.generateConsentId(),
      userId,
      timestamp: Date.now(),
      categories: options.categories || Object.keys(this.consentCategories),
      purpose: options.purpose || 'general',
      language: options.language || 'en',
      ip: this.anonymizeIP(options.ip),
      userAgent: options.userAgent,
      method: options.method || 'explicit'
    };
    
    this.emit('consent:requested', consentRequest);
    
    return consentRequest;
  }

  /**
   * Record user consent
   */
  async recordConsent(userId, consentData) {
    // Validate consent data
    const validation = this.validateConsent(consentData);
    if (!validation.valid) {
      throw new Error(`Invalid consent: ${validation.errors.join(', ')}`);
    }
    
    const consent = {
      id: this.generateConsentId(),
      userId,
      timestamp: Date.now(),
      expiresAt: Date.now() + (this.config.consentExpiry * 24 * 60 * 60 * 1000),
      
      // Consent details
      categories: consentData.categories || {},
      purposes: consentData.purposes || [],
      legalBasis: consentData.legalBasis || 'consent',
      
      // Metadata
      version: consentData.version || '1.0',
      language: consentData.language || 'en',
      ip: this.anonymizeIP(consentData.ip),
      userAgent: consentData.userAgent,
      method: consentData.method || 'explicit',
      
      // Verification
      verified: consentData.verified || false,
      verificationMethod: consentData.verificationMethod,
      
      // Parental consent (if applicable)
      parentalConsent: consentData.parentalConsent,
      guardianId: consentData.guardianId
    };
    
    // Store consent
    this.consents.set(userId, consent);
    
    // Add to history
    this.addToHistory(userId, consent);
    
    // Emit event
    this.emit('consent:recorded', {
      userId,
      consentId: consent.id,
      categories: consent.categories
    });
    
    return consent;
  }

  /**
   * Update consent
   */
  async updateConsent(userId, updates) {
    const currentConsent = this.consents.get(userId);
    
    if (!currentConsent) {
      throw new Error('No existing consent found for user');
    }
    
    const updatedConsent = {
      ...currentConsent,
      ...updates,
      id: this.generateConsentId(),
      timestamp: Date.now(),
      previousConsentId: currentConsent.id
    };
    
    // Store updated consent
    this.consents.set(userId, updatedConsent);
    
    // Add to history
    this.addToHistory(userId, updatedConsent);
    
    // Emit event
    this.emit('consent:updated', {
      userId,
      consentId: updatedConsent.id,
      changes: this.getConsentChanges(currentConsent, updatedConsent)
    });
    
    return updatedConsent;
  }

  /**
   * Withdraw consent
   */
  async withdrawConsent(userId, categories = null) {
    const currentConsent = this.consents.get(userId);
    
    if (!currentConsent) {
      return { withdrawn: false, reason: 'no_consent_found' };
    }
    
    if (!categories) {
      // Withdraw all consent
      this.consents.delete(userId);
      
      // Record withdrawal
      this.addToHistory(userId, {
        type: 'withdrawal',
        timestamp: Date.now(),
        categories: 'all',
        previousConsentId: currentConsent.id
      });
      
      this.emit('consent:withdrawn', {
        userId,
        categories: 'all'
      });
      
      return { withdrawn: true, categories: 'all' };
    }
    
    // Withdraw specific categories
    const updatedCategories = { ...currentConsent.categories };
    
    for (const category of categories) {
      if (this.consentCategories[category]?.required) {
        continue; // Cannot withdraw required categories
      }
      updatedCategories[category] = false;
    }
    
    await this.updateConsent(userId, { categories: updatedCategories });
    
    return { withdrawn: true, categories };
  }

  /**
   * Check if user has consent
   */
  hasConsent(userId, category = null) {
    const consent = this.consents.get(userId);
    
    if (!consent) {
      return this.config.defaultConsent;
    }
    
    // Check if consent has expired
    if (consent.expiresAt < Date.now()) {
      this.consents.delete(userId);
      return this.config.defaultConsent;
    }
    
    if (!category) {
      return true; // Has some form of consent
    }
    
    return consent.categories[category] === true;
  }

  /**
   * Get user consent details
   */
  getConsent(userId) {
    const consent = this.consents.get(userId);
    
    if (!consent) {
      return null;
    }
    
    // Check expiry
    if (consent.expiresAt < Date.now()) {
      this.consents.delete(userId);
      return null;
    }
    
    return {
      ...consent,
      isExpired: false,
      daysUntilExpiry: Math.floor((consent.expiresAt - Date.now()) / (24 * 60 * 60 * 1000))
    };
  }

  /**
   * Get consent history
   */
  getConsentHistory(userId) {
    return this.consentHistory.get(userId) || [];
  }

  /**
   * Set user preferences
   */
  async setPreferences(userId, preferences) {
    const validatedPreferences = this.validatePreferences(preferences);
    
    this.preferences.set(userId, {
      ...validatedPreferences,
      timestamp: Date.now()
    });
    
    this.emit('preferences:updated', {
      userId,
      preferences: validatedPreferences
    });
    
    return validatedPreferences;
  }

  /**
   * Get user preferences
   */
  getPreferences(userId) {
    return this.preferences.get(userId) || this.getDefaultPreferences();
  }

  /**
   * Get default preferences
   */
  getDefaultPreferences() {
    return {
      dataCollection: {
        usage: false,
        performance: false,
        diagnostics: false
      },
      communication: {
        email: false,
        push: false,
        sms: false
      },
      personalization: {
        recommendations: false,
        customization: false,
        learning: false
      },
      sharing: {
        anonymous: true,
        aggregated: true,
        thirdParty: false
      }
    };
  }

  /**
   * Export user data (GDPR right to portability)
   */
  async exportUserData(userId) {
    const consent = this.getConsent(userId);
    const history = this.getConsentHistory(userId);
    const preferences = this.getPreferences(userId);
    
    const exportData = {
      exportId: this.generateExportId(),
      timestamp: Date.now(),
      userId: this.anonymizeUserId(userId),
      
      consent: consent ? {
        id: consent.id,
        categories: consent.categories,
        purposes: consent.purposes,
        granted: consent.timestamp,
        expires: consent.expiresAt
      } : null,
      
      consentHistory: history.map(h => ({
        id: h.id,
        type: h.type,
        timestamp: h.timestamp,
        categories: h.categories
      })),
      
      preferences,
      
      metadata: {
        exportFormat: 'json',
        version: '1.0',
        gdprCompliant: true
      }
    };
    
    this.emit('data:exported', {
      userId,
      exportId: exportData.exportId
    });
    
    return exportData;
  }

  /**
   * Delete user data (GDPR right to erasure)
   */
  async deleteUserData(userId) {
    // Delete consent
    const hadConsent = this.consents.has(userId);
    this.consents.delete(userId);
    
    // Delete history
    const hadHistory = this.consentHistory.has(userId);
    this.consentHistory.delete(userId);
    
    // Delete preferences
    const hadPreferences = this.preferences.has(userId);
    this.preferences.delete(userId);
    
    const deletionRecord = {
      deletionId: this.generateDeletionId(),
      timestamp: Date.now(),
      userId: this.anonymizeUserId(userId),
      deleted: {
        consent: hadConsent,
        history: hadHistory,
        preferences: hadPreferences
      }
    };
    
    this.emit('data:deleted', deletionRecord);
    
    return deletionRecord;
  }

  /**
   * Validate consent data
   */
  validateConsent(consentData) {
    const errors = [];
    
    // Check required fields
    if (!consentData.categories && !consentData.purposes) {
      errors.push('Either categories or purposes must be specified');
    }
    
    // Validate categories
    if (consentData.categories) {
      for (const [category, value] of Object.entries(consentData.categories)) {
        if (!this.consentCategories[category]) {
          errors.push(`Invalid category: ${category}`);
        }
        if (typeof value !== 'boolean') {
          errors.push(`Category ${category} must be boolean`);
        }
      }
    }
    
    // Check age requirement
    if (consentData.age && consentData.age < this.config.minAge) {
      errors.push(`User must be at least ${this.config.minAge} years old`);
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate preferences
   */
  validatePreferences(preferences) {
    const validated = {};
    const defaults = this.getDefaultPreferences();
    
    for (const [category, settings] of Object.entries(defaults)) {
      validated[category] = {};
      
      for (const [key, defaultValue] of Object.entries(settings)) {
        validated[category][key] = 
          preferences[category]?.[key] !== undefined 
            ? preferences[category][key] 
            : defaultValue;
      }
    }
    
    return validated;
  }

  /**
   * Get consent changes
   */
  getConsentChanges(oldConsent, newConsent) {
    const changes = [];
    
    // Check category changes
    if (oldConsent.categories && newConsent.categories) {
      for (const [category, newValue] of Object.entries(newConsent.categories)) {
        const oldValue = oldConsent.categories[category];
        if (oldValue !== newValue) {
          changes.push({
            category,
            from: oldValue,
            to: newValue
          });
        }
      }
    }
    
    return changes;
  }

  /**
   * Add to consent history
   */
  addToHistory(userId, consent) {
    const history = this.consentHistory.get(userId) || [];
    
    history.push({
      ...consent,
      historyIndex: history.length
    });
    
    // Keep only last 100 entries
    if (history.length > 100) {
      history.shift();
    }
    
    this.consentHistory.set(userId, history);
  }

  /**
   * Generate consent ID
   */
  generateConsentId() {
    return `consent_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  }

  /**
   * Generate export ID
   */
  generateExportId() {
    return `export_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  }

  /**
   * Generate deletion ID
   */
  generateDeletionId() {
    return `deletion_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  }

  /**
   * Anonymize IP address
   */
  anonymizeIP(ip) {
    if (!ip) return null;
    
    const parts = ip.split('.');
    if (parts.length === 4) {
      // IPv4: Remove last octet
      return `${parts[0]}.${parts[1]}.${parts[2]}.0`;
    }
    
    // IPv6: Remove last 80 bits
    const v6Parts = ip.split(':');
    if (v6Parts.length > 3) {
      return `${v6Parts.slice(0, 3).join(':')}::`;
    }
    
    return null;
  }

  /**
   * Anonymize user ID
   */
  anonymizeUserId(userId) {
    return crypto
      .createHash('sha256')
      .update(userId + 'consent-salt')
      .digest('hex')
      .substring(0, 16);
  }

  /**
   * Check compliance status
   */
  getComplianceStatus() {
    return {
      gdpr: {
        compliant: true,
        features: {
          explicitConsent: this.config.requireExplicitConsent,
          granularControl: this.config.granularConsent,
          dataPortability: true,
          rightToErasure: true,
          consentWithdrawal: true,
          privacyByDesign: true
        }
      },
      ccpa: {
        compliant: true,
        features: {
          optOut: true,
          doNotSell: true,
          accessRights: true,
          deletionRights: true
        }
      },
      coppa: {
        compliant: this.config.minAge >= 13,
        minAge: this.config.minAge
      }
    };
  }
}

module.exports = { ConsentManager };