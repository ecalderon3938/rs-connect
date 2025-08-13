/**
 * Core Test Harness for RS Connect Integration Tests
 * Provides network control, device simulation, and performance monitoring
 */

const { exec } = require('child_process');
const { promisify } = require('util');
const os = require('os');
const WebSocket = require('ws');

const execAsync = promisify(exec);

class TestHarness {
  constructor() {
    this.devices = new Map();
    this.networkState = 'online';
    this.performanceMetrics = [];
    this.automationRules = [];
    this.wsServer = null;
    this.wsClients = new Set();
  }

  /**
   * Initialize test harness
   */
  async initialize() {
    // Start WebSocket server for real-time communication
    this.wsServer = new WebSocket.Server({ port: 3001 });
    this.wsServer.on('connection', (ws) => {
      this.wsClients.add(ws);
      ws.on('close', () => this.wsClients.delete(ws));
    });
    
    // Initialize mock devices
    this.initializeMockDevices();
    
    return this;
  }

  /**
   * Cleanup test harness
   */
  async cleanup() {
    // Restore network if disconnected
    if (this.networkState === 'offline') {
      await this.reconnectInternet();
    }
    
    // Close WebSocket connections
    this.wsClients.forEach(ws => ws.close());
    if (this.wsServer) {
      this.wsServer.close();
    }
    
    // Clear devices and rules
    this.devices.clear();
    this.automationRules = [];
    this.performanceMetrics = [];
  }

  /**
   * Initialize mock devices
   */
  initializeMockDevices() {
    const deviceTypes = [
      { id: 'light-1', type: 'light', protocol: 'zigbee', state: { on: false, brightness: 100 } },
      { id: 'thermostat-1', type: 'thermostat', protocol: 'zwave', state: { temperature: 72, mode: 'auto' } },
      { id: 'lock-1', type: 'lock', protocol: 'matter', state: { locked: true } },
      { id: 'camera-1', type: 'camera', protocol: 'wifi', state: { recording: false, motion: false } },
      { id: 'sensor-1', type: 'sensor', protocol: 'bluetooth', state: { temperature: 68, humidity: 45 } }
    ];

    deviceTypes.forEach(device => {
      this.devices.set(device.id, {
        ...device,
        lastUpdate: Date.now(),
        responseTime: 0
      });
    });
  }

  /**
   * Disconnect from internet (simulate offline mode)
   */
  async disconnectInternet() {
    if (this.networkState === 'offline') return;
    
    try {
      const platform = os.platform();
      
      if (platform === 'darwin') {
        // macOS: Turn off Wi-Fi
        await this.exec('sudo ifconfig en0 down');
        await this.exec('sudo route delete default');
      } else if (platform === 'linux') {
        // Linux: Use nmcli or ip commands
        await this.exec('sudo nmcli networking off');
      } else if (platform === 'win32') {
        // Windows: Disable network adapter
        await this.exec('netsh interface set interface "Wi-Fi" admin=disable');
      }
      
      this.networkState = 'offline';
      this.broadcastEvent({ type: 'network', status: 'offline' });
    } catch (error) {
      console.warn('Failed to disconnect internet:', error.message);
      // Simulate offline mode even if actual disconnect fails
      this.networkState = 'offline';
    }
  }

  /**
   * Reconnect to internet
   */
  async reconnectInternet() {
    if (this.networkState === 'online') return;
    
    try {
      const platform = os.platform();
      
      if (platform === 'darwin') {
        // macOS: Turn on Wi-Fi
        await this.exec('sudo ifconfig en0 up');
        await this.exec('sudo route add default 192.168.1.1');
      } else if (platform === 'linux') {
        // Linux: Use nmcli or ip commands
        await this.exec('sudo nmcli networking on');
      } else if (platform === 'win32') {
        // Windows: Enable network adapter
        await this.exec('netsh interface set interface "Wi-Fi" admin=enable');
      }
      
      this.networkState = 'online';
      this.broadcastEvent({ type: 'network', status: 'online' });
    } catch (error) {
      console.warn('Failed to reconnect internet:', error.message);
      // Simulate online mode even if actual reconnect fails
      this.networkState = 'online';
    }
  }

  /**
   * Execute command with error handling
   */
  async exec(command) {
    try {
      const { stdout, stderr } = await execAsync(command);
      if (stderr) console.warn('Command warning:', stderr);
      return stdout;
    } catch (error) {
      throw new Error(`Command failed: ${error.message}`);
    }
  }

  /**
   * Control device
   */
  async controlDevice(deviceId, action, value = null) {
    const startTime = Date.now();
    const device = this.devices.get(deviceId);
    
    if (!device) {
      throw new Error(`Device ${deviceId} not found`);
    }
    
    // Simulate network delay if online
    if (this.networkState === 'online') {
      await this.delay(Math.random() * 50 + 10); // 10-60ms delay
    }
    
    // Update device state
    switch (action) {
      case 'toggle':
        if (device.type === 'light') {
          device.state.on = !device.state.on;
        }
        break;
      case 'set':
        if (value !== null) {
          Object.assign(device.state, value);
        }
        break;
      case 'lock':
        if (device.type === 'lock') {
          device.state.locked = true;
        }
        break;
      case 'unlock':
        if (device.type === 'lock') {
          device.state.locked = false;
        }
        break;
    }
    
    device.lastUpdate = Date.now();
    device.responseTime = Date.now() - startTime;
    
    // Record performance metric
    this.performanceMetrics.push({
      operation: `device.${action}`,
      deviceId,
      responseTime: device.responseTime,
      timestamp: Date.now()
    });
    
    // Broadcast state change
    this.broadcastEvent({
      type: 'deviceUpdate',
      device: deviceId,
      state: device.state,
      responseTime: device.responseTime
    });
    
    // Process automation rules
    await this.processAutomationRules(deviceId, device.state);
    
    return {
      success: true,
      device: deviceId,
      state: device.state,
      responseTime: device.responseTime
    };
  }

  /**
   * Get device state
   */
  getDeviceState(deviceId) {
    const device = this.devices.get(deviceId);
    if (!device) {
      throw new Error(`Device ${deviceId} not found`);
    }
    return { ...device.state };
  }

  /**
   * Create automation rule
   */
  createAutomation(rule) {
    const automation = {
      id: `automation-${Date.now()}`,
      trigger: rule.trigger,
      action: rule.action,
      enabled: true,
      createdAt: Date.now()
    };
    
    this.automationRules.push(automation);
    return automation;
  }

  /**
   * Process automation rules
   */
  async processAutomationRules(deviceId, state) {
    const startTime = Date.now();
    
    for (const rule of this.automationRules) {
      if (!rule.enabled) continue;
      
      // Check if trigger matches
      if (rule.trigger.device === deviceId) {
        const triggerMatch = this.evaluateTrigger(rule.trigger, state);
        
        if (triggerMatch) {
          // Execute action
          await this.executeAutomationAction(rule.action);
          
          // Record automation execution
          this.performanceMetrics.push({
            operation: 'automation.execute',
            ruleId: rule.id,
            responseTime: Date.now() - startTime,
            timestamp: Date.now()
          });
        }
      }
    }
  }

  /**
   * Evaluate automation trigger
   */
  evaluateTrigger(trigger, state) {
    switch (trigger.condition) {
      case 'equals':
        return state[trigger.property] === trigger.value;
      case 'greater':
        return state[trigger.property] > trigger.value;
      case 'less':
        return state[trigger.property] < trigger.value;
      case 'changed':
        return true; // Simplified - always trigger on change
      default:
        return false;
    }
  }

  /**
   * Execute automation action
   */
  async executeAutomationAction(action) {
    switch (action.type) {
      case 'device':
        await this.controlDevice(action.device, action.command, action.value);
        break;
      case 'scene':
        // Execute multiple device actions
        for (const deviceAction of action.devices) {
          await this.controlDevice(deviceAction.id, deviceAction.command, deviceAction.value);
        }
        break;
      case 'notification':
        // Simulate notification
        this.broadcastEvent({
          type: 'notification',
          message: action.message,
          timestamp: Date.now()
        });
        break;
    }
  }

  /**
   * Broadcast event to WebSocket clients
   */
  broadcastEvent(event) {
    const message = JSON.stringify(event);
    this.wsClients.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    });
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics() {
    if (this.performanceMetrics.length === 0) {
      return {
        count: 0,
        average: 0,
        min: 0,
        max: 0,
        p50: 0,
        p95: 0,
        p99: 0
      };
    }
    
    const times = this.performanceMetrics.map(m => m.responseTime).sort((a, b) => a - b);
    const count = times.length;
    const sum = times.reduce((a, b) => a + b, 0);
    
    return {
      count,
      average: sum / count,
      min: times[0],
      max: times[count - 1],
      p50: times[Math.floor(count * 0.5)],
      p95: times[Math.floor(count * 0.95)],
      p99: times[Math.floor(count * 0.99)]
    };
  }

  /**
   * Reset performance metrics
   */
  resetPerformanceMetrics() {
    this.performanceMetrics = [];
  }

  /**
   * Simulate device failure
   */
  simulateDeviceFailure(deviceId) {
    const device = this.devices.get(deviceId);
    if (device) {
      device.state = { error: 'Device offline' };
      device.lastUpdate = Date.now();
      this.broadcastEvent({
        type: 'deviceFailure',
        device: deviceId,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Restore device
   */
  restoreDevice(deviceId) {
    const device = this.devices.get(deviceId);
    if (device) {
      // Restore to default state
      this.initializeMockDevices();
      this.broadcastEvent({
        type: 'deviceRestored',
        device: deviceId,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Delay helper
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Measure operation time
   */
  async measureOperation(operation) {
    const startTime = Date.now();
    const result = await operation();
    const responseTime = Date.now() - startTime;
    
    this.performanceMetrics.push({
      operation: 'custom',
      responseTime,
      timestamp: Date.now()
    });
    
    return { result, responseTime };
  }
}

module.exports = { TestHarness };