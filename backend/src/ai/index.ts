import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { v4 as uuidv4 } from 'uuid';

import { RSaEngine } from './core/RSaEngine';
import { RSConnectAdapter } from './integration/RSConnectAdapter';
import { trainingData } from './training/trainingData';
import { Logger } from './utils/Logger';
import { Message, SessionContext } from './types';

dotenv.config();

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

const logger = new Logger('Server');
const rsaEngine = new RSaEngine();
const rsConnectAdapter = new RSConnectAdapter();

const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json());

const sessions = new Map<string, SessionContext>();

async function initializeSystem() {
  try {
    logger.info('Initializing RSa AI Assistant...');
    
    await rsaEngine.initialize(trainingData);
    await rsConnectAdapter.connect();
    
    rsConnectAdapter.on('rsConnectEvent', (event) => {
      logger.debug('RS Connect event received', event);
    });
    
    logger.info('System initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize system', error);
    process.exit(1);
  }
}

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      rsaEngine: true,
      rsConnect: rsConnectAdapter.getConnectionStatus()
    }
  });
});

app.post('/api/chat', async (req, res) => {
  try {
    const { message, sessionId = uuidv4(), userId = 'anonymous' } = req.body;
    
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }
    
    let context = sessions.get(sessionId);
    if (!context) {
      context = {
        userId,
        sessionId,
        history: [],
        devices: rsConnectAdapter.getAllDevices(),
        preferences: {}
      };
      sessions.set(sessionId, context);
    }
    
    const messageObj: Message = {
      id: uuidv4(),
      userId,
      text: message,
      timestamp: new Date()
    };
    
    const response = await rsaEngine.processMessage(messageObj, context);
    
    if (response.actions && response.actions.length > 0) {
      const results = await rsConnectAdapter.executeMultipleActions(response.actions);
      logger.info('Actions executed', { count: results.length, success: results.filter(r => r).length });
    }
    
    res.json({
      sessionId,
      response: response.text,
      intent: response.intent,
      suggestions: response.suggestions,
      confidence: response.confidence
    });
    
  } catch (error) {
    logger.error('Error processing chat request', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/devices', (req, res) => {
  const devices = rsConnectAdapter.getAllDevices();
  res.json(devices);
});

app.post('/api/devices/:deviceId/action', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { action, parameters } = req.body;
    
    const result = await rsConnectAdapter.executeDeviceAction({
      deviceId,
      action,
      parameters
    });
    
    res.json({ success: result });
  } catch (error) {
    logger.error('Error executing device action', error);
    res.status(500).json({ error: 'Failed to execute action' });
  }
});

app.post('/api/scenes/:sceneName/activate', async (req, res) => {
  try {
    const { sceneName } = req.params;
    const { location } = req.body;
    
    const result = await rsConnectAdapter.activateScene(sceneName, location);
    
    res.json({ success: result });
  } catch (error) {
    logger.error('Error activating scene', error);
    res.status(500).json({ error: 'Failed to activate scene' });
  }
});

app.get('/api/statistics', (req, res) => {
  const stats = rsConnectAdapter.getStatistics();
  res.json(stats);
});

wss.on('connection', (ws) => {
  const sessionId = uuidv4();
  logger.info('WebSocket client connected', { sessionId });
  
  const context: SessionContext = {
    userId: 'ws-user',
    sessionId,
    history: [],
    devices: rsConnectAdapter.getAllDevices(),
    preferences: {}
  };
  sessions.set(sessionId, context);
  
  ws.send(JSON.stringify({ 
    type: 'connected', 
    sessionId,
    message: 'Connected to RSa AI Assistant'
  }));
  
  ws.on('message', async (data) => {
    try {
      const { message } = JSON.parse(data.toString());
      
      const messageObj: Message = {
        id: uuidv4(),
        userId: context.userId,
        text: message,
        timestamp: new Date()
      };
      
      const response = await rsaEngine.processMessage(messageObj, context);
      
      if (response.actions && response.actions.length > 0) {
        await rsConnectAdapter.executeMultipleActions(response.actions);
      }
      
      ws.send(JSON.stringify({
        type: 'response',
        response: response.text,
        intent: response.intent,
        suggestions: response.suggestions,
        confidence: response.confidence
      }));
      
    } catch (error) {
      logger.error('WebSocket message error', error);
      ws.send(JSON.stringify({ type: 'error', message: 'Failed to process message' }));
    }
  });
  
  ws.on('close', () => {
    sessions.delete(sessionId);
    logger.info('WebSocket client disconnected', { sessionId });
  });
  
  ws.on('error', (error) => {
    logger.error('WebSocket error', error);
  });
});

async function gracefulShutdown() {
  logger.info('Shutting down gracefully...');
  
  await rsConnectAdapter.disconnect();
  
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
  
  setTimeout(() => {
    logger.error('Forced shutdown');
    process.exit(1);
  }, 10000);
}

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

initializeSystem().then(() => {
  server.listen(PORT, () => {
    logger.info(`RSa AI Assistant running on port ${PORT}`);
    logger.info(`WebSocket available on ws://localhost:${PORT}`);
    logger.info(`API available on http://localhost:${PORT}`);
  });
});