/**
 * Base Protocol Handler for RS Connect
 * Abstract base class for all protocol-specific handlers
 */

const EventEmitter = require('events');

class ProtocolHandlerBase extends EventEmitter {
  constructor(protocol, config = {}) {
    super();
    
    this.protocol = protocol;
    this.config = {
      discoveryTimeout: config.discoveryTimeout || 30000,
      commandTimeout: config.commandTimeout || 5000,
      maxRetries: config.maxRetries || 3,
      reconnectInterval: config.reconnectInterval || 10000,
      ...config
    };
    
    this.status = {
      initialized: false,
      connected: false,
      discovering: false,
      lastDiscovery: null,
      devicesFound: 0,
      errors: 0
    };
    
    this.devices = new Map();
    this.commandQueue = [];
    this.activeCommands = new Map();
  }

  /**
   * Initialize the protocol handler
   * Must be implemented by subclasses
   */
  async initialize() {
    throw new Error('initialize() must be implemented by subclass');
  }

  /**
   * Discover devices using this protocol
   * Must be implemented by subclasses
   */
  async discover() {
    throw new Error('discover() must be implemented by subclass');
  }

  /**
   * Execute command on device
   * Must be implemented by subclasses
   */
  async executeCommand(device, command) {
    throw new Error('executeCommand() must be implemented by subclass');
  }

  /**
   * Connect to protocol network/hub
   * May be overridden by subclasses
   */
  async connect() {
    this.status.connected = true;
    this.emit('connected');
  }

  /**
   * Disconnect from protocol network/hub
   * May be overridden by subclasses
   */
  async disconnect() {
    this.status.connected = false;
    this.emit('disconnected');
  }

  /**
   * Get handler status
   */
  getStatus() {
    return {
      ...this.status,
      deviceCount: this.devices.size,
      queuedCommands: this.commandQueue.length,
      activeCommands: this.activeCommands.size
    };
  }

  /**
   * Add device to handler registry
   */
  addDevice(device) {
    const deviceId = device.id || device.ieee || device.nodeId;
    this.devices.set(deviceId, device);
    this.status.devicesFound++;
    this.emit('device:added', device);
    return deviceId;
  }

  /**
   * Remove device from handler registry
   */
  removeDevice(deviceId) {
    const device = this.devices.get(deviceId);
    if (device) {
      this.devices.delete(deviceId);
      this.status.devicesFound--;
      this.emit('device:removed', device);
      return true;
    }
    return false;
  }

  /**
   * Get device by ID
   */
  getDevice(deviceId) {
    return this.devices.get(deviceId);
  }

  /**
   * Get all devices
   */
  getDevices() {
    return Array.from(this.devices.values());
  }

  /**
   * Queue command for execution
   */
  queueCommand(device, command, priority = 'normal') {
    const commandId = `${this.protocol}_cmd_${Date.now()}`;
    
    this.commandQueue.push({
      id: commandId,
      device,
      command,
      priority,
      timestamp: Date.now(),
      retries: 0
    });
    
    // Sort by priority
    this.commandQueue.sort((a, b) => {
      const priorityOrder = { high: 3, normal: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
    
    return commandId;
  }

  /**
   * Process command queue
   */
  async processCommandQueue() {
    while (this.commandQueue.length > 0) {
      const command = this.commandQueue.shift();
      
      try {
        this.activeCommands.set(command.id, command);
        await this.executeCommand(command.device, command.command);
        this.activeCommands.delete(command.id);
        
        this.emit('command:completed', command);
        
      } catch (error) {
        command.retries++;
        
        if (command.retries < this.config.maxRetries) {
          // Re-queue with exponential backoff
          setTimeout(() => {
            this.commandQueue.unshift(command);
          }, Math.pow(2, command.retries) * 1000);
        } else {
          this.activeCommands.delete(command.id);
          this.status.errors++;
          this.emit('command:failed', { command, error });
        }
      }
    }
  }

  /**
   * Start discovery process
   */
  async startDiscovery() {
    if (this.status.discovering) {
      return;
    }
    
    this.status.discovering = true;
    this.status.lastDiscovery = Date.now();
    
    this.emit('discovery:started');
    
    try {
      const devices = await this.discover();
      
      devices.forEach(device => {
        this.addDevice(device);
        this.emit('device:discovered', device);
      });
      
      this.status.discovering = false;
      this.emit('discovery:completed', { devicesFound: devices.length });
      
      return devices;
      
    } catch (error) {
      this.status.discovering = false;
      this.status.errors++;
      this.emit('discovery:error', error);
      throw error;
    }
  }

  /**
   * Stop discovery process
   */
  async stopDiscovery() {
    this.status.discovering = false;
    this.emit('discovery:stopped');
  }

  /**
   * Handle device state changes
   */
  handleDeviceStateChange(deviceId, newState) {
    const device = this.devices.get(deviceId);
    
    if (device) {
      const oldState = { ...device.state };
      device.state = { ...device.state, ...newState };
      device.lastSeen = Date.now();
      
      this.emit('device:stateChanged', device, newState, oldState);
    }
  }

  /**
   * Handle device connection status changes
   */
  handleDeviceConnectionChange(deviceId, connected) {
    const device = this.devices.get(deviceId);
    
    if (device) {
      device.connected = connected;
      device.lastSeen = Date.now();
      
      if (connected) {
        this.emit('device:connected', device);
      } else {
        this.emit('device:disconnected', device);
      }
    }
  }

  /**
   * Create timeout promise
   */
  createTimeout(ms, errorMessage = 'Operation timed out') {
    return new Promise((_, reject) => {
      setTimeout(() => reject(new Error(errorMessage)), ms);
    });
  }

  /**
   * Delay utility
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Validate device object
   */
  validateDevice(device) {
    const requiredFields = ['id', 'type', 'manufacturer'];
    
    for (const field of requiredFields) {
      if (!device[field]) {
        throw new Error(`Device missing required field: ${field}`);
      }
    }
    
    return true;
  }

  /**
   * Normalize device data
   */
  normalizeDevice(device) {
    return {
      id: device.id,
      type: device.type,
      manufacturer: device.manufacturer || 'Unknown',
      model: device.model || 'Unknown',
      name: device.name || `${device.type} ${device.id}`,
      capabilities: device.capabilities || [],
      state: device.state || {},
      connected: device.connected !== false,
      lastSeen: Date.now(),
      protocol: this.protocol,
      
      // Protocol-specific data
      protocolData: {
        ...device
      }
    };
  }

  /**
   * Log with protocol prefix
   */
  log(level, message, data = {}) {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}] [${this.protocol.toUpperCase()}]`;
    
    console[level](`${prefix} ${message}`, data);
    
    this.emit('log', { level, message, data, timestamp, protocol: this.protocol });
  }

  /**
   * Cleanup resources
   */
  async cleanup() {
    // Stop discovery if active
    if (this.status.discovering) {
      await this.stopDiscovery();
    }
    
    // Clear command queue
    this.commandQueue = [];
    this.activeCommands.clear();
    
    // Disconnect if connected
    if (this.status.connected) {
      await this.disconnect();
    }
    
    // Clear devices
    this.devices.clear();
    
    // Remove all listeners
    this.removeAllListeners();
    
    this.status = {
      initialized: false,
      connected: false,
      discovering: false,
      lastDiscovery: null,
      devicesFound: 0,
      errors: 0
    };
  }
}

module.exports = { ProtocolHandlerBase };