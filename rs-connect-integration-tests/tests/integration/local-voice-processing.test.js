const { VoiceTestUtilities, MockVoiceEngine } = require('./utils/voice-test-utilities');
const { TestHarness } = require('./utils/test-harness');
const assert = require('assert');

/**
 * Local Voice Processing Integration Tests
 * Validates voice command processing without cloud dependency
 */
describe('Local Voice Processing Tests', () => {
  let harness;
  let voiceUtils;
  let voiceEngine;
  let backend;
  let deviceRegistry;

  before(async function() {
    this.timeout(30000);
    
    harness = new TestHarness();
    await harness.initialize();
    
    voiceUtils = new VoiceTestUtilities();
    await voiceUtils.initialize();
    
    voiceEngine = new MockVoiceEngine(voiceUtils);
    
    // Mock backend with voice engine
    backend = {
      voiceEngine,
      deviceRegistry: []
    };
    
    // Initialize test devices
    deviceRegistry = [
      { id: 'light-001', type: 'light', name: 'living room lights', state: { on: false } },
      { id: 'thermostat-001', type: 'thermostat', name: 'main thermostat', state: { temperature: 20 } },
      { id: 'lock-001', type: 'lock', name: 'front door', state: { locked: true } }
    ];
    
    backend.deviceRegistry = deviceRegistry;
  });

  after(async function() {
    voiceUtils.cleanup();
    await harness.cleanup();
  });

  // Helper to verify command execution
  async function verifyCommandExecution(intent) {
    const execution = await voiceEngine.execute(intent, deviceRegistry);
    return execution.success;
  }

  describe('Offline Voice Processing', () => {
    before(async function() {
      // Disconnect internet to ensure local processing
      await harness.disconnectInternet();
      voiceEngine.setLocalOnly(true);
    });

    after(async function() {
      await harness.reconnectInternet();
      voiceEngine.setLocalOnly(false);
    });

    it('should process basic voice commands locally', async function() {
      const voiceCommands = [
        "Turn on the living room lights",
        "Set temperature to 22 degrees",
        "Activate movie mode"
      ];
      
      for (const command of voiceCommands) {
        const result = await backend.voiceEngine.process(command);
        
        harness.assert(
          result.processedLocally,
          `Voice processing used cloud for: ${command}`
        );
        
        harness.assert(
          result.intent,
          `No intent detected for: ${command}`
        );
        
        harness.assert(
          result.confidence > 0.8,
          `Low confidence (${result.confidence}) for: ${command}`
        );
        
        // Verify command execution
        const executed = await verifyCommandExecution(result.intent);
        harness.assert(executed, `Command "${command}" not executed`);
      }
    });

    it('should handle device control commands offline', async function() {
      const commands = [
        { text: "Turn off the lights", expectedAction: 'off' },
        { text: "Switch on living room light", expectedAction: 'on' },
        { text: "Dim the lights to 50%", expectedAction: 'dim' },
        { text: "Brighten the lights", expectedAction: 'brighten' }
      ];
      
      for (const cmd of commands) {
        const result = await voiceEngine.process(cmd.text);
        
        harness.assert(result.processedLocally, 'Should process locally');
        harness.assertEqual(
          result.intent.type,
          'device_control',
          'Should identify device control intent'
        );
        
        if (cmd.expectedAction) {
          harness.assert(
            result.intent.action?.includes(cmd.expectedAction) ||
            result.classification?.includes(cmd.expectedAction),
            `Should identify ${cmd.expectedAction} action`
          );
        }
      }
    });

    it('should handle temperature commands offline', async function() {
      const commands = [
        { text: "Set temperature to 24 degrees", expectedValue: 24 },
        { text: "Make it warmer", expectedAction: 'warmer' },
        { text: "Set thermostat to 72", expectedValue: 72 },
        { text: "Make it cooler", expectedAction: 'cooler' }
      ];
      
      for (const cmd of commands) {
        const result = await voiceEngine.process(cmd.text);
        
        harness.assert(result.processedLocally, 'Should process locally');
        harness.assertEqual(
          result.intent.type,
          'temperature_control',
          'Should identify temperature control'
        );
        
        if (cmd.expectedValue) {
          harness.assertEqual(
            result.intent.value,
            cmd.expectedValue,
            `Should extract value ${cmd.expectedValue}`
          );
        }
        
        if (cmd.expectedAction) {
          harness.assertEqual(
            result.intent.action,
            cmd.expectedAction,
            `Should identify ${cmd.expectedAction} action`
          );
        }
      }
    });

    it('should handle scene activation offline', async function() {
      const scenes = [
        { command: "Activate movie mode", scene: 'movie' },
        { command: "Good morning", scene: 'morning' },
        { command: "Good night", scene: 'sleep' },
        { command: "It's bedtime", scene: 'sleep' }
      ];
      
      for (const test of scenes) {
        const result = await voiceEngine.process(test.command);
        
        harness.assert(result.processedLocally, 'Should process locally');
        harness.assert(
          result.intent.type === 'scene_activation' ||
          result.classification?.includes('scene'),
          'Should identify scene activation'
        );
        
        const executed = await verifyCommandExecution(result.intent);
        harness.assert(executed, `Scene "${test.scene}" not activated`);
      }
    });

    it('should maintain high confidence offline', async function() {
      const commands = [
        "Turn on all lights",
        "Lock the front door",
        "Set temperature to 20",
        "Activate security mode",
        "What is the temperature"
      ];
      
      const confidences = [];
      
      for (const command of commands) {
        const result = await voiceEngine.process(command);
        harness.assert(result.processedLocally, 'Should process locally');
        confidences.push(result.confidence);
      }
      
      const avgConfidence = confidences.reduce((a, b) => a + b, 0) / confidences.length;
      
      harness.assert(
        avgConfidence > 0.75,
        `Average confidence too low: ${avgConfidence}`
      );
      
      const minConfidence = Math.min(...confidences);
      harness.assert(
        minConfidence > 0.6,
        `Minimum confidence too low: ${minConfidence}`
      );
    });
  });

  describe('Voice Processing Performance', () => {
    it('should process commands quickly offline', async function() {
      await harness.disconnectInternet();
      voiceEngine.setLocalOnly(true);
      
      const processingTimes = [];
      const commands = [
        "Turn on lights",
        "Set temperature to 22",
        "Lock the door",
        "Activate movie mode",
        "Dim lights to 30%"
      ];
      
      for (const command of commands) {
        const startTime = Date.now();
        const result = await voiceEngine.process(command);
        const processingTime = Date.now() - startTime;
        
        processingTimes.push(processingTime);
        
        harness.assertLessThan(
          processingTime,
          100,
          `Processing too slow for: ${command}`
        );
      }
      
      const avgTime = processingTimes.reduce((a, b) => a + b, 0) / processingTimes.length;
      harness.assertLessThan(avgTime, 50, 'Average processing time too high');
      
      await harness.reconnectInternet();
    });

    it('should handle rapid voice commands', async function() {
      voiceEngine.setLocalOnly(true);
      
      const commands = [];
      for (let i = 0; i < 20; i++) {
        commands.push(`Turn ${i % 2 === 0 ? 'on' : 'off'} the lights`);
      }
      
      const startTime = Date.now();
      const results = await Promise.all(
        commands.map(cmd => voiceEngine.process(cmd))
      );
      const totalTime = Date.now() - startTime;
      
      harness.assert(
        results.every(r => r.processedLocally),
        'All commands should process locally'
      );
      
      harness.assert(
        results.every(r => r.intent),
        'All commands should have intent'
      );
      
      harness.assertLessThan(
        totalTime,
        1000,
        'Batch processing too slow'
      );
      
      console.log(`Processed ${commands.length} commands in ${totalTime}ms`);
    });
  });

  describe('Intent Recognition Accuracy', () => {
    it('should correctly identify device control intents', async function() {
      const testCases = [
        { command: "Turn on the lights", expectedType: 'device_control' },
        { command: "Switch off the fan", expectedType: 'device_control' },
        { command: "Dim the bedroom light", expectedType: 'device_control' },
        { command: "Activate the alarm", expectedType: 'device_control' }
      ];
      
      for (const test of testCases) {
        const result = await voiceEngine.process(test.command);
        
        harness.assertEqual(
          result.intent.type,
          test.expectedType,
          `Wrong intent for: ${test.command}`
        );
      }
    });

    it('should correctly identify query intents', async function() {
      const queries = [
        "What is the temperature",
        "Are the lights on",
        "Is the door locked",
        "Tell me about the thermostat"
      ];
      
      for (const query of queries) {
        const result = await voiceEngine.process(query);
        
        harness.assertEqual(
          result.intent.type,
          'query',
          `Should identify query intent for: ${query}`
        );
      }
    });

    it('should correctly identify security intents', async function() {
      const securityCommands = [
        { command: "Lock the door", expectedAction: 'lock' },
        { command: "Unlock the front door", expectedAction: 'unlock' },
        { command: "Secure the house", expectedAction: 'lock' },
        { command: "Arm the security system", expectedAction: 'arm' }
      ];
      
      for (const test of securityCommands) {
        const result = await voiceEngine.process(test.command);
        
        harness.assertEqual(
          result.intent.type,
          'security',
          `Should identify security intent for: ${test.command}`
        );
      }
    });
  });

  describe('Entity Extraction', () => {
    it('should extract device names correctly', async function() {
      const tests = [
        { 
          command: "Turn on the living room lights",
          expectedDevices: ['lights']
        },
        {
          command: "Set the kitchen thermostat to 70",
          expectedDevices: ['thermostat']
        },
        {
          command: "Lock all doors",
          expectedDevices: ['door']
        }
      ];
      
      for (const test of tests) {
        const result = await voiceEngine.process(test.command);
        
        harness.assert(
          result.entities.devices.length > 0,
          `No devices extracted from: ${test.command}`
        );
        
        for (const expected of test.expectedDevices) {
          harness.assert(
            result.entities.devices.some(d => d.includes(expected)),
            `Should extract ${expected} from: ${test.command}`
          );
        }
      }
    });

    it('should extract room names correctly', async function() {
      const tests = [
        { command: "Turn on living room lights", expectedRooms: ['living room'] },
        { command: "Set bedroom temperature to 68", expectedRooms: ['bedroom'] },
        { command: "Lock the kitchen door", expectedRooms: ['kitchen'] }
      ];
      
      for (const test of tests) {
        const result = await voiceEngine.process(test.command);
        
        for (const room of test.expectedRooms) {
          harness.assert(
            result.entities.rooms.includes(room),
            `Should extract room "${room}" from: ${test.command}`
          );
        }
      }
    });

    it('should extract numeric values correctly', async function() {
      const tests = [
        { command: "Set temperature to 72 degrees", expectedValues: [72] },
        { command: "Dim lights to 50 percent", expectedValues: [50] },
        { command: "Set timer for 30 minutes", expectedValues: [30] }
      ];
      
      for (const test of tests) {
        const result = await voiceEngine.process(test.command);
        
        for (const value of test.expectedValues) {
          harness.assert(
            result.entities.values.includes(value),
            `Should extract value ${value} from: ${test.command}`
          );
        }
      }
    });
  });

  describe('Command Execution Verification', () => {
    it('should execute device control commands', async function() {
      const result = await voiceEngine.process("Turn on the living room lights");
      const execution = await voiceEngine.execute(result.intent, deviceRegistry);
      
      harness.assert(execution.success, 'Execution should succeed');
      harness.assert(execution.actions.length > 0, 'Should have actions');
      
      // Verify device state changed
      const light = deviceRegistry.find(d => d.id === 'light-001');
      harness.assertEqual(light.state.on, true, 'Light should be on');
    });

    it('should execute temperature control commands', async function() {
      const result = await voiceEngine.process("Set temperature to 25 degrees");
      const execution = await voiceEngine.execute(result.intent, deviceRegistry);
      
      harness.assert(execution.success, 'Execution should succeed');
      
      // Verify thermostat state changed
      const thermostat = deviceRegistry.find(d => d.id === 'thermostat-001');
      harness.assertEqual(
        thermostat.state.temperature,
        25,
        'Temperature should be set to 25'
      );
    });

    it('should execute scene activation', async function() {
      const result = await voiceEngine.process("Activate movie mode");
      const execution = await voiceEngine.execute(result.intent, deviceRegistry);
      
      harness.assert(execution.success, 'Scene activation should succeed');
      harness.assert(
        execution.actions.length > 0,
        'Scene should have multiple actions'
      );
    });

    it('should handle execution failures gracefully', async function() {
      const result = await voiceEngine.process("Turn on the unknown device");
      const execution = await voiceEngine.execute(result.intent, deviceRegistry);
      
      // Should fail gracefully
      if (!execution.success) {
        harness.assert(
          execution.errors.length > 0,
          'Should provide error information'
        );
      }
    });
  });

  describe('Voice Processing Metrics', () => {
    it('should track voice processing metrics', async function() {
      // Reset metrics
      voiceUtils.reset();
      
      // Process several commands
      const commands = [
        "Turn on lights",
        "Set temperature to 22",
        "Lock the door",
        "What is the temperature",
        "Activate movie mode"
      ];
      
      for (const command of commands) {
        const result = await voiceEngine.process(command, { forceLocal: true });
        await voiceEngine.execute(result.intent, deviceRegistry);
      }
      
      const metrics = voiceUtils.getMetrics();
      
      harness.assertEqual(
        metrics.totalCommands,
        commands.length,
        'Should track all commands'
      );
      
      harness.assertEqual(
        metrics.localProcessing,
        commands.length,
        'All should be processed locally'
      );
      
      harness.assert(
        metrics.localProcessingRate === 1,
        'Local processing rate should be 100%'
      );
      
      harness.assert(
        metrics.averageConfidence > 0.7,
        'Average confidence should be high'
      );
      
      console.log('Voice Processing Metrics:', {
        'Total Commands': metrics.totalCommands,
        'Local Processing Rate': `${(metrics.localProcessingRate * 100).toFixed(1)}%`,
        'Success Rate': `${(metrics.successRate * 100).toFixed(1)}%`,
        'Avg Confidence': metrics.averageConfidence.toFixed(3),
        'Avg Processing Time': `${metrics.averageProcessingTime.toFixed(2)}ms`
      });
    });
  });
});

module.exports = { LocalVoiceProcessingTests: describe };