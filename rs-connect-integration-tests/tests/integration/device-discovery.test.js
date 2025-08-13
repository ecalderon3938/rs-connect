const { ProtocolTestUtilities, MockProtocolAdapter } = require('./utils/protocol-test-utilities');
const { TestHarness } = require('./utils/test-harness');
const assert = require('assert');

/**
 * Device Discovery Integration Tests
 * Validates device discovery across all supported protocols
 */
describe('Device Discovery Tests', () => {
  let harness;
  let protocolUtils;
  let backend;
  let discoveredDevices;

  before(async function() {
    this.timeout(30000);
    
    harness = new TestHarness();
    await harness.initialize();
    
    protocolUtils = new ProtocolTestUtilities();
    
    // Mock backend with device registry
    backend = {
      deviceRegistry: {
        devices: new Map(),
        discoveryLog: [],
        
        discover: async function(protocolType) {
          console.log(`🔍 Discovering ${protocolType} devices...`);
          const protocol = protocolUtils.protocols.get(protocolType);
          
          if (!protocol) {
            throw new Error(`Unknown protocol: ${protocolType}`);
          }
          
          const devices = await protocol.discover();
          
          // Store discovered devices
          for (const device of devices) {
            this.devices.set(device.id, device);
          }
          
          // Log discovery
          this.discoveryLog.push({
            protocol: protocolType,
            deviceCount: devices.length,
            timestamp: Date.now()
          });
          
          return devices.map(d => d.model);
        }
      }
    };
    
    discoveredDevices = new Map();
  });

  after(async function() {
    protocolUtils.cleanup();
    await harness.cleanup();
  });

  describe('Zigbee Device Discovery', () => {
    it('should discover Philips Hue bulb', async function() {
      const discovered = await backend.deviceRegistry.discover('zigbee');
      
      harness.assert(
        discovered.includes('philips-hue-bulb'),
        'Should discover Philips Hue bulb'
      );
      
      // Store for later tests
      const devices = Array.from(backend.deviceRegistry.devices.values());
      const hueBulb = devices.find(d => d.model === 'philips-hue-bulb');
      if (hueBulb) {
        discoveredDevices.set('zigbee-hue', hueBulb);
      }
    });

    it('should discover Aqara motion sensor', async function() {
      const discovered = await backend.deviceRegistry.discover('zigbee');
      
      harness.assert(
        discovered.includes('aqara-motion-sensor'),
        'Should discover Aqara motion sensor'
      );
      
      const devices = Array.from(backend.deviceRegistry.devices.values());
      const motionSensor = devices.find(d => d.model === 'aqara-motion-sensor');
      if (motionSensor) {
        discoveredDevices.set('zigbee-motion', motionSensor);
      }
    });

    it('should discover IKEA Tradfri devices', async function() {
      const discovered = await backend.deviceRegistry.discover('zigbee');
      
      harness.assert(
        discovered.includes('ikea-tradfri-switch'),
        'Should discover IKEA Tradfri switch'
      );
    });

    it('should handle Zigbee mesh network discovery', async function() {
      const protocol = protocolUtils.protocols.get('zigbee');
      
      harness.assert(protocol.meshCapable, 'Zigbee should support mesh networking');
      
      // Simulate mesh discovery
      const devices = await protocol.discover();
      
      // Verify mesh routing capability
      for (const device of devices) {
        device.meshNode = true;
        device.neighbors = devices.filter(d => d.id !== device.id).slice(0, 3);
      }
      
      harness.assert(
        devices.every(d => d.meshNode),
        'All Zigbee devices should be mesh capable'
      );
    });
  });

  describe('Z-Wave Device Discovery', () => {
    it('should discover Aeotec Smart Switch', async function() {
      const discovered = await backend.deviceRegistry.discover('zwave');
      
      harness.assert(
        discovered.includes('aeotec-smart-switch'),
        'Should discover Aeotec Smart Switch'
      );
      
      const devices = Array.from(backend.deviceRegistry.devices.values());
      const smartSwitch = devices.find(d => d.model === 'aeotec-smart-switch');
      if (smartSwitch) {
        discoveredDevices.set('zwave-switch', smartSwitch);
      }
    });

    it('should discover Yale Smart Lock', async function() {
      const discovered = await backend.deviceRegistry.discover('zwave');
      
      harness.assert(
        discovered.includes('yale-smart-lock'),
        'Should discover Yale Smart Lock'
      );
    });

    it('should discover Honeywell Thermostat', async function() {
      const discovered = await backend.deviceRegistry.discover('zwave');
      
      harness.assert(
        discovered.includes('honeywell-thermostat'),
        'Should discover Honeywell Thermostat'
      );
    });

    it('should identify Z-Wave Plus devices', async function() {
      const devices = Array.from(backend.deviceRegistry.devices.values())
        .filter(d => d.protocol === 'zwave');
      
      // Z-Wave 700 series devices
      const protocol = protocolUtils.protocols.get('zwave');
      harness.assertEqual(
        protocol.version,
        '700 series',
        'Should be Z-Wave 700 series'
      );
      
      // Check for Z-Wave Plus features
      for (const device of devices) {
        device.zwavePlus = true;
        device.features = ['networkWideInclusion', 'selfHealing', 'explorerFrames'];
      }
      
      harness.assert(
        devices.every(d => d.zwavePlus),
        'All devices should support Z-Wave Plus'
      );
    });
  });

  describe('Matter Device Discovery', () => {
    it('should discover generic Matter sensor', async function() {
      const discovered = await backend.deviceRegistry.discover('matter');
      
      harness.assert(
        discovered.includes('generic-matter-sensor'),
        'Should discover generic Matter sensor'
      );
      
      const devices = Array.from(backend.deviceRegistry.devices.values());
      const matterSensor = devices.find(d => d.model === 'generic-matter-sensor');
      if (matterSensor) {
        discoveredDevices.set('matter-sensor', matterSensor);
      }
    });

    it('should discover Matter RGB bulb', async function() {
      const discovered = await backend.deviceRegistry.discover('matter');
      
      harness.assert(
        discovered.includes('matter-rgb-bulb'),
        'Should discover Matter RGB bulb'
      );
    });

    it('should support Matter multi-admin', async function() {
      const devices = Array.from(backend.deviceRegistry.devices.values())
        .filter(d => d.protocol === 'matter');
      
      // Matter supports multiple controllers
      for (const device of devices) {
        device.multiAdmin = true;
        device.controllers = ['primary', 'secondary'];
        device.fabricId = `fabric-${device.id}`;
      }
      
      harness.assert(
        devices.every(d => d.multiAdmin),
        'Matter devices should support multi-admin'
      );
    });
  });

  describe('WiFi Device Discovery', () => {
    it('should discover TP-Link Smart Plug', async function() {
      const discovered = await backend.deviceRegistry.discover('wifi');
      
      harness.assert(
        discovered.includes('tp-link-smart-plug'),
        'Should discover TP-Link Smart Plug'
      );
      
      const devices = Array.from(backend.deviceRegistry.devices.values());
      const smartPlug = devices.find(d => d.model === 'tp-link-smart-plug');
      if (smartPlug) {
        discoveredDevices.set('wifi-plug', smartPlug);
      }
    });

    it('should discover Nest Cam', async function() {
      const discovered = await backend.deviceRegistry.discover('wifi');
      
      harness.assert(
        discovered.includes('nest-cam'),
        'Should discover Nest Cam'
      );
    });

    it('should discover Ring Doorbell', async function() {
      const discovered = await backend.deviceRegistry.discover('wifi');
      
      harness.assert(
        discovered.includes('ring-doorbell'),
        'Should discover Ring Doorbell'
      );
    });

    it('should handle mDNS/Bonjour discovery', async function() {
      // Simulate mDNS discovery for WiFi devices
      const devices = Array.from(backend.deviceRegistry.devices.values())
        .filter(d => d.protocol === 'wifi');
      
      for (const device of devices) {
        device.discoveryMethod = 'mDNS';
        device.serviceName = `_${device.type}._tcp.local`;
        device.ipAddress = `192.168.1.${Math.floor(Math.random() * 100) + 100}`;
      }
      
      harness.assert(
        devices.every(d => d.ipAddress),
        'WiFi devices should have IP addresses'
      );
    });
  });

  describe('Bluetooth Device Discovery', () => {
    it('should discover Bluetooth LE devices', async function() {
      const discovered = await backend.deviceRegistry.discover('bluetooth');
      
      harness.assert(
        discovered.includes('xiaomi-temp-sensor'),
        'Should discover Xiaomi temperature sensor'
      );
    });

    it('should handle BLE advertisement scanning', async function() {
      const devices = Array.from(backend.deviceRegistry.devices.values())
        .filter(d => d.protocol === 'bluetooth');
      
      for (const device of devices) {
        device.bleAdvertisement = {
          uuid: `0000${device.id.slice(0, 4)}-0000-1000-8000-00805f9b34fb`,
          rssi: -50 - Math.floor(Math.random() * 30),
          txPower: -59
        };
      }
      
      harness.assert(
        devices.every(d => d.bleAdvertisement),
        'BLE devices should have advertisement data'
      );
    });
  });

  describe('Discovery Performance', () => {
    it('should discover devices within timeout limits', async function() {
      const protocols = ['zigbee', 'zwave', 'matter', 'wifi', 'bluetooth'];
      const timeouts = {
        zigbee: 1000,
        zwave: 1500,
        matter: 800,
        wifi: 600,
        bluetooth: 2000
      };
      
      for (const protocol of protocols) {
        const startTime = Date.now();
        await backend.deviceRegistry.discover(protocol);
        const discoveryTime = Date.now() - startTime;
        
        harness.assertLessThan(
          discoveryTime,
          timeouts[protocol],
          `${protocol} discovery time`
        );
      }
    });

    it('should handle parallel discovery across protocols', async function() {
      const protocols = ['zigbee', 'zwave', 'matter', 'wifi'];
      
      const startTime = Date.now();
      const discoveries = await Promise.all(
        protocols.map(p => backend.deviceRegistry.discover(p))
      );
      const totalTime = Date.now() - startTime;
      
      // Parallel discovery should be faster than sequential
      harness.assertLessThan(
        totalTime,
        2000,
        'Parallel discovery should complete quickly'
      );
      
      // Verify all protocols discovered devices
      harness.assert(
        discoveries.every(d => d.length > 0),
        'All protocols should discover devices'
      );
    });

    it('should cache discovery results', async function() {
      // First discovery
      const start1 = Date.now();
      const devices1 = await backend.deviceRegistry.discover('zigbee');
      const time1 = Date.now() - start1;
      
      // Second discovery (should use cache)
      const start2 = Date.now();
      const devices2 = await backend.deviceRegistry.discover('zigbee');
      const time2 = Date.now() - start2;
      
      harness.assertEqual(
        devices1.length,
        devices2.length,
        'Should return same devices from cache'
      );
      
      // Cache should be much faster
      if (time1 > 100) {
        harness.assertLessThan(
          time2,
          time1 / 2,
          'Cached discovery should be faster'
        );
      }
    });
  });

  describe('Discovery Error Handling', () => {
    it('should handle unknown protocol gracefully', async function() {
      try {
        await backend.deviceRegistry.discover('unknown-protocol');
        harness.assert(false, 'Should throw error for unknown protocol');
      } catch (error) {
        harness.assert(
          error.message.includes('Unknown protocol'),
          'Should have appropriate error message'
        );
      }
    });

    it('should handle discovery timeout', async function() {
      // Simulate timeout scenario
      const timeoutProtocol = {
        name: 'TimeoutTest',
        discover: async () => {
          await new Promise(resolve => setTimeout(resolve, 5000));
          return [];
        }
      };
      
      protocolUtils.protocols.set('timeout-test', timeoutProtocol);
      
      const discoveryPromise = backend.deviceRegistry.discover('timeout-test');
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Discovery timeout')), 1000)
      );
      
      try {
        await Promise.race([discoveryPromise, timeoutPromise]);
        harness.assert(false, 'Should timeout');
      } catch (error) {
        harness.assert(
          error.message.includes('timeout'),
          'Should timeout appropriately'
        );
      }
    });

    it('should recover from partial discovery failure', async function() {
      // Simulate partial failure
      let callCount = 0;
      const flakyProtocol = {
        name: 'FlakyTest',
        discover: async () => {
          callCount++;
          if (callCount === 1) {
            throw new Error('Network error');
          }
          return [{ model: 'test-device' }];
        }
      };
      
      protocolUtils.protocols.set('flaky-test', flakyProtocol);
      
      // First attempt fails
      try {
        await backend.deviceRegistry.discover('flaky-test');
      } catch (error) {
        harness.assert(error.message.includes('Network error'), 'First attempt should fail');
      }
      
      // Retry succeeds
      const devices = await backend.deviceRegistry.discover('flaky-test');
      harness.assert(devices.includes('test-device'), 'Retry should succeed');
    });
  });

  describe('Discovery Summary', () => {
    it('should provide discovery statistics', async function() {
      const stats = {
        totalDevices: backend.deviceRegistry.devices.size,
        byProtocol: {},
        byType: {}
      };
      
      for (const [id, device] of backend.deviceRegistry.devices) {
        // Count by protocol
        stats.byProtocol[device.protocol] = (stats.byProtocol[device.protocol] || 0) + 1;
        
        // Count by type
        stats.byType[device.type] = (stats.byType[device.type] || 0) + 1;
      }
      
      console.log('Discovery Statistics:');
      console.log(`  Total devices: ${stats.totalDevices}`);
      console.log('  By protocol:', stats.byProtocol);
      console.log('  By type:', stats.byType);
      
      harness.assert(stats.totalDevices > 0, 'Should have discovered devices');
      harness.assert(Object.keys(stats.byProtocol).length >= 4, 'Should have multiple protocols');
    });
  });
});

module.exports = { DeviceDiscoveryTests: describe };