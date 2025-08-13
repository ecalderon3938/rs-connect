/**
 * Core Analytics Engine for RS Connect
 * Privacy-compliant analytics processing with local-first approach
 */

const EventEmitter = require('events');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

class AnalyticsEngine extends EventEmitter {
  constructor(config = {}) {
    super();
    this.config = {
      privacyMode: config.privacyMode || 'strict', // strict, balanced, minimal
      localProcessing: config.localProcessing !== false,
      anonymization: config.anonymization !== false,
      consentRequired: config.consentRequired !== false,
      retentionDays: config.retentionDays || 90,
      batchSize: config.batchSize || 100,
      flushInterval: config.flushInterval || 30000, // 30 seconds
      ...config
    };
    
    this.eventQueue = [];
    this.sessionData = new Map();
    this.userConsent = new Map();
    this.metrics = {
      processed: 0,
      dropped: 0,
      anonymized: 0,
      errors: 0
    };
    
    this.initialize();
  }

  initialize() {
    // Start batch processing
    this.startBatchProcessor();
    
    // Set up privacy compliance
    this.setupPrivacyCompliance();
    
    // Initialize collectors
    this.initializeCollectors();
  }

  /**
   * Track an analytics event with privacy compliance
   */
  async track(eventName, properties = {}, userId = null) {
    try {
      // Check user consent
      if (this.config.consentRequired && !this.hasConsent(userId)) {
        this.metrics.dropped++;
        return { tracked: false, reason: 'no_consent' };
      }

      // Anonymize if required
      const processedEvent = await this.processEvent({
        id: uuidv4(),
        name: eventName,
        properties: this.sanitizeProperties(properties),
        userId: this.anonymizeUserId(userId),
        sessionId: this.getSessionId(userId),
        timestamp: Date.now(),
        context: this.getContext()
      });

      // Add to queue for batch processing
      this.eventQueue.push(processedEvent);
      
      // Process immediately if batch is full
      if (this.eventQueue.length >= this.config.batchSize) {
        await this.processBatch();
      }

      this.metrics.processed++;
      this.emit('event:tracked', processedEvent);
      
      return { tracked: true, eventId: processedEvent.id };
    } catch (error) {
      this.metrics.errors++;
      this.emit('error', error);
      return { tracked: false, error: error.message };
    }
  }

  /**
   * Process event with privacy rules
   */
  async processEvent(event) {
    // Apply privacy mode transformations
    switch (this.config.privacyMode) {
      case 'strict':
        return this.strictPrivacyProcess(event);
      case 'balanced':
        return this.balancedPrivacyProcess(event);
      case 'minimal':
        return this.minimalPrivacyProcess(event);
      default:
        return event;
    }
  }

  /**
   * Strict privacy processing - maximum anonymization
   */
  strictPrivacyProcess(event) {
    return {
      ...event,
      userId: this.hashUserId(event.userId),
      properties: this.removeIdentifiers(event.properties),
      ip: null,
      userAgent: null,
      location: this.generalizeLocation(event.context?.location)
    };
  }

  /**
   * Balanced privacy processing - reasonable anonymization
   */
  balancedPrivacyProcess(event) {
    return {
      ...event,
      userId: this.pseudonymizeUserId(event.userId),
      properties: this.maskSensitiveData(event.properties),
      ip: this.maskIpAddress(event.context?.ip),
      location: this.approximateLocation(event.context?.location)
    };
  }

  /**
   * Minimal privacy processing - basic compliance
   */
  minimalPrivacyProcess(event) {
    return {
      ...event,
      properties: this.removePII(event.properties)
    };
  }

  /**
   * Anonymize user ID
   */
  anonymizeUserId(userId) {
    if (!userId || !this.config.anonymization) {
      return userId;
    }
    
    // Use consistent anonymization for the same user
    const salt = this.config.anonymizationSalt || 'rs-connect-analytics';
    return crypto
      .createHash('sha256')
      .update(userId + salt)
      .digest('hex')
      .substring(0, 16);
  }

  /**
   * Hash user ID for strict privacy
   */
  hashUserId(userId) {
    if (!userId) return null;
    return crypto
      .createHash('sha256')
      .update(userId)
      .digest('hex');
  }

  /**
   * Pseudonymize user ID for balanced privacy
   */
  pseudonymizeUserId(userId) {
    if (!userId) return null;
    const mapping = this.getUserMapping(userId);
    return mapping.pseudonym;
  }

  /**
   * Get or create user mapping for pseudonymization
   */
  getUserMapping(userId) {
    const mappingKey = `user:${userId}`;
    let mapping = this.sessionData.get(mappingKey);
    
    if (!mapping) {
      mapping = {
        pseudonym: `user_${uuidv4().substring(0, 8)}`,
        created: Date.now()
      };
      this.sessionData.set(mappingKey, mapping);
    }
    
    return mapping;
  }

  /**
   * Sanitize event properties
   */
  sanitizeProperties(properties) {
    const sanitized = { ...properties };
    
    // Remove sensitive fields
    const sensitiveFields = [
      'password', 'token', 'secret', 'key', 'credit_card',
      'ssn', 'email', 'phone', 'address', 'dob', 'full_name'
    ];
    
    for (const field of sensitiveFields) {
      delete sanitized[field];
    }
    
    return sanitized;
  }

  /**
   * Remove all identifiers for strict privacy
   */
  removeIdentifiers(properties) {
    const cleaned = { ...properties };
    
    // Keep only non-identifying properties
    const allowedFields = [
      'action', 'category', 'label', 'value', 'duration',
      'device_type', 'feature', 'success', 'error_type'
    ];
    
    return Object.keys(cleaned)
      .filter(key => allowedFields.includes(key))
      .reduce((obj, key) => {
        obj[key] = cleaned[key];
        return obj;
      }, {});
  }

  /**
   * Mask sensitive data for balanced privacy
   */
  maskSensitiveData(properties) {
    const masked = { ...properties };
    
    // Mask emails
    if (masked.email) {
      masked.email = this.maskEmail(masked.email);
    }
    
    // Mask phone numbers
    if (masked.phone) {
      masked.phone = this.maskPhone(masked.phone);
    }
    
    return masked;
  }

  /**
   * Remove PII for minimal privacy
   */
  removePII(properties) {
    const cleaned = { ...properties };
    
    // Remove obvious PII
    delete cleaned.email;
    delete cleaned.phone;
    delete cleaned.name;
    delete cleaned.address;
    
    return cleaned;
  }

  /**
   * Mask email address
   */
  maskEmail(email) {
    if (!email) return null;
    const [user, domain] = email.split('@');
    return `${user.substring(0, 2)}***@${domain}`;
  }

  /**
   * Mask phone number
   */
  maskPhone(phone) {
    if (!phone) return null;
    return phone.replace(/\d(?=\d{4})/g, '*');
  }

  /**
   * Mask IP address
   */
  maskIpAddress(ip) {
    if (!ip) return null;
    const parts = ip.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.*.* `;
    }
    return null;
  }

  /**
   * Generalize location for strict privacy
   */
  generalizeLocation(location) {
    if (!location) return null;
    return {
      country: location.country,
      region: null,
      city: null
    };
  }

  /**
   * Approximate location for balanced privacy
   */
  approximateLocation(location) {
    if (!location) return null;
    return {
      country: location.country,
      region: location.region,
      city: null,
      postalCode: location.postalCode?.substring(0, 3) + '**'
    };
  }

  /**
   * Get session ID for user
   */
  getSessionId(userId) {
    const sessionKey = `session:${userId || 'anonymous'}`;
    let session = this.sessionData.get(sessionKey);
    
    if (!session || Date.now() - session.created > 30 * 60 * 1000) {
      session = {
        id: uuidv4(),
        created: Date.now()
      };
      this.sessionData.set(sessionKey, session);
    }
    
    return session.id;
  }

  /**
   * Get context information
   */
  getContext() {
    return {
      timestamp: Date.now(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: Intl.DateTimeFormat().resolvedOptions().locale,
      platform: process.platform,
      nodeVersion: process.version
    };
  }

  /**
   * Check if user has given consent
   */
  hasConsent(userId) {
    if (!this.config.consentRequired) {
      return true;
    }
    
    const consent = this.userConsent.get(userId || 'anonymous');
    return consent?.granted === true;
  }

  /**
   * Set user consent
   */
  setConsent(userId, granted, preferences = {}) {
    this.userConsent.set(userId || 'anonymous', {
      granted,
      preferences,
      timestamp: Date.now()
    });
    
    this.emit('consent:updated', { userId, granted, preferences });
  }

  /**
   * Start batch processor
   */
  startBatchProcessor() {
    this.batchInterval = setInterval(async () => {
      if (this.eventQueue.length > 0) {
        await this.processBatch();
      }
    }, this.config.flushInterval);
  }

  /**
   * Process batch of events
   */
  async processBatch() {
    const batch = this.eventQueue.splice(0, this.config.batchSize);
    
    if (batch.length === 0) {
      return;
    }
    
    try {
      // Process locally if configured
      if (this.config.localProcessing) {
        await this.processLocally(batch);
      }
      
      // Emit batch for external processing
      this.emit('batch:ready', batch);
      
    } catch (error) {
      this.emit('error', { type: 'batch_processing', error });
      // Re-queue events on error
      this.eventQueue.unshift(...batch);
    }
  }

  /**
   * Process events locally
   */
  async processLocally(events) {
    // Local processing logic
    for (const event of events) {
      await this.updateMetrics(event);
      await this.updateAggregates(event);
    }
  }

  /**
   * Update metrics based on event
   */
  async updateMetrics(event) {
    // Update internal metrics
    this.emit('metrics:update', {
      event: event.name,
      timestamp: event.timestamp,
      properties: event.properties
    });
  }

  /**
   * Update aggregate statistics
   */
  async updateAggregates(event) {
    // Update aggregated data
    this.emit('aggregates:update', {
      event: event.name,
      hour: new Date(event.timestamp).getHours(),
      day: new Date(event.timestamp).getDay()
    });
  }

  /**
   * Setup privacy compliance features
   */
  setupPrivacyCompliance() {
    // Auto-delete old data
    this.dataRetentionInterval = setInterval(() => {
      this.enforceDataRetention();
    }, 24 * 60 * 60 * 1000); // Daily
  }

  /**
   * Enforce data retention policy
   */
  enforceDataRetention() {
    const cutoffTime = Date.now() - (this.config.retentionDays * 24 * 60 * 60 * 1000);
    
    // Clean up old session data
    for (const [key, value] of this.sessionData.entries()) {
      if (value.created < cutoffTime) {
        this.sessionData.delete(key);
      }
    }
    
    this.emit('retention:enforced', { cutoffTime });
  }

  /**
   * Initialize data collectors
   */
  initializeCollectors() {
    // Set up various data collectors
    this.collectors = new Map();
  }

  /**
   * Register a custom collector
   */
  registerCollector(name, collector) {
    this.collectors.set(name, collector);
    collector.on('data', (data) => {
      this.track(data.event, data.properties, data.userId);
    });
  }

  /**
   * Get analytics metrics
   */
  getMetrics() {
    return {
      ...this.metrics,
      queueSize: this.eventQueue.length,
      sessionCount: this.sessionData.size,
      consentCount: this.userConsent.size
    };
  }

  /**
   * Export user data (GDPR compliance)
   */
  async exportUserData(userId) {
    const anonymizedId = this.anonymizeUserId(userId);
    const events = []; // Would fetch from storage
    
    return {
      userId: anonymizedId,
      events,
      consent: this.userConsent.get(userId),
      exported: Date.now()
    };
  }

  /**
   * Delete user data (GDPR compliance)
   */
  async deleteUserData(userId) {
    const anonymizedId = this.anonymizeUserId(userId);
    
    // Delete from session data
    for (const [key] of this.sessionData.entries()) {
      if (key.includes(userId)) {
        this.sessionData.delete(key);
      }
    }
    
    // Delete consent
    this.userConsent.delete(userId);
    
    this.emit('user:deleted', { userId: anonymizedId });
    
    return { deleted: true, userId: anonymizedId };
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    clearInterval(this.batchInterval);
    clearInterval(this.dataRetentionInterval);
    this.removeAllListeners();
  }
}

module.exports = { AnalyticsEngine };