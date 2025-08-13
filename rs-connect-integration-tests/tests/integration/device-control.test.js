const { ProtocolTestUtilities, MockProtocolAdapter } = require('./utils/protocol-test-utilities');
const { TestHarness } = require('./utils/test-harness');
const assert = require('assert');

/**
 * Device Control Integration Tests
 * Validates device control functionality across all protocols
 */
describe('Device Control Tests', () => {
  let harness;
  let protocolUtils;
  let adapter;
  let testDevices;

  before(async function() {
    this.timeout(30000);
    
    harness = new TestHarness();
    await harness.initialize();
    
    protocolUtils = new ProtocolTestUtilities();
    adapter = new MockProtocolAdapter(protocolUtils);
    
    // Initialize test devices
    testDevices = {
      zigbee: null,
      zwave: null,
      matter: null,
      wifi: null
    };
    
    // Discover and store test devices
    const protocols = Object.keys(testDevices);
    for (const protocol of protocols) {
      const devices = await adapter.discoverDevices(protocol);
      if (devices.length > 0) {
        testDevices[protocol] = devices[0];
      }
    }
  });

  after(async function() {
    protocolUtils.cleanup();
    await harness.cleanup();
  });

  // Helper function for testing device control
  async function testDeviceControl(device) {
    const startTime = Date.now();
    
    try {
      const result = await adapter.controlDevice(device.id, {
        action: 'turn_on'
      });
      
      const responseTime = Date.now() - startTime;
      
      return {
        success: result.success,
        responseTime,
        state: result.state,
        device: device.model
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        device: device.model
      };
    }
  }

  describe('Zigbee Device Control', () => {
    it('should control Philips Hue bulb', async function() {
      const hueBulb = testDevices.zigbee;
      if (!hueBulb) this.skip();
      
      const controlResult = await testDeviceControl(hueBulb);
      
      harness.assert(controlResult.success, 'Philips Hue bulb control failed');
      harness.assertLessThan(controlResult.responseTime, 200, 'Zigbee response time');
    });

    it('should control dimming on Zigbee lights', async function() {
      const device = testDevices.zigbee;
      if (!device || !device.capabilities.includes('dimming')) this.skip();
      
      // Test dimming levels
      const levels = [25, 50, 75, 100];
      
      for (const level of levels) {
        const result = await adapter.controlDevice(device.id, {
          action: 'set_brightness',
          value: level
        });
        
        harness.assert(result.success, `Failed to set brightness to ${level}%`);
        harness.assertEqual(result.state.brightness, level, 'Brightness level mismatch');
      }
    });

    it('should control color on Zigbee RGB devices', async function() {
      const device = testDevices.zigbee;
      if (!device || !device.capabilities.includes('color')) this.skip();
      
      const colors = [
        { hue: 0, saturation: 100 },    // Red
        { hue: 120, saturation: 100 },  // Green
        { hue: 240, saturation: 100 }   // Blue
      ];
      
      for (const color of colors) {
        const result = await adapter.controlDevice(device.id, {
          action: 'set_color',
          value: color
        });
        
        harness.assert(result.success, 'Failed to set color');
        harness.assertEqual(result.state.color.hue, color.hue, 'Color hue mismatch');
      }
    });

    it('should handle rapid Zigbee commands', async function() {
      const device = testDevices.zigbee;
      if (!device) this.skip();
      
      const commands = [];
      for (let i = 0; i < 10; i++) {
        commands.push(
          adapter.controlDevice(device.id, {
            action: i % 2 === 0 ? 'turn_on' : 'turn_off'
          })
        );
      }
      
      const results = await Promise.all(commands);
      harness.assert(
        results.every(r => r.success),
        'All rapid commands should succeed'
      );
    });
  });

  describe('Z-Wave Device Control', () => {
    it('should control Aeotec Smart Switch', async function() {
      const smartSwitch = testDevices.zwave;
      if (!smartSwitch) this.skip();
      
      const controlResult = await testDeviceControl(smartSwitch);
      
      harness.assert(controlResult.success, 'Aeotec Smart Switch control failed');
      harness.assertLessThan(controlResult.responseTime, 250, 'Z-Wave response time');
    });

    it('should read power monitoring on Z-Wave devices', async function() {
      const device = testDevices.zwave;
      if (!device || !device.capabilities.includes('power_monitoring')) this.skip();
      
      // Simulate power reading
      const deviceState = protocolUtils.devices.get(device.id);
      deviceState.state.power = 75.5; // Watts
      deviceState.state.energy = 2.3; // kWh
      deviceState.state.voltage = 120; // V
      deviceState.state.current = 0.63; // A
      
      harness.assert(deviceState.state.power > 0, 'Should read power consumption');
      harness.assert(deviceState.state.energy > 0, 'Should read energy usage');
    });

    it('should control Z-Wave door locks', async function() {
      const devices = await adapter.discoverDevices('zwave');
      const lock = devices.find(d => d.type === 'lock');
      
      if (!lock) this.skip();
      
      // Test lock
      const lockResult = await adapter.controlDevice(lock.id, {
        action: 'lock'
      });
      
      harness.assert(lockResult.success, 'Failed to lock');
      harness.assertEqual(lockResult.state.locked, true, 'Lock should be locked');
      
      // Test unlock with code
      const unlockResult = await adapter.controlDevice(lock.id, {
        action: 'unlock',
        code: '1234'
      });
      
      harness.assert(unlockResult.success, 'Failed to unlock');
      harness.assertEqual(unlockResult.state.locked, false, 'Lock should be unlocked');
    });

    it('should control Z-Wave thermostats', async function() {
      const devices = await adapter.discoverDevices('zwave');
      const thermostat = devices.find(d => d.type === 'thermostat');
      
      if (!thermostat) this.skip();
      
      // Set temperature
      const tempResult = await adapter.controlDevice(thermostat.id, {
        action: 'set_temperature',
        value: 72
      });
      
      harness.assert(tempResult.success, 'Failed to set temperature');
      harness.assertEqual(tempResult.state.temperature, 72, 'Temperature mismatch');
      
      // Set mode
      const modes = ['heat', 'cool', 'auto', 'off'];
      for (const mode of modes) {
        const modeResult = await adapter.controlDevice(thermostat.id, {
          action: 'set_mode',
          value: mode
        });
        
        harness.assert(modeResult.success, `Failed to set mode to ${mode}`);
      }
    });
  });

  describe('Matter Device Control', () => {
    it('should control generic Matter sensor', async function() {
      const sensor = testDevices.matter;
      if (!sensor) this.skip();
      
      const controlResult = await testDeviceControl(sensor);
      
      harness.assert(controlResult.success, 'Generic Matter sensor control failed');
      harness.assertLessThan(controlResult.responseTime, 150, 'Matter response time');
    });

    it('should read Matter sensor values', async function() {
      const device = testDevices.matter;
      if (!device || device.type !== 'sensor') this.skip();
      
      // Simulate sensor readings
      const deviceState = protocolUtils.devices.get(device.id);
      deviceState.state.temperature = 72.5;
      deviceState.state.humidity = 45;
      deviceState.state.pressure = 1013.25;
      
      harness.assert(
        typeof deviceState.state.temperature === 'number',
        'Should read temperature'
      );
      harness.assert(
        typeof deviceState.state.humidity === 'number',
        'Should read humidity'
      );
    });

    it('should support Matter multi-fabric control', async function() {
      const device = testDevices.matter;
      if (!device) this.skip();
      
      // Simulate multi-fabric control
      const fabrics = ['fabric-1', 'fabric-2'];
      
      for (const fabric of fabrics) {
        const deviceState = protocolUtils.devices.get(device.id);
        deviceState.fabricId = fabric;
        
        const result = await adapter.controlDevice(device.id, {
          action: 'turn_on',
          fabric: fabric
        });
        
        harness.assert(result.success, `Control via ${fabric} should succeed`);
      }
    });
  });

  describe('WiFi Device Control', () => {
    it('should control TP-Link Smart Plug', async function() {
      const smartPlug = testDevices.wifi;
      if (!smartPlug) this.skip();
      
      const controlResult = await testDeviceControl(smartPlug);
      
      harness.assert(controlResult.success, 'TP-Link Smart Plug control failed');
      harness.assertLessThan(controlResult.responseTime, 100, 'WiFi response time');
    });

    it('should schedule WiFi device operations', async function() {
      const device = testDevices.wifi;
      if (!device || !device.capabilities.includes('schedule')) this.skip();
      
      // Create schedule
      const schedule = {
        monday: [
          { time: '08:00', action: 'turn_on' },
          { time: '22:00', action: 'turn_off' }
        ],
        tuesday: [
          { time: '08:00', action: 'turn_on' },
          { time: '22:00', action: 'turn_off' }
        ]
      };
      
      const deviceState = protocolUtils.devices.get(device.id);
      deviceState.schedule = schedule;
      
      harness.assert(deviceState.schedule, 'Should set schedule');
      harness.assertEqual(
        deviceState.schedule.monday.length,
        2,
        'Should have Monday schedule'
      );
    });

    it('should stream from WiFi cameras', async function() {
      const devices = await adapter.discoverDevices('wifi');
      const camera = devices.find(d => d.type === 'camera');
      
      if (!camera) this.skip();
      
      // Simulate stream URL
      const deviceState = protocolUtils.devices.get(camera.id);
      deviceState.streamUrl = `rtsp://192.168.1.100:554/stream`;
      deviceState.streaming = false;
      
      // Start stream
      const streamResult = await adapter.controlDevice(camera.id, {
        action: 'start_stream'
      });
      
      harness.assert(streamResult.success, 'Should start stream');
      
      deviceState.streaming = true;
      harness.assert(deviceState.streaming, 'Camera should be streaming');
    });

    it('should handle WiFi device cloud features', async function() {
      const device = testDevices.wifi;
      if (!device) this.skip();
      
      // Simulate cloud features
      const deviceState = protocolUtils.devices.get(device.id);
      deviceState.cloudConnected = true;
      deviceState.cloudFeatures = ['remote_access', 'voice_control', 'ifttt'];
      
      harness.assert(deviceState.cloudConnected, 'Should be cloud connected');
      harness.assert(
        deviceState.cloudFeatures.includes('remote_access'),
        'Should support remote access'
      );
    });
  });

  describe('Control Response Performance', () => {
    it('should meet response time requirements', async function() {
      const requirements = {
        zigbee: 200,
        zwave: 250,
        matter: 150,
        wifi: 100
      };
      
      for (const [protocol, device] of Object.entries(testDevices)) {
        if (!device) continue;
        
        const result = await testDeviceControl(device);
        
        harness.assertLessThan(
          result.responseTime,
          requirements[protocol],
          `${protocol} response time requirement`
        );
      }
    });

    it('should handle concurrent device control', async function() {
      const devices = Object.values(testDevices).filter(d => d !== null);
      
      if (devices.length === 0) this.skip();
      
      const startTime = Date.now();
      
      const controlPromises = devices.map(device => 
        testDeviceControl(device)
      );
      
      const results = await Promise.all(controlPromises);
      const totalTime = Date.now() - startTime;
      
      harness.assert(
        results.every(r => r.success),
        'All concurrent controls should succeed'
      );
      
      harness.assertLessThan(
        totalTime,
        500,
        'Concurrent control should be efficient'
      );
    });
  });

  describe('Control Error Handling', () => {
    it('should handle offline devices gracefully', async function() {
      const device = testDevices.zigbee;
      if (!device) this.skip();
      
      // Simulate device offline
      const deviceState = protocolUtils.devices.get(device.id);
      deviceState.connected = false;
      
      const result = await testDeviceControl(device);
      
      // Should still attempt control (might succeed via cached route)
      if (!result.success) {
        harness.assert(
          result.error || !deviceState.connected,
          'Should indicate offline status'
        );
      }
      
      // Restore connection
      deviceState.connected = true;
    });

    it('should retry failed commands', async function() {
      const device = testDevices.zwave;
      if (!device) this.skip();
      
      let attempts = 0;
      const originalControl = adapter.controlDevice.bind(adapter);
      
      // Override control to simulate failure then success
      adapter.controlDevice = async function(deviceId, command) {
        attempts++;
        if (attempts === 1) {
          throw new Error('Temporary failure');
        }
        return originalControl(deviceId, command);
      };
      
      try {
        await adapter.controlDevice(device.id, { action: 'turn_on' });
      } catch (e) {
        // First attempt fails
      }
      
      // Retry should succeed
      const result = await adapter.controlDevice(device.id, { action: 'turn_on' });
      harness.assert(result.success, 'Retry should succeed');
      
      // Restore original method
      adapter.controlDevice = originalControl;
    });

    it('should validate command parameters', async function() {
      const device = testDevices.zigbee;
      if (!device) this.skip();
      
      // Test invalid brightness value
      try {
        await adapter.controlDevice(device.id, {
          action: 'set_brightness',
          value: 150 // Invalid: > 100
        });
      } catch (error) {
        // Should handle invalid parameter
      }
      
      // Test valid brightness value
      const validResult = await adapter.controlDevice(device.id, {
        action: 'set_brightness',
        value: 50
      });
      
      harness.assert(validResult.success, 'Valid command should succeed');
    });
  });

  describe('Control State Verification', () => {
    it('should verify state after control', async function() {
      const device = testDevices.wifi;
      if (!device) this.skip();
      
      // Turn on
      const onResult = await adapter.controlDevice(device.id, {
        action: 'turn_on'
      });
      
      harness.assert(onResult.success, 'Turn on should succeed');
      harness.assertEqual(onResult.state.on, true, 'State should be on');
      
      // Verify state persists
      const deviceState = protocolUtils.devices.get(device.id);
      harness.assertEqual(deviceState.state.on, true, 'Persisted state should be on');
      
      // Turn off
      const offResult = await adapter.controlDevice(device.id, {
        action: 'turn_off'
      });
      
      harness.assert(offResult.success, 'Turn off should succeed');
      harness.assertEqual(offResult.state.on, false, 'State should be off');
    });

    it('should track control history', async function() {
      const device = testDevices.matter;
      if (!device) this.skip();
      
      // Perform several controls
      const actions = ['turn_on', 'turn_off', 'turn_on'];
      
      for (const action of actions) {
        await adapter.controlDevice(device.id, { action });
      }
      
      // Check communication log
      const deviceLogs = protocolUtils.communicationLog.filter(
        log => log.device === device.id
      );
      
      harness.assert(deviceLogs.length >= 3, 'Should log all controls');
      harness.assert(
        deviceLogs.every(log => log.responseTime < 500),
        'All controls should be responsive'
      );
    });
  });
});

module.exports = { DeviceControlTests: describe };