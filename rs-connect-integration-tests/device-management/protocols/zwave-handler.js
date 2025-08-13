/**
 * Z-Wave Protocol Handler for RS Connect
 * Handles Z-Wave device discovery, control, and management
 */

const { ProtocolHandlerBase } = require('./protocol-handler-base');

class ZWaveHandler extends ProtocolHandlerBase {
  constructor(config = {}) {
    super('zwave', {
      homeId: config.homeId || null,
      nodeId: config.nodeId || 1, // Controller node ID
      frequency: config.frequency || 'US', // US, EU, AU, etc.
      networkKey: config.networkKey,
      securityEnabled: config.securityEnabled !== false,
      enableSIS: config.enableSIS !== false, // SUC/SIS functionality
      ...config
    });
    
    this.controller = null;
    this.network = {
      homeId: this.config.homeId,
      nodeId: this.config.nodeId,
      frequency: this.config.frequency,
      networkKey: this.config.networkKey || this.generateNetworkKey()
    };
    
    // Z-Wave command classes
    this.commandClasses = {
      0x20: 'COMMAND_CLASS_BASIC',
      0x25: 'COMMAND_CLASS_SWITCH_BINARY',
      0x26: 'COMMAND_CLASS_SWITCH_MULTILEVEL',
      0x27: 'COMMAND_CLASS_SWITCH_ALL',
      0x2B: 'COMMAND_CLASS_SCENE_ACTIVATION',
      0x2C: 'COMMAND_CLASS_SCENE_ACTUATOR_CONF',
      0x30: 'COMMAND_CLASS_SENSOR_BINARY',
      0x31: 'COMMAND_CLASS_SENSOR_MULTILEVEL',
      0x32: 'COMMAND_CLASS_METER',
      0x33: 'COMMAND_CLASS_SWITCH_COLOR',
      0x40: 'COMMAND_CLASS_THERMOSTAT_MODE',
      0x43: 'COMMAND_CLASS_THERMOSTAT_SETPOINT',
      0x46: 'COMMAND_CLASS_CLIMATE_CONTROL_SCHEDULE',
      0x70: 'COMMAND_CLASS_CONFIGURATION',
      0x71: 'COMMAND_CLASS_NOTIFICATION',
      0x72: 'COMMAND_CLASS_MANUFACTURER_SPECIFIC',
      0x73: 'COMMAND_CLASS_POWERLEVEL',
      0x80: 'COMMAND_CLASS_BATTERY',
      0x84: 'COMMAND_CLASS_WAKE_UP',
      0x85: 'COMMAND_CLASS_ASSOCIATION',
      0x86: 'COMMAND_CLASS_VERSION',
      0x9F: 'COMMAND_CLASS_SECURITY'
    };
    
    // Device types mapping
    this.deviceTypes = {
      0x01: 'controller',
      0x02: 'static_controller',
      0x03: 'slave',
      0x04: 'routing_slave',
      0x08: 'switch_binary',
      0x09: 'switch_multilevel',
      0x10: 'sensor_binary',
      0x11: 'sensor_multilevel',
      0x12: 'water_control',
      0x15: 'meter_pulse',
      0x16: 'meter',
      0x17: 'entry_control',
      0x18: 'semi_interoperable',
      0x20: 'sensor_alarm',
      0x21: 'non_interoperable'
    };
  }

  /**
   * Initialize Z-Wave controller
   */
  async initialize() {
    this.log('info', 'Initializing Z-Wave controller');
    
    try {
      // Initialize controller hardware
      await this.initializeController();
      
      // Start network
      await this.startNetwork();
      
      // Setup event listeners
      this.setupEventListeners();
      
      // Set controller as SUC/SIS if enabled
      if (this.config.enableSIS) {
        await this.enableSIS();
      }
      
      this.status.initialized = true;
      this.status.connected = true;
      
      this.log('info', 'Z-Wave controller initialized successfully', {
        homeId: this.network.homeId,
        nodeId: this.network.nodeId,
        frequency: this.network.frequency
      });
      
      this.emit('initialized');
      
    } catch (error) {
      this.status.errors++;
      this.log('error', 'Failed to initialize Z-Wave controller', { error: error.message });
      throw error;
    }
  }

  /**
   * Discover Z-Wave devices on the network
   */
  async discover() {
    this.log('info', 'Starting Z-Wave device discovery');
    
    if (!this.status.connected) {
      throw new Error('Z-Wave controller not connected');
    }
    
    const discoveredDevices = [];
    
    try {
      // Get existing network nodes
      const networkNodes = await this.getNetworkNodes();
      
      for (const node of networkNodes) {
        try {
          const normalizedDevice = await this.processZWaveNode(node);
          if (normalizedDevice) {
            discoveredDevices.push(normalizedDevice);
          }
        } catch (error) {
          this.log('warn', `Failed to process node ${node.nodeId}`, { error: error.message });
        }
      }
      
      // Start inclusion mode for new devices if requested
      if (this.config.enableInclusion) {
        await this.startInclusionMode();
      }
      
      this.log('info', 'Z-Wave discovery completed', { devicesFound: discoveredDevices.length });
      
      return discoveredDevices;
      
    } catch (error) {
      this.status.errors++;
      this.log('error', 'Z-Wave discovery failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Execute command on Z-Wave device
   */
  async executeCommand(device, command) {
    this.log('debug', 'Executing Z-Wave command', { 
      deviceId: device.id, 
      command: command.type 
    });
    
    const startTime = Date.now();
    
    try {
      let result;
      
      switch (command.type) {
        case 'on_off':
          result = await this.executeOnOffCommand(device, command);
          break;
          
        case 'level':
          result = await this.executeLevelCommand(device, command);
          break;
          
        case 'color':
          result = await this.executeColorCommand(device, command);
          break;
          
        case 'thermostat':
          result = await this.executeThermostatCommand(device, command);
          break;
          
        case 'sensor':
          result = await this.executeSensorCommand(device, command);
          break;
          
        case 'configuration':
          result = await this.executeConfigurationCommand(device, command);
          break;
          
        default:
          result = await this.executeGenericCommand(device, command);
      }
      
      const responseTime = Date.now() - startTime;
      
      this.log('debug', 'Z-Wave command executed successfully', {
        deviceId: device.id,
        command: command.type,
        responseTime
      });
      
      return {
        success: true,
        responseTime,
        result,
        newState: result.newState
      };
      
    } catch (error) {
      const responseTime = Date.now() - startTime;
      this.status.errors++;
      
      this.log('error', 'Z-Wave command failed', {
        deviceId: device.id,
        command: command.type,
        error: error.message,
        responseTime
      });
      
      throw error;
    }
  }

  /**
   * Execute On/Off command
   */
  async executeOnOffCommand(device, command) {
    const nodeId = device.zwaveData.nodeId;
    const commandClass = 0x25; // SWITCH_BINARY
    
    if (!this.hasCommandClass(device, commandClass)) {
      throw new Error('Device does not support Binary Switch command class');
    }
    
    const value = command.value ? 0xFF : 0x00;
    
    // Send Z-Wave command
    await this.sendZWaveCommand(nodeId, commandClass, 'SET', [value]);
    
    // Read back state to confirm
    const newState = await this.sendZWaveCommand(nodeId, commandClass, 'GET', []);
    
    return {
      success: true,
      newState: { on: newState.value > 0 }
    };
  }

  /**
   * Execute Level Control command
   */
  async executeLevelCommand(device, command) {
    const nodeId = device.zwaveData.nodeId;
    const commandClass = 0x26; // SWITCH_MULTILEVEL
    
    if (!this.hasCommandClass(device, commandClass)) {
      throw new Error('Device does not support Multilevel Switch command class');
    }
    
    const level = Math.round((command.value / 100) * 99); // Convert percentage to Z-Wave level
    const duration = command.duration || 0xFF; // Default duration
    
    // Send move to level command
    await this.sendZWaveCommand(nodeId, commandClass, 'SET', [level, duration]);
    
    // Read back level
    const newLevel = await this.sendZWaveCommand(nodeId, commandClass, 'GET', []);
    
    return {
      success: true,
      newState: { 
        level: Math.round((newLevel.value / 99) * 100),
        on: newLevel.value > 0
      }
    };
  }

  /**
   * Execute Color Control command
   */
  async executeColorCommand(device, command) {
    const nodeId = device.zwaveData.nodeId;
    const commandClass = 0x33; // SWITCH_COLOR
    
    if (!this.hasCommandClass(device, commandClass)) {
      throw new Error('Device does not support Color Switch command class');
    }
    
    let result = { success: true, newState: {} };
    
    if (command.red !== undefined || command.green !== undefined || command.blue !== undefined) {
      // Set RGB color
      const red = command.red || 0;
      const green = command.green || 0;
      const blue = command.blue || 0;
      const duration = command.duration || 0;
      
      await this.sendZWaveCommand(nodeId, commandClass, 'SET', [
        0x02, red,    // Red component
        0x03, green,  // Green component
        0x04, blue,   // Blue component
        duration
      ]);
      
      result.newState = { red, green, blue };
    }
    
    if (command.warmWhite !== undefined || command.coldWhite !== undefined) {
      // Set white color temperature
      const warmWhite = command.warmWhite || 0;
      const coldWhite = command.coldWhite || 0;
      const duration = command.duration || 0;
      
      await this.sendZWaveCommand(nodeId, commandClass, 'SET', [
        0x00, warmWhite,  // Warm white
        0x01, coldWhite,  // Cold white
        duration
      ]);
      
      result.newState.warmWhite = warmWhite;
      result.newState.coldWhite = coldWhite;
    }
    
    return result;
  }

  /**
   * Execute Thermostat command
   */
  async executeThermostatCommand(device, command) {
    const nodeId = device.zwaveData.nodeId;
    const result = { success: true, newState: {} };
    
    if (command.setpoint !== undefined) {
      const setpointClass = 0x43; // THERMOSTAT_SETPOINT
      
      if (!this.hasCommandClass(device, setpointClass)) {
        throw new Error('Device does not support Thermostat Setpoint command class');
      }
      
      const setpointType = command.mode === 'cool' ? 0x02 : 0x01; // Cooling/Heating
      const temperature = Math.round(command.setpoint * 100); // Centidegrees
      
      await this.sendZWaveCommand(nodeId, setpointClass, 'SET', [
        setpointType,
        0x22, // Size 2, Scale Celsius, Precision 2
        (temperature >> 8) & 0xFF,
        temperature & 0xFF
      ]);
      
      result.newState.setpoint = command.setpoint;
    }
    
    if (command.mode !== undefined) {
      const modeClass = 0x40; // THERMOSTAT_MODE
      
      if (this.hasCommandClass(device, modeClass)) {
        const modeMap = {
          'off': 0x00,
          'heat': 0x01,
          'cool': 0x02,
          'auto': 0x03,
          'aux': 0x04,
          'resume': 0x05,
          'fan': 0x06,
          'furnace': 0x07,
          'dry': 0x08,
          'moist': 0x09,
          'auto_changeover': 0x0A
        };
        
        const modeValue = modeMap[command.mode] || 0x00;
        
        await this.sendZWaveCommand(nodeId, modeClass, 'SET', [modeValue]);
        result.newState.mode = command.mode;
      }
    }
    
    return result;
  }

  /**
   * Execute Sensor command
   */
  async executeSensorCommand(device, command) {
    const nodeId = device.zwaveData.nodeId;
    
    if (command.type === 'read') {
      const commandClass = device.zwaveData.sensorType === 'binary' ? 0x30 : 0x31;
      
      if (!this.hasCommandClass(device, commandClass)) {
        throw new Error('Device does not support sensor command class');
      }
      
      const sensorData = await this.sendZWaveCommand(nodeId, commandClass, 'GET', []);
      
      return {
        success: true,
        newState: { value: sensorData.value, unit: sensorData.unit }
      };
    }
    
    throw new Error('Unsupported sensor command');
  }

  /**
   * Execute Configuration command
   */
  async executeConfigurationCommand(device, command) {
    const nodeId = device.zwaveData.nodeId;
    const commandClass = 0x70; // CONFIGURATION
    
    if (!this.hasCommandClass(device, commandClass)) {
      throw new Error('Device does not support Configuration command class');
    }
    
    if (command.action === 'set') {
      const parameter = command.parameter;
      const value = command.value;
      const size = command.size || 1;
      
      const payload = [parameter, size];
      for (let i = size - 1; i >= 0; i--) {
        payload.push((value >> (i * 8)) & 0xFF);
      }
      
      await this.sendZWaveCommand(nodeId, commandClass, 'SET', payload);
      
      return { success: true };
    }
    
    if (command.action === 'get') {
      const parameter = command.parameter;
      const config = await this.sendZWaveCommand(nodeId, commandClass, 'GET', [parameter]);
      
      return {
        success: true,
        newState: { parameter: config.parameter, value: config.value }
      };
    }
    
    throw new Error('Unsupported configuration command');
  }

  /**
   * Process discovered Z-Wave node
   */
  async processZWaveNode(node) {
    try {
      // Get node information
      const nodeInfo = await this.getNodeInfo(node.nodeId);
      
      // Get manufacturer specific information
      const manufacturerInfo = await this.getManufacturerSpecific(node.nodeId);
      
      // Get supported command classes
      const commandClasses = await this.getNodeCommandClasses(node.nodeId);
      
      // Determine device type and capabilities
      const deviceType = this.determineDeviceType(nodeInfo, commandClasses);
      const capabilities = this.extractCapabilities(commandClasses);
      
      // Read current state
      const currentState = await this.readNodeState(node.nodeId, commandClasses);
      
      return this.normalizeDevice({
        id: `zwave_${node.nodeId}`,
        nodeId: node.nodeId,
        type: deviceType,
        manufacturer: manufacturerInfo.manufacturer || 'Unknown',
        model: manufacturerInfo.product || 'Unknown',
        name: `${deviceType} ${node.nodeId}`,
        capabilities,
        state: currentState,
        
        // Z-Wave specific data
        zwaveData: {
          nodeId: node.nodeId,
          basicDeviceClass: nodeInfo.basicDeviceClass,
          genericDeviceClass: nodeInfo.genericDeviceClass,
          specificDeviceClass: nodeInfo.specificDeviceClass,
          commandClasses,
          isListening: nodeInfo.isListening,
          isRouting: nodeInfo.isRouting,
          isSecure: nodeInfo.isSecure,
          version: nodeInfo.version,
          manufacturerId: manufacturerInfo.manufacturerId,
          productType: manufacturerInfo.productType,
          productId: manufacturerInfo.productId
        }
      });
      
    } catch (error) {
      this.log('error', `Failed to process Z-Wave node ${node.nodeId}`, { error: error.message });
      return null;
    }
  }

  /**
   * Determine device type from node information
   */
  determineDeviceType(nodeInfo, commandClasses) {
    // Check generic device class first
    const deviceTypeMap = {
      0x01: 'controller',
      0x02: 'static_controller',
      0x03: 'slave',
      0x04: 'routing_slave',
      0x08: 'thermostat',
      0x09: 'window_covering',
      0x10: 'switch_binary',
      0x11: 'switch_multilevel',
      0x12: 'switch_remote',
      0x13: 'switch_toggle',
      0x16: 'zip_node',
      0x17: 'security_panel',
      0x18: 'wall_controller',
      0x20: 'sensor_binary',
      0x21: 'sensor_multilevel',
      0x30: 'meter_pulse',
      0x31: 'meter',
      0x40: 'entry_control',
      0x50: 'semi_interoperable',
      0xA1: 'sensor_alarm',
      0xFF: 'non_interoperable'
    };
    
    return deviceTypeMap[nodeInfo.genericDeviceClass] || 'unknown';
  }

  /**
   * Extract capabilities from command classes
   */
  extractCapabilities(commandClasses) {
    const capabilities = new Set();
    
    for (const cc of commandClasses) {
      switch (cc) {
        case 0x25:
          capabilities.add('on_off');
          break;
        case 0x26:
          capabilities.add('brightness');
          break;
        case 0x33:
          capabilities.add('color');
          break;
        case 0x40:
        case 0x43:
          capabilities.add('thermostat');
          break;
        case 0x30:
        case 0x31:
          capabilities.add('sensor');
          break;
        case 0x32:
          capabilities.add('meter');
          break;
        case 0x70:
          capabilities.add('configuration');
          break;
        case 0x80:
          capabilities.add('battery');
          break;
      }
    }
    
    return Array.from(capabilities);
  }

  /**
   * Read current node state
   */
  async readNodeState(nodeId, commandClasses) {
    const state = {};
    
    try {
      // Read binary switch state
      if (commandClasses.includes(0x25)) {
        const switchState = await this.sendZWaveCommand(nodeId, 0x25, 'GET', []);
        state.on = switchState.value > 0;
      }
      
      // Read multilevel switch state
      if (commandClasses.includes(0x26)) {
        const levelState = await this.sendZWaveCommand(nodeId, 0x26, 'GET', []);
        state.level = Math.round((levelState.value / 99) * 100);
      }
      
      // Read sensor values
      if (commandClasses.includes(0x31)) {
        const sensorState = await this.sendZWaveCommand(nodeId, 0x31, 'GET', []);
        state.sensorValue = sensorState.value;
        state.sensorUnit = sensorState.unit;
      }
      
      // Read battery level
      if (commandClasses.includes(0x80)) {
        const batteryState = await this.sendZWaveCommand(nodeId, 0x80, 'GET', []);
        state.battery = batteryState.value;
      }
      
    } catch (error) {
      // Ignore read errors for optional attributes
      this.log('debug', `Failed to read state from node ${nodeId}`, {
        error: error.message
      });
    }
    
    return state;
  }

  // Mock implementations for Z-Wave operations
  async initializeController() {
    // Mock controller initialization
    this.controller = {
      homeId: 0xD2C3B4A5,
      nodeId: 1,
      type: 'controller',
      version: '6.81.03'
    };
    
    this.network.homeId = this.controller.homeId;
    await this.delay(1500); // Simulate initialization time
  }

  async startNetwork() {
    // Mock network start
    await this.delay(800);
  }

  async enableSIS() {
    this.log('info', 'Enabling SUC/SIS functionality');
    await this.delay(200);
  }

  async getNetworkNodes() {
    // Mock network nodes
    return [
      { nodeId: 2, status: 'alive' },
      { nodeId: 3, status: 'alive' },
      { nodeId: 4, status: 'sleeping' },
      { nodeId: 5, status: 'alive' }
    ];
  }

  async startInclusionMode() {
    this.log('info', 'Starting inclusion mode for new devices');
    await this.delay(100);
  }

  async getNodeInfo(nodeId) {
    // Mock node information
    return {
      basicDeviceClass: 0x04,
      genericDeviceClass: 0x10,
      specificDeviceClass: 0x01,
      isListening: true,
      isRouting: true,
      isSecure: false,
      version: 4
    };
  }

  async getManufacturerSpecific(nodeId) {
    // Mock manufacturer information
    return {
      manufacturerId: 0x0086,
      productType: 0x0002,
      productId: 0x004A,
      manufacturer: 'Aeotec',
      product: 'Smart Switch 6'
    };
  }

  async getNodeCommandClasses(nodeId) {
    // Mock command classes
    return [0x20, 0x25, 0x27, 0x70, 0x72, 0x73, 0x85, 0x86];
  }

  async sendZWaveCommand(nodeId, commandClass, command, parameters = []) {
    this.log('debug', 'Sending Z-Wave command', {
      nodeId,
      commandClass: `0x${commandClass.toString(16).toUpperCase()}`,
      command,
      parameters
    });
    
    await this.delay(Math.random() * 150 + 50); // Simulate network delay
    
    // Return mock responses based on command class
    switch (commandClass) {
      case 0x25: // SWITCH_BINARY
        return { value: Math.random() > 0.5 ? 0xFF : 0x00 };
      case 0x26: // SWITCH_MULTILEVEL
        return { value: Math.floor(Math.random() * 100) };
      case 0x31: // SENSOR_MULTILEVEL
        return { value: Math.random() * 30 + 15, unit: '°C' };
      case 0x80: // BATTERY
        return { value: Math.floor(Math.random() * 100) };
      default:
        return { success: true };
    }
  }

  hasCommandClass(device, commandClass) {
    return device.zwaveData?.commandClasses?.includes(commandClass) || false;
  }

  executeGenericCommand(device, command) {
    this.log('warn', 'Generic Z-Wave command not implemented', {
      device: device.id,
      command: command.type
    });
    
    return { success: false, error: 'Command not implemented' };
  }

  setupEventListeners() {
    // Setup internal event listeners for Z-Wave network events
    this.log('debug', 'Setting up Z-Wave event listeners');
  }

  generateNetworkKey() {
    // Generate random 128-bit network key for security
    const key = [];
    for (let i = 0; i < 16; i++) {
      key.push(Math.floor(Math.random() * 256));
    }
    return key;
  }
}

module.exports = { ZWaveHandler };