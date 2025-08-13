const { TestHarness } = require('./utils/test-harness');
const { RSConnectBackend } = require('../../backend/core');
const { RSConnectFrontend } = require('../../frontend/core');
const assert = require('assert');

/**
 * Offline Operation Integration Tests
 * Validates that RS Connect works seamlessly without internet connectivity
 */
describe('Offline Operation Tests', () => {
  let harness;
  let backend;
  let frontend;
  let devices = [];

  before(async function() {
    this.timeout(30000);
    
    // Initialize test harness
    harness = new TestHarness();
    await harness.initialize();
    
    // Start services
    await harness.startBackend({ port: 3000 });
    await harness.startFrontend({ port: 8080 });
    
    // Initialize backend and frontend
    backend = new RSConnectBackend({
      port: 3000,
      localFirst: true,
      offlineMode: true
    });
    
    frontend = new RSConnectFrontend({
      apiUrl: 'http://localhost:3000',
      localFirst: true
    });
    
    await backend.initialize();
    await frontend.initialize();
    
    // Create mock devices
    devices = [
      await harness.createMockDevice({
        id: 'light-001',
        type: 'light',
        name: 'Living Room Light',
        capabilities: ['on_off', 'dimming', 'color'],
        responseTime: 50
      }),
      await harness.createMockDevice({
        id: 'thermostat-001',
        type: 'thermostat',
        name: 'Main Thermostat',
        capabilities: ['temperature', 'mode'],
        responseTime: 75
      }),
      await harness.createMockDevice({
        id: 'lock-001',
        type: 'lock',
        name: 'Front Door Lock',
        capabilities: ['lock', 'unlock'],
        responseTime: 100
      })
    ];
  });

  after(async function() {
    await harness.cleanup();
  });

  describe('Device Control Offline', () => {
    before(async function() {
      // Disconnect internet
      await harness.disconnectInternet();
    });

    after(async function() {
      // Reconnect internet
      await harness.reconnectInternet();
    });

    it('should control lights offline with <100ms response time', async function() {
      const startTime = Date.now();
      
      // Turn on light
      const result = await frontend.controlDevice('light-001', {
        command: 'turn_on',
        parameters: { brightness: 80 }
      });
      
      const responseTime = Date.now() - startTime;
      
      harness.assertLessThan(responseTime, 100, 'Light control response time');
      harness.assert(result.success, 'Light control should succeed offline');
      harness.assertEqual(result.state.on, true, 'Light should be on');
      harness.assertEqual(result.state.brightness, 80, 'Brightness should be 80');
    });

    it('should adjust thermostat offline', async function() {
      const startTime = Date.now();
      
      // Set temperature
      const result = await frontend.controlDevice('thermostat-001', {
        command: 'set_temperature',
        parameters: { temperature: 72 }
      });
      
      const responseTime = Date.now() - startTime;
      
      harness.assertLessThan(responseTime, 150, 'Thermostat control response time');
      harness.assert(result.success, 'Thermostat control should succeed offline');
      harness.assertEqual(result.state.temperature, 72, 'Temperature should be 72');
    });

    it('should lock/unlock doors offline', async function() {
      // Lock door
      const lockResult = await frontend.controlDevice('lock-001', {
        command: 'lock'
      });
      
      harness.assert(lockResult.success, 'Lock should succeed offline');
      harness.assertEqual(lockResult.state.locked, true, 'Door should be locked');
      
      // Unlock door
      const unlockResult = await frontend.controlDevice('lock-001', {
        command: 'unlock',
        parameters: { code: '1234' }
      });
      
      harness.assert(unlockResult.success, 'Unlock should succeed offline');
      harness.assertEqual(unlockResult.state.locked, false, 'Door should be unlocked');
    });

    it('should handle batch commands offline', async function() {
      const commands = [
        { deviceId: 'light-001', command: 'turn_off' },
        { deviceId: 'thermostat-001', command: 'set_temperature', parameters: { temperature: 68 } },
        { deviceId: 'lock-001', command: 'lock' }
      ];
      
      const startTime = Date.now();
      const results = await frontend.executeBatch(commands);
      const totalTime = Date.now() - startTime;
      
      harness.assertLessThan(totalTime, 300, 'Batch execution time');
      harness.assert(results.every(r => r.success), 'All commands should succeed');
    });
  });

  describe('Local State Management', () => {
    before(async function() {
      await harness.disconnectInternet();
    });

    after(async function() {
      await harness.reconnectInternet();
    });

    it('should persist device states locally', async function() {
      // Change device states
      await frontend.controlDevice('light-001', {
        command: 'turn_on',
        parameters: { brightness: 60, color: { hue: 200, saturation: 80 } }
      });
      
      // Retrieve state from local storage
      const state = await frontend.getDeviceState('light-001');
      
      harness.assertEqual(state.on, true, 'State should be persisted');
      harness.assertEqual(state.brightness, 60, 'Brightness should be persisted');
      harness.assertEqual(state.color.hue, 200, 'Color should be persisted');
    });

    it('should maintain state history offline', async function() {
      // Perform multiple state changes
      for (let i = 0; i < 5; i++) {
        await frontend.controlDevice('light-001', {
          command: 'set_brightness',
          parameters: { brightness: i * 20 }
        });
      }
      
      // Get state history
      const history = await frontend.getDeviceHistory('light-001');
      
      harness.assert(history.length >= 5, 'Should have at least 5 history entries');
      harness.assertEqual(history[history.length - 1].state.brightness, 80, 'Latest brightness should be 80');
    });

    it('should queue state changes for sync', async function() {
      // Make changes while offline
      await frontend.controlDevice('light-001', { command: 'turn_on' });
      await frontend.controlDevice('thermostat-001', { 
        command: 'set_temperature', 
        parameters: { temperature: 75 } 
      });
      
      // Check sync queue
      const queue = await frontend.getSyncQueue();
      
      harness.assert(queue.length >= 2, 'Should have queued changes');
      harness.assert(queue.some(item => item.deviceId === 'light-001'), 'Light change should be queued');
      harness.assert(queue.some(item => item.deviceId === 'thermostat-001'), 'Thermostat change should be queued');
    });
  });

  describe('Offline Scene Execution', () => {
    before(async function() {
      await harness.disconnectInternet();
      
      // Create a scene
      await frontend.createScene({
        id: 'movie-time',
        name: 'Movie Time',
        devices: [
          { deviceId: 'light-001', state: { on: true, brightness: 20, color: { hue: 250, saturation: 50 } } },
          { deviceId: 'thermostat-001', state: { temperature: 70 } }
        ]
      });
    });

    after(async function() {
      await harness.reconnectInternet();
    });

    it('should execute scenes offline', async function() {
      const startTime = Date.now();
      
      // Activate scene
      const result = await frontend.activateScene('movie-time');
      
      const executionTime = Date.now() - startTime;
      
      harness.assertLessThan(executionTime, 200, 'Scene execution time');
      harness.assert(result.success, 'Scene should activate offline');
      
      // Verify device states
      const lightState = await frontend.getDeviceState('light-001');
      const thermostatState = await frontend.getDeviceState('thermostat-001');
      
      harness.assertEqual(lightState.brightness, 20, 'Light brightness should be 20');
      harness.assertEqual(thermostatState.temperature, 70, 'Temperature should be 70');
    });

    it('should save scene modifications offline', async function() {
      // Modify scene
      await frontend.updateScene('movie-time', {
        devices: [
          { deviceId: 'light-001', state: { on: true, brightness: 15 } },
          { deviceId: 'lock-001', state: { locked: true } }
        ]
      });
      
      // Retrieve and verify
      const scene = await frontend.getScene('movie-time');
      
      harness.assert(scene.devices.length === 2, 'Scene should have 2 devices');
      harness.assert(scene.devices.some(d => d.deviceId === 'lock-001'), 'Lock should be in scene');
    });
  });

  describe('Offline Automation', () => {
    before(async function() {
      await harness.disconnectInternet();
      
      // Create automation
      await frontend.createAutomation({
        id: 'motion-lights',
        name: 'Motion Activated Lights',
        trigger: { type: 'device_state', deviceId: 'motion-sensor', property: 'motion', value: true },
        actions: [
          { deviceId: 'light-001', command: 'turn_on', parameters: { brightness: 100 } }
        ]
      });
    });

    after(async function() {
      await harness.reconnectInternet();
    });

    it('should trigger automations offline', async function() {
      // Create motion sensor
      const motionSensor = await harness.createMockDevice({
        id: 'motion-sensor',
        type: 'sensor',
        name: 'Motion Sensor'
      });
      
      // Simulate motion detection
      await harness.simulateDeviceAction('motion-sensor', {
        command: 'detect_motion',
        value: true
      });
      
      // Wait for automation to trigger
      await harness.delay(100);
      
      // Check if light turned on
      const lightState = await frontend.getDeviceState('light-001');
      
      harness.assertEqual(lightState.on, true, 'Light should be on');
      harness.assertEqual(lightState.brightness, 100, 'Brightness should be 100');
    });

    it('should log automation executions offline', async function() {
      const log = await frontend.getAutomationLog('motion-lights');
      
      harness.assert(log.length > 0, 'Should have automation log entries');
      harness.assert(log[0].trigger === 'device_state', 'Should log trigger type');
      harness.assert(log[0].success === true, 'Should log success status');
    });
  });

  describe('Offline Data Integrity', () => {
    before(async function() {
      await harness.disconnectInternet();
    });

    after(async function() {
      await harness.reconnectInternet();
    });

    it('should maintain data consistency offline', async function() {
      // Perform concurrent operations
      const operations = [];
      
      for (let i = 0; i < 10; i++) {
        operations.push(
          frontend.controlDevice('light-001', {
            command: 'set_brightness',
            parameters: { brightness: Math.floor(Math.random() * 100) }
          })
        );
      }
      
      await Promise.all(operations);
      
      // Verify data integrity
      const state = await frontend.getDeviceState('light-001');
      const history = await frontend.getDeviceHistory('light-001');
      
      harness.assert(typeof state.brightness === 'number', 'Brightness should be a number');
      harness.assert(state.brightness >= 0 && state.brightness <= 100, 'Brightness should be valid');
      harness.assert(history.length >= 10, 'Should have complete history');
    });

    it('should handle offline storage limits', async function() {
      // Generate large amount of data
      const largeData = [];
      for (let i = 0; i < 1000; i++) {
        largeData.push({
          timestamp: Date.now(),
          deviceId: `device-${i}`,
          state: { value: Math.random() }
        });
      }
      
      // Store data
      const storeResult = await frontend.storeOfflineData('test-data', largeData);
      
      harness.assert(storeResult.success, 'Should handle large data storage');
      
      // Retrieve data
      const retrievedData = await frontend.getOfflineData('test-data');
      
      harness.assert(retrievedData.length > 0, 'Should retrieve stored data');
    });

    it('should compress offline data when needed', async function() {
      // Check storage usage
      const usage = await frontend.getStorageUsage();
      
      if (usage.percentage > 80) {
        // Trigger compression
        const compressionResult = await frontend.compressOfflineData();
        
        harness.assert(compressionResult.success, 'Compression should succeed');
        
        // Check new usage
        const newUsage = await frontend.getStorageUsage();
        
        harness.assert(newUsage.percentage < usage.percentage, 'Storage usage should decrease');
      }
    });
  });

  describe('Offline Recovery', () => {
    it('should recover from unexpected offline disconnection', async function() {
      // Simulate sudden disconnection
      await harness.disconnectInternet();
      
      // Attempt operation
      const result = await frontend.controlDevice('light-001', {
        command: 'turn_on'
      });
      
      harness.assert(result.success, 'Should handle sudden offline');
      harness.assert(result.offline === true, 'Should indicate offline mode');
      
      // Reconnect
      await harness.reconnectInternet();
      
      // Verify recovery
      const status = await frontend.getConnectionStatus();
      
      harness.assertEqual(status.online, true, 'Should be back online');
    });

    it('should resync after extended offline period', async function() {
      // Go offline
      await harness.disconnectInternet();
      
      // Make many changes
      for (let i = 0; i < 20; i++) {
        await frontend.controlDevice('light-001', {
          command: i % 2 === 0 ? 'turn_on' : 'turn_off'
        });
      }
      
      // Reconnect
      await harness.reconnectInternet();
      
      // Wait for sync
      const syncResult = await frontend.waitForSync(5000);
      
      harness.assert(syncResult.success, 'Sync should complete');
      harness.assert(syncResult.itemsSynced >= 20, 'Should sync all changes');
    });
  });
});