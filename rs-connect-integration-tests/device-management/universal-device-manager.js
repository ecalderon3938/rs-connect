/**
 * Universal Device Manager for RS Connect
 * Single interface for managing all smart home device protocols
 */

const EventEmitter = require('events');
const crypto = require('crypto');

class UniversalDeviceManager extends EventEmitter {
  constructor(config = {}) {
    super();
    
    this.config = {
      discoveryTimeout: config.discoveryTimeout || 60000, // 1 minute
      commandTimeout: config.commandTimeout || 10000, // 10 seconds
      maxRetries: config.maxRetries || 3,
      batchSize: config.batchSize || 10,
      enableAutoDiscovery: config.enableAutoDiscovery !== false,
      protocolPriority: config.protocolPriority || ['matter', 'zigbee', 'zwave', 'wifi', 'thread', 'proprietary'],
      ...config
    };
    
    // Protocol handlers map
    this.protocolHandlers = new Map();
    
    // Device registry
    this.devices = new Map();
    this.devicesByProtocol = new Map();
    this.devicesByType = new Map();
    this.devicesByRoom = new Map();
    
    // Discovery and control state
    this.discoveryState = {
      active: false,
      startTime: null,
      protocolsScanned: new Set(),
      devicesFound: 0
    };
    
    this.commandQueue = [];
    this.activeCommands = new Map();
    
    // Performance metrics
    this.metrics = {
      totalDevices: 0,
      protocolDistribution: {},
      averageResponseTime: 0,
      successRate: 0,
      discoveryRate: 0
    };
    
    this.initialize();
  }

  async initialize() {
    // Initialize protocol handlers
    await this.initializeProtocolHandlers();
    
    // Setup device translation layer
    this.setupDeviceTranslation();
    
    // Start auto-discovery if enabled
    if (this.config.enableAutoDiscovery) {
      await this.startAutoDiscovery();
    }
    
    // Setup command processing
    this.setupCommandProcessing();
    
    this.emit('manager:initialized');
  }

  /**
   * Initialize all protocol handlers
   */
  async initializeProtocolHandlers() {
    const { ZigbeeHandler } = require('./protocols/zigbee-handler');
    const { ZWaveHandler } = require('./protocols/zwave-handler');
    const { MatterHandler } = require('./protocols/matter-handler');
    const { ThreadHandler } = require('./protocols/thread-handler');
    const { WiFiHandler } = require('./protocols/wifi-handler');
    const { ProprietaryHandler } = require('./protocols/proprietary-handler');
    
    const handlers = {
      'zigbee': new ZigbeeHandler(this.config.zigbee),
      'zwave': new ZWaveHandler(this.config.zwave),
      'matter': new MatterHandler(this.config.matter),
      'thread': new ThreadHandler(this.config.thread),
      'wifi': new WiFiHandler(this.config.wifi),
      'proprietary': new ProprietaryHandler(this.config.proprietary)
    };
    
    // Initialize each handler
    for (const [protocol, handler] of Object.entries(handlers)) {
      try {
        await handler.initialize();
        this.protocolHandlers.set(protocol, handler);
        
        // Setup event listeners
        this.setupProtocolHandlerEvents(protocol, handler);
        
        console.log(`✅ ${protocol} handler initialized`);
      } catch (error) {
        console.error(`❌ Failed to initialize ${protocol} handler:`, error);
        this.emit('handler:error', { protocol, error });
      }
    }
  }

  /**
   * Setup event listeners for protocol handlers
   */
  setupProtocolHandlerEvents(protocol, handler) {
    handler.on('device:discovered', (device) => {
      this.handleDeviceDiscovered(protocol, device);
    });
    
    handler.on('device:connected', (device) => {
      this.handleDeviceConnected(protocol, device);
    });
    
    handler.on('device:disconnected', (device) => {
      this.handleDeviceDisconnected(protocol, device);
    });
    
    handler.on('device:stateChanged', (device, state) => {
      this.handleDeviceStateChanged(protocol, device, state);
    });
    
    handler.on('error', (error) => {
      this.emit('protocol:error', { protocol, error });
    });
  }

  /**
   * Discover devices across all protocols
   */
  async discoverAllDevices(options = {}) {
    if (this.discoveryState.active) {
      throw new Error('Discovery already in progress');
    }
    
    this.discoveryState = {
      active: true,
      startTime: Date.now(),
      protocolsScanned: new Set(),
      devicesFound: 0
    };
    
    const {
      protocols = Array.from(this.protocolHandlers.keys()),
      timeout = this.config.discoveryTimeout,
      parallel = true
    } = options;
    
    this.emit('discovery:started', { protocols, timeout });
    
    try {
      let allDevices = [];
      
      if (parallel) {
        // Discover across all protocols in parallel
        const discoveryPromises = protocols.map(protocol => 
          this.discoverProtocolDevices(protocol, timeout)
        );
        
        const results = await Promise.allSettled(discoveryPromises);
        
        results.forEach((result, index) => {
          const protocol = protocols[index];
          if (result.status === 'fulfilled') {
            allDevices.push(...result.value);
            this.discoveryState.protocolsScanned.add(protocol);
          } else {
            console.error(`Discovery failed for ${protocol}:`, result.reason);
          }
        });
      } else {
        // Discover sequentially based on protocol priority
        const prioritizedProtocols = this.prioritizeProtocols(protocols);
        
        for (const protocol of prioritizedProtocols) {
          try {
            const devices = await this.discoverProtocolDevices(protocol, timeout / protocols.length);
            allDevices.push(...devices);
            this.discoveryState.protocolsScanned.add(protocol);
          } catch (error) {
            console.error(`Discovery failed for ${protocol}:`, error);
          }
        }
      }
      
      // Process and deduplicate discovered devices
      allDevices = await this.processDiscoveredDevices(allDevices);
      
      this.discoveryState.devicesFound = allDevices.length;
      this.discoveryState.active = false;
      
      const duration = Date.now() - this.discoveryState.startTime;
      
      this.emit('discovery:completed', {
        devices: allDevices,
        duration,
        protocolsScanned: Array.from(this.discoveryState.protocolsScanned),
        devicesFound: allDevices.length
      });
      
      return allDevices;
      
    } catch (error) {
      this.discoveryState.active = false;
      this.emit('discovery:error', { error });
      throw error;
    }
  }

  /**
   * Discover devices for specific protocol
   */
  async discoverProtocolDevices(protocol, timeout) {
    const handler = this.protocolHandlers.get(protocol);
    
    if (!handler) {
      throw new Error(`Protocol handler not found: ${protocol}`);
    }
    
    this.emit('protocol:discovery:started', { protocol });
    
    try {
      const devices = await Promise.race([
        handler.discover(),
        this.createTimeoutPromise(timeout, `Discovery timeout for ${protocol}`)
      ]);
      
      this.emit('protocol:discovery:completed', { 
        protocol, 
        devicesFound: devices.length 
      });
      
      return devices.map(device => ({
        ...device,
        protocol,
        discoveredAt: Date.now(),
        managerId: this.generateDeviceId(device, protocol)
      }));
      
    } catch (error) {
      this.emit('protocol:discovery:error', { protocol, error });
      throw error;
    }
  }

  /**
   * Process and deduplicate discovered devices
   */
  async processDiscoveredDevices(devices) {
    const uniqueDevices = new Map();
    const duplicateDevices = [];
    
    for (const device of devices) {
      const fingerprint = this.generateDeviceFingerprint(device);
      
      if (uniqueDevices.has(fingerprint)) {
        // Handle duplicate device found across protocols
        const existing = uniqueDevices.get(fingerprint);
        const merged = await this.mergeDeviceData(existing, device);
        uniqueDevices.set(fingerprint, merged);
        duplicateDevices.push({ existing, duplicate: device });
      } else {
        // Add device capabilities and metadata
        const enrichedDevice = await this.enrichDeviceData(device);
        uniqueDevices.set(fingerprint, enrichedDevice);
        
        // Register device
        await this.registerDevice(enrichedDevice);
      }
    }
    
    if (duplicateDevices.length > 0) {
      this.emit('devices:duplicatesFound', { duplicates: duplicateDevices });
    }
    
    return Array.from(uniqueDevices.values());
  }

  /**
   * Universal device control method
   */
  async controlDevice(deviceId, command, options = {}) {
    const device = this.devices.get(deviceId);
    
    if (!device) {
      throw new Error(`Device not found: ${deviceId}`);
    }
    
    const {
      timeout = this.config.commandTimeout,
      retry = true,
      priority = 'normal'
    } = options;
    
    const commandId = this.generateCommandId();
    const commandData = {
      id: commandId,
      deviceId,
      command,
      options,
      timestamp: Date.now(),
      priority,
      retries: 0,
      maxRetries: retry ? this.config.maxRetries : 0
    };
    
    this.emit('command:queued', { commandId, deviceId, command });
    
    try {
      // Translate command to device-specific format
      const translatedCommand = await this.translateCommand(device, command);
      
      // Get protocol handler
      const handler = this.protocolHandlers.get(device.protocol);
      
      if (!handler) {
        throw new Error(`Protocol handler not available: ${device.protocol}`);
      }
      
      // Execute command with timeout
      this.activeCommands.set(commandId, commandData);
      
      const startTime = Date.now();
      
      const result = await Promise.race([
        handler.executeCommand(device, translatedCommand),
        this.createTimeoutPromise(timeout, `Command timeout for device ${deviceId}`)
      ]);
      
      const responseTime = Date.now() - startTime;
      
      // Update device state if command was successful
      if (result.success && result.newState) {
        // Translate protocol-specific state to universal format
        const universalState = this.deviceTranslator.translateState(device, result.newState);
        await this.updateDeviceState(deviceId, universalState);
      }
      
      // Update metrics
      this.updateCommandMetrics(responseTime, true);
      
      this.activeCommands.delete(commandId);
      
      this.emit('command:completed', {
        commandId,
        deviceId,
        command,
        result,
        responseTime
      });
      
      return result;
      
    } catch (error) {
      // Handle retry logic
      if (retry && commandData.retries < commandData.maxRetries) {
        commandData.retries++;
        console.log(`Retrying command ${commandId}, attempt ${commandData.retries}`);
        
        // Exponential backoff
        const delay = Math.pow(2, commandData.retries) * 1000;
        await this.delay(delay);
        
        return this.controlDevice(deviceId, command, { ...options, retry: false });
      }
      
      this.updateCommandMetrics(Date.now() - commandData.timestamp, false);
      this.activeCommands.delete(commandId);
      
      this.emit('command:failed', {
        commandId,
        deviceId,
        command,
        error,
        retries: commandData.retries
      });
      
      throw error;
    }
  }

  /**
   * Batch control multiple devices
   */
  async controlDevices(commands, options = {}) {
    const {
      parallel = true,
      batchSize = this.config.batchSize,
      stopOnError = false
    } = options;
    
    if (parallel) {
      // Execute commands in parallel with batch size limit
      const results = [];
      
      for (let i = 0; i < commands.length; i += batchSize) {
        const batch = commands.slice(i, i + batchSize);
        
        const batchPromises = batch.map(({ deviceId, command, options }) =>
          this.controlDevice(deviceId, command, options).catch(error => ({
            error,
            deviceId,
            command
          }))
        );
        
        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults);
        
        // Stop on first error if configured
        if (stopOnError && batchResults.some(r => r.error)) {
          break;
        }
      }
      
      return results;
    } else {
      // Execute commands sequentially
      const results = [];
      
      for (const { deviceId, command, options: cmdOptions } of commands) {
        try {
          const result = await this.controlDevice(deviceId, command, cmdOptions);
          results.push(result);
        } catch (error) {
          results.push({ error, deviceId, command });
          
          if (stopOnError) {
            break;
          }
        }
      }
      
      return results;
    }
  }

  /**
   * Get device by ID
   */
  getDevice(deviceId) {
    return this.devices.get(deviceId);
  }

  /**
   * Get devices by criteria
   */
  getDevices(criteria = {}) {
    let devices = Array.from(this.devices.values());
    
    if (criteria.protocol) {
      devices = devices.filter(d => d.protocol === criteria.protocol);
    }
    
    if (criteria.type) {
      devices = devices.filter(d => d.type === criteria.type);
    }
    
    if (criteria.room) {
      devices = devices.filter(d => d.room === criteria.room);
    }
    
    if (criteria.manufacturer) {
      devices = devices.filter(d => d.manufacturer === criteria.manufacturer);
    }
    
    if (criteria.capabilities) {
      devices = devices.filter(d => 
        criteria.capabilities.every(cap => d.capabilities?.includes(cap))
      );
    }
    
    if (criteria.online !== undefined) {
      devices = devices.filter(d => d.online === criteria.online);
    }
    
    return devices;
  }

  /**
   * Get devices by protocol
   */
  getDevicesByProtocol(protocol) {
    return this.devicesByProtocol.get(protocol) || [];
  }

  /**
   * Get devices by type
   */
  getDevicesByType(type) {
    return this.devicesByType.get(type) || [];
  }

  /**
   * Get devices by room
   */
  getDevicesByRoom(room) {
    return this.devicesByRoom.get(room) || [];
  }

  /**
   * Register a new device
   */
  async registerDevice(device) {
    const deviceId = device.managerId || this.generateDeviceId(device, device.protocol);
    
    // Add manager metadata
    const managedDevice = {
      ...device,
      id: deviceId,
      registeredAt: Date.now(),
      lastSeen: Date.now(),
      online: true,
      responseTime: null,
      errorCount: 0,
      commandCount: 0
    };
    
    // Store in main registry
    this.devices.set(deviceId, managedDevice);
    
    // Store in protocol registry
    if (!this.devicesByProtocol.has(device.protocol)) {
      this.devicesByProtocol.set(device.protocol, []);
    }
    this.devicesByProtocol.get(device.protocol).push(managedDevice);
    
    // Store in type registry
    if (device.type) {
      if (!this.devicesByType.has(device.type)) {
        this.devicesByType.set(device.type, []);
      }
      this.devicesByType.get(device.type).push(managedDevice);
    }
    
    // Store in room registry
    if (device.room) {
      if (!this.devicesByRoom.has(device.room)) {
        this.devicesByRoom.set(device.room, []);
      }
      this.devicesByRoom.get(device.room).push(managedDevice);
    }
    
    this.metrics.totalDevices++;
    this.updateProtocolDistribution();
    
    this.emit('device:registered', { deviceId, device: managedDevice });
    
    return managedDevice;
  }

  /**
   * Update device state
   */
  async updateDeviceState(deviceId, newState) {
    const device = this.devices.get(deviceId);
    
    if (!device) {
      throw new Error(`Device not found: ${deviceId}`);
    }
    
    const oldState = { ...device.state };
    device.state = { ...device.state, ...newState };
    device.lastSeen = Date.now();
    device.online = true;
    
    this.emit('device:stateChanged', {
      deviceId,
      device,
      oldState,
      newState: device.state
    });
    
    return device;
  }

  /**
   * Remove device
   */
  async removeDevice(deviceId) {
    const device = this.devices.get(deviceId);
    
    if (!device) {
      return false;
    }
    
    // Remove from main registry
    this.devices.delete(deviceId);
    
    // Remove from protocol registry
    const protocolDevices = this.devicesByProtocol.get(device.protocol);
    if (protocolDevices) {
      const index = protocolDevices.findIndex(d => d.id === deviceId);
      if (index !== -1) {
        protocolDevices.splice(index, 1);
      }
    }
    
    // Remove from type registry
    if (device.type) {
      const typeDevices = this.devicesByType.get(device.type);
      if (typeDevices) {
        const index = typeDevices.findIndex(d => d.id === deviceId);
        if (index !== -1) {
          typeDevices.splice(index, 1);
        }
      }
    }
    
    // Remove from room registry
    if (device.room) {
      const roomDevices = this.devicesByRoom.get(device.room);
      if (roomDevices) {
        const index = roomDevices.findIndex(d => d.id === deviceId);
        if (index !== -1) {
          roomDevices.splice(index, 1);
        }
      }
    }
    
    this.metrics.totalDevices--;
    this.updateProtocolDistribution();
    
    this.emit('device:removed', { deviceId, device });
    
    return true;
  }

  /**
   * Get manager statistics
   */
  getStatistics() {
    const activeCommands = this.activeCommands.size;
    const queuedCommands = this.commandQueue.length;
    
    return {
      devices: {
        total: this.metrics.totalDevices,
        online: Array.from(this.devices.values()).filter(d => d.online).length,
        byProtocol: this.metrics.protocolDistribution,
        byType: this.getDeviceTypeDistribution(),
        byRoom: this.getDeviceRoomDistribution()
      },
      
      commands: {
        active: activeCommands,
        queued: queuedCommands,
        averageResponseTime: this.metrics.averageResponseTime,
        successRate: this.metrics.successRate
      },
      
      discovery: {
        lastDiscovery: this.discoveryState.startTime,
        protocolsEnabled: this.protocolHandlers.size,
        discoveryRate: this.metrics.discoveryRate
      },
      
      protocols: Array.from(this.protocolHandlers.keys()).map(protocol => ({
        protocol,
        enabled: true,
        devices: this.getDevicesByProtocol(protocol).length,
        handler: this.protocolHandlers.get(protocol).getStatus()
      }))
    };
  }

  // Event handlers
  handleDeviceDiscovered(protocol, device) {
    this.emit('device:discovered', { protocol, device });
  }

  handleDeviceConnected(protocol, device) {
    const managedDevice = this.devices.get(device.id);
    if (managedDevice) {
      managedDevice.online = true;
      managedDevice.lastSeen = Date.now();
    }
    
    this.emit('device:connected', { protocol, device });
  }

  handleDeviceDisconnected(protocol, device) {
    const managedDevice = this.devices.get(device.id);
    if (managedDevice) {
      managedDevice.online = false;
    }
    
    this.emit('device:disconnected', { protocol, device });
  }

  handleDeviceStateChanged(protocol, device, state) {
    this.updateDeviceState(device.id, state);
  }

  // Helper methods
  generateDeviceId(device, protocol) {
    const identifier = device.ieee || device.nodeId || device.mac || device.id || 'unknown';
    return `${protocol}_${identifier}_${crypto.randomBytes(4).toString('hex')}`;
  }

  generateCommandId() {
    return `cmd_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  }

  generateDeviceFingerprint(device) {
    const identifiers = [
      device.ieee,
      device.nodeId,
      device.mac,
      device.manufacturer,
      device.model,
      device.type
    ].filter(Boolean).join('_');
    
    return crypto.createHash('md5').update(identifiers).digest('hex');
  }

  async enrichDeviceData(device) {
    // Add device capabilities and metadata
    return {
      ...device,
      capabilities: await this.detectDeviceCapabilities(device),
      metadata: await this.getDeviceMetadata(device),
      supportedCommands: await this.getSupportedCommands(device)
    };
  }

  async mergeDeviceData(existing, duplicate) {
    // Merge device data from multiple protocols
    return {
      ...existing,
      protocols: [...(existing.protocols || [existing.protocol]), duplicate.protocol],
      capabilities: [...new Set([...(existing.capabilities || []), ...(duplicate.capabilities || [])])],
      alternativeIds: [...(existing.alternativeIds || []), duplicate.id]
    };
  }

  prioritizeProtocols(protocols) {
    return protocols.sort((a, b) => {
      const priorityA = this.config.protocolPriority.indexOf(a);
      const priorityB = this.config.protocolPriority.indexOf(b);
      return priorityA - priorityB;
    });
  }

  createTimeoutPromise(timeout, message) {
    return new Promise((_, reject) => {
      setTimeout(() => reject(new Error(message)), timeout);
    });
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  updateCommandMetrics(responseTime, success) {
    // Update performance metrics
    const currentAvg = this.metrics.averageResponseTime;
    this.metrics.averageResponseTime = (currentAvg + responseTime) / 2;
    
    // Update success rate (simplified)
    this.metrics.successRate = success ? 
      Math.min(1, this.metrics.successRate + 0.01) :
      Math.max(0, this.metrics.successRate - 0.01);
  }

  updateProtocolDistribution() {
    this.metrics.protocolDistribution = {};
    
    for (const [protocol, devices] of this.devicesByProtocol.entries()) {
      this.metrics.protocolDistribution[protocol] = devices.length;
    }
  }

  getDeviceTypeDistribution() {
    const distribution = {};
    
    for (const [type, devices] of this.devicesByType.entries()) {
      distribution[type] = devices.length;
    }
    
    return distribution;
  }

  getDeviceRoomDistribution() {
    const distribution = {};
    
    for (const [room, devices] of this.devicesByRoom.entries()) {
      distribution[room] = devices.length;
    }
    
    return distribution;
  }

  // Device translation implementation
  setupDeviceTranslation() {
    const { DeviceTranslator } = require('./device-translator');
    this.deviceTranslator = new DeviceTranslator();
    
    this.log('info', 'Device translation layer initialized');
  }

  async startAutoDiscovery() {
    // Start automatic device discovery
    setInterval(async () => {
      try {
        await this.discoverAllDevices({ timeout: 30000 });
      } catch (error) {
        console.error('Auto-discovery failed:', error);
      }
    }, 5 * 60 * 1000); // Every 5 minutes
  }

  setupCommandProcessing() {
    // Setup command queue processing
  }

  async translateCommand(device, command) {
    // Validate command parameters
    const validationErrors = this.deviceTranslator.validateCommand(command);
    if (validationErrors.length > 0) {
      throw new Error(`Command validation failed: ${validationErrors.join(', ')}`);
    }
    
    // Check if command is supported by device
    if (!this.deviceTranslator.isCommandSupported(device, command)) {
      throw new Error(`Command ${command.type} not supported by device ${device.id}`);
    }
    
    // Translate command to protocol-specific format
    const translatedCommand = this.deviceTranslator.translateCommand(device, command);
    
    this.log('debug', 'Command translated successfully', {
      deviceId: device.id,
      protocol: device.protocol,
      originalCommand: command,
      translatedCommand: translatedCommand.protocolCommand
    });
    
    return translatedCommand.protocolCommand;
  }

  async detectDeviceCapabilities(device) {
    // Detect device capabilities
    return device.capabilities || [];
  }

  async getDeviceMetadata(device) {
    // Get additional device metadata
    return {};
  }

  async getSupportedCommands(device) {
    // Get supported commands for device using translator
    return this.deviceTranslator.getSupportedCommands(device);
  }
}

module.exports = { UniversalDeviceManager };