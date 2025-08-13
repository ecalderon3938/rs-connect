const Alexa = require('ask-sdk-core');
const RSConnectService = require('../services/RSConnectService');
const ResponseBuilder = require('../utils/ResponseBuilder');

/**
 * Launch Request Handler
 * Handles skill launch and provides welcome message with home status
 */
const LaunchRequestHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'LaunchRequest';
  },
  
  async handle(handlerInput) {
    try {
      const { requestEnvelope, serviceClientFactory, responseBuilder } = handlerInput;
      const userId = requestEnvelope.session.user.userId;
      
      // Get user's home status for personalized greeting
      const homeStatus = await RSConnectService.getHomeStatus(userId);
      const deviceStats = await RSConnectService.getDeviceStatistics(userId);
      
      const welcomeMessage = buildWelcomeMessage(homeStatus, deviceStats);
      const repromptMessage = "What would you like me to help you with? You can say things like 'turn on the living room lights' or 'activate movie night scene'.";
      
      return responseBuilder
        .speak(welcomeMessage)
        .reprompt(repromptMessage)
        .withCard({
          type: 'Standard',
          title: 'RS Connect - Smart Home Control',
          text: `Welcome to RS Connect! Your home is in ${homeStatus.mode} mode with ${deviceStats.onlineCount} of ${deviceStats.totalCount} devices online.`,
          image: {
            smallImageUrl: 'https://rsconnect.com/images/alexa-card-small.png',
            largeImageUrl: 'https://rsconnect.com/images/alexa-card-large.png'
          }
        })
        .withShouldEndSession(false)
        .getResponse();
        
    } catch (error) {
      console.error('Launch request error:', error);
      
      return ResponseBuilder.buildErrorResponse(
        handlerInput.responseBuilder,
        "I'm having trouble connecting to your smart home system. Please check your RS Connect app and try again.",
        "There was an error launching RS Connect. Please try again later."
      );
    }
  }
};

/**
 * Build personalized welcome message based on home status
 */
function buildWelcomeMessage(homeStatus, deviceStats) {
  const timeOfDay = getTimeOfDay();
  const statusInfo = getStatusInfo(homeStatus, deviceStats);
  
  const greetings = [
    `Good ${timeOfDay}! Welcome to RS Connect.`,
    `Hello! RS Connect is ready to help you control your smart home.`,
    `Hi there! Let's manage your smart home with RS Connect.`
  ];
  
  const greeting = greetings[Math.floor(Math.random() * greetings.length)];
  
  return `${greeting} ${statusInfo} What would you like me to do?`;
}

/**
 * Get appropriate time-based greeting
 */
function getTimeOfDay() {
  const hour = new Date().getHours();
  
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  if (hour < 21) return 'evening';
  return 'night';
}

/**
 * Build status information string
 */
function getStatusInfo(homeStatus, deviceStats) {
  const parts = [];
  
  // Home mode
  if (homeStatus.mode !== 'home') {
    parts.push(`Your home is currently in ${homeStatus.mode} mode`);
  }
  
  // Device status
  if (deviceStats.totalCount > 0) {
    const onlinePercentage = Math.round((deviceStats.onlineCount / deviceStats.totalCount) * 100);
    
    if (onlinePercentage === 100) {
      parts.push('All your devices are online and ready');
    } else if (onlinePercentage >= 90) {
      parts.push('Most of your devices are online and ready');
    } else if (deviceStats.onlineCount > 0) {
      parts.push(`${deviceStats.onlineCount} of ${deviceStats.totalCount} devices are online`);
    } else {
      parts.push('None of your devices are currently responding');
    }
  }
  
  // Active scenes
  if (homeStatus.activeScenes && homeStatus.activeScenes.length > 0) {
    if (homeStatus.activeScenes.length === 1) {
      parts.push(`The ${homeStatus.activeScenes[0]} scene is currently active`);
    } else if (homeStatus.activeScenes.length === 2) {
      parts.push(`The ${homeStatus.activeScenes.join(' and ')} scenes are active`);
    }
  }
  
  return parts.length > 0 ? parts.join('. ') + '.' : '';
}

module.exports = LaunchRequestHandler;