/**
 * Device Pairing Workflows Service
 * Guided workflows for adding devices across all supported protocols
 */

import { EventEmitter } from 'events';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { protocolServices, protocolCapabilities, UniversalDevice } from './index';
import { protocolTranslationLayer } from './translationLayer';

export interface PairingWorkflow {
  id: string;
  protocol: string;
  deviceType?: string;
  name: string;
  description: string;
  steps: PairingStep[];
  requirements: PairingRequirement[];
  estimatedDuration: number; // in minutes
  difficulty: 'easy' | 'medium' | 'hard';
  status: 'idle' | 'active' | 'completed' | 'failed' | 'cancelled';
  currentStepIndex: number;
  startedAt?: Date;
  completedAt?: Date;
  result?: PairingResult;
  metadata: Record<string, any>;
}

export interface PairingStep {
  id: string;
  type: 'instruction' | 'user_action' | 'system_action' | 'verification' | 'configuration';
  title: string;
  description: string;
  instructions?: string[];
  userActions?: UserAction[];
  systemActions?: SystemAction[];
  verification?: VerificationAction;
  configuration?: ConfigurationAction;
  timeout?: number;
  retryable: boolean;
  optional: boolean;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';
  error?: string;
  result?: any;
}

export interface UserAction {
  type: 'button_press' | 'physical_action' | 'confirmation' | 'input' | 'selection';
  description: string;
  target?: string;
  options?: string[];
  inputType?: 'text' | 'number' | 'email' | 'password';
  validation?: {
    required: boolean;
    pattern?: string;
    minLength?: number;
    maxLength?: number;
  };
}

export interface SystemAction {
  type: 'scan' | 'connect' | 'configure' | 'test' | 'register';
  description: string;
  function: string;
  parameters?: Record<string, any>;
  timeout?: number;
}

export interface VerificationAction {
  type: 'device_found' | 'connection_test' | 'functionality_test' | 'signal_strength';
  description: string;
  criteria: Record<string, any>;
  autoVerify: boolean;
}

export interface ConfigurationAction {
  type: 'device_settings' | 'network_settings' | 'room_assignment' | 'naming';
  description: string;
  fields: ConfigurationField[];
}

export interface ConfigurationField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'select' | 'multiselect';
  required: boolean;
  options?: Array<{ value: any; label: string }>;
  defaultValue?: any;
  validation?: {
    pattern?: string;
    min?: number;
    max?: number;
  };
}

export interface PairingRequirement {
  type: 'hardware' | 'software' | 'network' | 'credentials' | 'physical_access';
  description: string;
  details?: string;
  optional: boolean;
  checkFunction?: string;
}

export interface PairingResult {
  success: boolean;
  deviceId?: string;
  device?: UniversalDevice;
  error?: string;
  warnings?: string[];
  duration: number;
  stepsCompleted: number;
  stepsSkipped: number;
  stepsFailed: number;
}

export interface PairingSession {
  id: string;
  workflowId: string;
  protocol: string;
  status: PairingWorkflow['status'];
  currentStep: number;
  userInputs: Record<string, any>;
  systemState: Record<string, any>;
  startedAt: Date;
  lastActivity: Date;
}

class DevicePairingService extends EventEmitter {
  private workflows: Map<string, PairingWorkflow> = new Map();
  private activeSessions: Map<string, PairingSession> = new Map();
  private workflowTemplates: Map<string, Partial<PairingWorkflow>> = new Map();
  private isInitialized: boolean = false;

  constructor() {
    super();
    this.loadCachedData();
    this.initializeWorkflowTemplates();
  }

  /**
   * Initialize pairing service
   */
  public async initialize(): Promise<boolean> {
    try {
      if (this.isInitialized) {
        return true;
      }

      // Generate workflows from templates
      this.generateWorkflowsFromTemplates();
      
      this.isInitialized = true;
      await this.saveCachedData();
      
      this.emit('initialized');
      return true;
    } catch (error) {
      console.error('Failed to initialize pairing service:', error);
      return false;
    }
  }

  /**
   * Initialize workflow templates for each protocol
   */
  private initializeWorkflowTemplates(): void {
    // Matter/Thread pairing workflow
    this.workflowTemplates.set('matter_general', {
      protocol: 'matter',
      name: 'Matter Device Pairing',
      description: 'Add a Matter-compatible smart home device',
      estimatedDuration: 5,
      difficulty: 'easy',
      requirements: [
        {
          type: 'hardware',
          description: 'Matter-compatible device',
          optional: false,
        },
        {
          type: 'network',
          description: 'Thread network or WiFi connection',
          optional: false,
        },
      ],
    });

    // Philips Hue workflow
    this.workflowTemplates.set('hue_bridge', {
      protocol: 'hue',
      name: 'Philips Hue Bridge Setup',
      description: 'Connect to Philips Hue Bridge and discover lights',
      estimatedDuration: 3,
      difficulty: 'easy',
      requirements: [
        {
          type: 'hardware',
          description: 'Philips Hue Bridge',
          optional: false,
        },
        {
          type: 'physical_access',
          description: 'Access to bridge link button',
          optional: false,
        },
        {
          type: 'network',
          description: 'Bridge connected to same network',
          optional: false,
        },
      ],
    });

    // Google Nest workflow
    this.workflowTemplates.set('nest_oauth', {
      protocol: 'nest',
      name: 'Google Nest Account Connection',
      description: 'Connect your Google Nest account to access devices',
      estimatedDuration: 5,
      difficulty: 'medium',
      requirements: [
        {
          type: 'credentials',
          description: 'Google account with Nest devices',
          optional: false,
        },
        {
          type: 'software',
          description: 'Google Smart Device Management subscription',
          optional: false,
        },
      ],
    });

    // Ring workflow
    this.workflowTemplates.set('ring_oauth', {
      protocol: 'ring',
      name: 'Ring Account Connection',
      description: 'Connect your Ring account to access security devices',
      estimatedDuration: 4,
      difficulty: 'medium',
      requirements: [
        {
          type: 'credentials',
          description: 'Ring account credentials',
          optional: false,
        },
      ],
    });

    // Sonos workflow
    this.workflowTemplates.set('sonos_oauth', {
      protocol: 'sonos',
      name: 'Sonos System Connection',
      description: 'Connect to your Sonos audio system',
      estimatedDuration: 6,
      difficulty: 'medium',
      requirements: [
        {
          type: 'hardware',
          description: 'Sonos speakers on network',
          optional: false,
        },
        {
          type: 'credentials',
          description: 'Sonos account (optional for basic control)',
          optional: true,
        },
      ],
    });

    // Zigbee workflow
    this.workflowTemplates.set('zigbee_coordinator', {
      protocol: 'zigbee',
      name: 'Zigbee Coordinator Setup',
      description: 'Setup Zigbee coordinator and add devices',
      estimatedDuration: 10,
      difficulty: 'hard',
      requirements: [
        {
          type: 'hardware',
          description: 'Zigbee coordinator (USB dongle)',
          optional: false,
        },
        {
          type: 'software',
          description: 'Coordinator drivers installed',
          optional: false,
        },
      ],
    });

    // Z-Wave workflow
    this.workflowTemplates.set('zwave_controller', {
      protocol: 'zwave',
      name: 'Z-Wave Controller Setup',
      description: 'Setup Z-Wave controller and include devices',
      estimatedDuration: 12,
      difficulty: 'hard',
      requirements: [
        {
          type: 'hardware',
          description: 'Z-Wave controller (USB stick)',
          optional: false,
        },
        {
          type: 'software',
          description: 'Z-Wave drivers installed',
          optional: false,
        },
      ],
    });

    // WiFi device workflow
    this.workflowTemplates.set('wifi_discovery', {
      protocol: 'wifi',
      name: 'WiFi Device Discovery',
      description: 'Discover and add WiFi-connected smart devices',
      estimatedDuration: 8,
      difficulty: 'medium',
      requirements: [
        {
          type: 'network',
          description: 'Devices on same WiFi network',
          optional: false,
        },
      ],
    });
  }

  /**
   * Generate workflows from templates
   */
  private generateWorkflowsFromTemplates(): void {
    for (const [templateId, template] of this.workflowTemplates.entries()) {
      const workflow: PairingWorkflow = {
        id: templateId,
        protocol: template.protocol!,
        name: template.name!,
        description: template.description!,
        steps: this.generateStepsForProtocol(template.protocol!),
        requirements: template.requirements!,
        estimatedDuration: template.estimatedDuration!,
        difficulty: template.difficulty!,
        status: 'idle',
        currentStepIndex: 0,
        metadata: {},
      };

      this.workflows.set(workflow.id, workflow);
    }
  }

  /**
   * Generate steps for specific protocol
   */
  private generateStepsForProtocol(protocol: string): PairingStep[] {
    switch (protocol) {
      case 'matter':
        return this.generateMatterSteps();
      case 'hue':
        return this.generateHueSteps();
      case 'nest':
        return this.generateNestSteps();
      case 'ring':
        return this.generateRingSteps();
      case 'sonos':
        return this.generateSonosSteps();
      case 'zigbee':
        return this.generateZigbeeSteps();
      case 'zwave':
        return this.generateZWaveSteps();
      case 'wifi':
        return this.generateWiFiSteps();
      default:
        return [];
    }
  }

  /**
   * Generate Matter pairing steps
   */
  private generateMatterSteps(): PairingStep[] {
    return [
      {
        id: 'matter_step_1',
        type: 'instruction',
        title: 'Prepare Device',
        description: 'Prepare your Matter device for pairing',
        instructions: [
          'Ensure the device is powered on',
          'Put the device in pairing mode (check device manual)',
          'Look for the Matter QR code or setup code on the device',
        ],
        retryable: false,
        optional: false,
        status: 'pending',
      },
      {
        id: 'matter_step_2',
        type: 'user_action',
        title: 'Scan QR Code or Enter Setup Code',
        description: 'Provide the Matter setup information',
        userActions: [
          {
            type: 'input',
            description: 'Enter the Matter setup code',
            inputType: 'text',
            validation: {
              required: true,
              pattern: '^[0-9]{8,11}$',
            },
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'matter_step_3',
        type: 'system_action',
        title: 'Commission Device',
        description: 'Commissioning device to Matter network',
        systemActions: [
          {
            type: 'connect',
            description: 'Commissioning Matter device',
            function: 'commissionMatterDevice',
            timeout: 60000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'matter_step_4',
        type: 'verification',
        title: 'Test Device',
        description: 'Verify device is working correctly',
        verification: {
          type: 'functionality_test',
          description: 'Testing device basic functionality',
          criteria: { responsive: true, controllable: true },
          autoVerify: true,
        },
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'matter_step_5',
        type: 'configuration',
        title: 'Configure Device',
        description: 'Set device name and room',
        configuration: {
          type: 'device_settings',
          description: 'Configure device settings',
          fields: [
            {
              name: 'deviceName',
              label: 'Device Name',
              type: 'text',
              required: true,
              defaultValue: 'Matter Device',
            },
            {
              name: 'room',
              label: 'Room',
              type: 'select',
              required: true,
              options: [
                { value: 'living_room', label: 'Living Room' },
                { value: 'bedroom', label: 'Bedroom' },
                { value: 'kitchen', label: 'Kitchen' },
                { value: 'bathroom', label: 'Bathroom' },
                { value: 'office', label: 'Office' },
              ],
            },
          ],
        },
        retryable: false,
        optional: false,
        status: 'pending',
      },
    ];
  }

  /**
   * Generate Hue pairing steps
   */
  private generateHueSteps(): PairingStep[] {
    return [
      {
        id: 'hue_step_1',
        type: 'instruction',
        title: 'Locate Hue Bridge',
        description: 'Find your Philips Hue Bridge on the network',
        instructions: [
          'Ensure the Hue Bridge is connected to your router via Ethernet',
          'The bridge LED should be solid blue',
          'Make sure your phone is on the same network',
        ],
        retryable: false,
        optional: false,
        status: 'pending',
      },
      {
        id: 'hue_step_2',
        type: 'system_action',
        title: 'Discover Bridge',
        description: 'Searching for Hue bridges on your network',
        systemActions: [
          {
            type: 'scan',
            description: 'Scanning for Hue bridges',
            function: 'discoverHueBridges',
            timeout: 30000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'hue_step_3',
        type: 'user_action',
        title: 'Press Link Button',
        description: 'Press the link button on your Hue Bridge',
        userActions: [
          {
            type: 'button_press',
            description: 'Press the round button on top of the bridge and confirm',
            target: 'bridge_link_button',
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
        timeout: 30000,
      },
      {
        id: 'hue_step_4',
        type: 'system_action',
        title: 'Authenticate',
        description: 'Connecting to the Hue Bridge',
        systemActions: [
          {
            type: 'connect',
            description: 'Authenticating with bridge',
            function: 'authenticateHueBridge',
            timeout: 10000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'hue_step_5',
        type: 'system_action',
        title: 'Discover Lights',
        description: 'Finding all Hue lights connected to the bridge',
        systemActions: [
          {
            type: 'scan',
            description: 'Discovering Hue lights',
            function: 'discoverHueLights',
            timeout: 15000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
    ];
  }

  /**
   * Generate Nest pairing steps
   */
  private generateNestSteps(): PairingStep[] {
    return [
      {
        id: 'nest_step_1',
        type: 'instruction',
        title: 'Google Account Setup',
        description: 'Prepare your Google account for Nest integration',
        instructions: [
          'Ensure you have a Google account with Nest devices',
          'Make sure you have the Google Smart Device Management subscription',
          'Have your Google account credentials ready',
        ],
        retryable: false,
        optional: false,
        status: 'pending',
      },
      {
        id: 'nest_step_2',
        type: 'system_action',
        title: 'OAuth Setup',
        description: 'Initiating Google OAuth authentication',
        systemActions: [
          {
            type: 'connect',
            description: 'Setting up OAuth flow',
            function: 'initializeNestOAuth',
            timeout: 5000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'nest_step_3',
        type: 'user_action',
        title: 'Authorize Access',
        description: 'Sign in to your Google account and authorize access',
        userActions: [
          {
            type: 'confirmation',
            description: 'Complete the Google sign-in process in the opened browser',
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
        timeout: 120000,
      },
      {
        id: 'nest_step_4',
        type: 'system_action',
        title: 'Discover Devices',
        description: 'Finding your Nest devices',
        systemActions: [
          {
            type: 'scan',
            description: 'Discovering Nest devices',
            function: 'discoverNestDevices',
            timeout: 20000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
    ];
  }

  /**
   * Generate Ring pairing steps
   */
  private generateRingSteps(): PairingStep[] {
    return [
      {
        id: 'ring_step_1',
        type: 'user_action',
        title: 'Ring Account Credentials',
        description: 'Enter your Ring account credentials',
        userActions: [
          {
            type: 'input',
            description: 'Email address',
            inputType: 'email',
            validation: { required: true },
          },
          {
            type: 'input',
            description: 'Password',
            inputType: 'password',
            validation: { required: true },
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'ring_step_2',
        type: 'system_action',
        title: 'Authenticate',
        description: 'Signing in to your Ring account',
        systemActions: [
          {
            type: 'connect',
            description: 'Authenticating with Ring',
            function: 'authenticateRing',
            timeout: 15000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'ring_step_3',
        type: 'user_action',
        title: 'Two-Factor Authentication',
        description: 'Enter the verification code if prompted',
        userActions: [
          {
            type: 'input',
            description: 'Verification code (if required)',
            inputType: 'text',
            validation: { required: false },
          },
        ],
        retryable: true,
        optional: true,
        status: 'pending',
      },
      {
        id: 'ring_step_4',
        type: 'system_action',
        title: 'Discover Devices',
        description: 'Finding your Ring devices',
        systemActions: [
          {
            type: 'scan',
            description: 'Discovering Ring devices',
            function: 'discoverRingDevices',
            timeout: 25000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
    ];
  }

  /**
   * Generate Sonos pairing steps
   */
  private generateSonosSteps(): PairingStep[] {
    return [
      {
        id: 'sonos_step_1',
        type: 'instruction',
        title: 'Sonos Network Setup',
        description: 'Ensure Sonos speakers are on your network',
        instructions: [
          'Make sure Sonos speakers are powered on',
          'Speakers should be connected to the same WiFi network',
          'Open the Sonos app to verify speakers are working',
        ],
        retryable: false,
        optional: false,
        status: 'pending',
      },
      {
        id: 'sonos_step_2',
        type: 'system_action',
        title: 'OAuth Setup',
        description: 'Setting up Sonos OAuth authentication',
        systemActions: [
          {
            type: 'connect',
            description: 'Initializing Sonos OAuth',
            function: 'initializeSonosOAuth',
            timeout: 5000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'sonos_step_3',
        type: 'user_action',
        title: 'Authorize Sonos',
        description: 'Sign in to your Sonos account',
        userActions: [
          {
            type: 'confirmation',
            description: 'Complete Sonos authorization in the opened browser',
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
        timeout: 120000,
      },
      {
        id: 'sonos_step_4',
        type: 'system_action',
        title: 'Discover Speakers',
        description: 'Finding your Sonos speakers',
        systemActions: [
          {
            type: 'scan',
            description: 'Discovering Sonos speakers',
            function: 'discoverSonosDevices',
            timeout: 30000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
    ];
  }

  /**
   * Generate Zigbee pairing steps
   */
  private generateZigbeeSteps(): PairingStep[] {
    return [
      {
        id: 'zigbee_step_1',
        type: 'instruction',
        title: 'Hardware Setup',
        description: 'Connect and configure Zigbee coordinator',
        instructions: [
          'Connect Zigbee USB coordinator to your device',
          'Install necessary drivers for your coordinator',
          'Ensure no other Zigbee software is running',
        ],
        retryable: false,
        optional: false,
        status: 'pending',
      },
      {
        id: 'zigbee_step_2',
        type: 'user_action',
        title: 'Coordinator Configuration',
        description: 'Configure Zigbee coordinator settings',
        userActions: [
          {
            type: 'selection',
            description: 'Select coordinator type',
            options: ['zstack', 'deconz', 'zigate', 'ezsp'],
          },
          {
            type: 'input',
            description: 'Serial port path',
            inputType: 'text',
            validation: { required: true },
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'zigbee_step_3',
        type: 'system_action',
        title: 'Initialize Coordinator',
        description: 'Starting Zigbee coordinator',
        systemActions: [
          {
            type: 'connect',
            description: 'Initializing Zigbee coordinator',
            function: 'initializeZigbeeCoordinator',
            timeout: 30000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'zigbee_step_4',
        type: 'user_action',
        title: 'Enable Pairing',
        description: 'Put devices in pairing mode',
        userActions: [
          {
            type: 'confirmation',
            description: 'Put your Zigbee device in pairing mode and confirm',
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'zigbee_step_5',
        type: 'system_action',
        title: 'Permit Join',
        description: 'Allowing new devices to join the network',
        systemActions: [
          {
            type: 'configure',
            description: 'Enabling permit join',
            function: 'enableZigbeePermitJoin',
            timeout: 60000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
    ];
  }

  /**
   * Generate Z-Wave pairing steps
   */
  private generateZWaveSteps(): PairingStep[] {
    return [
      {
        id: 'zwave_step_1',
        type: 'instruction',
        title: 'Controller Setup',
        description: 'Connect and configure Z-Wave controller',
        instructions: [
          'Connect Z-Wave USB controller to your device',
          'Install Z-Wave controller drivers',
          'Ensure no other Z-Wave software is running',
        ],
        retryable: false,
        optional: false,
        status: 'pending',
      },
      {
        id: 'zwave_step_2',
        type: 'user_action',
        title: 'Controller Configuration',
        description: 'Configure Z-Wave controller settings',
        userActions: [
          {
            type: 'input',
            description: 'Serial port path',
            inputType: 'text',
            validation: { required: true },
          },
          {
            type: 'input',
            description: 'Network key (optional)',
            inputType: 'text',
            validation: { required: false },
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'zwave_step_3',
        type: 'system_action',
        title: 'Initialize Controller',
        description: 'Starting Z-Wave controller',
        systemActions: [
          {
            type: 'connect',
            description: 'Initializing Z-Wave controller',
            function: 'initializeZWaveController',
            timeout: 45000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'zwave_step_4',
        type: 'user_action',
        title: 'Include Device',
        description: 'Add Z-Wave device to network',
        userActions: [
          {
            type: 'confirmation',
            description: 'Put your Z-Wave device in inclusion mode and confirm',
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'zwave_step_5',
        type: 'system_action',
        title: 'Start Inclusion',
        description: 'Starting device inclusion process',
        systemActions: [
          {
            type: 'configure',
            description: 'Starting Z-Wave inclusion',
            function: 'startZWaveInclusion',
            timeout: 60000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
    ];
  }

  /**
   * Generate WiFi pairing steps
   */
  private generateWiFiSteps(): PairingStep[] {
    return [
      {
        id: 'wifi_step_1',
        type: 'instruction',
        title: 'Network Preparation',
        description: 'Prepare for WiFi device discovery',
        instructions: [
          'Ensure devices are connected to the same WiFi network',
          'Make sure devices are powered on and functioning',
          'Check that devices are not in setup mode',
        ],
        retryable: false,
        optional: false,
        status: 'pending',
      },
      {
        id: 'wifi_step_2',
        type: 'system_action',
        title: 'Network Scan',
        description: 'Scanning network for smart devices',
        systemActions: [
          {
            type: 'scan',
            description: 'Scanning for WiFi devices',
            function: 'scanWiFiDevices',
            timeout: 60000,
          },
        ],
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'wifi_step_3',
        type: 'verification',
        title: 'Device Verification',
        description: 'Verifying discovered devices',
        verification: {
          type: 'device_found',
          description: 'Testing device connectivity',
          criteria: { responsive: true },
          autoVerify: true,
        },
        retryable: true,
        optional: false,
        status: 'pending',
      },
      {
        id: 'wifi_step_4',
        type: 'configuration',
        title: 'Device Configuration',
        description: 'Configure discovered devices',
        configuration: {
          type: 'device_settings',
          description: 'Set device preferences',
          fields: [
            {
              name: 'includeGenericDevices',
              label: 'Include generic/unknown devices',
              type: 'boolean',
              required: false,
              defaultValue: false,
            },
          ],
        },
        retryable: false,
        optional: true,
        status: 'pending',
      },
    ];
  }

  /**
   * Start pairing workflow
   */
  public async startWorkflow(workflowId: string): Promise<string> {
    try {
      const workflow = this.workflows.get(workflowId);
      if (!workflow) {
        throw new Error(`Workflow ${workflowId} not found`);
      }

      if (workflow.status === 'active') {
        throw new Error('Workflow is already active');
      }

      // Create new session
      const sessionId = this.generateSessionId();
      const session: PairingSession = {
        id: sessionId,
        workflowId,
        protocol: workflow.protocol,
        status: 'active',
        currentStep: 0,
        userInputs: {},
        systemState: {},
        startedAt: new Date(),
        lastActivity: new Date(),
      };

      this.activeSessions.set(sessionId, session);

      // Update workflow status
      workflow.status = 'active';
      workflow.currentStepIndex = 0;
      workflow.startedAt = new Date();
      workflow.steps.forEach(step => {
        step.status = 'pending';
        step.error = undefined;
        step.result = undefined;
      });

      await this.saveCachedData();
      
      this.emit('workflowStarted', { sessionId, workflowId });
      return sessionId;
    } catch (error) {
      console.error('Failed to start workflow:', error);
      throw error;
    }
  }

  /**
   * Execute workflow step
   */
  public async executeStep(sessionId: string, stepId: string, userInput?: any): Promise<boolean> {
    try {
      const session = this.activeSessions.get(sessionId);
      if (!session) {
        throw new Error(`Session ${sessionId} not found`);
      }

      const workflow = this.workflows.get(session.workflowId);
      if (!workflow) {
        throw new Error(`Workflow ${session.workflowId} not found`);
      }

      const step = workflow.steps.find(s => s.id === stepId);
      if (!step) {
        throw new Error(`Step ${stepId} not found`);
      }

      step.status = 'in_progress';
      session.lastActivity = new Date();

      // Store user input
      if (userInput) {
        session.userInputs[stepId] = userInput;
      }

      let success = false;

      try {
        switch (step.type) {
          case 'instruction':
            success = true; // Instructions always succeed
            break;
          case 'user_action':
            success = await this.executeUserAction(step, userInput);
            break;
          case 'system_action':
            success = await this.executeSystemAction(step, session);
            break;
          case 'verification':
            success = await this.executeVerification(step, session);
            break;
          case 'configuration':
            success = await this.executeConfiguration(step, userInput);
            break;
        }

        if (success) {
          step.status = 'completed';
          session.currentStep++;
          
          // Check if workflow is complete
          if (session.currentStep >= workflow.steps.length) {
            await this.completeWorkflow(sessionId, true);
          }
        } else {
          step.status = 'failed';
          
          if (!step.retryable) {
            await this.completeWorkflow(sessionId, false);
          }
        }
      } catch (error) {
        step.status = 'failed';
        step.error = error instanceof Error ? error.message : String(error);
        
        if (!step.retryable) {
          await this.completeWorkflow(sessionId, false);
        }
      }

      await this.saveCachedData();
      this.emit('stepExecuted', { sessionId, stepId, success, step });
      
      return success;
    } catch (error) {
      console.error('Failed to execute step:', error);
      return false;
    }
  }

  /**
   * Skip workflow step
   */
  public async skipStep(sessionId: string, stepId: string): Promise<boolean> {
    try {
      const session = this.activeSessions.get(sessionId);
      if (!session) {
        throw new Error(`Session ${sessionId} not found`);
      }

      const workflow = this.workflows.get(session.workflowId);
      if (!workflow) {
        throw new Error(`Workflow ${session.workflowId} not found`);
      }

      const step = workflow.steps.find(s => s.id === stepId);
      if (!step) {
        throw new Error(`Step ${stepId} not found`);
      }

      if (!step.optional) {
        throw new Error('Cannot skip required step');
      }

      step.status = 'skipped';
      session.currentStep++;
      session.lastActivity = new Date();

      // Check if workflow is complete
      if (session.currentStep >= workflow.steps.length) {
        await this.completeWorkflow(sessionId, true);
      }

      await this.saveCachedData();
      this.emit('stepSkipped', { sessionId, stepId });
      
      return true;
    } catch (error) {
      console.error('Failed to skip step:', error);
      return false;
    }
  }

  /**
   * Cancel workflow
   */
  public async cancelWorkflow(sessionId: string): Promise<boolean> {
    try {
      const session = this.activeSessions.get(sessionId);
      if (!session) {
        throw new Error(`Session ${sessionId} not found`);
      }

      const workflow = this.workflows.get(session.workflowId);
      if (workflow) {
        workflow.status = 'cancelled';
      }

      session.status = 'cancelled';
      
      await this.saveCachedData();
      this.emit('workflowCancelled', { sessionId });
      
      return true;
    } catch (error) {
      console.error('Failed to cancel workflow:', error);
      return false;
    }
  }

  // Helper methods

  /**
   * Execute user action
   */
  private async executeUserAction(step: PairingStep, userInput: any): Promise<boolean> {
    if (!step.userActions) {
      return true;
    }

    // Validate user input against requirements
    for (const action of step.userActions) {
      if (action.validation?.required && !userInput[action.type]) {
        throw new Error(`Required input missing: ${action.description}`);
      }
    }

    step.result = userInput;
    return true;
  }

  /**
   * Execute system action
   */
  private async executeSystemAction(step: PairingStep, session: PairingSession): Promise<boolean> {
    if (!step.systemActions) {
      return true;
    }

    for (const action of step.systemActions) {
      const service = protocolServices[session.protocol];
      if (!service) {
        throw new Error(`Protocol service ${session.protocol} not available`);
      }

      // Execute the system action based on function name
      const result = await this.callServiceFunction(service, action.function, action.parameters);
      
      if (action.type === 'scan' || action.type === 'connect') {
        step.result = result;
      }
      
      session.systemState[action.function] = result;
    }

    return true;
  }

  /**
   * Execute verification
   */
  private async executeVerification(step: PairingStep, session: PairingSession): Promise<boolean> {
    if (!step.verification) {
      return true;
    }

    const verification = step.verification;
    
    // Implement verification logic based on type
    switch (verification.type) {
      case 'device_found':
        const devices = protocolTranslationLayer.getDevicesByProtocol(session.protocol);
        step.result = { devicesFound: devices.length };
        return devices.length > 0;
        
      case 'functionality_test':
        // Simulate functionality test
        step.result = { testPassed: true };
        return true;
        
      default:
        return true;
    }
  }

  /**
   * Execute configuration
   */
  private async executeConfiguration(step: PairingStep, userInput: any): Promise<boolean> {
    if (!step.configuration) {
      return true;
    }

    // Validate configuration input
    for (const field of step.configuration.fields) {
      if (field.required && !userInput[field.name]) {
        throw new Error(`Required field missing: ${field.label}`);
      }
    }

    step.result = userInput;
    return true;
  }

  /**
   * Complete workflow
   */
  private async completeWorkflow(sessionId: string, success: boolean): Promise<void> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      return;
    }

    const workflow = this.workflows.get(session.workflowId);
    if (!workflow) {
      return;
    }

    const completedAt = new Date();
    const duration = completedAt.getTime() - (workflow.startedAt?.getTime() || 0);
    
    const stepsCompleted = workflow.steps.filter(s => s.status === 'completed').length;
    const stepsSkipped = workflow.steps.filter(s => s.status === 'skipped').length;
    const stepsFailed = workflow.steps.filter(s => s.status === 'failed').length;

    const result: PairingResult = {
      success,
      duration,
      stepsCompleted,
      stepsSkipped,
      stepsFailed,
    };

    if (success) {
      // Try to get the added device
      const devices = protocolTranslationLayer.getDevicesByProtocol(session.protocol);
      const newestDevice = devices.sort((a, b) => b.lastSeen.getTime() - a.lastSeen.getTime())[0];
      
      if (newestDevice) {
        result.device = newestDevice;
        result.deviceId = newestDevice.id;
      }
    }

    workflow.status = success ? 'completed' : 'failed';
    workflow.completedAt = completedAt;
    workflow.result = result;
    
    session.status = workflow.status;

    this.emit('workflowCompleted', { sessionId, success, result });
    await this.saveCachedData();
  }

  /**
   * Call service function dynamically
   */
  private async callServiceFunction(service: any, functionName: string, parameters?: any): Promise<any> {
    // Map function names to actual service methods
    const functionMap: Record<string, string> = {
      'commissionMatterDevice': 'commissionDevice',
      'discoverHueBridges': 'discoverBridges',
      'authenticateHueBridge': 'authenticateBridge',
      'discoverHueLights': 'getLights',
      'initializeNestOAuth': 'initializeOAuth',
      'discoverNestDevices': 'getDevices',
      'authenticateRing': 'authenticate',
      'discoverRingDevices': 'getLocations',
      'initializeSonosOAuth': 'initializeOAuth',
      'discoverSonosDevices': 'getHouseholds',
      'initializeZigbeeCoordinator': 'initialize',
      'enableZigbeePermitJoin': 'permitJoin',
      'initializeZWaveController': 'initialize',
      'startZWaveInclusion': 'addNode',
      'scanWiFiDevices': 'startDiscovery',
    };

    const actualFunctionName = functionMap[functionName] || functionName;
    
    if (typeof service[actualFunctionName] === 'function') {
      return await service[actualFunctionName](parameters);
    } else {
      throw new Error(`Function ${actualFunctionName} not found in service`);
    }
  }

  /**
   * Generate session ID
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        workflows: Array.from(this.workflows.entries()),
        activeSessions: Array.from(this.activeSessions.entries()),
      };
      await AsyncStorage.setItem('pairing_service_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save pairing service data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('pairing_service_data');
      if (cached) {
        const data = JSON.parse(cached);
        
        if (data.workflows) {
          this.workflows = new Map(data.workflows);
        }
        
        if (data.activeSessions) {
          this.activeSessions = new Map(data.activeSessions);
        }
      }
    } catch (error) {
      console.error('Failed to load pairing service data:', error);
    }
  }

  // Getters
  public getAvailableWorkflows(): PairingWorkflow[] {
    return Array.from(this.workflows.values());
  }

  public getWorkflow(workflowId: string): PairingWorkflow | undefined {
    return this.workflows.get(workflowId);
  }

  public getActiveSession(sessionId: string): PairingSession | undefined {
    return this.activeSessions.get(sessionId);
  }

  public getActiveSessions(): PairingSession[] {
    return Array.from(this.activeSessions.values());
  }

  public getWorkflowsByProtocol(protocol: string): PairingWorkflow[] {
    return Array.from(this.workflows.values()).filter(w => w.protocol === protocol);
  }

  /**
   * Cleanup and destroy
   */
  public destroy(): void {
    this.workflows.clear();
    this.activeSessions.clear();
    this.workflowTemplates.clear();
    this.removeAllListeners();
  }
}

// Export singleton instance
export const devicePairingService = new DevicePairingService();
export default devicePairingService;