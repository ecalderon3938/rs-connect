/**
 * Business Intelligence Dashboard for RS Connect
 * Provides comprehensive business metrics and insights
 */

const EventEmitter = require('events');

class BusinessIntelligenceDashboard extends EventEmitter {
  constructor(analyticsEngine) {
    super();
    this.analytics = analyticsEngine;
    
    this.metrics = {
      acquisition: new Map(),
      revenue: new Map(),
      retention: new Map(),
      engagement: new Map(),
      performance: new Map()
    };
    
    this.kpis = {};
    this.initialize();
  }

  initialize() {
    // Set up KPI definitions
    this.setupKPIs();
    
    // Initialize metric collectors
    this.initializeMetricCollectors();
    
    // Start periodic calculations
    this.startMetricCalculations();
  }

  /**
   * Setup Key Performance Indicators
   */
  setupKPIs() {
    this.kpis = {
      // User Acquisition KPIs
      acquisition: {
        cac: { name: 'Customer Acquisition Cost', target: 50, unit: '$' },
        conversion_rate: { name: 'Conversion Rate', target: 0.15, unit: '%' },
        signup_rate: { name: 'Signup Rate', target: 0.25, unit: '%' },
        activation_rate: { name: 'Activation Rate', target: 0.70, unit: '%' }
      },
      
      // Revenue KPIs
      revenue: {
        mrr: { name: 'Monthly Recurring Revenue', target: 100000, unit: '$' },
        arr: { name: 'Annual Recurring Revenue', target: 1200000, unit: '$' },
        arpu: { name: 'Average Revenue Per User', target: 50, unit: '$' },
        ltv: { name: 'Customer Lifetime Value', target: 600, unit: '$' }
      },
      
      // Retention KPIs
      retention: {
        churn_rate: { name: 'Monthly Churn Rate', target: 0.05, unit: '%' },
        retention_rate: { name: 'Monthly Retention Rate', target: 0.95, unit: '%' },
        dau_mau: { name: 'DAU/MAU Ratio', target: 0.40, unit: 'ratio' },
        nps: { name: 'Net Promoter Score', target: 50, unit: 'score' }
      },
      
      // Engagement KPIs
      engagement: {
        feature_adoption: { name: 'Feature Adoption Rate', target: 0.60, unit: '%' },
        session_duration: { name: 'Avg Session Duration', target: 15, unit: 'min' },
        actions_per_session: { name: 'Actions Per Session', target: 10, unit: 'count' },
        weekly_active_features: { name: 'Weekly Active Features', target: 5, unit: 'count' }
      },
      
      // Performance KPIs
      performance: {
        response_time: { name: 'Avg Response Time', target: 100, unit: 'ms' },
        uptime: { name: 'System Uptime', target: 0.999, unit: '%' },
        error_rate: { name: 'Error Rate', target: 0.01, unit: '%' },
        ai_accuracy: { name: 'AI Intent Accuracy', target: 0.90, unit: '%' }
      }
    };
  }

  /**
   * Calculate Customer Acquisition Cost
   */
  async calculateCAC(period = 'month') {
    const marketingCosts = await this.getMarketingCosts(period);
    const salesCosts = await this.getSalesCosts(period);
    const newCustomers = await this.getNewCustomers(period);
    
    const totalCosts = marketingCosts + salesCosts;
    const cac = newCustomers > 0 ? totalCosts / newCustomers : 0;
    
    this.metrics.acquisition.set('cac', {
      value: cac,
      period,
      costs: totalCosts,
      customers: newCustomers,
      timestamp: Date.now()
    });
    
    await this.analytics.track('bi:metric:calculated', {
      metric: 'cac',
      value: cac,
      period,
      target: this.kpis.acquisition.cac.target,
      achievement: cac <= this.kpis.acquisition.cac.target
    });
    
    return cac;
  }

  /**
   * Calculate Customer Lifetime Value
   */
  async calculateLTV() {
    const arpu = await this.calculateARPU();
    const avgLifespan = await this.getAverageCustomerLifespan();
    const ltv = arpu * avgLifespan;
    
    this.metrics.revenue.set('ltv', {
      value: ltv,
      arpu,
      lifespan: avgLifespan,
      timestamp: Date.now()
    });
    
    const ltvCacRatio = await this.calculateLTVCACRatio();
    
    await this.analytics.track('bi:metric:calculated', {
      metric: 'ltv',
      value: ltv,
      ltv_cac_ratio: ltvCacRatio,
      target: this.kpis.revenue.ltv.target,
      achievement: ltv >= this.kpis.revenue.ltv.target
    });
    
    return ltv;
  }

  /**
   * Calculate LTV:CAC Ratio
   */
  async calculateLTVCACRatio() {
    const ltv = this.metrics.revenue.get('ltv')?.value || await this.calculateLTV();
    const cac = this.metrics.acquisition.get('cac')?.value || await this.calculateCAC();
    
    return cac > 0 ? ltv / cac : 0;
  }

  /**
   * Calculate Monthly Recurring Revenue
   */
  async calculateMRR() {
    const activeSubscriptions = await this.getActiveSubscriptions();
    let mrr = 0;
    
    for (const subscription of activeSubscriptions) {
      mrr += subscription.monthlyValue;
    }
    
    this.metrics.revenue.set('mrr', {
      value: mrr,
      subscriptions: activeSubscriptions.length,
      timestamp: Date.now()
    });
    
    // Calculate MRR growth
    const previousMRR = await this.getPreviousMRR();
    const growth = previousMRR > 0 ? ((mrr - previousMRR) / previousMRR) * 100 : 0;
    
    await this.analytics.track('bi:metric:calculated', {
      metric: 'mrr',
      value: mrr,
      growth,
      target: this.kpis.revenue.mrr.target,
      achievement: mrr >= this.kpis.revenue.mrr.target
    });
    
    return mrr;
  }

  /**
   * Calculate Average Revenue Per User
   */
  async calculateARPU() {
    const mrr = this.metrics.revenue.get('mrr')?.value || await this.calculateMRR();
    const activeUsers = await this.getActiveUsers('month');
    
    const arpu = activeUsers > 0 ? mrr / activeUsers : 0;
    
    this.metrics.revenue.set('arpu', {
      value: arpu,
      users: activeUsers,
      timestamp: Date.now()
    });
    
    return arpu;
  }

  /**
   * Calculate Retention Rate
   */
  async calculateRetentionRate(cohort = 'monthly') {
    const cohortUsers = await this.getCohortUsers(cohort);
    const retainedUsers = await this.getRetainedUsers(cohort);
    
    const retentionRate = cohortUsers > 0 ? retainedUsers / cohortUsers : 0;
    
    this.metrics.retention.set('retention_rate', {
      value: retentionRate,
      cohort,
      total: cohortUsers,
      retained: retainedUsers,
      timestamp: Date.now()
    });
    
    await this.analytics.track('bi:metric:calculated', {
      metric: 'retention_rate',
      value: retentionRate,
      cohort,
      target: this.kpis.retention.retention_rate.target,
      achievement: retentionRate >= this.kpis.retention.retention_rate.target
    });
    
    return retentionRate;
  }

  /**
   * Calculate Churn Rate
   */
  async calculateChurnRate(period = 'month') {
    const startUsers = await this.getUsersAtPeriodStart(period);
    const endUsers = await this.getUsersAtPeriodEnd(period);
    const newUsers = await this.getNewCustomers(period);
    
    const churnedUsers = startUsers + newUsers - endUsers;
    const churnRate = startUsers > 0 ? churnedUsers / startUsers : 0;
    
    this.metrics.retention.set('churn_rate', {
      value: churnRate,
      period,
      churned: churnedUsers,
      timestamp: Date.now()
    });
    
    await this.analytics.track('bi:metric:calculated', {
      metric: 'churn_rate',
      value: churnRate,
      period,
      target: this.kpis.retention.churn_rate.target,
      achievement: churnRate <= this.kpis.retention.churn_rate.target
    });
    
    return churnRate;
  }

  /**
   * Calculate DAU/MAU Ratio (Stickiness)
   */
  async calculateStickiness() {
    const dau = await this.getActiveUsers('day');
    const mau = await this.getActiveUsers('month');
    
    const stickiness = mau > 0 ? dau / mau : 0;
    
    this.metrics.engagement.set('dau_mau', {
      value: stickiness,
      dau,
      mau,
      timestamp: Date.now()
    });
    
    await this.analytics.track('bi:metric:calculated', {
      metric: 'dau_mau',
      value: stickiness,
      target: this.kpis.retention.dau_mau.target,
      achievement: stickiness >= this.kpis.retention.dau_mau.target
    });
    
    return stickiness;
  }

  /**
   * Calculate Feature Adoption Rate
   */
  async calculateFeatureAdoption(feature = null) {
    const totalUsers = await this.getTotalUsers();
    const featureUsers = await this.getFeatureUsers(feature);
    
    const adoptionRate = totalUsers > 0 ? featureUsers / totalUsers : 0;
    
    const key = feature ? `feature_adoption_${feature}` : 'feature_adoption';
    this.metrics.engagement.set(key, {
      value: adoptionRate,
      feature,
      users: featureUsers,
      total: totalUsers,
      timestamp: Date.now()
    });
    
    await this.analytics.track('bi:metric:calculated', {
      metric: 'feature_adoption',
      feature,
      value: adoptionRate,
      target: this.kpis.engagement.feature_adoption.target,
      achievement: adoptionRate >= this.kpis.engagement.feature_adoption.target
    });
    
    return adoptionRate;
  }

  /**
   * Calculate Market Penetration
   */
  async calculateMarketPenetration() {
    const totalUsers = await this.getTotalUsers();
    const marketSize = await this.getMarketSize();
    
    const penetration = marketSize > 0 ? totalUsers / marketSize : 0;
    
    await this.analytics.track('bi:metric:calculated', {
      metric: 'market_penetration',
      value: penetration,
      users: totalUsers,
      market_size: marketSize
    });
    
    return penetration;
  }

  /**
   * Generate Executive Dashboard
   */
  async generateExecutiveDashboard() {
    const dashboard = {
      timestamp: Date.now(),
      period: 'last_30_days',
      
      // Key Metrics
      metrics: {
        users: {
          total: await this.getTotalUsers(),
          new: await this.getNewCustomers('month'),
          active: await this.getActiveUsers('month'),
          dau: await this.getActiveUsers('day')
        },
        
        revenue: {
          mrr: await this.calculateMRR(),
          arr: (await this.calculateMRR()) * 12,
          arpu: await this.calculateARPU(),
          ltv: await this.calculateLTV()
        },
        
        acquisition: {
          cac: await this.calculateCAC(),
          conversion_rate: await this.getConversionRate(),
          ltv_cac_ratio: await this.calculateLTVCACRatio()
        },
        
        retention: {
          retention_rate: await this.calculateRetentionRate(),
          churn_rate: await this.calculateChurnRate(),
          stickiness: await this.calculateStickiness()
        },
        
        engagement: {
          feature_adoption: await this.calculateFeatureAdoption(),
          avg_session_duration: await this.getAverageSessionDuration(),
          actions_per_session: await this.getActionsPerSession()
        }
      },
      
      // KPI Achievement
      kpi_achievement: await this.calculateKPIAchievement(),
      
      // Trends
      trends: await this.calculateTrends(),
      
      // Insights
      insights: await this.generateInsights()
    };
    
    await this.analytics.track('bi:dashboard:generated', {
      type: 'executive',
      metrics_count: Object.keys(dashboard.metrics).length
    });
    
    return dashboard;
  }

  /**
   * Calculate KPI Achievement
   */
  async calculateKPIAchievement() {
    const achievement = {};
    
    for (const [category, kpis] of Object.entries(this.kpis)) {
      achievement[category] = {};
      
      for (const [key, kpi] of Object.entries(kpis)) {
        const metricValue = await this.getMetricValue(category, key);
        const target = kpi.target;
        
        achievement[category][key] = {
          name: kpi.name,
          value: metricValue,
          target: target,
          achievement: this.calculateAchievementPercentage(metricValue, target, key),
          status: this.getAchievementStatus(metricValue, target, key)
        };
      }
    }
    
    return achievement;
  }

  /**
   * Calculate achievement percentage
   */
  calculateAchievementPercentage(value, target, metric) {
    // For metrics where lower is better (like churn, CAC)
    const lowerIsBetter = ['churn_rate', 'cac', 'error_rate', 'response_time'];
    
    if (lowerIsBetter.includes(metric)) {
      return target > 0 ? Math.min(100, (target / value) * 100) : 0;
    }
    
    // For metrics where higher is better
    return target > 0 ? Math.min(100, (value / target) * 100) : 0;
  }

  /**
   * Get achievement status
   */
  getAchievementStatus(value, target, metric) {
    const percentage = this.calculateAchievementPercentage(value, target, metric);
    
    if (percentage >= 100) return 'exceeded';
    if (percentage >= 90) return 'on_track';
    if (percentage >= 70) return 'needs_attention';
    return 'critical';
  }

  /**
   * Calculate trends
   */
  async calculateTrends() {
    return {
      user_growth: await this.calculateGrowthTrend('users'),
      revenue_growth: await this.calculateGrowthTrend('revenue'),
      engagement_trend: await this.calculateEngagementTrend(),
      retention_trend: await this.calculateRetentionTrend()
    };
  }

  /**
   * Generate insights
   */
  async generateInsights() {
    const insights = [];
    
    // CAC vs LTV insight
    const ltvCacRatio = await this.calculateLTVCACRatio();
    if (ltvCacRatio < 3) {
      insights.push({
        type: 'warning',
        category: 'acquisition',
        message: 'LTV:CAC ratio is below 3:1. Consider optimizing acquisition costs.',
        value: ltvCacRatio,
        priority: 'high'
      });
    }
    
    // Churn insight
    const churnRate = await this.calculateChurnRate();
    if (churnRate > 0.10) {
      insights.push({
        type: 'alert',
        category: 'retention',
        message: 'Monthly churn rate exceeds 10%. Focus on retention strategies.',
        value: churnRate,
        priority: 'critical'
      });
    }
    
    // Feature adoption insight
    const adoptionRate = await this.calculateFeatureAdoption();
    if (adoptionRate < 0.50) {
      insights.push({
        type: 'opportunity',
        category: 'engagement',
        message: 'Feature adoption below 50%. Consider user education initiatives.',
        value: adoptionRate,
        priority: 'medium'
      });
    }
    
    return insights;
  }

  /**
   * Initialize metric collectors
   */
  initializeMetricCollectors() {
    // Listen for analytics events
    this.analytics.on('batch:ready', (batch) => {
      this.processBatch(batch);
    });
  }

  /**
   * Process analytics batch
   */
  processBatch(batch) {
    for (const event of batch) {
      this.updateMetricsFromEvent(event);
    }
  }

  /**
   * Update metrics from event
   */
  updateMetricsFromEvent(event) {
    // Update relevant metrics based on event type
    switch (event.name) {
      case 'user:signup':
        this.incrementMetric('acquisition', 'signups');
        break;
      case 'user:activated':
        this.incrementMetric('acquisition', 'activations');
        break;
      case 'session:started':
        this.incrementMetric('engagement', 'sessions');
        break;
      case 'feature:usage':
        this.updateFeatureUsage(event.properties.feature);
        break;
    }
  }

  /**
   * Start periodic metric calculations
   */
  startMetricCalculations() {
    // Calculate metrics every hour
    this.calculationInterval = setInterval(async () => {
      await this.calculateAllMetrics();
    }, 60 * 60 * 1000);
    
    // Calculate critical metrics every 5 minutes
    this.criticalInterval = setInterval(async () => {
      await this.calculateCriticalMetrics();
    }, 5 * 60 * 1000);
  }

  /**
   * Calculate all metrics
   */
  async calculateAllMetrics() {
    await Promise.all([
      this.calculateCAC(),
      this.calculateLTV(),
      this.calculateMRR(),
      this.calculateRetentionRate(),
      this.calculateChurnRate(),
      this.calculateStickiness(),
      this.calculateFeatureAdoption()
    ]);
  }

  /**
   * Calculate critical metrics
   */
  async calculateCriticalMetrics() {
    await Promise.all([
      this.calculateMRR(),
      this.calculateStickiness()
    ]);
  }

  // Mock data methods (would connect to real data sources)
  async getMarketingCosts(period) { return 10000; }
  async getSalesCosts(period) { return 5000; }
  async getNewCustomers(period) { return 100; }
  async getActiveSubscriptions() { 
    return Array(500).fill().map((_, i) => ({ 
      id: i, 
      monthlyValue: 20 + Math.random() * 80 
    })); 
  }
  async getPreviousMRR() { return 9000; }
  async getActiveUsers(period) { 
    return period === 'day' ? 1000 : period === 'month' ? 3000 : 500; 
  }
  async getTotalUsers() { return 5000; }
  async getCohortUsers(cohort) { return 1000; }
  async getRetainedUsers(cohort) { return 900; }
  async getUsersAtPeriodStart(period) { return 4800; }
  async getUsersAtPeriodEnd(period) { return 4900; }
  async getFeatureUsers(feature) { return 2500; }
  async getMarketSize() { return 1000000; }
  async getConversionRate() { return 0.15; }
  async getAverageSessionDuration() { return 12; }
  async getActionsPerSession() { return 8; }
  async getAverageCustomerLifespan() { return 24; } // months
  
  async getMetricValue(category, key) {
    const metric = this.metrics[category]?.get(key);
    return metric?.value || 0;
  }
  
  async calculateGrowthTrend(metric) {
    return { trend: 'increasing', percentage: 15 };
  }
  
  async calculateEngagementTrend() {
    return { trend: 'stable', percentage: 2 };
  }
  
  async calculateRetentionTrend() {
    return { trend: 'improving', percentage: 5 };
  }
  
  incrementMetric(category, metric) {
    const current = this.metrics[category].get(metric) || { count: 0 };
    current.count++;
    this.metrics[category].set(metric, current);
  }
  
  updateFeatureUsage(feature) {
    const current = this.metrics.engagement.get(`feature_${feature}`) || { count: 0 };
    current.count++;
    this.metrics.engagement.set(`feature_${feature}`, current);
  }

  /**
   * Cleanup
   */
  cleanup() {
    clearInterval(this.calculationInterval);
    clearInterval(this.criticalInterval);
  }
}

module.exports = { BusinessIntelligenceDashboard };