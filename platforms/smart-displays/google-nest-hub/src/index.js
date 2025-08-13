const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const { conversation } = require('@assistant/conversation');
const RSConnectService = require('./services/RSConnectService');
const DisplayHandlers = require('./handlers/DisplayHandlers');
const SocketHandler = require('./handlers/SocketHandler');
require('dotenv').config();

// Initialize Express app
const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use('/static', express.static(path.join(__dirname, '../public')));

// Initialize Google Assistant conversation handler
const conversationApp = conversation({
  debug: process.env.NODE_ENV === 'development'
});

// Initialize Socket.IO for real-time updates
const server = require('http').createServer(app);
const io = require('socket.io')(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Initialize socket handler
const socketHandler = new SocketHandler(io);

/**
 * RS Connect for Google Nest Hub
 * Interactive Canvas application for visual smart home control
 */

// Main display handler
conversationApp.handle('main_display', async (conv) => {
  await DisplayHandlers.handleMainDisplay(conv);
});

// Dashboard view handler
conversationApp.handle('show_dashboard', async (conv) => {
  await DisplayHandlers.handleDashboard(conv);
});

// Device control with visual feedback
conversationApp.handle('control_device_visual', async (conv) => {
  await DisplayHandlers.handleDeviceControlVisual(conv);
});

// Room view handler
conversationApp.handle('show_room', async (conv) => {
  await DisplayHandlers.handleRoomView(conv);
});

// Scene management interface
conversationApp.handle('show_scenes', async (conv) => {
  await DisplayHandlers.handleScenesView(conv);
});

// Security interface
conversationApp.handle('show_security', async (conv) => {
  await DisplayHandlers.handleSecurityView(conv);
});

// Climate control interface
conversationApp.handle('show_climate', async (conv) => {
  await DisplayHandlers.handleClimateView(conv);
});

// Energy monitoring interface
conversationApp.handle('show_energy', async (conv) => {
  await DisplayHandlers.handleEnergyView(conv);
});

// Camera feeds interface
conversationApp.handle('show_cameras', async (conv) => {
  await DisplayHandlers.handleCameraView(conv);
});

// Settings interface
conversationApp.handle('show_settings', async (conv) => {
  await DisplayHandlers.handleSettingsView(conv);
});

// Touch interaction handlers
conversationApp.handle('touch_interaction', async (conv) => {
  await DisplayHandlers.handleTouchInteraction(conv);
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
    service: 'RS Connect Nest Hub'
  });
});

// Google Assistant webhook
app.post('/webhook', conversationApp);

// Interactive Canvas assets
app.get('/canvas', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/canvas.html'));
});

app.get('/canvas.js', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/js/canvas.js'));
});

app.get('/canvas.css', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/css/canvas.css'));
});

// API endpoints for canvas data
app.get('/api/dashboard/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const dashboardData = await RSConnectService.getDashboardData(userId);
    res.json(dashboardData);
  } catch (error) {
    console.error('Dashboard API error:', error);
    res.status(500).json({ error: 'Failed to load dashboard data' });
  }
});

app.get('/api/rooms/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const roomsData = await RSConnectService.getRoomsData(userId);
    res.json(roomsData);
  } catch (error) {
    console.error('Rooms API error:', error);
    res.status(500).json({ error: 'Failed to load rooms data' });
  }
});

app.get('/api/room/:userId/:roomId', async (req, res) => {
  try {
    const { userId, roomId } = req.params;
    const roomData = await RSConnectService.getRoomDetails(userId, roomId);
    res.json(roomData);
  } catch (error) {
    console.error('Room details API error:', error);
    res.status(500).json({ error: 'Failed to load room data' });
  }
});

app.get('/api/scenes/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const scenesData = await RSConnectService.getScenesData(userId);
    res.json(scenesData);
  } catch (error) {
    console.error('Scenes API error:', error);
    res.status(500).json({ error: 'Failed to load scenes data' });
  }
});

app.get('/api/security/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const securityData = await RSConnectService.getSecurityData(userId);
    res.json(securityData);
  } catch (error) {
    console.error('Security API error:', error);
    res.status(500).json({ error: 'Failed to load security data' });
  }
});

app.get('/api/climate/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const climateData = await RSConnectService.getClimateData(userId);
    res.json(climateData);
  } catch (error) {
    console.error('Climate API error:', error);
    res.status(500).json({ error: 'Failed to load climate data' });
  }
});

app.get('/api/energy/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const energyData = await RSConnectService.getEnergyData(userId);
    res.json(energyData);
  } catch (error) {
    console.error('Energy API error:', error);
    res.status(500).json({ error: 'Failed to load energy data' });
  }
});

app.get('/api/cameras/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const camerasData = await RSConnectService.getCamerasData(userId);
    res.json(camerasData);
  } catch (error) {
    console.error('Cameras API error:', error);
    res.status(500).json({ error: 'Failed to load cameras data' });
  }
});

// Device control endpoints
app.post('/api/device/:userId/:deviceId/control', async (req, res) => {
  try {
    const { userId, deviceId } = req.params;
    const { action, value } = req.body;
    
    const result = await RSConnectService.controlDevice(userId, deviceId, action, value);
    
    // Broadcast update to connected displays
    socketHandler.broadcastDeviceUpdate(userId, deviceId, result);
    
    res.json(result);
  } catch (error) {
    console.error('Device control API error:', error);
    res.status(500).json({ error: 'Failed to control device' });
  }
});

app.post('/api/scene/:userId/:sceneId/activate', async (req, res) => {
  try {
    const { userId, sceneId } = req.params;
    
    const result = await RSConnectService.activateScene(userId, sceneId);
    
    // Broadcast update to connected displays
    socketHandler.broadcastSceneUpdate(userId, sceneId, result);
    
    res.json(result);
  } catch (error) {
    console.error('Scene activation API error:', error);
    res.status(500).json({ error: 'Failed to activate scene' });
  }
});

app.post('/api/security/:userId/arm', async (req, res) => {
  try {
    const { userId } = req.params;
    const { mode } = req.body;
    
    const result = await RSConnectService.armSecurity(userId, mode);
    
    // Broadcast security update
    socketHandler.broadcastSecurityUpdate(userId, result);
    
    res.json(result);
  } catch (error) {
    console.error('Security API error:', error);
    res.status(500).json({ error: 'Failed to arm security system' });
  }
});

app.post('/api/climate/:userId/set-temperature', async (req, res) => {
  try {
    const { userId } = req.params;
    const { temperature, mode } = req.body;
    
    const result = await RSConnectService.setClimate(userId, temperature, mode);
    
    // Broadcast climate update
    socketHandler.broadcastClimateUpdate(userId, result);
    
    res.json(result);
  } catch (error) {
    console.error('Climate API error:', error);
    res.status(500).json({ error: 'Failed to set climate' });
  }
});

// Real-time data streaming
app.get('/api/stream/:userId', (req, res) => {
  const { userId } = req.params;
  
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*'
  });
  
  // Send initial data
  socketHandler.startDataStream(userId, res);
  
  // Handle client disconnect
  req.on('close', () => {
    socketHandler.stopDataStream(userId, res);
  });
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

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Display connected:', socket.id);
  
  socket.on('join_user', (userId) => {
    socket.join(`user_${userId}`);
    console.log(`Display joined user room: ${userId}`);
  });
  
  socket.on('device_control', async (data) => {
    try {
      const { userId, deviceId, action, value } = data;
      const result = await RSConnectService.controlDevice(userId, deviceId, action, value);
      
      // Broadcast to all displays for this user
      io.to(`user_${userId}`).emit('device_updated', {
        deviceId,
        result
      });
      
    } catch (error) {
      socket.emit('error', { message: error.message });
    }
  });
  
  socket.on('scene_control', async (data) => {
    try {
      const { userId, sceneId, action } = data;
      const result = await RSConnectService.controlScene(userId, sceneId, action);
      
      // Broadcast to all displays for this user
      io.to(`user_${userId}`).emit('scene_updated', {
        sceneId,
        result
      });
      
    } catch (error) {
      socket.emit('error', { message: error.message });
    }
  });
  
  socket.on('disconnect', () => {
    console.log('Display disconnected:', socket.id);
  });
});

// Start server
server.listen(port, () => {
  console.log(`RS Connect Nest Hub server running on port ${port}`);
  console.log(`Interactive Canvas: http://localhost:${port}/canvas`);
  console.log(`Webhook: http://localhost:${port}/webhook`);
});

module.exports = {
  app,
  server,
  conversationApp
};