const express = require('express');
const bodyParser = require('body-parser');
const { conversation, Image, Suggestions } = require('@assistant/conversation');
const { smarthome } = require('actions-on-google');
require('dotenv').config();

// Import handlers
const ConversationHandlers = require('./handlers/ConversationHandlers');
const SmartHomeHandlers = require('./handlers/SmartHomeHandlers');
const RSConnectService = require('./services/RSConnectService');

// Initialize Express app
const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Initialize Actions SDK conversation handler
const conversationApp = conversation({
  debug: process.env.NODE_ENV === 'development'
});

// Initialize Smart Home app
const smartHomeApp = smarthome({
  debug: process.env.NODE_ENV === 'development'
});

/**
 * Conversational Actions (Actions SDK v3)
 * Handles natural language interactions and complex dialogues
 */

// Main handler
conversationApp.handle('main', async (conv) => {
  await ConversationHandlers.handleMain(conv);
});

// Device control intent
conversationApp.handle('device_control', async (conv) => {
  await ConversationHandlers.handleDeviceControl(conv);
});

// Scene control intent
conversationApp.handle('scene_control', async (conv) => {
  await ConversationHandlers.handleSceneControl(conv);
});

// Room control intent
conversationApp.handle('room_control', async (conv) => {
  await ConversationHandlers.handleRoomControl(conv);
});

// Status query intent
conversationApp.handle('status_query', async (conv) => {
  await ConversationHandlers.handleStatusQuery(conv);
});

// Quick actions intent
conversationApp.handle('quick_actions', async (conv) => {
  await ConversationHandlers.handleQuickActions(conv);
});

// Emergency intent
conversationApp.handle('emergency', async (conv) => {
  await ConversationHandlers.handleEmergency(conv);
});

// Help intent
conversationApp.handle('help', async (conv) => {
  await ConversationHandlers.handleHelp(conv);
});

// Confirmation handling
conversationApp.handle('yes', async (conv) => {
  await ConversationHandlers.handleYes(conv);
});

conversationApp.handle('no', async (conv) => {
  await ConversationHandlers.handleNo(conv);
});

/**
 * Smart Home Actions
 * Handles direct device control through Google Home Graph
 */

// Device synchronization
smartHomeApp.onSync(async (body, headers) => {
  return await SmartHomeHandlers.handleSync(body, headers);
});

// Device queries (status)
smartHomeApp.onQuery(async (body, headers) => {
  return await SmartHomeHandlers.handleQuery(body, headers);
});

// Device execution (control)
smartHomeApp.onExecute(async (body, headers) => {
  return await SmartHomeHandlers.handleExecute(body, headers);
});

// Device disconnection
smartHomeApp.onDisconnect(async (body, headers) => {
  return await SmartHomeHandlers.handleDisconnect(body, headers);
});

/**
 * Express Routes
 */

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    service: 'RS Connect Google Assistant'
  });
});

// Conversation webhook
app.post('/conversation', conversationApp);

// Smart home webhook  
app.post('/smarthome', smartHomeApp);

// OAuth endpoints for account linking
app.get('/oauth/auth', async (req, res) => {
  try {
    const { client_id, redirect_uri, state, response_type } = req.query;
    
    // Validate OAuth parameters
    if (!client_id || !redirect_uri || !state || response_type !== 'code') {
      return res.status(400).json({ error: 'Invalid OAuth parameters' });
    }
    
    // Redirect to RS Connect authorization page
    const authUrl = `${process.env.RSCONNECT_AUTH_URL}/oauth/authorize?` +
      `client_id=${encodeURIComponent(client_id)}&` +
      `redirect_uri=${encodeURIComponent(redirect_uri)}&` +
      `state=${encodeURIComponent(state)}&` +
      `response_type=code&` +
      `scope=smart_home`;
    
    res.redirect(authUrl);
  } catch (error) {
    console.error('OAuth auth error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/oauth/token', async (req, res) => {
  try {
    const { grant_type, code, redirect_uri, client_id, client_secret } = req.body;
    
    // Validate token request
    if (grant_type !== 'authorization_code' || !code) {
      return res.status(400).json({ error: 'invalid_grant' });
    }
    
    // Exchange authorization code for access token
    const tokenResponse = await RSConnectService.exchangeAuthCode(
      code,
      client_id,
      client_secret,
      redirect_uri
    );
    
    if (!tokenResponse.success) {
      return res.status(400).json({ error: 'invalid_grant' });
    }
    
    res.json({
      token_type: 'Bearer',
      access_token: tokenResponse.access_token,
      refresh_token: tokenResponse.refresh_token,
      expires_in: tokenResponse.expires_in || 3600
    });
    
  } catch (error) {
    console.error('OAuth token error:', error);
    res.status(500).json({ error: 'server_error' });
  }
});

// Request sync endpoint for proactive device updates
app.post('/request-sync', async (req, res) => {
  try {
    const { user_id } = req.body;
    
    if (!user_id) {
      return res.status(400).json({ error: 'Missing user_id' });
    }
    
    // Trigger request sync with Google
    const result = await SmartHomeHandlers.requestSync(user_id);
    
    res.json({ success: result.success, message: result.message });
  } catch (error) {
    console.error('Request sync error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Device state reporting endpoint
app.post('/report-state', async (req, res) => {
  try {
    const { user_id, device_states } = req.body;
    
    if (!user_id || !device_states) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }
    
    // Report state changes to Google
    const result = await SmartHomeHandlers.reportState(user_id, device_states);
    
    res.json({ success: result.success, message: result.message });
  } catch (error) {
    console.error('Report state error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Express error:', error);
  res.status(500).json({
    error: 'Internal server error',
    message: error.message
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: 'The requested endpoint does not exist'
  });
});

// Start server
if (process.env.NODE_ENV !== 'test') {
  app.listen(port, () => {
    console.log(`RS Connect Google Assistant server running on port ${port}`);
    console.log(`Conversation webhook: /conversation`);
    console.log(`Smart home webhook: /smarthome`);
    console.log(`OAuth auth endpoint: /oauth/auth`);
    console.log(`OAuth token endpoint: /oauth/token`);
  });
}

module.exports = {
  app,
  conversationApp,
  smartHomeApp
};