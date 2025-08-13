/**
 * Matter Protocol Handler for RS Connect
 * Handles Matter/Thread device discovery, control, and management
 */

const { ProtocolHandlerBase } = require('./protocol-handler-base');

class MatterHandler extends ProtocolHandlerBase {
  constructor(config = {}) {
    super('matter', {
      fabricId: config.fabricId || null,
      nodeId: config.nodeId || 1,
      vendorId: config.vendorId || 0x1234, // RS Connect vendor ID
      productId: config.productId || 0x5678,
      discriminator: config.discriminator || 3840,
      passcode: config.passcode || 20202021,
      enableBridge: config.enableBridge !== false,
      commissioningTimeout: config.commissioningTimeout || 180000, // 3 minutes
      ...config
    });
    
    this.controller = null;
    this.fabric = {
      fabricId: this.config.fabricId,
      nodeId: this.config.nodeId,
      vendorId: this.config.vendorId,
      productId: this.config.productId
    };
    
    // Matter clusters
    this.clusters = {
      0x0003: 'Identify',
      0x0004: 'Groups',
      0x0005: 'Scenes',
      0x0006: 'OnOff',
      0x0008: 'LevelControl',
      0x001D: 'Descriptor',
      0x001E: 'Binding',
      0x001F: 'AccessControl',
      0x0025: 'Actions',
      0x0028: 'BasicInformation',
      0x002A: 'OtaSoftwareUpdateProvider',
      0x002B: 'OtaSoftwareUpdateRequestor',
      0x002F: 'PowerSourceConfiguration',
      0x0030: 'PowerSource',
      0x0031: 'GeneralCommissioning',
      0x0032: 'NetworkCommissioning',
      0x0033: 'GeneralDiagnostics',
      0x0034: 'SoftwareDiagnostics',
      0x0035: 'ThreadNetworkDiagnostics',
      0x0036: 'WiFiNetworkDiagnostics',
      0x0037: 'EthernetNetworkDiagnostics',
      0x0039: 'BridgedDeviceBasicInformation',
      0x003C: 'AdministratorCommissioning',
      0x003E: 'OperationalCredentials',
      0x003F: 'GroupKeyManagement',
      0x0040: 'FixedLabel',
      0x0041: 'UserLabel',
      0x0042: 'ProxyConfiguration',
      0x0043: 'ProxyDiscovery',
      0x0044: 'ProxyValid',
      0x0045: 'BooleanState',
      0x0050: 'ModeSelect',
      0x0101: 'DoorLock',
      0x0102: 'WindowCovering',
      0x0200: 'PumpConfigurationAndControl',
      0x0201: 'Thermostat',
      0x0202: 'Fan',
      0x0204: 'ThermostatUi',
      0x0300: 'ColorControl',
      0x0301: 'BallastConfiguration',
      0x0400: 'IlluminanceMeasurement',
      0x0402: 'TemperatureMeasurement',
      0x0403: 'PressureMeasurement',
      0x0404: 'FlowMeasurement',
      0x0405: 'RelativeHumidityMeasurement',
      0x0406: 'OccupancySensing',
      0x0500: 'IasZone',
      0x0501: 'IasAce',
      0x0502: 'IasWd',
      0x0700: 'ElectricalMeasurement',
      0x0B04: 'ElectricalMeasurement'
    };
    
    // Device types mapping
    this.deviceTypes = {
      0x0016: 'root_node',
      0x0011: 'power_source',
      0x000A: 'door_lock',
      0x000B: 'door_lock_controller',
      0x0100: 'on_off_light',
      0x0101: 'dimmable_light',
      0x010C: 'color_temperature_light',
      0x010D: 'extended_color_light',
      0x0103: 'on_off_plug_in_unit',
      0x010A: 'dimmable_plug_in_unit',
      0x010B: 'color_temperature_plug_in_unit',
      0x010E: 'extended_color_plug_in_unit',
      0x0202: 'window_covering',
      0x0300: 'heating_cooling_unit',
      0x0301: 'thermostat',
      0x0302: 'fan',
      0x0106: 'light_sensor',
      0x0107: 'occupancy_sensor',
      0x0108: 'temperature_sensor',
      0x0109: 'humidity_sensor',
      0x010F: 'contact_sensor',
      0x0015: 'generic_switch',
      0x0840: 'control_bridge'
    };
  }

  /**
   * Initialize Matter controller
   */
  async initialize() {
    this.log('info', 'Initializing Matter controller');
    
    try {
      // Initialize Matter fabric
      await this.initializeFabric();
      
      // Start Matter server
      await this.startMatterServer();
      
      // Setup commissioning
      await this.setupCommissioning();
      
      // Setup event listeners
      this.setupEventListeners();
      
      this.status.initialized = true;
      this.status.connected = true;
      
      this.log('info', 'Matter controller initialized successfully', {
        fabricId: this.fabric.fabricId,
        nodeId: this.fabric.nodeId,
        vendorId: this.fabric.vendorId
      });
      
      this.emit('initialized');
      
    } catch (error) {
      this.status.errors++;
      this.log('error', 'Failed to initialize Matter controller', { error: error.message });
      throw error;
    }
  }

  /**
   * Discover Matter devices on the fabric
   */
  async discover() {
    this.log('info', 'Starting Matter device discovery');
    
    if (!this.status.connected) {
      throw new Error('Matter controller not connected');
    }
    
    const discoveredDevices = [];
    
    try {
      // Get commissioned devices
      const commissionedDevices = await this.getCommissionedDevices();
      
      for (const device of commissionedDevices) {
        try {
          const normalizedDevice = await this.processMatterDevice(device);
          if (normalizedDevice) {
            discoveredDevices.push(normalizedDevice);
          }
        } catch (error) {
          this.log('warn', `Failed to process device ${device.nodeId}`, { error: error.message });
        }
      }
      
      // Scan for commissionable devices
      const commissionableDevices = await this.scanCommissionableDevices();
      
      for (const device of commissionableDevices) {
        try {
          const normalizedDevice = await this.processCommissionableDevice(device);
          if (normalizedDevice) {
            discoveredDevices.push(normalizedDevice);
          }
        } catch (error) {
          this.log('warn', `Failed to process commissionable device`, { error: error.message });
        }
      }
      
      this.log('info', 'Matter discovery completed', { devicesFound: discoveredDevices.length });
      
      return discoveredDevices;
      
    } catch (error) {
      this.status.errors++;
      this.log('error', 'Matter discovery failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Execute command on Matter device
   */
  async executeCommand(device, command) {
    this.log('debug', 'Executing Matter command', { 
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
          
        case 'identify':
          result = await this.executeIdentifyCommand(device, command);
          break;
          
        case 'scene':
          result = await this.executeSceneCommand(device, command);
          break;
          
        default:
          result = await this.executeGenericCommand(device, command);
      }
      
      const responseTime = Date.now() - startTime;
      
      this.log('debug', 'Matter command executed successfully', {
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
      
      this.log('error', 'Matter command failed', {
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
    const nodeId = device.matterData.nodeId;
    const endpoint = device.matterData.endpoint || 1;
    const clusterId = 0x0006; // OnOff cluster
    
    if (!this.hasCluster(device, clusterId)) {
      throw new Error('Device does not support OnOff cluster');
    }
    
    const commandName = command.value ? 'On' : 'Off';
    
    // Send Matter command
    await this.sendMatterCommand(nodeId, endpoint, clusterId, commandName, []);
    
    // Read back state to confirm
    const state = await this.readAttribute(nodeId, endpoint, clusterId, 0x0000); // OnOff attribute
    
    return {
      success: true,
      newState: { on: Boolean(state) }
    };
  }

  /**
   * Execute Level Control command
   */
  async executeLevelCommand(device, command) {
    const nodeId = device.matterData.nodeId;
    const endpoint = device.matterData.endpoint || 1;
    const clusterId = 0x0008; // LevelControl cluster
    
    if (!this.hasCluster(device, clusterId)) {
      throw new Error('Device does not support LevelControl cluster');
    }
    
    const level = Math.round((command.value / 100) * 254); // Convert percentage to Matter level
    const transitionTime = (command.transitionTime || 1000) / 100; // Convert ms to deciseconds
    
    // Send move to level command
    await this.sendMatterCommand(nodeId, endpoint, clusterId, 'MoveToLevel', [level, transitionTime]);
    
    // Read back level
    const newLevel = await this.readAttribute(nodeId, endpoint, clusterId, 0x0000); // CurrentLevel
    
    return {
      success: true,
      newState: { 
        level: Math.round((newLevel / 254) * 100),
        on: newLevel > 0
      }
    };
  }

  /**
   * Execute Color Control command
   */
  async executeColorCommand(device, command) {
    const nodeId = device.matterData.nodeId;
    const endpoint = device.matterData.endpoint || 1;
    const clusterId = 0x0300; // ColorControl cluster
    
    if (!this.hasCluster(device, clusterId)) {
      throw new Error('Device does not support ColorControl cluster');
    }
    
    let result = { success: true, newState: {} };
    
    if (command.hue !== undefined && command.saturation !== undefined) {
      // Set hue and saturation
      const hue = Math.round((command.hue / 360) * 254);
      const saturation = Math.round((command.saturation / 100) * 254);
      const transitionTime = (command.transitionTime || 1000) / 100;
      
      await this.sendMatterCommand(nodeId, endpoint, clusterId, 'MoveToHueAndSaturation', 
        [hue, saturation, transitionTime]);
      
      result.newState.hue = command.hue;
      result.newState.saturation = command.saturation;
    }
    
    if (command.colorTemperature !== undefined) {
      // Set color temperature (mireds)
      const colorTemp = Math.round(1000000 / command.colorTemperature);
      const transitionTime = (command.transitionTime || 1000) / 100;
      
      await this.sendMatterCommand(nodeId, endpoint, clusterId, 'MoveToColorTemperature',
        [colorTemp, transitionTime]);
      
      result.newState.colorTemperature = command.colorTemperature;
    }
    
    return result;
  }

  /**
   * Execute Thermostat command
   */
  async executeThermostatCommand(device, command) {
    const nodeId = device.matterData.nodeId;
    const endpoint = device.matterData.endpoint || 1;
    const clusterId = 0x0201; // Thermostat cluster
    
    if (!this.hasCluster(device, clusterId)) {
      throw new Error('Device does not support Thermostat cluster');
    }
    
    const result = { success: true, newState: {} };
    
    if (command.setpoint !== undefined) {
      const setpoint = Math.round(command.setpoint * 100); // Convert to centidegrees
      const mode = command.mode || 'heat';
      
      // Determine attribute based on mode
      let attribute;
      switch (mode) {
        case 'heat':
          attribute = 0x0012; // OccupiedHeatingSetpoint
          break;
        case 'cool':
          attribute = 0x0011; // OccupiedCoolingSetpoint
          break;
        default:
          attribute = 0x0012;
      }
      
      await this.writeAttribute(nodeId, endpoint, clusterId, attribute, setpoint);
      result.newState.setpoint = command.setpoint;
    }
    
    if (command.systemMode !== undefined) {
      const modeMap = {
        'off': 0x00,
        'auto': 0x01,
        'cool': 0x03,
        'heat': 0x04,
        'emergency_heat': 0x05,
        'precooling': 0x06,
        'fan_only': 0x07
      };
      
      const modeValue = modeMap[command.systemMode] || 0x00;
      await this.writeAttribute(nodeId, endpoint, clusterId, 0x001C, modeValue); // SystemMode
      result.newState.systemMode = command.systemMode;
    }
    
    return result;
  }

  /**
   * Execute Identify command
   */
  async executeIdentifyCommand(device, command) {
    const nodeId = device.matterData.nodeId;
    const endpoint = device.matterData.endpoint || 1;
    const clusterId = 0x0003; // Identify cluster
    
    if (!this.hasCluster(device, clusterId)) {
      throw new Error('Device does not support Identify cluster');
    }
    
    const identifyTime = command.duration || 10; // seconds
    
    await this.sendMatterCommand(nodeId, endpoint, clusterId, 'Identify', [identifyTime]);
    
    return { success: true };
  }

  /**
   * Execute Scene command
   */
  async executeSceneCommand(device, command) {
    const nodeId = device.matterData.nodeId;
    const endpoint = device.matterData.endpoint || 1;
    const clusterId = 0x0005; // Scenes cluster
    
    if (!this.hasCluster(device, clusterId)) {
      throw new Error('Device does not support Scenes cluster');
    }
    
    if (command.action === 'recall') {
      const groupId = command.groupId || 0x0000;
      const sceneId = command.sceneId;
      
      await this.sendMatterCommand(nodeId, endpoint, clusterId, 'RecallScene', [groupId, sceneId]);
      
      return { success: true, newState: { activeScene: sceneId } };
    }
    
    if (command.action === 'store') {
      const groupId = command.groupId || 0x0000;
      const sceneId = command.sceneId;
      
      await this.sendMatterCommand(nodeId, endpoint, clusterId, 'StoreScene', [groupId, sceneId]);
      
      return { success: true };
    }
    
    throw new Error('Unsupported scene command');
  }

  /**
   * Process discovered Matter device
   */
  async processMatterDevice(device) {
    try {
      // Get device descriptor
      const descriptor = await this.getDeviceDescriptor(device.nodeId, device.endpoint);
      
      // Get basic information
      const basicInfo = await this.getBasicInformation(device.nodeId, device.endpoint);
      
      // Get supported clusters
      const clusters = await this.getDeviceClusters(device.nodeId, device.endpoint);
      
      // Determine device type and capabilities
      const deviceType = this.determineDeviceType(descriptor);
      const capabilities = this.extractCapabilities(clusters);
      
      // Read current state
      const currentState = await this.readDeviceState(device.nodeId, device.endpoint, clusters);
      
      return this.normalizeDevice({
        id: `matter_${device.nodeId}_${device.endpoint}`,
        nodeId: device.nodeId,
        type: deviceType,
        manufacturer: basicInfo.vendorName || 'Unknown',
        model: basicInfo.productName || 'Unknown',
        name: basicInfo.nodeLabel || `${deviceType} ${device.nodeId}`,
        capabilities,
        state: currentState,
        
        // Matter specific data
        matterData: {
          nodeId: device.nodeId,
          endpoint: device.endpoint,
          deviceTypeId: descriptor.deviceType,
          vendorId: basicInfo.vendorId,
          productId: basicInfo.productId,
          clusters: clusters,
          serverClusters: descriptor.serverList || [],
          clientClusters: descriptor.clientList || [],
          partsList: descriptor.partsList || [],
          softwareVersion: basicInfo.softwareVersion,
          hardwareVersion: basicInfo.hardwareVersion
        }
      });
      
    } catch (error) {
      this.log('error', `Failed to process Matter device ${device.nodeId}`, { error: error.message });
      return null;
    }
  }

  /**
   * Process commissionable Matter device
   */
  async processCommissionableDevice(device) {
    return {
      id: `matter_commissionable_${device.instanceName}`,
      type: 'commissionable',
      manufacturer: device.vendorName || 'Unknown',
      model: device.productName || 'Unknown',
      name: device.deviceName || 'Commissionable Device',
      capabilities: ['commission'],
      state: { commissioned: false },
      
      // Matter specific data
      matterData: {
        instanceName: device.instanceName,
        discriminator: device.longDiscriminator,
        vendorId: device.vendorId,
        productId: device.productId,
        commissioningMode: device.commissioningMode,
        deviceType: device.deviceType,
        deviceName: device.deviceName,
        pairingInstruction: device.pairingInstruction
      }
    };
  }

  /**
   * Determine device type from descriptor
   */
  determineDeviceType(descriptor) {
    const deviceType = this.deviceTypes[descriptor.deviceType];
    return deviceType || 'unknown';
  }

  /**
   * Extract capabilities from clusters
   */
  extractCapabilities(clusters) {
    const capabilities = new Set();
    
    for (const cluster of clusters) {
      switch (cluster) {
        case 0x0006:
          capabilities.add('on_off');
          break;
        case 0x0008:
          capabilities.add('brightness');
          break;
        case 0x0300:
          capabilities.add('color');
          break;
        case 0x0201:
          capabilities.add('thermostat');
          break;
        case 0x0406:
          capabilities.add('occupancy');
          break;
        case 0x0400:
          capabilities.add('illuminance');
          break;
        case 0x0402:
          capabilities.add('temperature');
          break;
        case 0x0405:
          capabilities.add('humidity');
          break;
        case 0x0003:
          capabilities.add('identify');
          break;
        case 0x0005:
          capabilities.add('scenes');
          break;
      }
    }
    
    return Array.from(capabilities);
  }

  /**
   * Read device current state
   */
  async readDeviceState(nodeId, endpoint, clusters) {
    const state = {};
    
    try {
      // Read OnOff state
      if (clusters.includes(0x0006)) {
        const onOffState = await this.readAttribute(nodeId, endpoint, 0x0006, 0x0000);
        state.on = Boolean(onOffState);
      }
      
      // Read Level state
      if (clusters.includes(0x0008)) {
        const level = await this.readAttribute(nodeId, endpoint, 0x0008, 0x0000);
        state.level = Math.round((level / 254) * 100);
      }
      
      // Read color state
      if (clusters.includes(0x0300)) {
        const hue = await this.readAttribute(nodeId, endpoint, 0x0300, 0x0000);
        const saturation = await this.readAttribute(nodeId, endpoint, 0x0300, 0x0001);
        state.hue = Math.round((hue / 254) * 360);
        state.saturation = Math.round((saturation / 254) * 100);
      }
      
      // Read temperature
      if (clusters.includes(0x0402)) {
        const temp = await this.readAttribute(nodeId, endpoint, 0x0402, 0x0000);
        state.temperature = temp / 100; // Convert from centidegrees
      }
      
    } catch (error) {
      // Ignore read errors for optional attributes
      this.log('debug', `Failed to read attribute from ${nodeId}:${endpoint}`, {
        error: error.message
      });
    }
    
    return state;
  }

  // Mock implementations for Matter operations
  async initializeFabric() {
    // Mock fabric initialization
    this.fabric.fabricId = BigInt('0x' + Array.from({length: 16}, () => Math.floor(Math.random() * 16).toString(16)).join(''));
    await this.delay(1000);
  }

  async startMatterServer() {
    // Mock Matter server start
    await this.delay(800);
  }

  async setupCommissioning() {
    // Mock commissioning setup
    await this.delay(500);
  }

  async getCommissionedDevices() {
    // Mock commissioned devices
    return [
      { nodeId: 2, endpoint: 1 },
      { nodeId: 3, endpoint: 1 },
      { nodeId: 4, endpoint: 1 }
    ];
  }

  async scanCommissionableDevices() {
    // Mock commissionable devices scan
    return [
      {
        instanceName: 'Matter Light_1234',
        longDiscriminator: 3840,
        vendorId: 0x1234,
        productId: 0x5678,
        deviceType: 0x0100,
        deviceName: 'Matter Light',
        commissioningMode: 1
      }
    ];
  }

  async getDeviceDescriptor(nodeId, endpoint) {
    // Mock device descriptor
    return {
      deviceType: 0x0100, // On/Off Light
      serverList: [0x0003, 0x0004, 0x0005, 0x0006, 0x0008],
      clientList: [],
      partsList: []
    };
  }

  async getBasicInformation(nodeId, endpoint) {
    // Mock basic information
    return {
      vendorId: 0x1234,
      productId: 0x5678,
      vendorName: 'Matter Manufacturer',
      productName: 'Matter Device',
      nodeLabel: 'Living Room Light',
      softwareVersion: 1,
      hardwareVersion: 1
    };
  }

  async getDeviceClusters(nodeId, endpoint) {
    // Mock device clusters
    return [0x0003, 0x0004, 0x0005, 0x0006, 0x0008];
  }

  async sendMatterCommand(nodeId, endpoint, clusterId, command, parameters = []) {
    this.log('debug', 'Sending Matter command', {
      nodeId,
      endpoint,
      clusterId: `0x${clusterId.toString(16).toUpperCase()}`,
      command,
      parameters
    });
    
    await this.delay(Math.random() * 100 + 50); // Simulate network delay
  }

  async readAttribute(nodeId, endpoint, clusterId, attributeId) {
    this.log('debug', 'Reading Matter attribute', {
      nodeId,
      endpoint,
      clusterId: `0x${clusterId.toString(16).toUpperCase()}`,
      attributeId: `0x${attributeId.toString(16).toUpperCase()}`
    });
    
    await this.delay(Math.random() * 50 + 25);
    
    // Return mock values based on cluster/attribute
    switch (clusterId) {
      case 0x0006: // OnOff
        return Math.random() > 0.5;
      case 0x0008: // LevelControl
        return Math.floor(Math.random() * 255);
      case 0x0402: // TemperatureMeasurement
        return Math.floor(Math.random() * 3000 + 2000); // 20-50°C in centidegrees
      default:
        return 0;
    }
  }

  async writeAttribute(nodeId, endpoint, clusterId, attributeId, value) {
    this.log('debug', 'Writing Matter attribute', {
      nodeId,
      endpoint,
      clusterId: `0x${clusterId.toString(16).toUpperCase()}`,
      attributeId: `0x${attributeId.toString(16).toUpperCase()}`,
      value
    });
    
    await this.delay(Math.random() * 100 + 50);
  }

  hasCluster(device, clusterId) {
    return device.matterData?.clusters?.includes(clusterId) || false;
  }

  executeGenericCommand(device, command) {
    this.log('warn', 'Generic Matter command not implemented', {
      device: device.id,
      command: command.type
    });
    
    return { success: false, error: 'Command not implemented' };
  }

  setupEventListeners() {
    // Setup internal event listeners for Matter fabric events
    this.log('debug', 'Setting up Matter event listeners');
  }
}

module.exports = { MatterHandler };