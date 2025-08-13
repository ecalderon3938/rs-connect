/**
 * User Analytics Collector for RS Connect
 * Tracks user behavior, engagement, and feature usage
 */

const EventEmitter = require('events');

class UserAnalytics extends EventEmitter {
  constructor(analyticsEngine) {
    super();
    this.analytics = analyticsEngine;
    this.funnels = new Map();
    this.userSessions = new Map();
    this.featureUsage = new Map();
    
    this.initialize();
  }

  initialize() {
    // Set up default funnels
    this.setupDefaultFunnels();
    
    // Initialize feature tracking
    this.initializeFeatureTracking();
  }

  /**
   * Track user onboarding funnel
   */
  async trackOnboarding(userId, step, properties = {}) {
    const funnel = this.funnels.get('onboarding');
    
    const event = {
      event: 'onboarding:step',
      properties: {
        step,
        stepIndex: funnel.steps.indexOf(step),
        totalSteps: funnel.steps.length,
        ...properties
      },
      userId
    };
    
    // Update funnel progress
    this.updateFunnelProgress('onboarding', userId, step);
    
    // Track the event
    await this.analytics.track(event.event, event.properties, userId);
    
    // Check for completion
    if (step === funnel.steps[funnel.steps.length - 1]) {
      await this.trackOnboardingComplete(userId, properties);
    }
    
    return event;
  }

  /**
   * Track onboarding completion
   */
  async trackOnboardingComplete(userId, properties = {}) {
    const funnel = this.funnels.get('onboarding');
    const progress = funnel.progress.get(userId);
    
    await this.analytics.track('onboarding:completed', {
      duration: Date.now() - progress.startTime,
      steps_completed: progress.steps.length,
      ...properties
    }, userId);
  }

  /**
   * Track feature usage
   */
  async trackFeatureUsage(userId, feature, action = 'used', properties = {}) {
    // Update feature usage statistics
    const featureKey = `${feature}:${action}`;
    const usage = this.featureUsage.get(featureKey) || {
      count: 0,
      users: new Set(),
      lastUsed: null
    };
    
    usage.count++;
    usage.users.add(userId);
    usage.lastUsed = Date.now();
    
    this.featureUsage.set(featureKey, usage);
    
    // Track the event
    await this.analytics.track('feature:usage', {
      feature,
      action,
      usage_count: usage.count,
      unique_users: usage.users.size,
      ...properties
    }, userId);
    
    return {
      feature,
      action,
      totalUsage: usage.count,
      uniqueUsers: usage.users.size
    };
  }

  /**
   * Track device control usage
   */
  async trackDeviceControl(userId, deviceType, action, properties = {}) {
    await this.analytics.track('device:control', {
      device_type: deviceType,
      action,
      response_time: properties.responseTime,
      success: properties.success !== false,
      ...properties
    }, userId);
    
    // Update device usage statistics
    await this.updateDeviceUsageStats(userId, deviceType, action);
  }

  /**
   * Track automation creation and usage
   */
  async trackAutomation(userId, action, automation = {}) {
    const eventMap = {
      'created': 'automation:created',
      'updated': 'automation:updated',
      'deleted': 'automation:deleted',
      'triggered': 'automation:triggered',
      'enabled': 'automation:enabled',
      'disabled': 'automation:disabled'
    };
    
    const eventName = eventMap[action] || 'automation:action';
    
    await this.analytics.track(eventName, {
      automation_id: automation.id,
      automation_type: automation.type,
      trigger_count: automation.triggers?.length,
      action_count: automation.actions?.length,
      complexity: this.calculateAutomationComplexity(automation),
      ...automation
    }, userId);
  }

  /**
   * Track user session
   */
  async startSession(userId, properties = {}) {
    const sessionId = `session_${Date.now()}_${userId}`;
    
    const session = {
      id: sessionId,
      userId,
      startTime: Date.now(),
      events: [],
      features: new Set(),
      devices: new Set(),
      ...properties
    };
    
    this.userSessions.set(sessionId, session);
    
    await this.analytics.track('session:started', {
      session_id: sessionId,
      ...properties
    }, userId);
    
    return sessionId;
  }

  /**
   * End user session
   */
  async endSession(sessionId) {
    const session = this.userSessions.get(sessionId);
    
    if (!session) {
      return null;
    }
    
    const duration = Date.now() - session.startTime;
    
    await this.analytics.track('session:ended', {
      session_id: sessionId,
      duration,
      event_count: session.events.length,
      features_used: session.features.size,
      devices_controlled: session.devices.size
    }, session.userId);
    
    // Calculate engagement score
    const engagementScore = this.calculateEngagementScore(session);
    
    await this.analytics.track('engagement:score', {
      session_id: sessionId,
      score: engagementScore,
      duration
    }, session.userId);
    
    this.userSessions.delete(sessionId);
    
    return {
      sessionId,
      duration,
      engagementScore
    };
  }

  /**
   * Track user retention
   */
  async trackRetention(userId, properties = {}) {
    const lastSeen = await this.getLastSeenTime(userId);
    const daysSinceLastSeen = lastSeen 
      ? Math.floor((Date.now() - lastSeen) / (1000 * 60 * 60 * 24))
      : null;
    
    await this.analytics.track('retention:check', {
      days_since_last_seen: daysSinceLastSeen,
      retention_category: this.categorizeRetention(daysSinceLastSeen),
      ...properties
    }, userId);
    
    return {
      daysSinceLastSeen,
      category: this.categorizeRetention(daysSinceLastSeen)
    };
  }

  /**
   * Track user engagement metrics
   */
  async trackEngagement(userId, metric, value, properties = {}) {
    const engagementMetrics = {
      'dau': 'Daily Active User',
      'wau': 'Weekly Active User',
      'mau': 'Monthly Active User',
      'stickiness': 'DAU/MAU Ratio',
      'session_length': 'Average Session Length',
      'feature_adoption': 'Feature Adoption Rate'
    };
    
    await this.analytics.track('engagement:metric', {
      metric,
      metric_name: engagementMetrics[metric] || metric,
      value,
      ...properties
    }, userId);
  }

  /**
   * Setup default funnels
   */
  setupDefaultFunnels() {
    // Onboarding funnel
    this.funnels.set('onboarding', {
      name: 'User Onboarding',
      steps: [
        'account_created',
        'hub_connected',
        'first_device_added',
        'first_automation_created',
        'voice_setup_complete',
        'onboarding_complete'
      ],
      progress: new Map()
    });
    
    // Feature adoption funnel
    this.funnels.set('feature_adoption', {
      name: 'Feature Adoption',
      steps: [
        'feature_discovered',
        'feature_tried',
        'feature_used_3_times',
        'feature_used_weekly',
        'feature_power_user'
      ],
      progress: new Map()
    });
    
    // Device setup funnel
    this.funnels.set('device_setup', {
      name: 'Device Setup',
      steps: [
        'device_discovered',
        'device_paired',
        'device_configured',
        'device_tested',
        'device_automated'
      ],
      progress: new Map()
    });
  }

  /**
   * Update funnel progress
   */
  updateFunnelProgress(funnelName, userId, step) {
    const funnel = this.funnels.get(funnelName);
    
    if (!funnel) return;
    
    let progress = funnel.progress.get(userId);
    
    if (!progress) {
      progress = {
        startTime: Date.now(),
        steps: [],
        currentStep: 0
      };
      funnel.progress.set(userId, progress);
    }
    
    if (!progress.steps.includes(step)) {
      progress.steps.push(step);
      progress.currentStep = funnel.steps.indexOf(step);
    }
  }

  /**
   * Initialize feature tracking
   */
  initializeFeatureTracking() {
    this.features = [
      'device_control',
      'automation',
      'voice_control',
      'rsa_ai',
      'energy_monitoring',
      'security',
      'scenes',
      'schedules',
      'notifications',
      'integrations'
    ];
    
    // Initialize usage counters
    this.features.forEach(feature => {
      this.featureUsage.set(feature, {
        count: 0,
        users: new Set(),
        lastUsed: null
      });
    });
  }

  /**
   * Update device usage statistics
   */
  async updateDeviceUsageStats(userId, deviceType, action) {
    const key = `device:${deviceType}:${action}`;
    const stats = this.featureUsage.get(key) || {
      count: 0,
      users: new Set(),
      lastUsed: null
    };
    
    stats.count++;
    stats.users.add(userId);
    stats.lastUsed = Date.now();
    
    this.featureUsage.set(key, stats);
  }

  /**
   * Calculate automation complexity
   */
  calculateAutomationComplexity(automation) {
    let complexity = 0;
    
    // Add complexity for triggers
    complexity += (automation.triggers?.length || 0) * 1;
    
    // Add complexity for conditions
    complexity += (automation.conditions?.length || 0) * 2;
    
    // Add complexity for actions
    complexity += (automation.actions?.length || 0) * 1;
    
    // Add complexity for advanced features
    if (automation.schedule) complexity += 2;
    if (automation.ai_enabled) complexity += 3;
    if (automation.voice_triggered) complexity += 2;
    
    return complexity;
  }

  /**
   * Calculate engagement score
   */
  calculateEngagementScore(session) {
    let score = 0;
    
    // Score based on duration (max 30 points)
    const durationMinutes = (Date.now() - session.startTime) / 60000;
    score += Math.min(30, durationMinutes * 2);
    
    // Score based on events (max 30 points)
    score += Math.min(30, session.events.length * 3);
    
    // Score based on features used (max 20 points)
    score += Math.min(20, session.features.size * 5);
    
    // Score based on devices controlled (max 20 points)
    score += Math.min(20, session.devices.size * 4);
    
    return Math.round(score);
  }

  /**
   * Categorize retention
   */
  categorizeRetention(daysSinceLastSeen) {
    if (daysSinceLastSeen === null) return 'new_user';
    if (daysSinceLastSeen === 0) return 'daily_active';
    if (daysSinceLastSeen <= 7) return 'weekly_active';
    if (daysSinceLastSeen <= 30) return 'monthly_active';
    if (daysSinceLastSeen <= 90) return 'dormant';
    return 'churned';
  }

  /**
   * Get last seen time for user
   */
  async getLastSeenTime(userId) {
    // This would typically query a database
    // For now, return mock data
    return Date.now() - (Math.random() * 30 * 24 * 60 * 60 * 1000);
  }

  /**
   * Get feature adoption metrics
   */
  getFeatureAdoptionMetrics() {
    const metrics = {};
    
    for (const [feature, usage] of this.featureUsage.entries()) {
      metrics[feature] = {
        totalUsage: usage.count,
        uniqueUsers: usage.users.size,
        lastUsed: usage.lastUsed,
        adoptionRate: usage.users.size / this.getTotalUsers()
      };
    }
    
    return metrics;
  }

  /**
   * Get total users (mock)
   */
  getTotalUsers() {
    // This would typically query a database
    return 1000;
  }

  /**
   * Get funnel conversion rates
   */
  getFunnelConversionRates(funnelName) {
    const funnel = this.funnels.get(funnelName);
    
    if (!funnel) return null;
    
    const conversions = [];
    const totalUsers = funnel.progress.size;
    
    for (let i = 0; i < funnel.steps.length; i++) {
      const step = funnel.steps[i];
      let usersAtStep = 0;
      
      for (const progress of funnel.progress.values()) {
        if (progress.currentStep >= i) {
          usersAtStep++;
        }
      }
      
      conversions.push({
        step,
        users: usersAtStep,
        rate: totalUsers > 0 ? usersAtStep / totalUsers : 0
      });
    }
    
    return conversions;
  }
}

module.exports = { UserAnalytics };