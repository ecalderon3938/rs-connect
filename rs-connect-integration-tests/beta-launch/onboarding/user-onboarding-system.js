/**
 * User Onboarding System for RS Connect
 * Comprehensive onboarding flow with progress tracking and optimization
 */

const EventEmitter = require('events');

class UserOnboardingSystem extends EventEmitter {
  constructor(analytics) {
    super();
    
    this.analytics = analytics;
    this.flows = new Map();
    this.userProgress = new Map();
    this.abTests = new Map();
    
    this.config = {
      completion_targets: {
        24_hours: 0.70,    // 70% complete within 24 hours
        7_days: 0.90,      // 90% complete within 7 days
        overall: 0.85      // 85% overall completion rate
      },
      engagement_targets: {
        first_device: 0.90,      // 90% add at least one device
        first_automation: 0.60,   // 60% create first automation
        voice_setup: 0.75,       // 75% complete voice setup
        ai_interaction: 0.80     // 80% interact with RSA AI
      }
    };
    
    this.initialize();
  }

  initialize() {
    // Setup onboarding flows
    this.setupOnboardingFlows();
    
    // Initialize A/B tests
    this.initializeABTests();
    
    // Setup progress tracking
    this.setupProgressTracking();
  }

  /**
   * Setup onboarding flows
   */
  setupOnboardingFlows() {
    // New user onboarding flow
    this.flows.set('new_user', {
      name: 'New User Onboarding',
      description: 'Complete onboarding for first-time users',
      target_completion: 15, // minutes
      steps: [
        {
          id: 'welcome',
          name: 'Welcome & Introduction',
          type: 'intro',
          duration: 2,
          required: true,
          content: {
            title: 'Welcome to RS Connect! 🏠',
            subtitle: 'Your AI-powered smart home companion',
            description: 'Transform your house into an intelligent home with seamless device control, powerful automations, and AI assistance.',
            video_url: '/onboarding/welcome-video.mp4',
            features_preview: [
              'Control all devices from one app',
              'Create intelligent automations',
              'Talk to RSA, your AI assistant',
              'Works with 1000+ devices'
            ]
          },
          actions: ['continue']
        },
        
        {
          id: 'hub_setup',
          name: 'Hub Setup & Connection',
          type: 'setup',
          duration: 5,
          required: true,
          content: {
            title: 'Connect Your RS Connect Hub',
            description: 'Let\'s get your hub connected to your home network',
            instructions: [
              'Plug in your RS Connect Hub',
              'Wait for the blue light to appear',
              'Press the connect button on your hub',
              'Follow the WiFi setup process'
            ],
            troubleshooting: {
              'Hub not powering on': 'Check power cable connection',
              'Can\'t find WiFi': 'Make sure you\'re on 2.4GHz network',
              'Connection timeout': 'Move hub closer to router'
            }
          },
          validation: {
            type: 'hub_connected',
            timeout: 300000 // 5 minutes
          },
          actions: ['connect_hub', 'troubleshoot', 'skip']
        },
        
        {
          id: 'device_discovery',
          name: 'Discover Your Devices',
          type: 'discovery',
          duration: 3,
          required: true,
          content: {
            title: 'Let\'s Find Your Smart Devices',
            description: 'RS Connect will automatically discover compatible devices in your home',
            supported_protocols: ['Zigbee', 'Z-Wave', 'Matter', 'WiFi', 'Bluetooth'],
            discovery_tips: [
              'Make sure devices are in pairing mode',
              'Keep devices close to the hub during setup',
              'Some devices may need manual addition'
            ]
          },
          validation: {
            type: 'devices_found',
            minimum_count: 1
          },
          actions: ['start_discovery', 'add_manually', 'skip']
        },
        
        {
          id: 'first_device',
          name: 'Add Your First Device',
          type: 'device_setup',
          duration: 4,
          required: true,
          content: {
            title: 'Add Your First Smart Device',
            description: 'Select a device to add to your RS Connect system',
            device_categories: [
              { name: 'Lights', icon: '💡', popular: true },
              { name: 'Switches', icon: '🎛️', popular: true },
              { name: 'Sensors', icon: '🌡️', popular: false },
              { name: 'Locks', icon: '🔒', popular: true },
              { name: 'Cameras', icon: '📹', popular: false },
              { name: 'Thermostats', icon: '🌡️', popular: true }
            ]
          },
          validation: {
            type: 'device_added',
            minimum_count: 1
          },
          actions: ['add_device', 'browse_devices', 'skip']
        },
        
        {
          id: 'device_control',
          name: 'Test Device Control',
          type: 'interaction',
          duration: 2,
          required: true,
          content: {
            title: 'Try Controlling Your Device',
            description: 'Let\'s make sure everything is working perfectly',
            test_instructions: [
              'Tap the device card to open controls',
              'Toggle your device on and off',
              'Adjust settings if available',
              'Notice how fast it responds!'
            ],
            success_message: '🎉 Perfect! Your device responded in {{response_time}}ms'
          },
          validation: {
            type: 'device_controlled',
            response_time_target: 100 // milliseconds
          },
          actions: ['test_control', 'next']
        },
        
        {
          id: 'rsa_intro',
          name: 'Meet RSA, Your AI Assistant',
          type: 'ai_intro',
          duration: 3,
          required: true,
          content: {
            title: 'Meet RSA, Your Smart Home AI Assistant 🤖',
            description: 'RSA can help you control devices, create automations, and answer questions about your smart home.',
            sample_commands: [
              'Turn on the living room lights',
              'What\'s the temperature in the bedroom?',
              'Create a good night automation',
              'Show me my energy usage'
            ],
            voice_setup_prompt: 'Enable voice control for hands-free convenience'
          },
          actions: ['try_rsa', 'setup_voice', 'skip']
        },
        
        {
          id: 'voice_setup',
          name: 'Voice Control Setup',
          type: 'voice_setup',
          duration: 3,
          required: false,
          content: {
            title: 'Set Up Voice Control',
            description: 'Enable voice commands for hands-free smart home control',
            permission_explanation: 'We need microphone access to hear your voice commands. Voice processing happens locally on your device for privacy.',
            wake_word_options: ['Hey RSA', 'RS Connect', 'Smart Home'],
            voice_training: {
              enabled: true,
              sample_phrases: [
                'Turn on the lights',
                'Good morning',
                'Lock the doors',
                'Set temperature to 72'
              ]
            }
          },
          validation: {
            type: 'voice_calibrated',
            accuracy_threshold: 0.8
          },
          actions: ['enable_voice', 'train_voice', 'skip']
        },
        
        {
          id: 'first_automation',
          name: 'Create Your First Automation',
          type: 'automation_setup',
          duration: 5,
          required: false,
          content: {
            title: 'Create Your First Smart Automation',
            description: 'Automations make your home intelligent by triggering actions automatically',
            templates: [
              {
                name: 'Good Morning',
                description: 'Turn on lights and adjust thermostat when you wake up',
                triggers: ['time: 7:00 AM', 'motion: bedroom'],
                actions: ['lights: on', 'thermostat: 72°F'],
                difficulty: 'easy'
              },
              {
                name: 'Leaving Home',
                description: 'Lock doors and turn off lights when you leave',
                triggers: ['location: away', 'time: weekday morning'],
                actions: ['lights: off', 'doors: lock', 'thermostat: away'],
                difficulty: 'easy'
              },
              {
                name: 'Movie Time',
                description: 'Dim lights and close blinds for movie watching',
                triggers: ['scene: movie time'],
                actions: ['lights: dim 20%', 'blinds: close'],
                difficulty: 'medium'
              }
            ]
          },
          validation: {
            type: 'automation_created'
          },
          actions: ['create_automation', 'browse_templates', 'skip']
        },
        
        {
          id: 'app_tour',
          name: 'App Features Tour',
          type: 'feature_tour',
          duration: 4,
          required: false,
          content: {
            title: 'Explore RS Connect Features',
            description: 'Quick tour of the main app features',
            tour_stops: [
              {
                screen: 'dashboard',
                title: 'Your Smart Home Dashboard',
                description: 'See all your devices, automations, and system status at a glance'
              },
              {
                screen: 'devices',
                title: 'Device Management',
                description: 'Add, organize, and control all your smart devices'
              },
              {
                screen: 'automations',
                title: 'Automation Builder',
                description: 'Create intelligent automations with our visual builder'
              },
              {
                screen: 'rsa_chat',
                title: 'RSA AI Assistant',
                description: 'Chat with RSA for help, device control, and automation creation'
              },
              {
                screen: 'settings',
                title: 'Settings & Preferences',
                description: 'Customize your experience and manage your smart home'
              }
            ]
          },
          actions: ['start_tour', 'skip']
        },
        
        {
          id: 'completion',
          name: 'Setup Complete',
          type: 'completion',
          duration: 1,
          required: true,
          content: {
            title: 'Welcome to Your Smart Home! 🎉',
            description: 'You\'re all set up and ready to enjoy your intelligent home',
            achievement_summary: {
              devices_added: '{{device_count}}',
              automations_created: '{{automation_count}}',
              voice_enabled: '{{voice_status}}',
              completion_time: '{{duration}}'
            },
            next_steps: [
              'Explore more device integrations',
              'Create advanced automations',
              'Invite family members',
              'Enable cloud backup'
            ],
            support_resources: [
              'Help Center & Tutorials',
              'Community Forum',
              'Live Chat Support',
              'Video Guides'
            ]
          },
          actions: ['finish', 'explore_features']
        }
      ]
    });

    // Beta tester onboarding (streamlined)
    this.flows.set('beta_tester', {
      name: 'Beta Tester Onboarding',
      description: 'Streamlined onboarding for beta testers',
      target_completion: 10, // minutes
      steps: [
        {
          id: 'beta_welcome',
          name: 'Beta Tester Welcome',
          type: 'intro',
          duration: 2,
          required: true,
          content: {
            title: 'Welcome, Beta Tester! 🧪',
            subtitle: 'Thank you for helping us build the future of smart homes',
            description: 'As a beta tester, you get early access to cutting-edge features. Your feedback is invaluable!',
            beta_features: [
              'Latest RSA AI capabilities',
              'Experimental automation features',
              'Advanced device integrations',
              'Priority feature requests'
            ],
            feedback_importance: 'Your testing and feedback helps us create the best smart home experience possible.'
          }
        },
        // ... abbreviated beta flow with key steps only
      ]
    });
  }

  /**
   * Start onboarding for user
   */
  async startOnboarding(userId, flowId = 'new_user', options = {}) {
    const flow = this.flows.get(flowId);
    
    if (!flow) {
      throw new Error(`Onboarding flow ${flowId} not found`);
    }
    
    // Assign A/B test variant if applicable
    const variant = await this.assignABTestVariant(userId, flowId);
    
    const session = {
      id: `onboarding_${userId}_${Date.now()}`,
      userId,
      flowId,
      variant,
      startedAt: Date.now(),
      currentStep: 0,
      completedSteps: [],
      skippedSteps: [],
      progress: 0,
      estimatedTimeRemaining: flow.target_completion,
      
      // Progress tracking
      metrics: {
        stepDurations: [],
        totalTime: 0,
        interactionCount: 0,
        helpRequests: 0,
        errors: 0
      },
      
      // User data collected during onboarding
      userData: {
        devices: [],
        automations: [],
        preferences: {},
        capabilities: {}
      },
      
      // Flow customizations
      customizations: options.customizations || {}
    };
    
    this.userProgress.set(userId, session);
    
    // Track onboarding start
    await this.analytics.track('onboarding:started', {
      user_id: userId,
      flow_id: flowId,
      variant: variant,
      session_id: session.id
    }, userId);
    
    this.emit('onboarding:started', { userId, session });
    
    return session;
  }

  /**
   * Get current step for user
   */
  getCurrentStep(userId) {
    const session = this.userProgress.get(userId);
    
    if (!session) {
      return null;
    }
    
    const flow = this.flows.get(session.flowId);
    const currentStep = flow.steps[session.currentStep];
    
    // Apply A/B test variant modifications
    const modifiedStep = this.applyVariantModifications(currentStep, session.variant);
    
    return {
      ...modifiedStep,
      stepNumber: session.currentStep + 1,
      totalSteps: flow.steps.length,
      progress: Math.round((session.currentStep / flow.steps.length) * 100),
      estimatedTimeRemaining: session.estimatedTimeRemaining
    };
  }

  /**
   * Complete current step
   */
  async completeStep(userId, stepData = {}) {
    const session = this.userProgress.get(userId);
    
    if (!session) {
      throw new Error('No active onboarding session found');
    }
    
    const flow = this.flows.get(session.flowId);
    const currentStep = flow.steps[session.currentStep];
    const stepStartTime = session.metrics.stepStartTime || Date.now();
    const stepDuration = Date.now() - stepStartTime;
    
    // Validate step completion if required
    if (currentStep.validation) {
      const validation = await this.validateStep(userId, currentStep.validation, stepData);
      if (!validation.valid) {
        throw new Error(`Step validation failed: ${validation.error}`);
      }
    }
    
    // Record step completion
    session.completedSteps.push({
      stepId: currentStep.id,
      completedAt: Date.now(),
      duration: stepDuration,
      data: stepData
    });
    
    session.metrics.stepDurations.push(stepDuration);
    session.metrics.totalTime = Date.now() - session.startedAt;
    session.currentStep++;
    session.progress = Math.round((session.currentStep / flow.steps.length) * 100);
    
    // Update user data based on step
    await this.updateUserData(session, currentStep, stepData);
    
    // Track step completion
    await this.analytics.track('onboarding:step_completed', {
      user_id: userId,
      session_id: session.id,
      step_id: currentStep.id,
      step_name: currentStep.name,
      duration: stepDuration,
      step_number: session.currentStep,
      progress: session.progress
    }, userId);
    
    // Check if onboarding is complete
    if (session.currentStep >= flow.steps.length) {
      await this.completeOnboarding(userId);
    }
    
    this.emit('onboarding:step_completed', { userId, stepId: currentStep.id, session });
    
    return {
      completed: true,
      nextStep: this.getCurrentStep(userId)
    };
  }

  /**
   * Skip current step
   */
  async skipStep(userId, reason = 'user_choice') {
    const session = this.userProgress.get(userId);
    
    if (!session) {
      throw new Error('No active onboarding session found');
    }
    
    const flow = this.flows.get(session.flowId);
    const currentStep = flow.steps[session.currentStep];
    
    // Check if step is required
    if (currentStep.required) {
      throw new Error('Cannot skip required step');
    }
    
    // Record step skip
    session.skippedSteps.push({
      stepId: currentStep.id,
      skippedAt: Date.now(),
      reason
    });
    
    session.currentStep++;
    session.progress = Math.round((session.currentStep / flow.steps.length) * 100);
    
    // Track step skip
    await this.analytics.track('onboarding:step_skipped', {
      user_id: userId,
      session_id: session.id,
      step_id: currentStep.id,
      step_name: currentStep.name,
      reason,
      step_number: session.currentStep,
      progress: session.progress
    }, userId);
    
    // Check if onboarding is complete
    if (session.currentStep >= flow.steps.length) {
      await this.completeOnboarding(userId);
    }
    
    this.emit('onboarding:step_skipped', { userId, stepId: currentStep.id, reason, session });
    
    return {
      skipped: true,
      nextStep: this.getCurrentStep(userId)
    };
  }

  /**
   * Complete onboarding
   */
  async completeOnboarding(userId) {
    const session = this.userProgress.get(userId);
    
    if (!session) {
      throw new Error('No active onboarding session found');
    }
    
    session.completedAt = Date.now();
    session.totalDuration = session.completedAt - session.startedAt;
    session.progress = 100;
    
    // Calculate completion metrics
    const metrics = await this.calculateCompletionMetrics(session);
    
    // Track onboarding completion
    await this.analytics.track('onboarding:completed', {
      user_id: userId,
      session_id: session.id,
      flow_id: session.flowId,
      variant: session.variant,
      total_duration: session.totalDuration,
      steps_completed: session.completedSteps.length,
      steps_skipped: session.skippedSteps.length,
      completion_rate: metrics.completionRate,
      engagement_score: metrics.engagementScore
    }, userId);
    
    // Update user profile with onboarding data
    await this.updateUserProfile(userId, session);
    
    // Trigger post-onboarding actions
    await this.triggerPostOnboardingActions(userId, session);
    
    this.emit('onboarding:completed', { userId, session, metrics });
    
    return {
      completed: true,
      metrics,
      session
    };
  }

  /**
   * Calculate completion metrics
   */
  async calculateCompletionMetrics(session) {
    const flow = this.flows.get(session.flowId);
    const requiredSteps = flow.steps.filter(step => step.required).length;
    const completedRequired = session.completedSteps.filter(step => 
      flow.steps.find(s => s.id === step.stepId)?.required
    ).length;
    
    const completionRate = requiredSteps > 0 ? completedRequired / requiredSteps : 0;
    const timeEfficiency = session.totalDuration <= (flow.target_completion * 60 * 1000) ? 1 : 0.5;
    const interactionQuality = session.metrics.errors === 0 ? 1 : 0.7;
    
    const engagementScore = (completionRate * 0.5) + (timeEfficiency * 0.3) + (interactionQuality * 0.2);
    
    return {
      completionRate,
      timeEfficiency,
      interactionQuality,
      engagementScore,
      totalTime: session.totalDuration,
      averageStepTime: session.metrics.stepDurations.reduce((a, b) => a + b, 0) / session.metrics.stepDurations.length
    };
  }

  /**
   * Get onboarding analytics
   */
  async getOnboardingAnalytics(timeRange = '30d') {
    const analytics = {
      completion_rates: await this.getCompletionRates(timeRange),
      step_analytics: await this.getStepAnalytics(timeRange),
      abandonment_points: await this.getAbandonmentPoints(timeRange),
      time_to_complete: await this.getTimeToComplete(timeRange),
      user_satisfaction: await this.getUserSatisfaction(timeRange),
      ab_test_results: await this.getABTestResults(timeRange)
    };
    
    return analytics;
  }

  // Helper methods
  async assignABTestVariant(userId, flowId) {
    // Simple A/B test assignment
    return Math.random() > 0.5 ? 'variant_a' : 'variant_b';
  }
  
  applyVariantModifications(step, variant) {
    // Apply A/B test modifications
    return step;
  }
  
  async validateStep(userId, validation, stepData) {
    // Step validation logic
    return { valid: true };
  }
  
  async updateUserData(session, step, stepData) {
    // Update user data based on step completion
  }
  
  async updateUserProfile(userId, session) {
    // Update user profile with onboarding data
  }
  
  async triggerPostOnboardingActions(userId, session) {
    // Trigger follow-up actions after onboarding
  }
  
  initializeABTests() {
    // Initialize A/B tests
  }
  
  setupProgressTracking() {
    // Setup progress tracking
  }
  
  async getCompletionRates(timeRange) {
    return { overall: 0.85, new_user: 0.82, beta_tester: 0.95 };
  }
  
  async getStepAnalytics(timeRange) {
    return { hub_setup: { completion: 0.95 }, device_discovery: { completion: 0.88 } };
  }
  
  async getAbandonmentPoints(timeRange) {
    return [{ step: 'hub_setup', abandonment_rate: 0.15 }];
  }
  
  async getTimeToComplete(timeRange) {
    return { median: 12, p75: 18, p90: 25 };
  }
  
  async getUserSatisfaction(timeRange) {
    return { average_rating: 4.2, completion_satisfaction: 4.5 };
  }
  
  async getABTestResults(timeRange) {
    return { variant_a: { completion: 0.83 }, variant_b: { completion: 0.87 } };
  }
}

module.exports = { UserOnboardingSystem };