const Alexa = require('ask-sdk-core');
const RSConnectService = require('../services/RSConnectService');

/**
 * Echo Show Display Handlers using APL (Alexa Presentation Language)
 * Provides rich visual interfaces for Amazon Echo Show devices
 */

const EchoShowHandlers = {
  
  /**
   * Launch Request Handler with APL Dashboard
   */
  LaunchRequestHandler: {
    canHandle(handlerInput) {
      return Alexa.getRequestType(handlerInput.requestEnvelope) === 'LaunchRequest';
    },
    
    async handle(handlerInput) {
      try {
        const { requestEnvelope, responseBuilder } = handlerInput;
        const userId = requestEnvelope.session.user.userId;
        
        // Check if device supports APL
        const supportsAPL = Alexa.getSupportedInterfaces(requestEnvelope)['Alexa.Presentation.APL'];
        
        if (!supportsAPL) {
          // Fallback for non-visual devices
          return responseBuilder
            .speak('Welcome to RS Connect! Your smart home is ready for voice control.')
            .reprompt('What would you like me to help you with?')
            .getResponse();
        }
        
        // Get dashboard data
        const dashboardData = await RSConnectService.getDashboardData(userId);
        
        // Load APL dashboard
        const aplDocument = require('../apl/dashboard.json');
        
        const aplDataSource = {
          currentTime: new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
          }),
          homeStatus: {
            mode: dashboardData.homeMode || 'Home',
            onlineDevices: dashboardData.onlineDevices || 0,
            totalDevices: dashboardData.totalDevices || 0
          },
          rooms: dashboardData.rooms || [],
          scenes: dashboardData.scenes || [],
          activeScenes: dashboardData.activeScenes || 0,
          climate: {
            currentTemp: dashboardData.currentTemp || 72,
            targetTemp: dashboardData.targetTemp || 72,
            mode: dashboardData.climateMode || 'auto'
          },
          security: {
            isArmed: dashboardData.securityArmed || false,
            mode: dashboardData.securityMode || 'disarmed'
          },
          energy: {
            currentUsage: dashboardData.currentPowerUsage || '0',
            todayUsage: dashboardData.todayEnergyUsage || '0'
          },
          cameras: {
            count: dashboardData.cameraCount || 0
          }
        };
        
        const speechText = `Welcome to RS Connect! Your smart home dashboard is ready. You have ${dashboardData.onlineDevices} of ${dashboardData.totalDevices} devices online. Touch any tile to get started, or just ask me what you need.`;
        
        return responseBuilder
          .speak(speechText)
          .reprompt('What would you like me to help you with?')
          .addDirective({
            type: 'Alexa.Presentation.APL.RenderDocument',
            document: aplDocument,
            datasources: {
              payload: aplDataSource
            }
          })
          .getResponse();
          
      } catch (error) {
        console.error('Launch request error:', error);
        
        return responseBuilder
          .speak('Welcome to RS Connect! I\'m having trouble loading your dashboard right now, but I can still help you control your devices with voice commands.')
          .reprompt('What would you like me to help you with?')
          .getResponse();
      }
    }
  },
  
  /**
   * APL User Event Handler
   * Handles touch interactions from the APL interface
   */
  APLUserEventHandler: {
    canHandle(handlerInput) {
      const request = handlerInput.requestEnvelope.request;
      return request.type === 'Alexa.Presentation.APL.UserEvent';
    },
    
    async handle(handlerInput) {
      try {
        const { requestEnvelope, responseBuilder } = handlerInput;
        const userId = requestEnvelope.session.user.userId;
        const userEvent = requestEnvelope.request;
        
        console.log('APL User Event:', JSON.stringify(userEvent, null, 2));
        
        if (!userEvent.arguments || userEvent.arguments.length === 0) {
          return responseBuilder
            .speak('I didn\'t understand that interaction.')
            .getResponse();
        }
        
        const eventType = userEvent.arguments[0];
        const eventData = userEvent.arguments[1];
        
        switch (eventType) {
          case 'tilePressed':
            return await this.handleTilePress(handlerInput, eventData, userId);
            
          case 'quickAction':
            return await this.handleQuickAction(handlerInput, eventData, userId);
            
          case 'deviceControl':
            return await this.handleDeviceControl(handlerInput, eventData, userId);
            
          case 'sceneActivate':
            return await this.handleSceneActivate(handlerInput, eventData, userId);
            
          default:
            console.log('Unknown APL event type:', eventType);
            return responseBuilder
              .speak('I\'m not sure what you tapped. Try touching a specific tile or button.')
              .getResponse();
        }
        
      } catch (error) {
        console.error('APL User Event error:', error);
        
        return handlerInput.responseBuilder
          .speak('I had trouble processing that touch interaction.')
          .getResponse();
      }
    },
    
    async handleTilePress(handlerInput, tileType, userId) {
      const { responseBuilder } = handlerInput;
      
      try {
        switch (tileType) {
          case 'status':
            return await this.showStatusDetail(handlerInput, userId);
            
          case 'rooms':
            return await this.showRoomsView(handlerInput, userId);
            
          case 'scenes':
            return await this.showScenesView(handlerInput, userId);
            
          case 'climate':
            return await this.showClimateView(handlerInput, userId);
            
          case 'security':
            return await this.showSecurityView(handlerInput, userId);
            
          case 'energy':
            return await this.showEnergyView(handlerInput, userId);
            
          case 'cameras':
            return await this.showCamerasView(handlerInput, userId);
            
          default:
            return responseBuilder
              .speak(`You tapped on ${tileType}. What would you like me to do with that?`)
              .getResponse();
        }
        
      } catch (error) {
        console.error('Tile press error:', error);
        return responseBuilder
          .speak('I had trouble with that section. Please try again or use voice commands.')
          .getResponse();
      }
    },
    
    async handleQuickAction(handlerInput, actionType, userId) {
      const { responseBuilder } = handlerInput;
      
      try {
        let result;
        let speechText;
        
        switch (actionType) {
          case 'allLightsOn':
            result = await RSConnectService.executeQuickAction(userId, 'all_lights_on');
            speechText = result.success ? 'All lights have been turned on.' : 'I couldn\'t turn on all the lights right now.';
            break;
            
          case 'allLightsOff':
            result = await RSConnectService.executeQuickAction(userId, 'all_lights_off');
            speechText = result.success ? 'All lights have been turned off.' : 'I couldn\'t turn off all the lights right now.';
            break;
            
          case 'goodnight':
            result = await RSConnectService.executeQuickAction(userId, 'goodnight');
            speechText = result.success ? 'Good night scene has been activated.' : 'I couldn\'t activate the good night scene right now.';
            break;
            
          default:
            speechText = `I don't know how to handle the ${actionType} action yet.`;
            result = { success: false };
        }
        
        // Refresh dashboard if action was successful
        if (result.success) {
          const updatedData = await RSConnectService.getDashboardData(userId);
          
          return responseBuilder
            .speak(speechText)
            .addDirective({
              type: 'Alexa.Presentation.APL.ExecuteCommands',
              commands: [
                {
                  type: 'SetValue',
                  componentId: 'dashboard',
                  property: 'payload',
                  value: updatedData
                }
              ]
            })
            .getResponse();
        } else {
          return responseBuilder
            .speak(speechText)
            .getResponse();
        }
        
      } catch (error) {
        console.error('Quick action error:', error);
        return responseBuilder
          .speak('I had trouble executing that action. Please try again.')
          .getResponse();
      }
    },
    
    async showStatusDetail(handlerInput, userId) {
      const { responseBuilder } = handlerInput;
      
      try {
        const statusData = await RSConnectService.getDetailedStatus(userId);
        
        const speechText = `Here's your detailed home status: Your home is in ${statusData.homeMode} mode. You have ${statusData.onlineDevices} of ${statusData.totalDevices} devices online. ${statusData.activeScenes} scenes are currently active. The temperature is ${statusData.currentTemp} degrees.`;
        
        return responseBuilder
          .speak(speechText)
          .reprompt('What else would you like to know about your home?')
          .getResponse();
          
      } catch (error) {
        console.error('Status detail error:', error);
        return responseBuilder
          .speak('I couldn\'t get your detailed status right now.')
          .getResponse();
      }
    },
    
    async showRoomsView(handlerInput, userId) {
      const { responseBuilder } = handlerInput;
      
      try {
        const roomsData = await RSConnectService.getRoomsData(userId);
        const aplDocument = require('../apl/rooms.json');
        
        const speechText = `Here are your ${roomsData.rooms.length} rooms. Touch any room to control its devices.`;
        
        return responseBuilder
          .speak(speechText)
          .addDirective({
            type: 'Alexa.Presentation.APL.RenderDocument',
            document: aplDocument,
            datasources: {
              roomsData: roomsData
            }
          })
          .getResponse();
          
      } catch (error) {
        console.error('Rooms view error:', error);
        return responseBuilder
          .speak('I couldn\'t load your rooms right now.')
          .getResponse();
      }
    },
    
    async showScenesView(handlerInput, userId) {
      const { responseBuilder } = handlerInput;
      
      try {
        const scenesData = await RSConnectService.getScenesData(userId);
        const aplDocument = require('../apl/scenes.json');
        
        const speechText = `Here are your ${scenesData.scenes.length} scenes. Touch any scene to activate it.`;
        
        return responseBuilder
          .speak(speechText)
          .addDirective({
            type: 'Alexa.Presentation.APL.RenderDocument',
            document: aplDocument,
            datasources: {
              scenesData: scenesData
            }
          })
          .getResponse();
          
      } catch (error) {
        console.error('Scenes view error:', error);
        return responseBuilder
          .speak('I couldn\'t load your scenes right now.')
          .getResponse();
      }
    },
    
    async showClimateView(handlerInput, userId) {
      const { responseBuilder } = handlerInput;
      
      try {
        const climateData = await RSConnectService.getClimateData(userId);
        
        const speechText = `The temperature is currently ${climateData.currentTemp} degrees, set to ${climateData.targetTemp} degrees. The system is in ${climateData.mode} mode.`;
        
        return responseBuilder
          .speak(speechText)
          .reprompt('Would you like me to adjust the temperature?')
          .getResponse();
          
      } catch (error) {
        console.error('Climate view error:', error);
        return responseBuilder
          .speak('I couldn\'t get your climate information right now.')
          .getResponse();
      }
    },
    
    async showSecurityView(handlerInput, userId) {
      const { responseBuilder } = handlerInput;
      
      try {
        const securityData = await RSConnectService.getSecurityData(userId);
        
        const speechText = securityData.isArmed ? 
          `Your security system is armed in ${securityData.mode} mode.` :
          'Your security system is currently disarmed.';
        
        return responseBuilder
          .speak(speechText)
          .reprompt('Would you like me to change the security settings?')
          .getResponse();
          
      } catch (error) {
        console.error('Security view error:', error);
        return responseBuilder
          .speak('I couldn\'t get your security status right now.')
          .getResponse();
      }
    },
    
    async showEnergyView(handlerInput, userId) {
      const { responseBuilder } = handlerInput;
      
      try {
        const energyData = await RSConnectService.getEnergyData(userId);
        
        const speechText = `Your current energy usage is ${energyData.currentUsage} watts. Today you've used ${energyData.todayUsage} kilowatt hours.`;
        
        return responseBuilder
          .speak(speechText)
          .getResponse();
          
      } catch (error) {
        console.error('Energy view error:', error);
        return responseBuilder
          .speak('I couldn\'t get your energy information right now.')
          .getResponse();
      }
    },
    
    async showCamerasView(handlerInput, userId) {
      const { responseBuilder } = handlerInput;
      
      try {
        const camerasData = await RSConnectService.getCamerasData(userId);
        
        if (camerasData.cameras.length === 0) {
          return responseBuilder
            .speak('You don\'t have any cameras set up yet.')
            .getResponse();
        }
        
        const speechText = `You have ${camerasData.cameras.length} security cameras. All cameras are recording and accessible through the RS Connect app.`;
        
        return responseBuilder
          .speak(speechText)
          .getResponse();
          
      } catch (error) {
        console.error('Cameras view error:', error);
        return responseBuilder
          .speak('I couldn\'t get your camera information right now.')
          .getResponse();
      }
    }
  },
  
  /**
   * Back Navigation Handler
   */
  BackNavigationHandler: {
    canHandle(handlerInput) {
      const request = handlerInput.requestEnvelope.request;
      return request.type === 'Alexa.Presentation.APL.UserEvent' &&
             request.arguments &&
             request.arguments[0] === 'goBack';
    },
    
    async handle(handlerInput) {
      try {
        const { requestEnvelope, responseBuilder } = handlerInput;
        const userId = requestEnvelope.session.user.userId;
        
        // Return to dashboard
        const dashboardData = await RSConnectService.getDashboardData(userId);
        const aplDocument = require('../apl/dashboard.json');
        
        return responseBuilder
          .speak('Going back to your dashboard.')
          .addDirective({
            type: 'Alexa.Presentation.APL.RenderDocument',
            document: aplDocument,
            datasources: {
              payload: dashboardData
            }
          })
          .getResponse();
          
      } catch (error) {
        console.error('Back navigation error:', error);
        return handlerInput.responseBuilder
          .speak('I couldn\'t go back to the dashboard right now.')
          .getResponse();
      }
    }
  }
};

module.exports = EchoShowHandlers;