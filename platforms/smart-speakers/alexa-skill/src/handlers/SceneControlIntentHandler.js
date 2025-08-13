const Alexa = require('ask-sdk-core');
const RSConnectService = require('../services/RSConnectService');
const ResponseBuilder = require('../utils/ResponseBuilder');
const SceneNameResolver = require('../utils/SceneNameResolver');

/**
 * Scene Control Intent Handler
 * Handles commands like "activate movie night" or "turn on bedtime scene"
 */
const SceneControlIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
      && (Alexa.getIntentName(handlerInput.requestEnvelope) === 'SceneControlIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'ActivateSceneIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'DeactivateSceneIntent');
  },
  
  async handle(handlerInput) {
    try {
      const { requestEnvelope, responseBuilder } = handlerInput;
      const intentName = Alexa.getIntentName(requestEnvelope);
      const userId = requestEnvelope.session.user.userId;
      
      // Extract scene information from slots
      const sceneName = getSceneName(handlerInput);
      const action = getSceneAction(intentName, handlerInput);
      
      console.log(`Scene control request: ${action} scene "${sceneName}"`);
      
      if (!sceneName) {
        return ResponseBuilder.buildErrorResponse(
          responseBuilder,
          "I didn't catch which scene you want me to control. You can say things like 'activate movie night' or 'turn on bedtime scene'.",
          "Which scene would you like me to control?"
        );
      }
      
      // Resolve scene based on name
      const scene = await SceneNameResolver.resolveScene(userId, sceneName);
      
      if (!scene) {
        const availableScenes = await RSConnectService.getScenes(userId);
        const suggestionText = buildSceneSuggestions(availableScenes);
        
        return ResponseBuilder.buildNotFoundResponse(
          responseBuilder,
          `I couldn't find a scene called "${sceneName}". ${suggestionText}`,
          "Which scene would you like me to control?"
        );
      }
      
      // Check if scene is available for the requested action
      if (action === 'activate' && !scene.isAvailable) {
        return ResponseBuilder.buildErrorResponse(
          responseBuilder,
          `The ${scene.name} scene is not available right now. Some required devices may be offline.`,
          "What else would you like me to help you with?"
        );
      }
      
      if (action === 'deactivate' && !scene.isActive) {
        return responseBuilder
          .speak(`The ${scene.name} scene is not currently active.`)
          .reprompt("What else would you like me to help you with?")
          .withShouldEndSession(false)
          .getResponse();
      }
      
      // Execute scene action
      const result = await RSConnectService.controlScene(userId, scene.id, action);
      
      return buildSceneControlResponse(responseBuilder, scene, action, result);
      
    } catch (error) {
      console.error('Scene control error:', error);
      
      return ResponseBuilder.buildErrorResponse(
        responseBuilder,
        "I had trouble controlling that scene. Please check your devices and try again.",
        "What else would you like me to help you with?"
      );
    }
  }
};

/**
 * Extract scene name from slots
 */
function getSceneName(handlerInput) {
  const sceneSlot = Alexa.getSlot(handlerInput.requestEnvelope, 'Scene');
  
  // Try different resolution paths
  if (sceneSlot?.resolutions?.resolutionsPerAuthority?.[0]?.values?.[0]?.value?.name) {
    return sceneSlot.resolutions.resolutionsPerAuthority[0].values[0].value.name;
  }
  
  if (sceneSlot?.value) {
    return sceneSlot.value;
  }
  
  // Also check for common scene names in other slots
  const nameSlot = Alexa.getSlot(handlerInput.requestEnvelope, 'SceneName');
  if (nameSlot?.value) {
    return nameSlot.value;
  }
  
  return null;
}

/**
 * Determine scene action based on intent and slots
 */
function getSceneAction(intentName, handlerInput) {
  const actionSlot = Alexa.getSlot(handlerInput.requestEnvelope, 'Action');
  
  switch (intentName) {
    case 'ActivateSceneIntent':
      return 'activate';
    case 'DeactivateSceneIntent':
      return 'deactivate';
    default:
      // Check action slot for specific action
      if (actionSlot?.value) {
        const action = actionSlot.value.toLowerCase();
        if (action.includes('activate') || action.includes('turn on') || action.includes('start')) {
          return 'activate';
        }
        if (action.includes('deactivate') || action.includes('turn off') || action.includes('stop')) {
          return 'deactivate';
        }
      }
      
      // Default to activate for scene control
      return 'activate';
  }
}

/**
 * Build suggestions for available scenes
 */
function buildSceneSuggestions(scenes) {
  if (!scenes || scenes.length === 0) {
    return "You don't have any scenes configured yet.";
  }
  
  const availableScenes = scenes.filter(s => s.isAvailable);
  
  if (availableScenes.length === 0) {
    return "None of your scenes are currently available.";
  }
  
  if (availableScenes.length === 1) {
    return `You have a scene called "${availableScenes[0].name}".`;
  }
  
  if (availableScenes.length <= 3) {
    const names = availableScenes.map(s => s.name);
    const lastScene = names.pop();
    return `You have scenes called ${names.join(', ')} and ${lastScene}.`;
  }
  
  return `You have ${availableScenes.length} scenes available. You can ask me to list your scenes to hear them all.`;
}

/**
 * Build response for scene control results
 */
function buildSceneControlResponse(responseBuilder, scene, action, result) {
  let speechText;
  let cardText;
  
  if (result.success) {
    switch (action) {
      case 'activate':
        speechText = `I've activated the ${scene.name} scene.`;
        if (result.affectedDeviceCount) {
          speechText += ` This controlled ${result.affectedDeviceCount} device${result.affectedDeviceCount > 1 ? 's' : ''}.`;
        }
        cardText = `Activated "${scene.name}" scene`;
        break;
        
      case 'deactivate':
        speechText = `I've deactivated the ${scene.name} scene.`;
        if (result.affectedDeviceCount) {
          speechText += ` This affected ${result.affectedDeviceCount} device${result.affectedDeviceCount > 1 ? 's' : ''}.`;
        }
        cardText = `Deactivated "${scene.name}" scene`;
        break;
        
      default:
        speechText = `I've updated the ${scene.name} scene.`;
        cardText = `Controlled "${scene.name}" scene`;
    }
    
    // Add any additional context from the result
    if (result.message) {
      speechText += ` ${result.message}`;
    }
    
  } else {
    speechText = `I couldn't ${action} the ${scene.name} scene.`;
    if (result.error) {
      speechText += ` ${result.error}`;
    }
    cardText = `Failed to ${action} "${scene.name}" scene`;
  }
  
  const card = {
    type: 'Standard',
    title: 'RS Connect - Scene Control',
    text: cardText
  };
  
  // Add scene image if available
  if (scene.imageUrl) {
    card.image = {
      smallImageUrl: scene.imageUrl,
      largeImageUrl: scene.imageUrl
    };
  }
  
  return responseBuilder
    .speak(speechText)
    .reprompt("What else would you like me to help you with?")
    .withCard(card)
    .withShouldEndSession(false)
    .getResponse();
}

module.exports = SceneControlIntentHandler;