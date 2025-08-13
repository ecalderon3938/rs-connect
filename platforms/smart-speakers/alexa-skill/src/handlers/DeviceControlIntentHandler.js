const Alexa = require('ask-sdk-core');
const RSConnectService = require('../services/RSConnectService');
const ResponseBuilder = require('../utils/ResponseBuilder');
const DeviceNameResolver = require('../utils/DeviceNameResolver');

/**
 * Device Control Intent Handler
 * Handles commands like "turn on the living room lights" or "dim the bedroom lights to 50%"
 */
const DeviceControlIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
      && (Alexa.getIntentName(handlerInput.requestEnvelope) === 'DeviceControlIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'TurnOnIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'TurnOffIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'DimIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'BrightenIntent');
  },
  
  async handle(handlerInput) {
    try {
      const { requestEnvelope, responseBuilder } = handlerInput;
      const intentName = Alexa.getIntentName(requestEnvelope);
      const slots = Alexa.getSlot(requestEnvelope, 'Device') || {};
      const userId = requestEnvelope.session.user.userId;
      
      // Extract device information from slots
      const deviceName = getDeviceName(handlerInput);
      const roomName = getRoomName(handlerInput);
      const action = getAction(intentName, handlerInput);
      const value = getValue(handlerInput);
      
      console.log(`Device control request: ${action} ${deviceName} in ${roomName} to ${value || 'default'}`);
      
      // Resolve device(s) based on name and room
      const devices = await DeviceNameResolver.resolveDevices(userId, deviceName, roomName);
      
      if (devices.length === 0) {
        return ResponseBuilder.buildNotFoundResponse(
          responseBuilder,
          `I couldn't find ${getDeviceDescription(deviceName, roomName)}. You can ask me to list your devices to see what's available.`,
          "What else would you like me to help you with?"
        );
      }
      
      // Execute control commands
      const results = await Promise.allSettled(
        devices.map(device => RSConnectService.controlDevice(userId, device.id, action, value))
      );
      
      // Build response based on results
      const successCount = results.filter(r => r.status === 'fulfilled').length;
      const failureCount = results.filter(r => r.status === 'rejected').length;
      
      return buildDeviceControlResponse(
        responseBuilder,
        devices,
        action,
        value,
        successCount,
        failureCount
      );
      
    } catch (error) {
      console.error('Device control error:', error);
      
      return ResponseBuilder.buildErrorResponse(
        responseBuilder,
        "I had trouble controlling that device. Please check if it's online and try again.",
        "What else would you like me to help you with?"
      );
    }
  }
};

/**
 * Extract device name from slots
 */
function getDeviceName(handlerInput) {
  const deviceSlot = Alexa.getSlot(handlerInput.requestEnvelope, 'Device');
  return deviceSlot?.value || deviceSlot?.resolutions?.resolutionsPerAuthority?.[0]?.values?.[0]?.value?.name;
}

/**
 * Extract room name from slots
 */
function getRoomName(handlerInput) {
  const roomSlot = Alexa.getSlot(handlerInput.requestEnvelope, 'Room');
  return roomSlot?.value || roomSlot?.resolutions?.resolutionsPerAuthority?.[0]?.values?.[0]?.value?.name;
}

/**
 * Determine action based on intent and slots
 */
function getAction(intentName, handlerInput) {
  const actionSlot = Alexa.getSlot(handlerInput.requestEnvelope, 'Action');
  
  switch (intentName) {
    case 'TurnOnIntent':
      return 'turnOn';
    case 'TurnOffIntent':
      return 'turnOff';
    case 'DimIntent':
      return 'dim';
    case 'BrightenIntent':
      return 'brighten';
    default:
      // Use action from slot if available
      if (actionSlot?.value) {
        const action = actionSlot.value.toLowerCase();
        if (action.includes('on') || action.includes('turn on')) return 'turnOn';
        if (action.includes('off') || action.includes('turn off')) return 'turnOff';
        if (action.includes('dim')) return 'dim';
        if (action.includes('bright')) return 'brighten';
      }
      return 'toggle';
  }
}

/**
 * Extract value (like brightness percentage) from slots
 */
function getValue(handlerInput) {
  const valueSlot = Alexa.getSlot(handlerInput.requestEnvelope, 'Value');
  const percentageSlot = Alexa.getSlot(handlerInput.requestEnvelope, 'Percentage');
  
  if (percentageSlot?.value) {
    return parseInt(percentageSlot.value, 10);
  }
  
  if (valueSlot?.value) {
    const value = parseInt(valueSlot.value, 10);
    return isNaN(value) ? null : value;
  }
  
  return null;
}

/**
 * Get descriptive text for the device/room combination
 */
function getDeviceDescription(deviceName, roomName) {
  if (deviceName && roomName) {
    return `the ${deviceName} in the ${roomName}`;
  } else if (deviceName) {
    return `a device called ${deviceName}`;
  } else if (roomName) {
    return `devices in the ${roomName}`;
  }
  return 'that device';
}

/**
 * Build response for device control results
 */
function buildDeviceControlResponse(responseBuilder, devices, action, value, successCount, failureCount) {
  let speechText;
  let cardText;
  
  if (successCount === 0) {
    // All failed
    speechText = `I couldn't ${getActionText(action, value)} ${getDevicesText(devices)}. Please check if ${devices.length > 1 ? 'they are' : 'it is'} online and try again.`;
    cardText = `Failed to control ${devices.length} device${devices.length > 1 ? 's' : ''}`;
  } else if (failureCount === 0) {
    // All succeeded
    speechText = `I've ${getActionPastTense(action, value)} ${getDevicesText(devices)}.`;
    cardText = `Successfully controlled ${devices.length} device${devices.length > 1 ? 's' : ''}`;
  } else {
    // Mixed results
    speechText = `I ${getActionPastTense(action, value)} ${successCount} device${successCount > 1 ? 's' : ''}, but ${failureCount} ${failureCount > 1 ? 'devices' : 'device'} didn't respond.`;
    cardText = `Controlled ${successCount}/${devices.length} devices`;
  }
  
  return responseBuilder
    .speak(speechText)
    .reprompt("What else would you like me to help you with?")
    .withCard({
      type: 'Simple',
      title: 'RS Connect - Device Control',
      content: cardText
    })
    .withShouldEndSession(false)
    .getResponse();
}

/**
 * Get action text for speaking
 */
function getActionText(action, value) {
  switch (action) {
    case 'turnOn':
      return 'turn on';
    case 'turnOff':
      return 'turn off';
    case 'dim':
      return value ? `dim to ${value}%` : 'dim';
    case 'brighten':
      return value ? `brighten to ${value}%` : 'brighten';
    case 'toggle':
      return 'toggle';
    default:
      return 'control';
  }
}

/**
 * Get past tense action text
 */
function getActionPastTense(action, value) {
  switch (action) {
    case 'turnOn':
      return 'turned on';
    case 'turnOff':
      return 'turned off';
    case 'dim':
      return value ? `dimmed to ${value}%` : 'dimmed';
    case 'brighten':
      return value ? `brightened to ${value}%` : 'brightened';
    case 'toggle':
      return 'toggled';
    default:
      return 'controlled';
  }
}

/**
 * Get descriptive text for devices
 */
function getDevicesText(devices) {
  if (devices.length === 1) {
    return `the ${devices[0].name}`;
  } else if (devices.length === 2) {
    return `the ${devices[0].name} and ${devices[1].name}`;
  } else {
    return `${devices.length} devices`;
  }
}

module.exports = DeviceControlIntentHandler;