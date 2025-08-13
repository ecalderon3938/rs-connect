# RS Connect Analytics & Business Intelligence

Comprehensive, privacy-compliant analytics and business intelligence system for RS Connect smart home platform.

## 🎯 Overview

This analytics system provides deep insights into user behavior, AI performance, and business metrics while maintaining strict privacy compliance with GDPR, CCPA, and other regulations.

## 🏗️ Architecture

```
analytics/
├── core/                  # Core analytics engine
│   └── analytics-engine.js
├── collectors/            # Data collectors
│   ├── user-analytics.js
│   └── rsa-ai-analytics.js
├── dashboards/           # Business intelligence
│   └── business-intelligence.js
├── privacy/              # Privacy compliance
│   └── consent-manager.js
├── api/                  # REST API endpoints
│   └── analytics-api.js
├── processors/           # Data processors
├── reports/              # Report generators
└── config/              # Configuration files
```

## 📊 Features

### User Analytics
- **Onboarding Funnel Analysis**: Track user journey from signup to activation
- **Feature Usage Tracking**: Monitor adoption and engagement with features
- **Device Control Statistics**: Analyze device interaction patterns
- **Automation Patterns**: Understand automation creation and usage
- **Retention Metrics**: DAU/MAU, cohort analysis, churn prediction
- **Engagement Scoring**: Measure user engagement levels

### RSA AI Analytics
- **Conversation Tracking**: Monitor AI assistant interactions
- **Intent Classification**: Track accuracy and performance
- **Voice Recognition**: Measure voice command success rates
- **User Satisfaction**: Collect and analyze feedback
- **Learning Metrics**: Track AI improvement over time
- **Proactive Suggestions**: Monitor suggestion acceptance rates

### Business Intelligence
- **KPI Dashboard**: Real-time business metrics
- **Customer Acquisition Cost (CAC)**: Track acquisition efficiency
- **Lifetime Value (LTV)**: Calculate customer value
- **Revenue Metrics**: MRR, ARR, ARPU tracking
- **Market Penetration**: Analyze market share
- **Competitive Analysis**: Benchmark performance

### Privacy Compliance
- **GDPR Compliant**: Full compliance with European privacy laws
- **CCPA Compliant**: California privacy law compliance
- **Consent Management**: Granular consent tracking
- **Data Portability**: Export user data on request
- **Right to Erasure**: Delete user data on request
- **Anonymous Tracking**: Privacy-preserving analytics

## 🚀 Quick Start

### Installation

```bash
cd analytics
npm install
```

### Basic Usage

```javascript
const { AnalyticsEngine } = require('./core/analytics-engine');
const { UserAnalytics } = require('./collectors/user-analytics');
const { ConsentManager } = require('./privacy/consent-manager');

// Initialize analytics with privacy settings
const analytics = new AnalyticsEngine({
  privacyMode: 'strict',
  localProcessing: true,
  anonymization: true,
  consentRequired: true
});

// Initialize consent manager
const consent = new ConsentManager({
  requireExplicitConsent: true,
  granularConsent: true
});

// Initialize user analytics
const userAnalytics = new UserAnalytics(analytics);

// Track event with consent check
async function trackEvent(userId, event, properties) {
  // Check consent
  if (!consent.hasConsent(userId, 'analytics')) {
    console.log('User has not consented to analytics');
    return;
  }
  
  // Track the event
  await analytics.track(event, properties, userId);
}
```

## 🔒 Privacy Modes

### Strict Mode
- Maximum anonymization
- No PII collection
- IP addresses removed
- Location generalized to country

### Balanced Mode
- Reasonable anonymization
- Pseudonymized user IDs
- Masked sensitive data
- Approximate location

### Minimal Mode
- Basic compliance
- PII removed
- Required consent only

## 📈 API Endpoints

### Event Tracking
```http
POST /api/analytics/track
{
  "event": "feature:usage",
  "properties": {
    "feature": "voice_control",
    "action": "command_executed"
  },
  "userId": "user123"
}
```

### User Analytics
```http
GET /api/analytics/users/{userId}/analytics?period=30d
```

### AI Metrics
```http
GET /api/analytics/ai/metrics
```

### Business Intelligence
```http
GET /api/analytics/bi/dashboard
```

### Consent Management
```http
POST /api/analytics/consent/{userId}
{
  "categories": {
    "analytics": true,
    "performance": true,
    "marketing": false
  }
}
```

## 📊 Metrics & KPIs

### User Metrics
- **Activation Rate**: % of users who complete onboarding
- **Feature Adoption**: % using key features
- **Retention Rate**: Monthly/weekly retention
- **Engagement Score**: Composite engagement metric

### AI Metrics
- **Intent Accuracy**: Classification success rate
- **Response Time**: Average AI response time
- **Satisfaction Score**: User satisfaction rating
- **Voice Success Rate**: Voice command success

### Business Metrics
- **CAC**: Customer acquisition cost
- **LTV**: Customer lifetime value
- **MRR/ARR**: Recurring revenue
- **Churn Rate**: Monthly churn percentage

## 🛡️ Privacy Features

### Consent Management
- Granular consent categories
- Consent expiration tracking
- Withdrawal support
- Consent history

### Data Protection
- Automatic anonymization
- PII removal
- Data retention policies
- Encryption at rest

### User Rights
- Data export (GDPR Article 20)
- Data deletion (GDPR Article 17)
- Access requests (GDPR Article 15)
- Consent withdrawal (GDPR Article 7)

## 📱 Dashboard Examples

### Executive Dashboard
```javascript
const dashboard = await biDashboard.generateExecutiveDashboard();
// Returns:
{
  metrics: {
    users: { total: 5000, new: 100, active: 3000 },
    revenue: { mrr: 10000, arr: 120000, arpu: 50 },
    retention: { rate: 0.95, churn: 0.05 }
  },
  kpi_achievement: { /* KPI status */ },
  trends: { /* Growth trends */ },
  insights: [ /* AI-generated insights */ ]
}
```

### Feature Adoption
```javascript
const adoption = await userAnalytics.getFeatureAdoptionMetrics();
// Returns feature usage statistics
```

## 🔧 Configuration

### Environment Variables
```env
ANALYTICS_MODE=production
PRIVACY_MODE=strict
CONSENT_REQUIRED=true
DATA_RETENTION_DAYS=90
ANONYMIZATION_SALT=your-salt-here
```

### Privacy Configuration
```javascript
{
  privacyMode: 'strict',
  localProcessing: true,
  anonymization: true,
  consentRequired: true,
  retentionDays: 90,
  minAge: 16
}
```

## 📈 Real-time Analytics

### Event Stream
```javascript
// Server-sent events for real-time analytics
const eventSource = new EventSource('/api/analytics/realtime/events-stream');
eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log('Real-time event:', data);
};
```

## 🧪 Testing

```bash
# Run tests
npm test

# Test privacy compliance
npm run test:privacy

# Test analytics accuracy
npm run test:analytics
```

## 📝 Data Flow

1. **Event Generation**: User actions trigger events
2. **Consent Check**: Verify user consent
3. **Anonymization**: Remove/mask PII
4. **Processing**: Local or batch processing
5. **Storage**: Privacy-compliant storage
6. **Analysis**: Generate insights
7. **Reporting**: Dashboard and API access

## 🚨 Important Notes

- Always check user consent before tracking
- Use appropriate privacy mode for your region
- Regularly review data retention policies
- Keep consent records up to date
- Implement data minimization principles

## 📚 Additional Resources

- [GDPR Compliance Guide](https://gdpr.eu/)
- [CCPA Requirements](https://oag.ca.gov/privacy/ccpa)
- [Analytics Best Practices](https://www.analyticsvidhya.com/)
- [Privacy by Design](https://www.ipc.on.ca/wp-content/uploads/resources/7foundationalprinciples.pdf)

## 📄 License

MIT License - See LICENSE file for details