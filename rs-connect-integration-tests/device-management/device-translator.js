/**
 * Device Translation Layer for RS Connect
 * Provides universal command translation across different smart home protocols
 */

class DeviceTranslator {
  constructor() {
    // Universal command types that can be translated across protocols
    this.universalCommands = {
      'on_off': 'boolean',
      'level': 'percentage', // 0-100%
      'color_hue': 'degrees', // 0-360°
      'color_saturation': 'percentage', // 0-100%
      'color_brightness': 'percentage', // 0-100%
      'color_temperature': 'kelvin', // 2000-6500K
      'thermostat_setpoint': 'celsius', // Temperature in Celsius
      'thermostat_mode': 'enum', // off, heat, cool, auto
      'identify': 'duration', // Duration in seconds
      'scene_recall': 'scene_id',
      'scene_store': 'scene_id',
      'lock': 'boolean',
      'position': 'percentage', // 0-100% (for blinds, curtains)
      'fan_speed': 'percentage', // 0-100%
      'volume': 'percentage' // 0-100%
    };
    
    // Protocol-specific command mappings
    this.protocolMappings = {
      zigbee: {
        on_off: { cluster: 0x0006, command: 'on_off' },
        level: { cluster: 0x0008, command: 'level' },
        color_hue: { cluster: 0x0300, command: 'hue' },
        color_saturation: { cluster: 0x0300, command: 'saturation' },
        color_temperature: { cluster: 0x0300, command: 'color_temperature' },
        thermostat_setpoint: { cluster: 0x0201, command: 'setpoint' },
        identify: { cluster: 0x0003, command: 'identify' }
      },
      
      zwave: {
        on_off: { commandClass: 0x25, command: 'SWITCH_BINARY_SET' },
        level: { commandClass: 0x26, command: 'SWITCH_MULTILEVEL_SET' },
        color_hue: { commandClass: 0x33, command: 'SWITCH_COLOR_SET', component: 'hue' },
        color_saturation: { commandClass: 0x33, command: 'SWITCH_COLOR_SET', component: 'saturation' },
        thermostat_setpoint: { commandClass: 0x43, command: 'THERMOSTAT_SETPOINT_SET' },
        thermostat_mode: { commandClass: 0x40, command: 'THERMOSTAT_MODE_SET' }
      },
      
      matter: {
        on_off: { cluster: 0x0006, command: 'On' },
        level: { cluster: 0x0008, command: 'MoveToLevel' },
        color_hue: { cluster: 0x0300, command: 'MoveToHue' },
        color_saturation: { cluster: 0x0300, command: 'MoveToSaturation' },
        color_temperature: { cluster: 0x0300, command: 'MoveToColorTemperature' },
        thermostat_setpoint: { cluster: 0x0201, command: 'SetpointRaiseLower' },
        identify: { cluster: 0x0003, command: 'Identify' }
      },
      
      thread: {
        on_off: { resource: '/oic/a/switch', method: 'PUT' },
        level: { resource: '/oic/a/brightness', method: 'PUT' },
        color_hue: { resource: '/oic/a/colour', method: 'PUT', property: 'hue' },
        color_saturation: { resource: '/oic/a/colour', method: 'PUT', property: 'saturation' },
        thermostat_setpoint: { resource: '/oic/a/temperature', method: 'PUT', property: 'targetTemperature' }
      },
      
      wifi: {
        on_off: { endpoint: '/api/power', method: 'POST' },
        level: { endpoint: '/api/brightness', method: 'POST' },
        color_hue: { endpoint: '/api/color', method: 'POST', property: 'hue' },
        color_saturation: { endpoint: '/api/color', method: 'POST', property: 'saturation' },
        thermostat_setpoint: { endpoint: '/api/thermostat', method: 'POST', property: 'setpoint' }
      },
      
      proprietary: {
        // Vendor-specific mappings handled by individual handlers
        tuya: {
          on_off: { dp: 1, type: 'bool' },
          level: { dp: 2, type: 'value', scale: 'percentage' },
          color_hue: { dp: 5, type: 'string', format: 'hsv' }
        },
        xiaomi: {
          on_off: { siid: 2, piid: 1, type: 'bool' },
          level: { siid: 2, piid: 2, type: 'range', min: 1, max: 100 }
        }
      }
    };
    
    // Value conversion functions
    this.valueConverters = {
      // Convert percentage (0-100) to protocol-specific ranges
      percentageToZigbee: (value) => Math.round((value / 100) * 254),
      percentageToZWave: (value) => Math.round((value / 100) * 99),
      percentageToMatter: (value) => Math.round((value / 100) * 254),
      
      // Convert from protocol ranges to percentage
      zigbeeToPercentage: (value) => Math.round((value / 254) * 100),
      zwaveToPercentage: (value) => Math.round((value / 99) * 100),
      matterToPercentage: (value) => Math.round((value / 254) * 100),
      
      // Convert degrees (0-360) to protocol ranges
      degreesToZigbee: (value) => Math.round((value / 360) * 254),
      degreesToZWave: (value) => Math.round((value / 360) * 255),
      degreesToMatter: (value) => Math.round((value / 360) * 254),
      
      // Convert from protocol ranges to degrees
      zigbeeToDegrees: (value) => Math.round((value / 254) * 360),
      zwaveToDegrees: (value) => Math.round((value / 255) * 360),
      matterToDegrees: (value) => Math.round((value / 254) * 360),
      
      // Temperature conversions
      celsiusToZigbee: (value) => Math.round(value * 100), // Centidegrees
      celsiusToZWave: (value) => Math.round(value * 100), // Centidegrees
      celsiusToMatter: (value) => Math.round(value * 100), // Centidegrees
      
      // Color temperature conversions (K to mireds)
      kelvinToMireds: (value) => Math.round(1000000 / value),
      miredsToKelvin: (value) => Math.round(1000000 / value)
    };
  }

  /**
   * Translate universal command to protocol-specific command
   */
  translateCommand(device, universalCommand) {
    const protocol = device.protocol;
    const deviceType = device.type;
    
    // Get protocol mapping
    const protocolMapping = this.protocolMappings[protocol];
    if (!protocolMapping) {
      throw new Error(`No translation mapping for protocol: ${protocol}`);
    }
    
    // Handle proprietary protocols with vendor-specific mappings
    if (protocol === 'proprietary') {
      const vendor = device.proprietaryData?.vendor;
      if (vendor && protocolMapping[vendor]) {
        return this.translateProprietaryCommand(device, universalCommand, vendor);
      }
    }
    
    // Translate each command type
    const translatedCommand = {
      type: universalCommand.type,
      protocol: protocol,
      deviceId: device.id,
      originalCommand: { ...universalCommand }
    };
    
    switch (universalCommand.type) {
      case 'on_off':
        translatedCommand.protocolCommand = this.translateOnOffCommand(
          protocol, universalCommand, protocolMapping.on_off
        );
        break;
        
      case 'level':
        translatedCommand.protocolCommand = this.translateLevelCommand(
          protocol, universalCommand, protocolMapping.level
        );
        break;
        
      case 'color':
        translatedCommand.protocolCommand = this.translateColorCommand(
          protocol, universalCommand, protocolMapping
        );
        break;
        
      case 'thermostat':
        translatedCommand.protocolCommand = this.translateThermostatCommand(
          protocol, universalCommand, protocolMapping
        );
        break;
        
      case 'identify':
        translatedCommand.protocolCommand = this.translateIdentifyCommand(
          protocol, universalCommand, protocolMapping.identify
        );
        break;
        
      case 'scene':
        translatedCommand.protocolCommand = this.translateSceneCommand(
          protocol, universalCommand, protocolMapping
        );
        break;
        
      default:
        // Try generic translation
        translatedCommand.protocolCommand = this.translateGenericCommand(
          protocol, universalCommand, protocolMapping
        );
    }
    
    return translatedCommand;
  }

  /**
   * Translate On/Off command
   */
  translateOnOffCommand(protocol, command, mapping) {
    const baseCommand = {
      type: 'on_off',
      value: command.value
    };
    
    switch (protocol) {
      case 'zigbee':
        return {
          ...baseCommand,
          cluster: mapping.cluster,
          command: command.value ? 'on' : 'off'
        };
        
      case 'zwave':
        return {
          ...baseCommand,
          commandClass: mapping.commandClass,
          command: mapping.command,
          parameters: [command.value ? 0xFF : 0x00]
        };
        
      case 'matter':
        return {
          ...baseCommand,
          cluster: mapping.cluster,
          command: command.value ? 'On' : 'Off',
          parameters: []
        };
        
      case 'thread':
        return {
          ...baseCommand,
          resource: mapping.resource,
          method: mapping.method,
          payload: { value: command.value }
        };
        
      case 'wifi':
        return {
          ...baseCommand,
          endpoint: mapping.endpoint,
          method: mapping.method,
          payload: { state: command.value ? 'on' : 'off' }
        };
        
      default:
        return baseCommand;
    }
  }

  /**
   * Translate Level command
   */
  translateLevelCommand(protocol, command, mapping) {
    const baseCommand = {
      type: 'level',
      value: command.value
    };
    
    switch (protocol) {
      case 'zigbee':
        return {
          ...baseCommand,
          cluster: mapping.cluster,
          command: 'moveToLevel',
          parameters: [
            this.valueConverters.percentageToZigbee(command.value),
            command.transitionTime || 10
          ]
        };
        
      case 'zwave':
        return {
          ...baseCommand,
          commandClass: mapping.commandClass,
          command: mapping.command,
          parameters: [
            this.valueConverters.percentageToZWave(command.value),
            command.duration || 0xFF
          ]
        };
        
      case 'matter':
        return {
          ...baseCommand,
          cluster: mapping.cluster,
          command: mapping.command,
          parameters: [
            this.valueConverters.percentageToMatter(command.value),
            (command.transitionTime || 1000) / 100
          ]
        };
        
      case 'thread':
        return {
          ...baseCommand,
          resource: mapping.resource,
          method: mapping.method,
          payload: { brightness: command.value }
        };
        
      case 'wifi':
        return {
          ...baseCommand,
          endpoint: mapping.endpoint,
          method: mapping.method,
          payload: { brightness: command.value }
        };
        
      default:
        return baseCommand;
    }
  }

  /**
   * Translate Color command
   */
  translateColorCommand(protocol, command, mappings) {
    const baseCommand = {
      type: 'color',
      hue: command.hue,
      saturation: command.saturation,
      brightness: command.brightness,
      colorTemperature: command.colorTemperature
    };
    
    switch (protocol) {
      case 'zigbee':
        const zigbeeCommand = { ...baseCommand, cluster: 0x0300 };
        
        if (command.hue !== undefined && command.saturation !== undefined) {
          zigbeeCommand.command = 'moveToHueAndSaturation';
          zigbeeCommand.parameters = [
            this.valueConverters.degreesToZigbee(command.hue),
            this.valueConverters.percentageToZigbee(command.saturation),
            command.transitionTime || 10
          ];
        } else if (command.colorTemperature !== undefined) {
          zigbeeCommand.command = 'moveToColorTemperature';
          zigbeeCommand.parameters = [
            this.valueConverters.kelvinToMireds(command.colorTemperature),
            command.transitionTime || 10
          ];
        }
        
        return zigbeeCommand;
        
      case 'zwave':
        return {
          ...baseCommand,
          commandClass: 0x33,
          command: 'SWITCH_COLOR_SET',
          parameters: this.buildZWaveColorParameters(command)
        };
        
      case 'matter':
        const matterCommand = { ...baseCommand, cluster: 0x0300 };
        
        if (command.hue !== undefined && command.saturation !== undefined) {
          matterCommand.command = 'MoveToHueAndSaturation';
          matterCommand.parameters = [
            this.valueConverters.degreesToMatter(command.hue),
            this.valueConverters.percentageToMatter(command.saturation),
            (command.transitionTime || 1000) / 100
          ];
        }
        
        return matterCommand;
        
      case 'thread':
        return {
          ...baseCommand,
          resource: '/oic/a/colour',
          method: 'PUT',
          payload: {
            hue: command.hue,
            saturation: command.saturation,
            brightness: command.brightness
          }
        };
        
      case 'wifi':
        return {
          ...baseCommand,
          endpoint: '/api/color',
          method: 'POST',
          payload: {
            hue: command.hue,
            saturation: command.saturation,
            brightness: command.brightness,
            colorTemperature: command.colorTemperature
          }
        };
        
      default:
        return baseCommand;
    }
  }

  /**
   * Translate Thermostat command
   */
  translateThermostatCommand(protocol, command, mappings) {
    const baseCommand = {
      type: 'thermostat',
      setpoint: command.setpoint,
      mode: command.mode
    };
    
    switch (protocol) {
      case 'zigbee':
        const zigbeeCommand = { ...baseCommand };
        
        if (command.setpoint !== undefined) {
          zigbeeCommand.cluster = 0x0201;
          zigbeeCommand.command = 'writeAttribute';
          zigbeeCommand.attribute = command.mode === 'cool' ? 0x0011 : 0x0012;
          zigbeeCommand.value = this.valueConverters.celsiusToZigbee(command.setpoint);
        }
        
        return zigbeeCommand;
        
      case 'zwave':
        const zwaveCommands = [];
        
        if (command.setpoint !== undefined) {
          zwaveCommands.push({
            commandClass: 0x43,
            command: 'THERMOSTAT_SETPOINT_SET',
            parameters: [
              command.mode === 'cool' ? 0x02 : 0x01,
              0x22, // Size 2, Scale Celsius, Precision 2
              ...this.int16ToBytes(this.valueConverters.celsiusToZWave(command.setpoint))
            ]
          });
        }
        
        if (command.mode !== undefined) {
          const modeMap = { 'off': 0x00, 'heat': 0x01, 'cool': 0x02, 'auto': 0x03 };
          zwaveCommands.push({
            commandClass: 0x40,
            command: 'THERMOSTAT_MODE_SET',
            parameters: [modeMap[command.mode] || 0x00]
          });
        }
        
        return { ...baseCommand, commands: zwaveCommands };
        
      case 'matter':
        return {
          ...baseCommand,
          cluster: 0x0201,
          commands: [
            ...(command.setpoint !== undefined ? [{
              attribute: command.mode === 'cool' ? 0x0011 : 0x0012,
              value: this.valueConverters.celsiusToMatter(command.setpoint)
            }] : []),
            ...(command.mode !== undefined ? [{
              attribute: 0x001C,
              value: this.getMatterThermostatMode(command.mode)
            }] : [])
          ]
        };
        
      case 'thread':
        return {
          ...baseCommand,
          resource: '/oic/a/temperature',
          method: 'PUT',
          payload: {
            targetTemperature: command.setpoint,
            mode: command.mode
          }
        };
        
      case 'wifi':
        return {
          ...baseCommand,
          endpoint: '/api/thermostat',
          method: 'POST',
          payload: {
            setpoint: command.setpoint,
            mode: command.mode
          }
        };
        
      default:
        return baseCommand;
    }
  }

  /**
   * Translate Identify command
   */
  translateIdentifyCommand(protocol, command, mapping) {
    const baseCommand = {
      type: 'identify',
      duration: command.duration || 10
    };
    
    switch (protocol) {
      case 'zigbee':
        return {
          ...baseCommand,
          cluster: mapping.cluster,
          command: mapping.command,
          parameters: [command.duration || 10]
        };
        
      case 'matter':
        return {
          ...baseCommand,
          cluster: mapping.cluster,
          command: mapping.command,
          parameters: [command.duration || 10]
        };
        
      case 'zwave':
        // Z-Wave doesn't have a standard identify command
        return {
          ...baseCommand,
          unsupported: true,
          reason: 'Z-Wave does not support identify command'
        };
        
      default:
        return baseCommand;
    }
  }

  /**
   * Translate Scene command
   */
  translateSceneCommand(protocol, command, mappings) {
    const baseCommand = {
      type: 'scene',
      action: command.action,
      sceneId: command.sceneId,
      groupId: command.groupId || 0x0000
    };
    
    switch (protocol) {
      case 'zigbee':
        return {
          ...baseCommand,
          cluster: 0x0005,
          command: command.action === 'recall' ? 'recallScene' : 'storeScene',
          parameters: [command.groupId || 0x0000, command.sceneId]
        };
        
      case 'matter':
        return {
          ...baseCommand,
          cluster: 0x0005,
          command: command.action === 'recall' ? 'RecallScene' : 'StoreScene',
          parameters: [command.groupId || 0x0000, command.sceneId]
        };
        
      default:
        return baseCommand;
    }
  }

  /**
   * Translate proprietary command for specific vendor
   */
  translateProprietaryCommand(device, command, vendor) {
    const vendorMapping = this.protocolMappings.proprietary[vendor];
    if (!vendorMapping) {
      throw new Error(`No proprietary mapping for vendor: ${vendor}`);
    }
    
    const mapping = vendorMapping[command.type];
    if (!mapping) {
      throw new Error(`No mapping for command ${command.type} in vendor ${vendor}`);
    }
    
    switch (vendor) {
      case 'tuya':
        return this.translateTuyaCommand(command, mapping);
        
      case 'xiaomi':
        return this.translateXiaomiCommand(command, mapping);
        
      default:
        return {
          type: command.type,
          vendor: vendor,
          value: command.value,
          mapping: mapping
        };
    }
  }

  /**
   * Translate Tuya-specific command
   */
  translateTuyaCommand(command, mapping) {
    const baseCommand = {
      type: command.type,
      dp: mapping.dp,
      dataType: mapping.type
    };
    
    switch (mapping.type) {
      case 'bool':
        return {
          ...baseCommand,
          value: Boolean(command.value)
        };
        
      case 'value':
        let value = command.value;
        if (mapping.scale === 'percentage') {
          value = Math.round(command.value * 10); // Tuya uses 0-1000 scale
        }
        return {
          ...baseCommand,
          value: value
        };
        
      case 'string':
        if (mapping.format === 'hsv') {
          return {
            ...baseCommand,
            value: this.buildTuyaHSVString(command)
          };
        }
        return {
          ...baseCommand,
          value: String(command.value)
        };
        
      default:
        return {
          ...baseCommand,
          value: command.value
        };
    }
  }

  /**
   * Translate Xiaomi-specific command
   */
  translateXiaomiCommand(command, mapping) {
    const baseCommand = {
      type: command.type,
      siid: mapping.siid,
      piid: mapping.piid
    };
    
    if (mapping.type === 'range' && mapping.min !== undefined && mapping.max !== undefined) {
      // Scale percentage to Xiaomi range
      const scaledValue = Math.round(
        mapping.min + (command.value / 100) * (mapping.max - mapping.min)
      );
      return {
        ...baseCommand,
        value: Math.max(mapping.min, Math.min(mapping.max, scaledValue))
      };
    }
    
    return {
      ...baseCommand,
      value: mapping.type === 'bool' ? Boolean(command.value) : command.value
    };
  }

  /**
   * Translate state from protocol format to universal format
   */
  translateState(device, protocolState) {
    const protocol = device.protocol;
    const universalState = {};
    
    for (const [key, value] of Object.entries(protocolState)) {
      switch (key) {
        case 'on':
        case 'power':
        case 'state':
          universalState.on = Boolean(value);
          break;
          
        case 'level':
        case 'brightness':
        case 'dim':
          if (protocol === 'zigbee') {
            universalState.level = this.valueConverters.zigbeeToPercentage(value);
          } else if (protocol === 'zwave') {
            universalState.level = this.valueConverters.zwaveToPercentage(value);
          } else if (protocol === 'matter') {
            universalState.level = this.valueConverters.matterToPercentage(value);
          } else {
            universalState.level = value;
          }
          break;
          
        case 'hue':
          if (protocol === 'zigbee') {
            universalState.hue = this.valueConverters.zigbeeToDegrees(value);
          } else if (protocol === 'zwave') {
            universalState.hue = this.valueConverters.zwaveToDegrees(value);
          } else if (protocol === 'matter') {
            universalState.hue = this.valueConverters.matterToDegrees(value);
          } else {
            universalState.hue = value;
          }
          break;
          
        case 'saturation':
          if (protocol === 'zigbee' || protocol === 'matter') {
            universalState.saturation = this.valueConverters.zigbeeToPercentage(value);
          } else if (protocol === 'zwave') {
            universalState.saturation = this.valueConverters.zwaveToPercentage(value);
          } else {
            universalState.saturation = value;
          }
          break;
          
        case 'colorTemperature':
        case 'colorTemp':
          universalState.colorTemperature = this.valueConverters.miredsToKelvin(value);
          break;
          
        case 'temperature':
        case 'currentTemperature':
          if (protocol === 'zigbee' || protocol === 'zwave' || protocol === 'matter') {
            universalState.temperature = value / 100; // Convert from centidegrees
          } else {
            universalState.temperature = value;
          }
          break;
          
        case 'setpoint':
        case 'targetTemperature':
          if (protocol === 'zigbee' || protocol === 'zwave' || protocol === 'matter') {
            universalState.setpoint = value / 100; // Convert from centidegrees
          } else {
            universalState.setpoint = value;
          }
          break;
          
        default:
          // Pass through other state values unchanged
          universalState[key] = value;
      }
    }
    
    return universalState;
  }

  // Helper methods
  buildZWaveColorParameters(command) {
    const parameters = [];
    
    if (command.red !== undefined) parameters.push(0x02, command.red);
    if (command.green !== undefined) parameters.push(0x03, command.green);
    if (command.blue !== undefined) parameters.push(0x04, command.blue);
    if (command.warmWhite !== undefined) parameters.push(0x00, command.warmWhite);
    if (command.coldWhite !== undefined) parameters.push(0x01, command.coldWhite);
    
    parameters.push(command.duration || 0);
    
    return parameters;
  }

  buildTuyaHSVString(command) {
    const h = Math.round((command.hue || 0) * 360);
    const s = Math.round((command.saturation || 0) * 1000);
    const v = Math.round((command.brightness || 0) * 1000);
    
    return `${h.toString(16).padStart(4, '0')}${s.toString(16).padStart(4, '0')}${v.toString(16).padStart(4, '0')}`;
  }

  getMatterThermostatMode(mode) {
    const modeMap = {
      'off': 0x00,
      'auto': 0x01,
      'cool': 0x03,
      'heat': 0x04,
      'emergency_heat': 0x05,
      'fan_only': 0x07
    };
    
    return modeMap[mode] || 0x00;
  }

  int16ToBytes(value) {
    return [(value >> 8) & 0xFF, value & 0xFF];
  }

  /**
   * Check if command is supported by device
   */
  isCommandSupported(device, command) {
    if (!device.capabilities) {
      return false;
    }
    
    const commandTypeMapping = {
      'on_off': ['on_off'],
      'level': ['brightness', 'level', 'dimming'],
      'color': ['color', 'hue', 'saturation'],
      'thermostat': ['thermostat', 'temperature'],
      'identify': ['identify'],
      'scene': ['scenes']
    };
    
    const requiredCapabilities = commandTypeMapping[command.type] || [command.type];
    
    return requiredCapabilities.some(capability => 
      device.capabilities.includes(capability)
    );
  }

  /**
   * Validate command parameters
   */
  validateCommand(command) {
    const errors = [];
    
    if (!command.type) {
      errors.push('Command type is required');
    }
    
    switch (command.type) {
      case 'level':
        if (command.value < 0 || command.value > 100) {
          errors.push('Level value must be between 0 and 100');
        }
        break;
        
      case 'color':
        if (command.hue !== undefined && (command.hue < 0 || command.hue > 360)) {
          errors.push('Hue value must be between 0 and 360');
        }
        if (command.saturation !== undefined && (command.saturation < 0 || command.saturation > 100)) {
          errors.push('Saturation value must be between 0 and 100');
        }
        if (command.colorTemperature !== undefined && (command.colorTemperature < 2000 || command.colorTemperature > 6500)) {
          errors.push('Color temperature must be between 2000K and 6500K');
        }
        break;
        
      case 'thermostat':
        if (command.setpoint !== undefined && (command.setpoint < -10 || command.setpoint > 50)) {
          errors.push('Temperature setpoint must be between -10°C and 50°C');
        }
        break;
    }
    
    return errors;
  }

  /**
   * Get supported commands for device
   */
  getSupportedCommands(device) {
    if (!device.capabilities) {
      return [];
    }
    
    const supportedCommands = [];
    
    if (device.capabilities.includes('on_off')) {
      supportedCommands.push('on_off');
    }
    
    if (device.capabilities.includes('brightness') || device.capabilities.includes('level')) {
      supportedCommands.push('level');
    }
    
    if (device.capabilities.includes('color')) {
      supportedCommands.push('color');
    }
    
    if (device.capabilities.includes('thermostat')) {
      supportedCommands.push('thermostat');
    }
    
    if (device.capabilities.includes('identify')) {
      supportedCommands.push('identify');
    }
    
    if (device.capabilities.includes('scenes')) {
      supportedCommands.push('scene');
    }
    
    return supportedCommands;
  }
}

module.exports = { DeviceTranslator };