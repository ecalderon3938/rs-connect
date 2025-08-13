const { google } = require('googleapis');
const RSConnectService = require('../services/RSConnectService');

/**
 * Smart Home Handlers for Google Assistant
 * Handles device synchronization, queries, and execution through Home Graph API
 */
class SmartHomeHandlers {
  
  /**
   * Handle SYNC intent - Device discovery and capabilities
   */
  static async handleSync(body, headers) {
    try {
      console.log('Smart Home SYNC request:', JSON.stringify(body, null, 2));
      
      const userId = body.inputs[0].intent.payload.agentUserId;
      
      if (!userId) {
        return {
          requestId: body.requestId,
          payload: {
            errorCode: 'authFailure',
            debugString: 'Missing user ID'
          }
        };
      }
      
      // Get user's devices from RS Connect
      const devices = await RSConnectService.getDevicesForSmartHome(userId);
      
      // Convert to Google Home Graph format
      const googleDevices = devices.map(device => this.convertToGoogleDevice(device));
      
      return {
        requestId: body.requestId,
        payload: {
          agentUserId: userId,
          devices: googleDevices
        }
      };
      
    } catch (error) {
      console.error('SYNC handler error:', error);
      return {
        requestId: body.requestId,
        payload: {
          errorCode: 'hardError',
          debugString: error.message
        }
      };
    }
  }
  
  /**
   * Handle QUERY intent - Device state queries
   */
  static async handleQuery(body, headers) {
    try {
      console.log('Smart Home QUERY request:', JSON.stringify(body, null, 2));
      
      const userId = body.inputs[0].intent.payload.agentUserId;
      const deviceIds = body.inputs[0].intent.payload.devices.map(d => d.id);
      
      // Get current device states
      const deviceStates = await RSConnectService.getDeviceStates(userId, deviceIds);
      
      // Convert to Google format
      const devices = {};
      deviceStates.forEach(device => {
        devices[device.id] = this.convertToGoogleState(device);
      });
      
      return {
        requestId: body.requestId,
        payload: {
          devices: devices
        }
      };
      
    } catch (error) {
      console.error('QUERY handler error:', error);
      return {
        requestId: body.requestId,
        payload: {
          errorCode: 'hardError',
          debugString: error.message
        }
      };
    }
  }
  
  /**
   * Handle EXECUTE intent - Device control commands
   */
  static async handleExecute(body, headers) {
    try {
      console.log('Smart Home EXECUTE request:', JSON.stringify(body, null, 2));
      
      const userId = body.inputs[0].intent.payload.agentUserId;
      const commands = body.inputs[0].intent.payload.commands;
      
      const results = [];
      
      // Process each command
      for (const command of commands) {
        for (const execution of command.execution) {
          for (const device of command.devices) {
            try {
              const result = await this.executeCommand(userId, device.id, execution);
              results.push(result);
            } catch (error) {
              console.error(`Execute error for device ${device.id}:`, error);
              results.push({
                ids: [device.id],
                status: 'ERROR',
                errorCode: 'deviceTurnedOff',
                debugString: error.message
              });
            }
          }
        }
      }
      
      return {
        requestId: body.requestId,
        payload: {
          commands: results
        }
      };
      
    } catch (error) {
      console.error('EXECUTE handler error:', error);
      return {
        requestId: body.requestId,
        payload: {
          errorCode: 'hardError',
          debugString: error.message
        }
      };
    }
  }
  
  /**
   * Handle DISCONNECT intent - Account unlinking
   */
  static async handleDisconnect(body, headers) {
    try {
      console.log('Smart Home DISCONNECT request:', JSON.stringify(body, null, 2));
      
      const userId = body.inputs[0].intent.payload.agentUserId;
      
      // Clean up user data and tokens
      await RSConnectService.disconnectUser(userId);
      
      return {};
      
    } catch (error) {
      console.error('DISCONNECT handler error:', error);
      return {};
    }
  }
  
  /**
   * Execute a specific command on a device
   */
  static async executeCommand(userId, deviceId, execution) {
    const { command, params } = execution;
    
    switch (command) {
      case 'action.devices.commands.OnOff':
        return await this.executeOnOff(userId, deviceId, params);
      
      case 'action.devices.commands.BrightnessAbsolute':
        return await this.executeBrightnessAbsolute(userId, deviceId, params);
      
      case 'action.devices.commands.BrightnessRelative':
        return await this.executeBrightnessRelative(userId, deviceId, params);
      
      case 'action.devices.commands.ColorAbsolute':
        return await this.executeColorAbsolute(userId, deviceId, params);
      
      case 'action.devices.commands.ThermostatTemperatureSetpoint':
        return await this.executeThermostatSetpoint(userId, deviceId, params);
      
      case 'action.devices.commands.ThermostatSetMode':
        return await this.executeThermostatMode(userId, deviceId, params);
      
      case 'action.devices.commands.LockUnlock':
        return await this.executeLockUnlock(userId, deviceId, params);
      
      case 'action.devices.commands.ActivateScene':
        return await this.executeActivateScene(userId, deviceId, params);
      
      default:
        throw new Error(`Unsupported command: ${command}`);
    }
  }
  
  /**
   * Execute OnOff command
   */
  static async executeOnOff(userId, deviceId, params) {
    const action = params.on ? 'turnOn' : 'turnOff';
    const result = await RSConnectService.controlDevice(userId, deviceId, action);
    
    if (!result.success) {
      throw new Error(result.error || 'Device control failed');
    }
    
    return {
      ids: [deviceId],
      status: 'SUCCESS',
      states: {
        on: params.on,
        online: true
      }
    };
  }
  
  /**
   * Execute brightness absolute command
   */
  static async executeBrightnessAbsolute(userId, deviceId, params) {
    const result = await RSConnectService.controlDevice(userId, deviceId, 'setBrightness', params.brightness);
    
    if (!result.success) {
      throw new Error(result.error || 'Brightness control failed');
    }
    
    return {
      ids: [deviceId],
      status: 'SUCCESS',
      states: {
        brightness: params.brightness,
        online: true
      }
    };
  }
  
  /**
   * Execute brightness relative command
   */
  static async executeBrightnessRelative(userId, deviceId, params) {
    const result = await RSConnectService.controlDevice(userId, deviceId, 'adjustBrightness', params.brightnessRelativePercent);
    
    if (!result.success) {
      throw new Error(result.error || 'Brightness adjustment failed');
    }
    
    return {
      ids: [deviceId],
      status: 'SUCCESS',
      states: {
        brightness: result.brightness,
        online: true
      }
    };
  }
  
  /**
   * Execute color absolute command
   */
  static async executeColorAbsolute(userId, deviceId, params) {
    const result = await RSConnectService.controlDevice(userId, deviceId, 'setColor', params.color);
    
    if (!result.success) {
      throw new Error(result.error || 'Color control failed');
    }
    
    return {
      ids: [deviceId],
      status: 'SUCCESS',
      states: {
        color: params.color,
        online: true
      }
    };
  }
  
  /**
   * Execute thermostat setpoint command
   */
  static async executeThermostatSetpoint(userId, deviceId, params) {
    const result = await RSConnectService.controlDevice(userId, deviceId, 'setTargetTemperature', params.thermostatTemperatureSetpoint);
    
    if (!result.success) {
      throw new Error(result.error || 'Thermostat control failed');
    }
    
    return {
      ids: [deviceId],
      status: 'SUCCESS',
      states: {
        thermostatTemperatureSetpoint: params.thermostatTemperatureSetpoint,
        online: true
      }
    };
  }
  
  /**
   * Execute thermostat mode command
   */
  static async executeThermostatMode(userId, deviceId, params) {
    const result = await RSConnectService.controlDevice(userId, deviceId, 'setThermostatMode', params.thermostatMode);
    
    if (!result.success) {
      throw new Error(result.error || 'Thermostat mode control failed');
    }
    
    return {
      ids: [deviceId],
      status: 'SUCCESS',
      states: {
        thermostatMode: params.thermostatMode,
        online: true
      }
    };
  }
  
  /**
   * Execute lock/unlock command
   */
  static async executeLockUnlock(userId, deviceId, params) {
    const action = params.lock ? 'lock' : 'unlock';
    const result = await RSConnectService.controlDevice(userId, deviceId, action);
    
    if (!result.success) {
      throw new Error(result.error || 'Lock control failed');
    }
    
    return {
      ids: [deviceId],
      status: 'SUCCESS',
      states: {
        isLocked: params.lock,
        online: true
      }
    };
  }
  
  /**
   * Execute scene activation
   */
  static async executeActivateScene(userId, deviceId, params) {
    const result = await RSConnectService.controlScene(userId, deviceId, 'activate');
    
    if (!result.success) {
      throw new Error(result.error || 'Scene activation failed');
    }
    
    return {
      ids: [deviceId],
      status: 'SUCCESS',
      states: {
        online: true
      }
    };
  }
  
  /**
   * Convert RS Connect device to Google Home format
   */
  static convertToGoogleDevice(device) {
    const googleDevice = {
      id: device.id,
      type: this.getGoogleDeviceType(device.type),
      traits: this.getGoogleTraits(device),
      name: {
        name: device.name,
        nicknames: device.nicknames || [device.name]
      },
      willReportState: true,
      roomHint: device.room || undefined,
      deviceInfo: {
        manufacturer: device.manufacturer || 'RS Connect',
        model: device.model || device.type,
        hwVersion: device.hardwareVersion || '1.0',
        swVersion: device.softwareVersion || '1.0'
      },
      attributes: this.getGoogleAttributes(device)
    };
    
    // Add custom data for scenes
    if (device.type === 'scene') {
      googleDevice.customData = {
        sceneReversible: false
      };
    }
    
    return googleDevice;
  }
  
  /**
   * Get Google device type
   */
  static getGoogleDeviceType(deviceType) {
    const typeMap = {
      'light': 'action.devices.types.LIGHT',
      'switch': 'action.devices.types.SWITCH',
      'dimmer': 'action.devices.types.LIGHT',
      'thermostat': 'action.devices.types.THERMOSTAT',
      'lock': 'action.devices.types.LOCK',
      'sensor': 'action.devices.types.SENSOR',
      'camera': 'action.devices.types.CAMERA',
      'fan': 'action.devices.types.FAN',
      'scene': 'action.devices.types.SCENE'
    };
    
    return typeMap[deviceType] || 'action.devices.types.SWITCH';
  }
  
  /**
   * Get Google traits for device
   */
  static getGoogleTraits(device) {
    const traits = [];
    
    switch (device.type) {
      case 'light':
      case 'switch':
        traits.push('action.devices.traits.OnOff');
        if (device.capabilities?.includes('brightness')) {
          traits.push('action.devices.traits.Brightness');
        }
        if (device.capabilities?.includes('color')) {
          traits.push('action.devices.traits.ColorSetting');
        }
        break;
        
      case 'thermostat':
        traits.push('action.devices.traits.TemperatureSetting');
        break;
        
      case 'lock':
        traits.push('action.devices.traits.LockUnlock');
        break;
        
      case 'fan':
        traits.push('action.devices.traits.OnOff');
        traits.push('action.devices.traits.FanSpeed');
        break;
        
      case 'scene':
        traits.push('action.devices.traits.Scene');
        break;
    }
    
    return traits;
  }
  
  /**
   * Get Google attributes for device
   */
  static getGoogleAttributes(device) {
    const attributes = {};
    
    if (device.capabilities?.includes('color')) {
      attributes.colorModel = 'rgb';
      attributes.colorTemperatureRange = {
        temperatureMinK: 2000,
        temperatureMaxK: 6500
      };
    }
    
    if (device.type === 'thermostat') {
      attributes.availableThermostatModes = 'off,heat,cool,on,heatcool';
      attributes.thermostatTemperatureUnit = 'F';
      attributes.thermostatTemperatureRange = {
        minThresholdCelsius: 10,
        maxThresholdCelsius: 32
      };
    }
    
    if (device.type === 'fan') {
      attributes.availableFanSpeeds = {
        speeds: [
          { speed_name: 'low', speed_values: [{ speed_synonym: ['low', '1'], lang: 'en' }] },
          { speed_name: 'medium', speed_values: [{ speed_synonym: ['medium', '2'], lang: 'en' }] },
          { speed_name: 'high', speed_values: [{ speed_synonym: ['high', '3'], lang: 'en' }] }
        ],
        ordered: true
      };
    }
    
    return attributes;
  }
  
  /**
   * Convert RS Connect device state to Google format
   */
  static convertToGoogleState(device) {
    const state = {
      online: device.isOnline
    };
    
    if (device.type === 'light' || device.type === 'switch') {
      state.on = device.isOn;
      
      if (device.brightness !== undefined) {
        state.brightness = device.brightness;
      }
      
      if (device.color) {
        state.color = device.color;
      }
    }
    
    if (device.type === 'thermostat') {
      state.thermostatMode = device.thermostatMode || 'heat';
      state.thermostatTemperatureSetpoint = device.targetTemperature || 72;
      state.thermostatTemperatureAmbient = device.currentTemperature || 70;
    }
    
    if (device.type === 'lock') {
      state.isLocked = device.isLocked;
    }
    
    if (device.type === 'fan') {
      state.on = device.isOn;
      if (device.fanSpeed) {
        state.currentFanSpeedSetting = device.fanSpeed;
      }
    }
    
    return state;
  }
  
  /**
   * Request sync with Google Home Graph
   */
  static async requestSync(userId) {
    try {
      const auth = await google.auth.getClient({
        keyFile: process.env.GOOGLE_SERVICE_ACCOUNT_KEY,
        scopes: ['https://www.googleapis.com/auth/homegraph']
      });
      
      const homegraph = google.homegraph({
        version: 'v1',
        auth: auth
      });
      
      const result = await homegraph.devices.requestSync({
        requestBody: {
          agentUserId: userId
        }
      });
      
      return {
        success: true,
        message: 'Sync requested successfully'
      };
      
    } catch (error) {
      console.error('Request sync error:', error);
      return {
        success: false,
        message: error.message
      };
    }
  }
  
  /**
   * Report state changes to Google Home Graph
   */
  static async reportState(userId, deviceStates) {
    try {
      const auth = await google.auth.getClient({
        keyFile: process.env.GOOGLE_SERVICE_ACCOUNT_KEY,
        scopes: ['https://www.googleapis.com/auth/homegraph']
      });
      
      const homegraph = google.homegraph({
        version: 'v1',
        auth: auth
      });
      
      const states = {};
      deviceStates.forEach(device => {
        states[device.id] = this.convertToGoogleState(device);
      });
      
      const result = await homegraph.devices.reportStateAndNotification({
        requestBody: {
          agentUserId: userId,
          requestId: `rsconnect-${Date.now()}`,
          payload: {
            devices: {
              states: states
            }
          }
        }
      });
      
      return {
        success: true,
        message: 'State reported successfully'
      };
      
    } catch (error) {
      console.error('Report state error:', error);
      return {
        success: false,
        message: error.message
      };
    }
  }
}

module.exports = SmartHomeHandlers;