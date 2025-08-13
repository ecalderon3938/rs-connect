/**
 * Realtime Sync Test Utilities
 * Provides utilities for testing bidirectional sync and event-driven updates
 */

const EventEmitter = require('events');
const WebSocket = require('ws');

class RealtimeSyncUtilities {
  constructor() {
    this.eventBus = new EventEmitter();
    this.syncLog = [];
    this.pendingUpdates = new Map();
    this.stateHistory = new Map();
    this.connections = new Map();
    this.syncMetrics = {
      frontendToBackend: [],
      backendToFrontend: [],
      eventLatencies: [],
      conflicts: []
    };
  }

  /**
   * Initialize sync utilities
   */
  async initialize(config = {}) {
    console.log('🔄 Initializing realtime sync utilities...');
    
    this.config = {
      maxSyncTime: config.maxSyncTime || 50,
      eventTimeout: config.eventTimeout || 200,
      conflictResolution: config.conflictResolution || 'last-write-wins',
      batchSize: config.batchSize || 100,
      ...config
    };
    
    // Initialize WebSocket server for testing
    if (config.wsPort) {
      await this.startWebSocketServer(config.wsPort);
    }
    
    console.log('✅ Realtime sync utilities initialized');
  }

  /**
   * Start WebSocket server for sync testing
   */
  async startWebSocketServer(port) {
    return new Promise((resolve) => {
      this.wsServer = new WebSocket.Server({ port });
      
      this.wsServer.on('connection', (ws, req) => {
        const clientId = req.url.slice(1) || `client-${Date.now()}`;
        
        this.connections.set(clientId, {
          ws,
          connected: true,
          lastSeen: Date.now()
        });
        
        ws.on('message', (message) => {
          this.handleWebSocketMessage(clientId, message);
        });
        
        ws.on('close', () => {
          const conn = this.connections.get(clientId);
          if (conn) {
            conn.connected = false;
          }
        });
        
        // Send initial sync
        ws.send(JSON.stringify({
          type: 'connected',
          clientId,
          timestamp: Date.now()
        }));
      });
      
      console.log(`📡 WebSocket server started on port ${port}`);
      resolve();
    });
  }

  /**
   * Handle WebSocket messages
   */
  handleWebSocketMessage(clientId, message) {
    try {
      const data = JSON.parse(message);
      
      switch (data.type) {
        case 'state_update':
          this.handleStateUpdate(clientId, data);
          break;
        case 'event':
          this.handleEvent(clientId, data);
          break;
        case 'subscribe':
          this.handleSubscribe(clientId, data);
          break;
        case 'ping':
          this.handlePing(clientId);
          break;
      }
    } catch (error) {
      console.error(`Error handling message from ${clientId}:`, error);
    }
  }

  /**
   * Handle state update from client
   */
  handleStateUpdate(clientId, data) {
    const startTime = Date.now();
    
    // Store update
    const update = {
      clientId,
      deviceId: data.deviceId,
      state: data.state,
      timestamp: data.timestamp || Date.now(),
      version: data.version || 1
    };
    
    // Check for conflicts
    const lastUpdate = this.getLastUpdate(data.deviceId);
    if (lastUpdate && lastUpdate.timestamp > update.timestamp - 10) {
      this.handleConflict(lastUpdate, update);
    }
    
    // Store in history
    this.addToHistory(data.deviceId, update);
    
    // Broadcast to other clients
    this.broadcastUpdate(update, clientId);
    
    // Track metrics
    const syncTime = Date.now() - startTime;
    this.syncMetrics.frontendToBackend.push({
      deviceId: data.deviceId,
      syncTime,
      timestamp: Date.now()
    });
    
    // Log sync
    this.syncLog.push({
      type: 'state_update',
      source: clientId,
      deviceId: data.deviceId,
      state: data.state,
      syncTime,
      timestamp: Date.now()
    });
  }

  /**
   * Handle event from client
   */
  handleEvent(clientId, data) {
    const event = {
      ...data.event,
      source: clientId,
      receivedAt: Date.now()
    };
    
    // Emit on event bus
    this.eventBus.emit(data.event.type, event);
    
    // Track latency
    if (data.event.timestamp) {
      const latency = Date.now() - data.event.timestamp;
      this.syncMetrics.eventLatencies.push({
        type: data.event.type,
        latency,
        timestamp: Date.now()
      });
    }
    
    // Log event
    this.syncLog.push({
      type: 'event',
      source: clientId,
      eventType: data.event.type,
      timestamp: Date.now()
    });
  }

  /**
   * Handle subscription request
   */
  handleSubscribe(clientId, data) {
    const conn = this.connections.get(clientId);
    if (!conn) return;
    
    conn.subscriptions = conn.subscriptions || new Set();
    
    if (data.devices) {
      data.devices.forEach(deviceId => {
        conn.subscriptions.add(deviceId);
      });
    }
    
    // Send current state for subscribed devices
    data.devices?.forEach(deviceId => {
      const lastUpdate = this.getLastUpdate(deviceId);
      if (lastUpdate) {
        conn.ws.send(JSON.stringify({
          type: 'initial_state',
          deviceId,
          state: lastUpdate.state,
          timestamp: Date.now()
        }));
      }
    });
  }

  /**
   * Handle ping for connection keep-alive
   */
  handlePing(clientId) {
    const conn = this.connections.get(clientId);
    if (conn && conn.ws.readyState === WebSocket.OPEN) {
      conn.lastSeen = Date.now();
      conn.ws.send(JSON.stringify({
        type: 'pong',
        timestamp: Date.now()
      }));
    }
  }

  /**
   * Broadcast update to all connected clients except source
   */
  broadcastUpdate(update, excludeClient) {
    const message = JSON.stringify({
      type: 'state_update',
      deviceId: update.deviceId,
      state: update.state,
      timestamp: update.timestamp,
      version: update.version
    });
    
    for (const [clientId, conn] of this.connections) {
      if (clientId !== excludeClient && 
          conn.connected && 
          conn.ws.readyState === WebSocket.OPEN) {
        
        // Check if client is subscribed to this device
        if (!conn.subscriptions || conn.subscriptions.has(update.deviceId)) {
          conn.ws.send(message);
        }
      }
    }
  }

  /**
   * Handle conflict between updates
   */
  handleConflict(existing, incoming) {
    const conflict = {
      deviceId: existing.deviceId,
      existing,
      incoming,
      resolution: this.config.conflictResolution,
      timestamp: Date.now()
    };
    
    this.syncMetrics.conflicts.push(conflict);
    
    // Apply conflict resolution strategy
    switch (this.config.conflictResolution) {
      case 'last-write-wins':
        return incoming.timestamp > existing.timestamp ? incoming : existing;
      case 'version-based':
        return incoming.version > existing.version ? incoming : existing;
      case 'merge':
        return this.mergeStates(existing.state, incoming.state);
      default:
        return incoming;
    }
  }

  /**
   * Merge two states
   */
  mergeStates(state1, state2) {
    return { ...state1, ...state2 };
  }

  /**
   * Add update to history
   */
  addToHistory(deviceId, update) {
    if (!this.stateHistory.has(deviceId)) {
      this.stateHistory.set(deviceId, []);
    }
    
    const history = this.stateHistory.get(deviceId);
    history.push(update);
    
    // Keep only last 100 updates
    if (history.length > 100) {
      history.shift();
    }
  }

  /**
   * Get last update for device
   */
  getLastUpdate(deviceId) {
    const history = this.stateHistory.get(deviceId);
    return history ? history[history.length - 1] : null;
  }

  /**
   * Wait for state update with timeout
   */
  async waitForUpdate(deviceId, timeout = 50) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      const checkUpdate = () => {
        const update = this.getLastUpdate(deviceId);
        
        if (update && update.timestamp >= startTime) {
          resolve(update.state);
        } else if (Date.now() - startTime > timeout) {
          reject(new Error(`Update timeout for device ${deviceId}`));
        } else {
          setTimeout(checkUpdate, 5);
        }
      };
      
      checkUpdate();
    });
  }

  /**
   * Wait for multiple events
   */
  async waitForEvents(expectedCount, timeout = 200) {
    return new Promise((resolve, reject) => {
      const events = [];
      const startTime = Date.now();
      
      const eventHandler = (event) => {
        events.push(event);
        
        if (events.length >= expectedCount) {
          cleanup();
          resolve(events);
        }
      };
      
      const timeoutHandler = setTimeout(() => {
        cleanup();
        if (events.length > 0) {
          resolve(events);
        } else {
          reject(new Error(`Timeout waiting for ${expectedCount} events`));
        }
      }, timeout);
      
      const cleanup = () => {
        clearTimeout(timeoutHandler);
        this.eventBus.removeListener('device_state_changed', eventHandler);
      };
      
      this.eventBus.on('device_state_changed', eventHandler);
    });
  }

  /**
   * Simulate bulk update
   */
  async bulkUpdate(updates) {
    const results = [];
    const startTime = Date.now();
    
    for (const update of updates) {
      const updateResult = {
        deviceId: update.id,
        state: update.state,
        timestamp: Date.now(),
        success: true
      };
      
      // Add to history
      this.addToHistory(update.id, updateResult);
      
      // Emit event
      this.eventBus.emit('device_state_changed', {
        deviceId: update.id,
        oldState: this.getLastUpdate(update.id)?.state || {},
        newState: update.state,
        timestamp: Date.now()
      });
      
      // Broadcast via WebSocket
      this.broadcastUpdate(updateResult);
      
      results.push(updateResult);
    }
    
    const totalTime = Date.now() - startTime;
    
    return {
      results,
      totalTime,
      averageTime: totalTime / updates.length
    };
  }

  /**
   * Get sync metrics
   */
  getSyncMetrics() {
    const avg = (arr, key) => {
      if (arr.length === 0) return 0;
      return arr.reduce((sum, item) => sum + item[key], 0) / arr.length;
    };
    
    return {
      frontendToBackend: {
        count: this.syncMetrics.frontendToBackend.length,
        averageTime: avg(this.syncMetrics.frontendToBackend, 'syncTime'),
        maxTime: Math.max(...this.syncMetrics.frontendToBackend.map(m => m.syncTime), 0)
      },
      backendToFrontend: {
        count: this.syncMetrics.backendToFrontend.length,
        averageTime: avg(this.syncMetrics.backendToFrontend, 'syncTime'),
        maxTime: Math.max(...this.syncMetrics.backendToFrontend.map(m => m.syncTime), 0)
      },
      events: {
        count: this.syncMetrics.eventLatencies.length,
        averageLatency: avg(this.syncMetrics.eventLatencies, 'latency'),
        maxLatency: Math.max(...this.syncMetrics.eventLatencies.map(m => m.latency), 0)
      },
      conflicts: {
        count: this.syncMetrics.conflicts.length,
        resolutions: this.syncMetrics.conflicts.map(c => c.resolution)
      }
    };
  }

  /**
   * Reset utilities
   */
  reset() {
    this.syncLog = [];
    this.pendingUpdates.clear();
    this.stateHistory.clear();
    this.syncMetrics = {
      frontendToBackend: [],
      backendToFrontend: [],
      eventLatencies: [],
      conflicts: []
    };
  }

  /**
   * Cleanup
   */
  async cleanup() {
    // Close WebSocket connections
    for (const [clientId, conn] of this.connections) {
      if (conn.ws.readyState === WebSocket.OPEN) {
        conn.ws.close();
      }
    }
    
    // Close WebSocket server
    if (this.wsServer) {
      await new Promise((resolve) => {
        this.wsServer.close(resolve);
      });
    }
    
    this.reset();
    this.eventBus.removeAllListeners();
  }
}

/**
 * Mock Frontend for sync testing
 */
class MockFrontend {
  constructor(syncUtils, config = {}) {
    this.syncUtils = syncUtils;
    this.clientId = config.clientId || `frontend-${Date.now()}`;
    this.deviceStates = new Map();
    this.eventBus = new EventEmitter();
    this.ws = null;
  }

  async connect(wsUrl) {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(`${wsUrl}/${this.clientId}`);
      
      this.ws.on('open', () => {
        console.log(`✅ Frontend ${this.clientId} connected`);
        resolve();
      });
      
      this.ws.on('message', (message) => {
        this.handleMessage(message);
      });
      
      this.ws.on('error', reject);
    });
  }

  handleMessage(message) {
    try {
      const data = JSON.parse(message);
      
      switch (data.type) {
        case 'state_update':
          this.deviceStates.set(data.deviceId, data.state);
          this.eventBus.emit('device_state_changed', {
            deviceId: data.deviceId,
            newState: data.state,
            timestamp: data.timestamp
          });
          break;
        case 'initial_state':
          this.deviceStates.set(data.deviceId, data.state);
          break;
      }
    } catch (error) {
      console.error('Error handling message:', error);
    }
  }

  async setDeviceState(deviceId, state) {
    const startTime = Date.now();
    
    // Update local state
    this.deviceStates.set(deviceId, state);
    
    // Send to backend
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'state_update',
        deviceId,
        state,
        timestamp: Date.now()
      }));
    }
    
    // Track sync time
    const syncTime = Date.now() - startTime;
    
    return {
      success: true,
      syncTime,
      state
    };
  }

  async getDeviceState(deviceId) {
    return this.deviceStates.get(deviceId);
  }

  async waitForUpdate(deviceId, timeout = 50) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      const handler = (event) => {
        if (event.deviceId === deviceId) {
          cleanup();
          resolve(event.newState);
        }
      };
      
      const timeoutHandler = setTimeout(() => {
        cleanup();
        reject(new Error(`Frontend update timeout for ${deviceId}`));
      }, timeout);
      
      const cleanup = () => {
        clearTimeout(timeoutHandler);
        this.eventBus.removeListener('device_state_changed', handler);
      };
      
      this.eventBus.on('device_state_changed', handler);
    });
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

/**
 * Mock Backend for sync testing
 */
class MockBackend {
  constructor(syncUtils, config = {}) {
    this.syncUtils = syncUtils;
    this.deviceStates = new Map();
    this.eventBus = syncUtils.eventBus;
  }

  async setDeviceState(deviceId, state) {
    const startTime = Date.now();
    
    // Update state
    const oldState = this.deviceStates.get(deviceId);
    this.deviceStates.set(deviceId, state);
    
    // Add to sync utilities history
    this.syncUtils.addToHistory(deviceId, {
      deviceId,
      state,
      timestamp: Date.now(),
      source: 'backend'
    });
    
    // Broadcast update
    this.syncUtils.broadcastUpdate({
      deviceId,
      state,
      timestamp: Date.now()
    });
    
    // Emit event
    this.eventBus.emit('device_state_changed', {
      deviceId,
      oldState,
      newState: state,
      timestamp: Date.now()
    });
    
    const syncTime = Date.now() - startTime;
    
    // Track metrics
    this.syncUtils.syncMetrics.backendToFrontend.push({
      deviceId,
      syncTime,
      timestamp: Date.now()
    });
    
    return {
      success: true,
      syncTime,
      state
    };
  }

  async getDeviceState(deviceId) {
    return this.deviceStates.get(deviceId);
  }

  async bulkUpdateDevices(updates) {
    return this.syncUtils.bulkUpdate(updates);
  }

  async waitForUpdate(deviceId, timeout = 50) {
    return this.syncUtils.waitForUpdate(deviceId, timeout);
  }
}

module.exports = { 
  RealtimeSyncUtilities, 
  MockFrontend, 
  MockBackend 
};