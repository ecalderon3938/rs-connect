const { Image, Suggestions, Card, Simple, List } = require('@assistant/conversation');
const RSConnectService = require('../services/RSConnectService');

/**
 * Conversation Handlers for Google Assistant Actions
 * Handles natural language interactions and complex dialogues
 */
class ConversationHandlers {
  
  /**
   * Handle main/welcome intent
   */
  static async handleMain(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId || await RSConnectService.getUserIdFromConversation(conv);
      
      if (!userId) {
        conv.add('Welcome to RS Connect! To get started, you need to link your RS Connect account. You can do this in the Google Home app under account settings.');
        return;
      }
      
      // Get home status for personalized greeting
      const homeStatus = await RSConnectService.getHomeStatus(userId);
      const deviceStats = await RSConnectService.getDeviceStatistics(userId);
      
      const welcomeMessage = this.buildWelcomeMessage(homeStatus, deviceStats);
      
      conv.add(new Simple({
        speech: welcomeMessage,
        text: welcomeMessage
      }));
      
      // Add visual card for smart displays
      conv.add(new Card({
        title: 'RS Connect Smart Home',
        subtitle: `${deviceStats.onlineCount}/${deviceStats.totalCount} devices online • ${homeStatus.mode} mode`,
        text: 'Your smart home is ready for voice control. Try saying "turn on the lights" or "activate movie night".',
        image: new Image({
          url: 'https://rsconnect.com/images/google-card.png',
          alt: 'RS Connect Smart Home Dashboard'
        })
      }));
      
      // Add suggestion chips for common actions
      conv.add(new Suggestions({
        suggestions: [
          { title: 'Turn on lights' },
          { title: 'Home status' },
          { title: 'Activate scene' },
          { title: 'Lock doors' }
        ]
      }));
      
    } catch (error) {
      console.error('Main handler error:', error);
      conv.add('I\'m having trouble connecting to your smart home system. Please try again in a moment.');
    }
  }
  
  /**
   * Handle device control commands
   */
  static async handleDeviceControl(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const deviceName = conv.intent.params.device?.resolved;
      const roomName = conv.intent.params.room?.resolved;
      const action = conv.intent.params.action?.resolved;
      const value = conv.intent.params.value?.resolved;
      
      console.log(`Device control: ${action} ${deviceName} in ${roomName} to ${value || 'default'}`);
      
      if (!deviceName && !roomName) {
        conv.add('I need to know which device or room you want to control. Try saying something like "turn on the living room lights".');
        conv.add(new Suggestions({
          suggestions: [
            { title: 'Living room lights' },
            { title: 'Bedroom fan' },
            { title: 'Kitchen lights' }
          ]
        }));
        return;
      }
      
      // Resolve and control devices
      const result = await RSConnectService.controlDeviceByVoice(
        userId,
        deviceName,
        roomName,
        action,
        value
      );
      
      if (result.success) {
        let response = result.message;
        
        // Add contextual information
        if (result.devicesControlled > 1) {
          response += ` I controlled ${result.devicesControlled} devices.`;
        }
        
        conv.add(response);
        
        // Add visual feedback for smart displays
        if (result.deviceStates && result.deviceStates.length > 0) {
          conv.add(new Card({
            title: 'Device Control',
            subtitle: `${result.devicesControlled} device${result.devicesControlled > 1 ? 's' : ''} updated`,
            text: result.deviceStates.map(d => `${d.name}: ${d.state}`).join('\n')
          }));
        }
        
      } else {
        conv.add(result.message || 'I couldn\'t control that device. Please check if it\'s online and try again.');
      }
      
    } catch (error) {
      console.error('Device control error:', error);
      conv.add('I had trouble controlling that device. Please try again.');
    }
  }
  
  /**
   * Handle scene control commands
   */
  static async handleSceneControl(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const sceneName = conv.intent.params.scene?.resolved;
      const action = conv.intent.params.action?.resolved || 'activate';
      
      console.log(`Scene control: ${action} scene "${sceneName}"`);
      
      if (!sceneName) {
        const scenes = await RSConnectService.getScenes(userId);
        const availableScenes = scenes.filter(s => s.isAvailable).slice(0, 4);
        
        conv.add('Which scene would you like me to control?');
        
        if (availableScenes.length > 0) {
          conv.add(new Suggestions({
            suggestions: availableScenes.map(s => ({ title: s.name }))
          }));
        }
        return;
      }
      
      const result = await RSConnectService.controlSceneByVoice(userId, sceneName, action);
      
      if (result.success) {
        conv.add(result.message);
        
        // Add scene card for visual displays
        if (result.scene) {
          conv.add(new Card({
            title: `Scene: ${result.scene.name}`,
            subtitle: action === 'activate' ? 'Activated' : 'Deactivated',
            text: result.scene.description || `${action === 'activate' ? 'Activated' : 'Deactivated'} ${result.scene.name} scene`,
            image: result.scene.imageUrl ? new Image({
              url: result.scene.imageUrl,
              alt: `${result.scene.name} scene`
            }) : undefined
          }));
        }
        
      } else {
        conv.add(result.message || 'I couldn\'t control that scene. Please check if it\'s available and try again.');
      }
      
    } catch (error) {
      console.error('Scene control error:', error);
      conv.add('I had trouble with that scene. Please try again.');
    }
  }
  
  /**
   * Handle room control commands
   */
  static async handleRoomControl(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const roomName = conv.intent.params.room?.resolved;
      const action = conv.intent.params.action?.resolved;
      
      console.log(`Room control: ${action} in ${roomName}`);
      
      if (!roomName) {
        conv.add('Which room would you like me to control?');
        return;
      }
      
      const result = await RSConnectService.controlRoomByVoice(userId, roomName, action);
      
      if (result.success) {
        conv.add(result.message);
        
        // Add room status card
        if (result.roomStatus) {
          conv.add(new Card({
            title: `${result.roomStatus.name} Room`,
            subtitle: `${result.roomStatus.controlledDevices} devices controlled`,
            text: `${result.roomStatus.onlineDevices}/${result.roomStatus.totalDevices} devices online`
          }));
        }
        
      } else {
        conv.add(result.message || 'I couldn\'t control devices in that room. Please check if the room exists and has devices.');
      }
      
    } catch (error) {
      console.error('Room control error:', error);
      conv.add('I had trouble controlling that room. Please try again.');
    }
  }
  
  /**
   * Handle status query commands
   */
  static async handleStatusQuery(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const queryType = conv.intent.params.queryType?.resolved || 'general';
      
      console.log(`Status query: ${queryType}`);
      
      const status = await RSConnectService.getDetailedStatus(userId, queryType);
      
      conv.add(status.speechResponse);
      
      // Add visual status card for smart displays
      conv.add(new Card({
        title: status.title,
        subtitle: status.subtitle,
        text: status.textResponse,
        image: status.imageUrl ? new Image({
          url: status.imageUrl,
          alt: status.title
        }) : undefined
      }));
      
      // Add relevant suggestions
      if (status.suggestions && status.suggestions.length > 0) {
        conv.add(new Suggestions({
          suggestions: status.suggestions.map(s => ({ title: s }))
        }));
      }
      
    } catch (error) {
      console.error('Status query error:', error);
      conv.add('I had trouble getting your home status. Please try again.');
    }
  }
  
  /**
   * Handle quick actions
   */
  static async handleQuickActions(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const actionName = conv.intent.params.action?.resolved;
      
      console.log(`Quick action: ${actionName}`);
      
      if (!actionName) {
        const quickActions = await RSConnectService.getQuickActions(userId);
        
        conv.add('Here are your available quick actions:');
        
        if (quickActions.length > 0) {
          // Create list for visual displays
          const listItems = quickActions.slice(0, 10).map((action, index) => ({
            key: action.id,
            synonyms: [action.name],
            title: action.name,
            description: action.description,
            image: action.iconUrl ? new Image({
              url: action.iconUrl,
              alt: action.name
            }) : undefined
          }));
          
          conv.add(new List({
            title: 'Quick Actions',
            subtitle: 'Tap or say the name to execute',
            items: listItems
          }));
        }
        
        return;
      }
      
      const result = await RSConnectService.executeQuickActionByVoice(userId, actionName);
      
      if (result.success) {
        conv.add(result.message);
        
        if (result.action) {
          conv.add(new Card({
            title: result.action.name,
            subtitle: 'Quick Action Executed',
            text: result.action.description || 'Action completed successfully'
          }));
        }
        
      } else {
        conv.add(result.message || 'I couldn\'t execute that quick action. Please try again.');
      }
      
    } catch (error) {
      console.error('Quick actions error:', error);
      conv.add('I had trouble with that quick action. Please try again.');
    }
  }
  
  /**
   * Handle emergency commands
   */
  static async handleEmergency(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const emergencyType = conv.intent.params.emergencyType?.resolved;
      
      console.log(`Emergency: ${emergencyType}`);
      
      if (!emergencyType) {
        conv.add('What kind of emergency assistance do you need? You can say panic mode, security alert, fire emergency, or medical emergency.');
        return;
      }
      
      // Store pending emergency for confirmation
      conv.user.params.pendingEmergency = emergencyType;
      
      const confirmationMessages = {
        panic: 'This will activate panic mode and contact emergency services. Are you sure?',
        security: 'This will activate security alert and notify authorities. Are you sure?',
        fire: 'This will activate fire emergency protocol and contact fire department. Are you sure?',
        medical: 'This will activate medical emergency protocol and contact emergency services. Are you sure?'
      };
      
      const message = confirmationMessages[emergencyType] || 'This will activate emergency protocol. Are you sure?';
      
      conv.add(message);
      conv.add(new Suggestions({
        suggestions: [
          { title: 'Yes, activate' },
          { title: 'No, cancel' }
        ]
      }));
      
    } catch (error) {
      console.error('Emergency handler error:', error);
      conv.add('I had trouble processing your emergency request. Please call emergency services directly if this is urgent.');
    }
  }
  
  /**
   * Handle help requests
   */
  static async handleHelp(conv) {
    const helpText = 'I can help you control your smart home with RS Connect. Here are some things you can try:\n\n' +
      '• "Turn on the living room lights"\n' +
      '• "Set thermostat to 72 degrees"\n' +
      '• "Activate movie night scene"\n' +
      '• "Lock all doors"\n' +
      '• "What\'s my home status?"\n' +
      '• "Turn off everything in the bedroom"';
    
    conv.add(helpText);
    
    conv.add(new Card({
      title: 'RS Connect Voice Commands',
      subtitle: 'What you can say',
      text: helpText
    }));
    
    conv.add(new Suggestions({
      suggestions: [
        { title: 'Turn on lights' },
        { title: 'Home status' },
        { title: 'Activate scene' },
        { title: 'Lock doors' }
      ]
    }));
  }
  
  /**
   * Handle yes confirmations
   */
  static async handleYes(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const pendingEmergency = conv.user.params.pendingEmergency;
      
      if (pendingEmergency) {
        // Execute emergency action
        const result = await RSConnectService.executeEmergency(userId, pendingEmergency);
        
        if (result.success) {
          conv.add(result.message);
        } else {
          conv.add('I couldn\'t activate the emergency protocol. Please call emergency services directly.');
        }
        
        // Clear pending emergency
        conv.user.params.pendingEmergency = undefined;
        
      } else {
        conv.add('I\'m not sure what you\'re confirming. How can I help you?');
      }
      
    } catch (error) {
      console.error('Yes handler error:', error);
      conv.add('I had trouble processing your confirmation.');
    }
  }
  
  /**
   * Handle no confirmations
   */
  static async handleNo(conv) {
    const pendingEmergency = conv.user.params.pendingEmergency;
    
    if (pendingEmergency) {
      conv.add('Emergency action cancelled. Is there anything else I can help you with?');
      conv.user.params.pendingEmergency = undefined;
    } else {
      conv.add('Okay, is there anything else I can help you with?');
    }
  }
  
  /**
   * Build personalized welcome message
   */
  static buildWelcomeMessage(homeStatus, deviceStats) {
    const timeOfDay = this.getTimeOfDay();
    const greetings = [
      `Good ${timeOfDay}! Welcome back to RS Connect.`,
      `Hello! Your smart home is ready.`,
      `Hi there! RS Connect is at your service.`
    ];
    
    const greeting = greetings[Math.floor(Math.random() * greetings.length)];
    const statusInfo = this.getStatusInfo(homeStatus, deviceStats);
    
    return `${greeting} ${statusInfo} What would you like me to do?`;
  }
  
  static getTimeOfDay() {
    const hour = new Date().getHours();
    if (hour < 12) return 'morning';
    if (hour < 17) return 'afternoon';
    if (hour < 21) return 'evening';
    return 'night';
  }
  
  static getStatusInfo(homeStatus, deviceStats) {
    const parts = [];
    
    if (homeStatus.mode !== 'home') {
      parts.push(`Your home is in ${homeStatus.mode} mode`);
    }
    
    if (deviceStats.totalCount > 0) {
      const onlinePercentage = Math.round((deviceStats.onlineCount / deviceStats.totalCount) * 100);
      if (onlinePercentage === 100) {
        parts.push('All devices are online');
      } else if (onlinePercentage >= 90) {
        parts.push('Most devices are online');
      } else if (deviceStats.onlineCount > 0) {
        parts.push(`${deviceStats.onlineCount} of ${deviceStats.totalCount} devices are online`);
      }
    }
    
    return parts.length > 0 ? parts.join('. ') + '.' : '';
  }
}

module.exports = ConversationHandlers;