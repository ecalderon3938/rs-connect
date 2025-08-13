const RSConnectService = require('../services/RSConnectService');

/**
 * Smart Home Handler for Alexa Smart Home Skill API
 * Handles discovery, control, and reporting for smart home devices
 */
const SmartHomeHandler = {
  canHandle(handlerInput) {
    const request = handlerInput.requestEnvelope.request;
    return request.type && request.type.startsWith('Alexa');
  },

  async handle(handlerInput) {
    const { requestEnvelope } = handlerInput;
    const { directive } = requestEnvelope;
    
    console.log('Smart Home request:', JSON.stringify(directive, null, 2));
    
    try {
      switch (directive.header.namespace) {
        case 'Alexa.Discovery':
          return await handleDiscovery(directive);
        
        case 'Alexa.PowerController':
          return await handlePowerControl(directive);
        
        case 'Alexa.BrightnessController':
          return await handleBrightnessControl(directive);
        
        case 'Alexa.ColorController':
          return await handleColorControl(directive);
        
        case 'Alexa.ThermostatController':
          return await handleThermostatControl(directive);
        
        case 'Alexa.LockController':
          return await handleLockControl(directive);
        
        case 'Alexa.SceneController':
          return await handleSceneControl(directive);
        
        case 'Alexa.Authorization':
          return await handleAuthorization(directive);
        
        default:
          return buildErrorResponse(directive, 'INVALID_DIRECTIVE', 'Unsupported namespace');
      }
    } catch (error) {
      console.error('Smart Home handler error:', error);
      return buildErrorResponse(directive, 'INTERNAL_ERROR', error.message);
    }
  }
};

/**
 * Handle device discovery
 */
async function handleDiscovery(directive) {
  const accessToken = directive.payload.scope.token;
  const userId = await RSConnectService.getUserIdFromToken(accessToken);
  
  if (!userId) {
    return buildErrorResponse(directive, 'INVALID_AUTHORIZATION_CREDENTIAL', 'Invalid access token');
  }
  
  const devices = await RSConnectService.getDevicesForSmartHome(userId);
  const endpoints = devices.map(device => buildEndpoint(device));
  
  return {
    event: {
      header: {
        namespace: 'Alexa.Discovery',
        name: 'Discover.Response',
        payloadVersion: '3',
        messageId: generateMessageId()
      },
      payload: {
        endpoints: endpoints
      }
    }
  };
}

/**
 * Handle power control (turn on/off)
 */
async function handlePowerControl(directive) {
  const endpointId = directive.endpoint.endpointId;
  const accessToken = directive.endpoint.scope.token;
  const userId = await RSConnectService.getUserIdFromToken(accessToken);
  
  const action = directive.header.name === 'TurnOn' ? 'turnOn' : 'turnOff';
  const result = await RSConnectService.controlDevice(userId, endpointId, action);
  
  if (!result.success) {
    return buildErrorResponse(directive, 'ENDPOINT_UNREACHABLE', 'Device is not responding');
  }
  
  return buildSuccessResponse(directive, [
    {
      namespace: 'Alexa.PowerController',
      name: 'powerState',
      value: action === 'turnOn' ? 'ON' : 'OFF',
      timeOfSample: new Date().toISOString(),
      uncertaintyInMilliseconds: 500
    }
  ]);
}

/**
 * Handle brightness control
 */
async function handleBrightnessControl(directive) {
  const endpointId = directive.endpoint.endpointId;
  const accessToken = directive.endpoint.scope.token;
  const userId = await RSConnectService.getUserIdFromToken(accessToken);
  
  let brightness;
  let action;
  
  switch (directive.header.name) {
    case 'SetBrightness':
      brightness = directive.payload.brightness;
      action = 'setBrightness';
      break;
    case 'AdjustBrightness':
      const delta = directive.payload.brightnessDelta;
      action = 'adjustBrightness';
      brightness = delta;
      break;
    default:
      return buildErrorResponse(directive, 'INVALID_DIRECTIVE', 'Unsupported brightness command');
  }
  
  const result = await RSConnectService.controlDevice(userId, endpointId, action, brightness);
  
  if (!result.success) {
    return buildErrorResponse(directive, 'ENDPOINT_UNREACHABLE', 'Device is not responding');
  }
  
  return buildSuccessResponse(directive, [
    {
      namespace: 'Alexa.BrightnessController',
      name: 'brightness',
      value: result.brightness || brightness,
      timeOfSample: new Date().toISOString(),
      uncertaintyInMilliseconds: 500
    }
  ]);
}

/**
 * Handle color control
 */
async function handleColorControl(directive) {
  const endpointId = directive.endpoint.endpointId;
  const accessToken = directive.endpoint.scope.token;
  const userId = await RSConnectService.getUserIdFromToken(accessToken);
  
  const color = directive.payload.color;
  const result = await RSConnectService.controlDevice(userId, endpointId, 'setColor', color);
  
  if (!result.success) {
    return buildErrorResponse(directive, 'ENDPOINT_UNREACHABLE', 'Device is not responding');
  }
  
  return buildSuccessResponse(directive, [
    {
      namespace: 'Alexa.ColorController',
      name: 'color',
      value: result.color || color,
      timeOfSample: new Date().toISOString(),
      uncertaintyInMilliseconds: 500
    }
  ]);
}

/**
 * Handle thermostat control
 */
async function handleThermostatControl(directive) {
  const endpointId = directive.endpoint.endpointId;
  const accessToken = directive.endpoint.scope.token;
  const userId = await RSConnectService.getUserIdFromToken(accessToken);
  
  let action;
  let value;
  
  switch (directive.header.name) {
    case 'SetTargetTemperature':
      action = 'setTargetTemperature';
      value = directive.payload.targetSetpoint.value;
      break;
    case 'AdjustTargetTemperature':
      action = 'adjustTargetTemperature';
      value = directive.payload.targetSetpointDelta.value;
      break;
    case 'SetThermostatMode':
      action = 'setThermostatMode';
      value = directive.payload.thermostatMode.value;
      break;
    default:
      return buildErrorResponse(directive, 'INVALID_DIRECTIVE', 'Unsupported thermostat command');
  }
  
  const result = await RSConnectService.controlDevice(userId, endpointId, action, value);
  
  if (!result.success) {
    return buildErrorResponse(directive, 'ENDPOINT_UNREACHABLE', 'Device is not responding');
  }
  
  const properties = [];
  
  if (result.targetTemperature) {
    properties.push({
      namespace: 'Alexa.ThermostatController',
      name: 'targetSetpoint',
      value: {
        value: result.targetTemperature,
        scale: 'FAHRENHEIT'
      },
      timeOfSample: new Date().toISOString(),
      uncertaintyInMilliseconds: 500
    });
  }
  
  if (result.thermostatMode) {
    properties.push({
      namespace: 'Alexa.ThermostatController',
      name: 'thermostatMode',
      value: result.thermostatMode,
      timeOfSample: new Date().toISOString(),
      uncertaintyInMilliseconds: 500
    });
  }
  
  return buildSuccessResponse(directive, properties);
}

/**
 * Handle lock control
 */
async function handleLockControl(directive) {
  const endpointId = directive.endpoint.endpointId;
  const accessToken = directive.endpoint.scope.token;
  const userId = await RSConnectService.getUserIdFromToken(accessToken);
  
  const action = directive.header.name === 'Lock' ? 'lock' : 'unlock';
  const result = await RSConnectService.controlDevice(userId, endpointId, action);
  
  if (!result.success) {
    return buildErrorResponse(directive, 'ENDPOINT_UNREACHABLE', 'Device is not responding');
  }
  
  return buildSuccessResponse(directive, [
    {
      namespace: 'Alexa.LockController',
      name: 'lockState',
      value: action === 'lock' ? 'LOCKED' : 'UNLOCKED',
      timeOfSample: new Date().toISOString(),
      uncertaintyInMilliseconds: 500
    }
  ]);
}

/**
 * Handle scene control
 */
async function handleSceneControl(directive) {
  const endpointId = directive.endpoint.endpointId;
  const accessToken = directive.endpoint.scope.token;
  const userId = await RSConnectService.getUserIdFromToken(accessToken);
  
  const result = await RSConnectService.controlScene(userId, endpointId, 'activate');
  
  if (!result.success) {
    return buildErrorResponse(directive, 'SCENE_TRIGGER_NOT_SUPPORTED', 'Scene could not be activated');
  }
  
  return buildSuccessResponse(directive, [
    {
      namespace: 'Alexa.SceneController',
      name: 'activationStarted',
      value: {
        cause: {
          type: 'VOICE_INTERACTION'
        },
        timestamp: new Date().toISOString()
      },
      timeOfSample: new Date().toISOString(),
      uncertaintyInMilliseconds: 500
    }
  ]);
}

/**
 * Handle authorization
 */
async function handleAuthorization(directive) {
  const grantCode = directive.payload.grant.code;
  const clientId = directive.payload.grantee.id;
  
  // Exchange authorization code for access token
  const tokenResponse = await RSConnectService.exchangeAuthCode(grantCode, clientId);
  
  if (!tokenResponse.success) {
    return buildErrorResponse(directive, 'ACCEPT_GRANT_FAILED', 'Failed to exchange authorization code');
  }
  
  return {
    event: {
      header: {
        namespace: 'Alexa.Authorization',
        name: 'AcceptGrant.Response',
        payloadVersion: '3',
        messageId: generateMessageId()
      },
      payload: {}
    }
  };
}

/**
 * Build endpoint for device discovery
 */
function buildEndpoint(device) {
  const endpoint = {
    endpointId: device.id,
    manufacturerName: 'RS Connect',
    friendlyName: device.name,
    description: device.description || `${device.type} controlled by RS Connect`,
    displayCategories: [getDisplayCategory(device.type)],
    capabilities: getCapabilities(device),
    additionalAttributes: {
      manufacturer: device.manufacturer || 'RS Connect',
      model: device.model || device.type,
      softwareVersion: '1.0.0'
    }
  };
  
  if (device.room) {
    endpoint.additionalAttributes.customIdentifier = device.room;
  }
  
  return endpoint;
}

/**
 * Get display category for device type
 */
function getDisplayCategory(deviceType) {
  const categoryMap = {
    'light': 'LIGHT',
    'switch': 'SWITCH',
    'dimmer': 'LIGHT',
    'thermostat': 'THERMOSTAT',
    'lock': 'SMARTLOCK',
    'sensor': 'TEMPERATURE_SENSOR',
    'camera': 'CAMERA',
    'fan': 'FAN',
    'scene': 'SCENE_TRIGGER'
  };
  
  return categoryMap[deviceType] || 'OTHER';
}

/**
 * Get capabilities for device
 */
function getCapabilities(device) {
  const capabilities = [
    {
      type: 'AlexaInterface',
      interface: 'Alexa',
      version: '3'
    }
  ];
  
  // Add device-specific capabilities
  switch (device.type) {
    case 'light':
    case 'switch':
      capabilities.push({
        type: 'AlexaInterface',
        interface: 'Alexa.PowerController',
        version: '3',
        supported: [{ name: 'powerState' }]
      });
      
      if (device.capabilities?.includes('brightness')) {
        capabilities.push({
          type: 'AlexaInterface',
          interface: 'Alexa.BrightnessController',
          version: '3',
          supported: [{ name: 'brightness' }]
        });
      }
      
      if (device.capabilities?.includes('color')) {
        capabilities.push({
          type: 'AlexaInterface',
          interface: 'Alexa.ColorController',
          version: '3',
          supported: [{ name: 'color' }]
        });
      }
      break;
      
    case 'thermostat':
      capabilities.push({
        type: 'AlexaInterface',
        interface: 'Alexa.ThermostatController',
        version: '3',
        supported: [
          { name: 'targetSetpoint' },
          { name: 'thermostatMode' }
        ]
      });
      break;
      
    case 'lock':
      capabilities.push({
        type: 'AlexaInterface',
        interface: 'Alexa.LockController',
        version: '3',
        supported: [{ name: 'lockState' }]
      });
      break;
      
    case 'scene':
      capabilities.push({
        type: 'AlexaInterface',
        interface: 'Alexa.SceneController',
        version: '3',
        supportsDeactivation: false
      });
      break;
  }
  
  return capabilities;
}

/**
 * Build success response
 */
function buildSuccessResponse(directive, properties) {
  return {
    event: {
      header: {
        namespace: 'Alexa',
        name: 'Response',
        payloadVersion: '3',
        messageId: generateMessageId(),
        correlationToken: directive.header.correlationToken
      },
      endpoint: directive.endpoint,
      payload: {}
    },
    context: {
      properties: properties
    }
  };
}

/**
 * Build error response
 */
function buildErrorResponse(directive, errorType, message) {
  return {
    event: {
      header: {
        namespace: 'Alexa',
        name: 'ErrorResponse',
        payloadVersion: '3',
        messageId: generateMessageId(),
        correlationToken: directive.header.correlationToken
      },
      endpoint: directive.endpoint,
      payload: {
        type: errorType,
        message: message
      }
    }
  };
}

/**
 * Generate unique message ID
 */
function generateMessageId() {
  return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

module.exports = SmartHomeHandler;