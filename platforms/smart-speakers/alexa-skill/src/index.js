const Alexa = require('ask-sdk-core');
const express = require('express');
const { ExpressAdapter } = require('ask-sdk-express-adapter');
require('dotenv').config();

// Import handlers
const LaunchRequestHandler = require('./handlers/LaunchRequestHandler');
const DeviceControlIntentHandler = require('./handlers/DeviceControlIntentHandler');
const SceneControlIntentHandler = require('./handlers/SceneControlIntentHandler');
const RoomControlIntentHandler = require('./handlers/RoomControlIntentHandler');
const StatusIntentHandler = require('./handlers/StatusIntentHandler');
const HelpIntentHandler = require('./handlers/HelpIntentHandler');
const CancelAndStopIntentHandler = require('./handlers/CancelAndStopIntentHandler');
const SessionEndedRequestHandler = require('./handlers/SessionEndedRequestHandler');
const QuickActionIntentHandler = require('./handlers/QuickActionIntentHandler');
const SecurityIntentHandler = require('./handlers/SecurityIntentHandler');
const EmergencyIntentHandler = require('./handlers/EmergencyIntentHandler');

// Import interceptors and error handlers
const RequestInterceptor = require('./interceptors/RequestInterceptor');
const ResponseInterceptor = require('./interceptors/ResponseInterceptor');
const ErrorHandler = require('./handlers/ErrorHandler');
const AuthenticationInterceptor = require('./interceptors/AuthenticationInterceptor');

// Import smart home handlers
const SmartHomeHandler = require('./smart-home/SmartHomeHandler');

/**
 * RS Connect Alexa Skill
 * Provides comprehensive voice control for smart home automation
 */
const skillBuilder = Alexa.SkillBuilders.custom()
  .addRequestHandlers(
    LaunchRequestHandler,
    DeviceControlIntentHandler,
    SceneControlIntentHandler,
    RoomControlIntentHandler,
    StatusIntentHandler,
    QuickActionIntentHandler,
    SecurityIntentHandler,
    EmergencyIntentHandler,
    HelpIntentHandler,
    CancelAndStopIntentHandler,
    SessionEndedRequestHandler
  )
  .addRequestInterceptors(
    AuthenticationInterceptor,
    RequestInterceptor
  )
  .addResponseInterceptors(
    ResponseInterceptor
  )
  .addErrorHandlers(
    ErrorHandler
  )
  .withCustomUserAgent('RSConnect/1.0.0')
  .lambda();

// Smart Home skill handler (separate from custom skill)
const smartHomeSkillBuilder = Alexa.SkillBuilders.smartHome()
  .addRequestHandlers(
    SmartHomeHandler
  )
  .addErrorHandlers(
    ErrorHandler
  )
  .lambda();

// Express server setup for webhook endpoint
const app = express();
const port = process.env.PORT || 3000;

// Custom skill adapter
const customSkillAdapter = new ExpressAdapter(
  skillBuilder,
  true, // verifySignature
  true  // verifyTimestamp
);

// Smart home adapter
const smartHomeAdapter = new ExpressAdapter(
  smartHomeSkillBuilder,
  true,
  true
);

// Middleware
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    skill: 'RS Connect'
  });
});

// Webhook endpoints
app.post('/alexa/custom', customSkillAdapter.getRequestHandlers());
app.post('/alexa/smart-home', smartHomeAdapter.getRequestHandlers());

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Express error:', error);
  res.status(500).json({
    error: 'Internal server error',
    message: error.message
  });
});

// Start server
if (process.env.NODE_ENV !== 'test') {
  app.listen(port, () => {
    console.log(`RS Connect Alexa Skill server running on port ${port}`);
    console.log(`Custom skill endpoint: /alexa/custom`);
    console.log(`Smart home endpoint: /alexa/smart-home`);
  });
}

module.exports = {
  app,
  skillBuilder,
  smartHomeSkillBuilder
};