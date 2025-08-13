const { Card, Image, Table, Simple } = require('@assistant/conversation');
const RSConnectService = require('../services/RSConnectService');

/**
 * Display Handlers for Google Nest Hub
 * Manages Interactive Canvas displays and visual interactions
 */
class DisplayHandlers {
  
  /**
   * Handle main display launch
   */
  static async handleMainDisplay(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      
      if (!userId) {
        conv.add('Welcome to RS Connect! Please link your account in the Google Home app to get started.');
        return;
      }
      
      // Get dashboard data for display
      const dashboardData = await RSConnectService.getDashboardData(userId);
      
      conv.add(new Simple({
        speech: 'Welcome to your RS Connect smart home dashboard. You can touch any tile to control your devices, or just ask me what you need.',
        text: 'RS Connect Smart Home Dashboard'
      }));
      
      // Load Interactive Canvas with dashboard
      conv.add({
        type: 'canvas',
        url: `${process.env.BASE_URL}/canvas`,
        data: {
          view: 'dashboard',
          userId: userId,
          data: dashboardData,
          timestamp: Date.now()
        }
      });
      
    } catch (error) {
      console.error('Main display error:', error);
      conv.add('I\'m having trouble loading your smart home dashboard. Please try again.');
    }
  }
  
  /**
   * Handle dashboard view
   */
  static async handleDashboard(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const dashboardData = await RSConnectService.getDashboardData(userId);
      
      conv.add(new Simple({
        speech: 'Here\'s your home dashboard with all your devices and status information.',
        text: 'Smart Home Dashboard'
      }));
      
      // Create status card for voice-only devices
      const statusCard = this.createDashboardCard(dashboardData);
      conv.add(statusCard);
      
      // Update canvas display
      conv.add({
        type: 'canvas',
        data: {
          view: 'dashboard',
          data: dashboardData,
          timestamp: Date.now()
        }
      });
      
    } catch (error) {
      console.error('Dashboard handler error:', error);
      conv.add('I couldn\'t load your dashboard right now. Please try again.');
    }
  }
  
  /**
   * Handle device control with visual feedback
   */
  static async handleDeviceControlVisual(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const deviceName = conv.intent.params.device?.resolved;
      const action = conv.intent.params.action?.resolved;
      const value = conv.intent.params.value?.resolved;
      
      if (!deviceName) {
        conv.add('Which device would you like me to control?');
        
        // Show device selection on display
        const devicesData = await RSConnectService.getDevicesData(userId);
        conv.add({
          type: 'canvas',
          data: {
            view: 'device_selection',
            data: devicesData,
            timestamp: Date.now()
          }
        });
        return;
      }
      
      // Execute device control
      const result = await RSConnectService.controlDeviceByName(userId, deviceName, action, value);
      
      if (result.success) {
        conv.add(result.message);
        
        // Update visual display with device status
        conv.add({
          type: 'canvas',
          data: {
            view: 'device_control_result',
            data: {
              device: result.device,
              action: action,
              success: true,
              message: result.message
            },
            timestamp: Date.now()
          }
        });
        
      } else {
        conv.add(result.errorMessage || 'I couldn\'t control that device.');
        
        conv.add({
          type: 'canvas',
          data: {
            view: 'error',
            data: {
              message: result.errorMessage,
              suggestions: ['Try again', 'Show devices']
            },
            timestamp: Date.now()
          }
        });
      }
      
    } catch (error) {
      console.error('Device control visual error:', error);
      conv.add('I had trouble controlling that device.');
    }
  }
  
  /**
   * Handle room view
   */
  static async handleRoomView(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const roomName = conv.intent.params.room?.resolved;
      
      if (!roomName) {
        // Show room selection
        const roomsData = await RSConnectService.getRoomsData(userId);
        
        conv.add('Which room would you like to see?');
        
        conv.add({
          type: 'canvas',
          data: {
            view: 'room_selection',
            data: roomsData,
            timestamp: Date.now()
          }
        });
        return;
      }
      
      // Get room details
      const roomData = await RSConnectService.getRoomByName(userId, roomName);
      
      if (!roomData) {
        conv.add(`I couldn't find a room called ${roomName}.`);
        return;
      }
      
      conv.add(`Here are all the devices in your ${roomName}.`);
      
      // Show room interface
      conv.add({
        type: 'canvas',
        data: {
          view: 'room_details',
          data: roomData,
          roomName: roomName,
          timestamp: Date.now()
        }
      });
      
    } catch (error) {
      console.error('Room view error:', error);
      conv.add('I couldn\'t load that room right now.');
    }
  }
  
  /**
   * Handle scenes view
   */
  static async handleScenesView(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const scenesData = await RSConnectService.getScenesData(userId);
      
      conv.add('Here are your available scenes. Touch any scene to activate it, or ask me to activate one by name.');
      
      // Create scenes card
      const scenesCard = this.createScenesCard(scenesData);
      conv.add(scenesCard);
      
      // Show scenes interface
      conv.add({
        type: 'canvas',
        data: {
          view: 'scenes',
          data: scenesData,
          timestamp: Date.now()
        }
      });
      
    } catch (error) {
      console.error('Scenes view error:', error);
      conv.add('I couldn\'t load your scenes right now.');
    }
  }
  
  /**
   * Handle security view
   */
  static async handleSecurityView(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const securityData = await RSConnectService.getSecurityData(userId);
      
      const statusText = securityData.isArmed ? 
        `Your security system is armed in ${securityData.mode} mode.` :
        'Your security system is disarmed.';
      
      conv.add(statusText);
      
      // Show security interface
      conv.add({
        type: 'canvas',
        data: {
          view: 'security',
          data: securityData,
          timestamp: Date.now()
        }
      });
      
    } catch (error) {
      console.error('Security view error:', error);
      conv.add('I couldn\'t load your security status right now.');
    }
  }
  
  /**
   * Handle climate view
   */
  static async handleClimateView(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const climateData = await RSConnectService.getClimateData(userId);
      
      const tempText = `The temperature is currently ${climateData.currentTemp}°F, set to ${climateData.targetTemp}°F.`;
      
      conv.add(tempText);
      
      // Show climate control interface
      conv.add({
        type: 'canvas',
        data: {
          view: 'climate',
          data: climateData,
          timestamp: Date.now()
        }
      });
      
    } catch (error) {
      console.error('Climate view error:', error);
      conv.add('I couldn\'t load your climate information right now.');
    }
  }
  
  /**
   * Handle energy monitoring view
   */
  static async handleEnergyView(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const energyData = await RSConnectService.getEnergyData(userId);
      
      const usageText = `Your current energy usage is ${energyData.currentUsage} watts. Today you've used ${energyData.todayUsage} kWh.`;
      
      conv.add(usageText);
      
      // Show energy monitoring interface
      conv.add({
        type: 'canvas',
        data: {
          view: 'energy',
          data: energyData,
          timestamp: Date.now()
        }
      });
      
    } catch (error) {
      console.error('Energy view error:', error);
      conv.add('I couldn\'t load your energy information right now.');
    }
  }
  
  /**
   * Handle camera feeds view
   */
  static async handleCameraView(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const camerasData = await RSConnectService.getCamerasData(userId);
      
      if (camerasData.cameras.length === 0) {
        conv.add('You don\'t have any cameras set up yet.');
        return;
      }
      
      conv.add(`Here are your ${camerasData.cameras.length} security cameras.`);
      
      // Show camera interface
      conv.add({
        type: 'canvas',
        data: {
          view: 'cameras',
          data: camerasData,
          timestamp: Date.now()
        }
      });
      
    } catch (error) {
      console.error('Camera view error:', error);
      conv.add('I couldn\'t load your cameras right now.');
    }
  }
  
  /**
   * Handle settings view
   */
  static async handleSettingsView(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const settingsData = await RSConnectService.getSettingsData(userId);
      
      conv.add('Here are your RS Connect settings. Touch any option to change it.');
      
      // Show settings interface
      conv.add({
        type: 'canvas',
        data: {
          view: 'settings',
          data: settingsData,
          timestamp: Date.now()
        }
      });
      
    } catch (error) {
      console.error('Settings view error:', error);
      conv.add('I couldn\'t load your settings right now.');
    }
  }
  
  /**
   * Handle touch interactions from canvas
   */
  static async handleTouchInteraction(conv) {
    try {
      const userId = conv.user.params.rsconnectUserId;
      const interaction = conv.intent.params.interaction?.resolved;
      const data = conv.canvas.data;
      
      console.log('Touch interaction:', interaction, data);
      
      switch (interaction) {
        case 'device_toggle':
          await this.handleDeviceToggle(conv, userId, data);
          break;
          
        case 'scene_activate':
          await this.handleSceneActivate(conv, userId, data);
          break;
          
        case 'room_control':
          await this.handleRoomControl(conv, userId, data);
          break;
          
        case 'security_arm':
          await this.handleSecurityArm(conv, userId, data);
          break;
          
        case 'climate_adjust':
          await this.handleClimateAdjust(conv, userId, data);
          break;
          
        default:
          conv.add('I didn\'t understand that interaction. Try tapping a specific device or scene.');
      }
      
    } catch (error) {
      console.error('Touch interaction error:', error);
      conv.add('I had trouble processing that touch interaction.');
    }
  }
  
  /**
   * Handle device toggle from touch
   */
  static async handleDeviceToggle(conv, userId, data) {
    const { deviceId, currentState } = data;
    
    const action = currentState ? 'turnOff' : 'turnOn';
    const result = await RSConnectService.controlDevice(userId, deviceId, action);
    
    if (result.success) {
      conv.add(`${result.deviceName} has been ${action === 'turnOn' ? 'turned on' : 'turned off'}.`);
      
      // Update canvas with new device state
      conv.add({
        type: 'canvas',
        data: {
          view: 'device_updated',
          deviceId: deviceId,
          newState: !currentState,
          timestamp: Date.now()
        }
      });
    } else {
      conv.add('I couldn\'t control that device right now.');
    }
  }
  
  /**
   * Handle scene activation from touch
   */
  static async handleSceneActivate(conv, userId, data) {
    const { sceneId, sceneName } = data;
    
    const result = await RSConnectService.activateScene(userId, sceneId);
    
    if (result.success) {
      conv.add(`${sceneName} scene has been activated.`);
      
      // Update canvas with scene activation
      conv.add({
        type: 'canvas',
        data: {
          view: 'scene_activated',
          sceneId: sceneId,
          timestamp: Date.now()
        }
      });
    } else {
      conv.add(`I couldn't activate the ${sceneName} scene right now.`);
    }
  }
  
  /**
   * Handle room control from touch
   */
  static async handleRoomControl(conv, userId, data) {
    const { roomId, action } = data;
    
    const result = await RSConnectService.controlRoom(userId, roomId, action);
    
    if (result.success) {
      conv.add(result.message);
      
      // Update canvas with room changes
      conv.add({
        type: 'canvas',
        data: {
          view: 'room_updated',
          roomId: roomId,
          action: action,
          timestamp: Date.now()
        }
      });
    } else {
      conv.add('I couldn\'t control that room right now.');
    }
  }
  
  /**
   * Create dashboard status card
   */
  static createDashboardCard(dashboardData) {
    const rows = [
      ['Status', dashboardData.homeMode],
      ['Devices Online', `${dashboardData.onlineDevices}/${dashboardData.totalDevices}`],
      ['Active Scenes', dashboardData.activeScenes.toString()],
      ['Temperature', `${dashboardData.temperature}°F`],
      ['Security', dashboardData.securityStatus]
    ];
    
    return new Card({
      title: 'Home Status',
      subtitle: 'Current smart home overview',
      text: `Your home is in ${dashboardData.homeMode} mode with ${dashboardData.onlineDevices} devices online.`,
      image: new Image({
        url: `${process.env.BASE_URL}/images/dashboard-card.png`,
        alt: 'Home Dashboard'
      })
    });
  }
  
  /**
   * Create scenes card
   */
  static createScenesCard(scenesData) {
    const scenesList = scenesData.scenes.slice(0, 5).map(scene => 
      `• ${scene.name}${scene.isActive ? ' (Active)' : ''}`
    ).join('\n');
    
    return new Card({
      title: 'Available Scenes',
      subtitle: `${scenesData.scenes.length} scenes configured`,
      text: scenesList,
      image: new Image({
        url: `${process.env.BASE_URL}/images/scenes-card.png`,
        alt: 'Smart Home Scenes'
      })
    });
  }
}

module.exports = DisplayHandlers;