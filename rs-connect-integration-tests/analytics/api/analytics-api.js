/**
 * Analytics API for RS Connect
 * RESTful API endpoints for analytics data access
 */

const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');

class AnalyticsAPI {
  constructor(analyticsEngine, userAnalytics, aiAnalytics, biDashboard, consentManager) {
    this.analytics = analyticsEngine;
    this.userAnalytics = userAnalytics;
    this.aiAnalytics = aiAnalytics;
    this.biDashboard = biDashboard;
    this.consentManager = consentManager;
    
    this.setupRoutes();
  }

  /**
   * Setup API routes
   */
  setupRoutes() {
    // Health check
    router.get('/health', this.healthCheck.bind(this));
    
    // Event tracking
    router.post('/track', 
      this.validateTrackEvent(),
      this.trackEvent.bind(this)
    );
    
    // User analytics
    router.post('/users/:userId/events',
      this.validateUserEvent(),
      this.trackUserEvent.bind(this)
    );
    
    router.get('/users/:userId/analytics',
      this.getUserAnalytics.bind(this)
    );
    
    router.get('/users/:userId/sessions',
      this.getUserSessions.bind(this)
    );
    
    // Feature analytics
    router.get('/features',
      this.getFeatureAnalytics.bind(this)
    );
    
    router.get('/features/:feature/usage',
      this.getFeatureUsage.bind(this)
    );
    
    // AI analytics
    router.post('/ai/conversations',
      this.startAIConversation.bind(this)
    );
    
    router.post('/ai/conversations/:conversationId/turns',
      this.trackAITurn.bind(this)
    );
    
    router.post('/ai/conversations/:conversationId/end',
      this.endAIConversation.bind(this)
    );
    
    router.post('/ai/satisfaction',
      this.trackAISatisfaction.bind(this)
    );
    
    router.get('/ai/metrics',
      this.getAIMetrics.bind(this)
    );
    
    // Business intelligence
    router.get('/bi/dashboard',
      this.getBIDashboard.bind(this)
    );
    
    router.get('/bi/kpis',
      this.getKPIs.bind(this)
    );
    
    router.get('/bi/metrics/:metric',
      this.getBIMetric.bind(this)
    );
    
    router.get('/bi/trends',
      this.getTrends.bind(this)
    );
    
    router.get('/bi/insights',
      this.getInsights.bind(this)
    );
    
    // Funnel analytics
    router.get('/funnels',
      this.getFunnels.bind(this)
    );
    
    router.get('/funnels/:funnel/conversion',
      this.getFunnelConversion.bind(this)
    );
    
    // Consent management
    router.post('/consent/:userId',
      this.validateConsent(),
      this.recordConsent.bind(this)
    );
    
    router.get('/consent/:userId',
      this.getConsent.bind(this)
    );
    
    router.put('/consent/:userId',
      this.updateConsent.bind(this)
    );
    
    router.delete('/consent/:userId',
      this.withdrawConsent.bind(this)
    );
    
    router.post('/preferences/:userId',
      this.setPreferences.bind(this)
    );
    
    router.get('/preferences/:userId',
      this.getPreferences.bind(this)
    );
    
    // Data export/deletion (GDPR)
    router.get('/users/:userId/export',
      this.exportUserData.bind(this)
    );
    
    router.delete('/users/:userId/data',
      this.deleteUserData.bind(this)
    );
    
    // Reports
    router.get('/reports/executive',
      this.getExecutiveReport.bind(this)
    );
    
    router.get('/reports/performance',
      this.getPerformanceReport.bind(this)
    );
    
    router.get('/reports/engagement',
      this.getEngagementReport.bind(this)
    );
    
    // Real-time metrics
    router.get('/realtime/active-users',
      this.getActiveUsers.bind(this)
    );
    
    router.get('/realtime/events-stream',
      this.getEventsStream.bind(this)
    );
  }

  /**
   * Health check endpoint
   */
  async healthCheck(req, res) {
    res.json({
      status: 'healthy',
      timestamp: Date.now(),
      metrics: this.analytics.getMetrics(),
      compliance: this.consentManager.getComplianceStatus()
    });
  }

  /**
   * Track event
   */
  async trackEvent(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { event, properties, userId } = req.body;
      
      // Check consent
      if (!this.consentManager.hasConsent(userId, 'analytics')) {
        return res.status(403).json({
          error: 'User has not consented to analytics tracking'
        });
      }
      
      const result = await this.analytics.track(event, properties, userId);
      
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Track user event
   */
  async trackUserEvent(req, res) {
    try {
      const { userId } = req.params;
      const { event, properties } = req.body;
      
      // Check consent
      if (!this.consentManager.hasConsent(userId, 'analytics')) {
        return res.status(403).json({
          error: 'User has not consented to analytics tracking'
        });
      }
      
      let result;
      
      // Route to appropriate tracker
      switch (event) {
        case 'onboarding:step':
          result = await this.userAnalytics.trackOnboarding(userId, properties.step, properties);
          break;
        
        case 'feature:usage':
          result = await this.userAnalytics.trackFeatureUsage(userId, properties.feature, properties.action, properties);
          break;
        
        case 'device:control':
          result = await this.userAnalytics.trackDeviceControl(userId, properties.device_type, properties.action, properties);
          break;
        
        case 'automation:action':
          result = await this.userAnalytics.trackAutomation(userId, properties.action, properties.automation);
          break;
        
        default:
          result = await this.analytics.track(event, properties, userId);
      }
      
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get user analytics
   */
  async getUserAnalytics(req, res) {
    try {
      const { userId } = req.params;
      const { period = '30d' } = req.query;
      
      // Check consent
      if (!this.consentManager.hasConsent(userId, 'analytics')) {
        return res.status(403).json({
          error: 'User has not consented to analytics access'
        });
      }
      
      const analytics = {
        userId,
        period,
        engagement: await this.userAnalytics.trackEngagement(userId, 'summary', null),
        retention: await this.userAnalytics.trackRetention(userId),
        features: this.userAnalytics.getFeatureAdoptionMetrics(),
        sessions: this.userAnalytics.userSessions.get(userId) || []
      };
      
      res.json(analytics);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get user sessions
   */
  async getUserSessions(req, res) {
    try {
      const { userId } = req.params;
      const { limit = 10, offset = 0 } = req.query;
      
      // Mock session data
      const sessions = Array.from(this.userAnalytics.userSessions.values())
        .filter(s => s.userId === userId)
        .slice(offset, offset + limit);
      
      res.json({
        sessions,
        total: sessions.length,
        limit,
        offset
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get feature analytics
   */
  async getFeatureAnalytics(req, res) {
    try {
      const metrics = this.userAnalytics.getFeatureAdoptionMetrics();
      
      res.json({
        features: metrics,
        timestamp: Date.now()
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get feature usage
   */
  async getFeatureUsage(req, res) {
    try {
      const { feature } = req.params;
      const { period = '7d' } = req.query;
      
      const usage = this.userAnalytics.featureUsage.get(feature) || {
        count: 0,
        users: new Set(),
        lastUsed: null
      };
      
      res.json({
        feature,
        period,
        usage: {
          totalUsage: usage.count,
          uniqueUsers: usage.users.size,
          lastUsed: usage.lastUsed
        }
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Start AI conversation
   */
  async startAIConversation(req, res) {
    try {
      const { userId, mode, trigger } = req.body;
      const conversationId = await this.aiAnalytics.startConversation(userId, `conv_${Date.now()}`, {
        mode,
        trigger
      });
      
      res.json({ conversationId });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Track AI turn
   */
  async trackAITurn(req, res) {
    try {
      const { conversationId } = req.params;
      const turn = req.body;
      
      await this.aiAnalytics.trackTurn(conversationId, turn);
      
      res.json({ tracked: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * End AI conversation
   */
  async endAIConversation(req, res) {
    try {
      const { conversationId } = req.params;
      const { resolved } = req.body;
      
      const metrics = await this.aiAnalytics.endConversation(conversationId, { resolved });
      
      res.json(metrics);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Track AI satisfaction
   */
  async trackAISatisfaction(req, res) {
    try {
      const { conversationId, rating, feedback } = req.body;
      
      await this.aiAnalytics.trackSatisfaction(conversationId, rating, feedback);
      
      res.json({ tracked: true });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get AI metrics
   */
  async getAIMetrics(req, res) {
    try {
      const metrics = this.aiAnalytics.getPerformanceMetrics();
      const intents = this.aiAnalytics.getIntentStatistics();
      
      res.json({
        performance: metrics,
        intents,
        timestamp: Date.now()
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get BI dashboard
   */
  async getBIDashboard(req, res) {
    try {
      const dashboard = await this.biDashboard.generateExecutiveDashboard();
      
      res.json(dashboard);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get KPIs
   */
  async getKPIs(req, res) {
    try {
      const kpis = await this.biDashboard.calculateKPIAchievement();
      
      res.json(kpis);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get BI metric
   */
  async getBIMetric(req, res) {
    try {
      const { metric } = req.params;
      
      let value;
      switch (metric) {
        case 'cac':
          value = await this.biDashboard.calculateCAC();
          break;
        case 'ltv':
          value = await this.biDashboard.calculateLTV();
          break;
        case 'mrr':
          value = await this.biDashboard.calculateMRR();
          break;
        case 'churn':
          value = await this.biDashboard.calculateChurnRate();
          break;
        case 'retention':
          value = await this.biDashboard.calculateRetentionRate();
          break;
        default:
          return res.status(404).json({ error: 'Metric not found' });
      }
      
      res.json({
        metric,
        value,
        timestamp: Date.now()
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get trends
   */
  async getTrends(req, res) {
    try {
      const trends = await this.biDashboard.calculateTrends();
      
      res.json(trends);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get insights
   */
  async getInsights(req, res) {
    try {
      const insights = await this.biDashboard.generateInsights();
      
      res.json({
        insights,
        timestamp: Date.now()
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get funnels
   */
  async getFunnels(req, res) {
    try {
      const funnels = Array.from(this.userAnalytics.funnels.keys());
      
      res.json({
        funnels,
        count: funnels.length
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get funnel conversion
   */
  async getFunnelConversion(req, res) {
    try {
      const { funnel } = req.params;
      
      const conversions = this.userAnalytics.getFunnelConversionRates(funnel);
      
      if (!conversions) {
        return res.status(404).json({ error: 'Funnel not found' });
      }
      
      res.json({
        funnel,
        conversions,
        timestamp: Date.now()
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Record consent
   */
  async recordConsent(req, res) {
    try {
      const { userId } = req.params;
      const consentData = req.body;
      
      const consent = await this.consentManager.recordConsent(userId, consentData);
      
      res.json(consent);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get consent
   */
  async getConsent(req, res) {
    try {
      const { userId } = req.params;
      
      const consent = this.consentManager.getConsent(userId);
      
      if (!consent) {
        return res.status(404).json({ error: 'No consent found' });
      }
      
      res.json(consent);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Update consent
   */
  async updateConsent(req, res) {
    try {
      const { userId } = req.params;
      const updates = req.body;
      
      const consent = await this.consentManager.updateConsent(userId, updates);
      
      res.json(consent);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Withdraw consent
   */
  async withdrawConsent(req, res) {
    try {
      const { userId } = req.params;
      const { categories } = req.body;
      
      const result = await this.consentManager.withdrawConsent(userId, categories);
      
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Set preferences
   */
  async setPreferences(req, res) {
    try {
      const { userId } = req.params;
      const preferences = req.body;
      
      const result = await this.consentManager.setPreferences(userId, preferences);
      
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get preferences
   */
  async getPreferences(req, res) {
    try {
      const { userId } = req.params;
      
      const preferences = this.consentManager.getPreferences(userId);
      
      res.json(preferences);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Export user data
   */
  async exportUserData(req, res) {
    try {
      const { userId } = req.params;
      
      const analyticsData = await this.analytics.exportUserData(userId);
      const consentData = await this.consentManager.exportUserData(userId);
      
      res.json({
        analytics: analyticsData,
        consent: consentData,
        exportedAt: Date.now()
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Delete user data
   */
  async deleteUserData(req, res) {
    try {
      const { userId } = req.params;
      
      const analyticsResult = await this.analytics.deleteUserData(userId);
      const consentResult = await this.consentManager.deleteUserData(userId);
      
      res.json({
        analytics: analyticsResult,
        consent: consentResult,
        deletedAt: Date.now()
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get executive report
   */
  async getExecutiveReport(req, res) {
    try {
      const report = await this.biDashboard.generateExecutiveDashboard();
      
      res.json(report);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get performance report
   */
  async getPerformanceReport(req, res) {
    try {
      const metrics = this.analytics.getMetrics();
      const aiMetrics = this.aiAnalytics.getPerformanceMetrics();
      
      res.json({
        analytics: metrics,
        ai: aiMetrics,
        timestamp: Date.now()
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get engagement report
   */
  async getEngagementReport(req, res) {
    try {
      const features = this.userAnalytics.getFeatureAdoptionMetrics();
      const stickiness = await this.biDashboard.calculateStickiness();
      
      res.json({
        features,
        stickiness,
        timestamp: Date.now()
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get active users
   */
  async getActiveUsers(req, res) {
    try {
      const { period = 'realtime' } = req.query;
      
      // Mock active users
      const activeUsers = {
        realtime: Math.floor(Math.random() * 100),
        last5min: Math.floor(Math.random() * 200),
        last15min: Math.floor(Math.random() * 500)
      };
      
      res.json({
        period,
        count: activeUsers[period] || activeUsers.realtime,
        timestamp: Date.now()
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get events stream (SSE)
   */
  async getEventsStream(req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    });
    
    // Send events as they occur
    const eventHandler = (event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };
    
    this.analytics.on('event:tracked', eventHandler);
    
    // Clean up on disconnect
    req.on('close', () => {
      this.analytics.removeListener('event:tracked', eventHandler);
    });
  }

  /**
   * Validation middleware for track event
   */
  validateTrackEvent() {
    return [
      body('event').isString().notEmpty(),
      body('properties').optional().isObject(),
      body('userId').optional().isString()
    ];
  }

  /**
   * Validation middleware for user event
   */
  validateUserEvent() {
    return [
      body('event').isString().notEmpty(),
      body('properties').optional().isObject()
    ];
  }

  /**
   * Validation middleware for consent
   */
  validateConsent() {
    return [
      body('categories').optional().isObject(),
      body('purposes').optional().isArray(),
      body('legalBasis').optional().isString()
    ];
  }

  /**
   * Get router
   */
  getRouter() {
    return router;
  }
}

module.exports = { AnalyticsAPI };