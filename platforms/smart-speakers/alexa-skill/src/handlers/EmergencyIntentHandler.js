const Alexa = require('ask-sdk-core');
const RSConnectService = require('../services/RSConnectService');
const ResponseBuilder = require('../utils/ResponseBuilder');

/**
 * Emergency Intent Handler
 * Handles emergency commands like "activate panic mode" or "call emergency services"
 * Requires explicit confirmation for safety
 */
const EmergencyIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
      && (Alexa.getIntentName(handlerInput.requestEnvelope) === 'EmergencyIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'PanicModeIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'SecurityAlertIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'FireEmergencyIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'MedicalEmergencyIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.YesIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.NoIntent');
  },
  
  async handle(handlerInput) {
    try {
      const { requestEnvelope, responseBuilder, attributesManager } = handlerInput;
      const intentName = Alexa.getIntentName(requestEnvelope);
      const sessionAttributes = attributesManager.getSessionAttributes();
      const userId = requestEnvelope.session.user.userId;
      
      // Handle confirmation responses
      if (intentName === 'AMAZON.YesIntent' || intentName === 'AMAZON.NoIntent') {
        return handleEmergencyConfirmation(handlerInput, intentName, sessionAttributes, userId);
      }
      
      // Handle emergency intent requests
      const emergencyType = getEmergencyType(intentName, handlerInput);
      
      console.log(`Emergency request: ${emergencyType}`);
      
      if (!emergencyType) {
        return ResponseBuilder.buildErrorResponse(
          responseBuilder,
          "I didn't understand which emergency action you need. You can say 'activate panic mode', 'security alert', 'fire emergency', or 'medical emergency'.",
          "What emergency assistance do you need?"
        );
      }
      
      // Get emergency settings to check if confirmation is required
      const emergencySettings = await RSConnectService.getEmergencySettings(userId);
      
      if (emergencySettings.requiresConfirmation && !sessionAttributes.emergencyConfirmed) {
        // Request confirmation before proceeding
        return requestEmergencyConfirmation(responseBuilder, attributesManager, emergencyType);
      }
      
      // Execute emergency action
      const result = await executeEmergencyAction(userId, emergencyType);
      
      return buildEmergencyResponse(responseBuilder, emergencyType, result);
      
    } catch (error) {
      console.error('Emergency handler error:', error);
      
      return ResponseBuilder.buildErrorResponse(
        responseBuilder,
        "I had trouble processing your emergency request. Please call emergency services directly if this is urgent.",
        "Is there anything else I can help you with?"
      );
    }
  }
};

/**
 * Get emergency type from intent and slots
 */
function getEmergencyType(intentName, handlerInput) {
  switch (intentName) {
    case 'PanicModeIntent':
      return 'panic';
    case 'SecurityAlertIntent':
      return 'security';
    case 'FireEmergencyIntent':
      return 'fire';
    case 'MedicalEmergencyIntent':
      return 'medical';
    default:
      // Check emergency type slot
      const typeSlot = Alexa.getSlot(handlerInput.requestEnvelope, 'EmergencyType');
      if (typeSlot?.value) {
        const type = typeSlot.value.toLowerCase();
        if (type.includes('panic')) return 'panic';
        if (type.includes('security')) return 'security';
        if (type.includes('fire')) return 'fire';
        if (type.includes('medical')) return 'medical';
      }
      return null;
  }
}

/**
 * Request confirmation before executing emergency action
 */
function requestEmergencyConfirmation(responseBuilder, attributesManager, emergencyType) {
  const confirmationTexts = {
    panic: {
      speak: "This will activate panic mode, turn on all lights, unlock doors, and contact emergency services. Are you sure you want to continue?",
      card: "Panic Mode Confirmation Required"
    },
    security: {
      speak: "This will activate the security alert, arm all systems, and notify authorities. Are you sure you want to continue?", 
      card: "Security Alert Confirmation Required"
    },
    fire: {
      speak: "This will activate fire emergency protocol, shut off gas lines, unlock exits, and contact the fire department. Are you sure you want to continue?",
      card: "Fire Emergency Confirmation Required"
    },
    medical: {
      speak: "This will activate medical emergency protocol, unlock doors for medical access, and contact emergency services. Are you sure you want to continue?",
      card: "Medical Emergency Confirmation Required"
    }
  };
  
  const confirmation = confirmationTexts[emergencyType];
  
  // Store pending emergency action in session
  const sessionAttributes = {
    pendingEmergencyType: emergencyType,
    awaitingEmergencyConfirmation: true
  };
  
  attributesManager.setSessionAttributes(sessionAttributes);
  
  return responseBuilder
    .speak(confirmation.speak)
    .reprompt("Please say yes to confirm or no to cancel this emergency action.")
    .withCard({
      type: 'Simple',
      title: confirmation.card,
      content: "Please confirm this emergency action by saying 'yes' or cancel by saying 'no'."
    })
    .withShouldEndSession(false)
    .getResponse();
}

/**
 * Handle yes/no confirmation for emergency actions
 */
async function handleEmergencyConfirmation(handlerInput, intentName, sessionAttributes, userId) {
  const { responseBuilder, attributesManager } = handlerInput;
  
  if (!sessionAttributes.awaitingEmergencyConfirmation || !sessionAttributes.pendingEmergencyType) {
    return responseBuilder
      .speak("I'm not sure what you're confirming. How can I help you?")
      .reprompt("What would you like me to help you with?")
      .withShouldEndSession(false)
      .getResponse();
  }
  
  const emergencyType = sessionAttributes.pendingEmergencyType;
  
  // Clear session attributes
  attributesManager.setSessionAttributes({});
  
  if (intentName === 'AMAZON.YesIntent') {
    // Execute emergency action
    const result = await executeEmergencyAction(userId, emergencyType);
    return buildEmergencyResponse(responseBuilder, emergencyType, result);
  } else {
    // User cancelled
    return responseBuilder
      .speak("Emergency action cancelled. Is there anything else I can help you with?")
      .reprompt("What would you like me to help you with?")
      .withCard({
        type: 'Simple',
        title: 'Emergency Action Cancelled',
        content: 'The emergency action has been cancelled at your request.'
      })
      .withShouldEndSession(false)
      .getResponse();
  }
}

/**
 * Execute the emergency action
 */
async function executeEmergencyAction(userId, emergencyType) {
  switch (emergencyType) {
    case 'panic':
      return await RSConnectService.activatePanicMode(userId);
    case 'security':
      return await RSConnectService.activateSecurityAlert(userId);
    case 'fire':
      return await RSConnectService.activateFireProtocol(userId);
    case 'medical':
      return await RSConnectService.activateMedicalAlert(userId);
    default:
      throw new Error(`Unknown emergency type: ${emergencyType}`);
  }
}

/**
 * Build response for emergency action
 */
function buildEmergencyResponse(responseBuilder, emergencyType, result) {
  const responses = {
    panic: {
      success: "Panic mode has been activated. All lights are on, doors are unlocked, and emergency services have been contacted.",
      failure: "I couldn't activate panic mode. Please call emergency services directly.",
      card: "Panic Mode Activated"
    },
    security: {
      success: "Security alert has been activated. The security system is armed and authorities have been notified.",
      failure: "I couldn't activate the security alert. Please check your security system.",
      card: "Security Alert Activated"
    },
    fire: {
      success: "Fire emergency protocol has been activated. Gas lines are shut off, exits are unlocked, and the fire department has been contacted.",
      failure: "I couldn't activate fire emergency protocol. Please call the fire department directly.",
      card: "Fire Emergency Protocol Activated"
    },
    medical: {
      success: "Medical emergency protocol has been activated. Doors are unlocked for medical access and emergency services have been contacted.",
      failure: "I couldn't activate medical emergency protocol. Please call emergency services directly.",
      card: "Medical Emergency Protocol Activated"
    }
  };
  
  const response = responses[emergencyType];
  const speechText = result.success ? response.success : response.failure;
  
  let cardText = result.success ? response.card : `Failed to activate ${emergencyType} emergency`;
  
  // Add additional details if available
  if (result.details) {
    if (result.details.emergencyServicesCalled) {
      cardText += "\n• Emergency services contacted";
    }
    if (result.details.emergencyContactsNotified) {
      cardText += `\n• ${result.details.emergencyContactsNotified} emergency contacts notified`;
    }
    if (result.details.devicesControlled) {
      cardText += `\n• ${result.details.devicesControlled} devices controlled`;
    }
  }
  
  return responseBuilder
    .speak(speechText)
    .withCard({
      type: 'Standard',
      title: 'RS Connect - Emergency Action',
      text: cardText,
      image: {
        smallImageUrl: 'https://rsconnect.com/images/emergency-small.png',
        largeImageUrl: 'https://rsconnect.com/images/emergency-large.png'
      }
    })
    .withShouldEndSession(true) // End session after emergency action
    .getResponse();
}

module.exports = EmergencyIntentHandler;