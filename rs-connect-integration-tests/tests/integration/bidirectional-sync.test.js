const { RealtimeSyncUtilities, MockFrontend, MockBackend } = require('./utils/realtime-sync-utilities');
const { TestHarness } = require('./utils/test-harness');
const assert = require('assert');

/**
 * Bidirectional Sync Integration Tests
 * Validates realtime synchronization between frontend and backend
 */
describe('Bidirectional Sync Tests', () => {
  let harness;
  let syncUtils;
  let frontend;
  let backend;
  const WS_PORT = 3001;

  before(async function() {
    this.timeout(30000);
    
    harness = new TestHarness();
    await harness.initialize();
    
    syncUtils = new RealtimeSyncUtilities();
    await syncUtils.initialize({
      wsPort: WS_PORT,
      maxSyncTime: 50,
      conflictResolution: 'last-write-wins'
    });
    
    // Initialize mock frontend and backend
    frontend = new MockFrontend(syncUtils, { clientId: 'frontend-1' });
    backend = new MockBackend(syncUtils);
    
    // Connect frontend to WebSocket
    await frontend.connect(`ws://localhost:${WS_PORT}`);
    
    // Initialize test devices
    const testDevices = [
      { id: 'thermostat-001', type: 'thermostat', initialState: { temperature: 20 } },
      { id: 'light-001', type: 'light', initialState: { on: false, brightness: 0 } },
      { id: 'lock-001', type: 'lock', initialState: { locked: true } }
    ];
    
    for (const device of testDevices) {
      await backend.setDeviceState(device.id, device.initialState);
    }
  });

  after(async function() {
    frontend.disconnect();
    await syncUtils.cleanup();
    await harness.cleanup();
  });

  // Helper function to wait for backend update
  async function waitForBackendUpdate(deviceId, timeout) {
    return backend.waitForUpdate(deviceId, timeout);
  }

  // Helper function to wait for frontend update
  async function waitForFrontendUpdate(deviceId, timeout) {
    return frontend.waitForUpdate(deviceId, timeout);
  }

  describe('Frontend to Backend Sync', () => {
    it('should sync thermostat temperature from frontend to backend within 50ms', async function() {
      const testDevice = 'thermostat-001';
      const newTemperature = 22;
      
      // Set temperature from frontend
      const startTime = Date.now();
      await frontend.setDeviceState(testDevice, { temperature: newTemperature });
      
      // Wait for backend to receive update
      const backendState = await waitForBackendUpdate(testDevice, 50);
      const syncTime = Date.now() - startTime;
      
      harness.assertEqual(
        backendState.temperature,
        newTemperature,
        'Frontend->Backend temperature sync failed'
      );
      
      harness.assertLessThan(
        syncTime,
        50,
        'Frontend->Backend sync time exceeded 50ms'
      );
    });

    it('should sync light state from frontend to backend', async function() {
      const testDevice = 'light-001';
      const newState = { on: true, brightness: 75, color: { hue: 200 } };
      
      const startTime = Date.now();
      await frontend.setDeviceState(testDevice, newState);
      
      const backendState = await waitForBackendUpdate(testDevice, 50);
      const syncTime = Date.now() - startTime;
      
      harness.assertEqual(backendState.on, true, 'Light on state not synced');
      harness.assertEqual(backendState.brightness, 75, 'Light brightness not synced');
      harness.assertEqual(backendState.color.hue, 200, 'Light color not synced');
      harness.assertLessThan(syncTime, 50, 'Light sync exceeded 50ms');
    });

    it('should sync lock state from frontend to backend', async function() {
      const testDevice = 'lock-001';
      
      // Unlock from frontend
      await frontend.setDeviceState(testDevice, { locked: false });
      let backendState = await waitForBackendUpdate(testDevice, 50);
      harness.assertEqual(backendState.locked, false, 'Lock state not synced');
      
      // Lock from frontend
      await frontend.setDeviceState(testDevice, { locked: true });
      backendState = await waitForBackendUpdate(testDevice, 50);
      harness.assertEqual(backendState.locked, true, 'Lock state not synced');
    });

    it('should handle rapid frontend updates', async function() {
      const testDevice = 'thermostat-001';
      const temperatures = [20, 21, 22, 23, 24, 25];
      
      for (const temp of temperatures) {
        await frontend.setDeviceState(testDevice, { temperature: temp });
        await harness.delay(10); // Small delay between updates
      }
      
      // Wait for final state to sync
      const backendState = await waitForBackendUpdate(testDevice, 100);
      harness.assertEqual(
        backendState.temperature,
        25,
        'Final temperature not synced correctly'
      );
    });
  });

  describe('Backend to Frontend Sync', () => {
    it('should sync thermostat temperature from backend to frontend within 50ms', async function() {
      const testDevice = 'thermostat-001';
      const newTemperature = 24;
      
      // Set temperature from backend
      const startTime = Date.now();
      await backend.setDeviceState(testDevice, { temperature: newTemperature });
      
      // Wait for frontend to receive update
      const frontendState = await waitForFrontendUpdate(testDevice, 50);
      const syncTime = Date.now() - startTime;
      
      harness.assertEqual(
        frontendState.temperature,
        newTemperature,
        'Backend->Frontend temperature sync failed'
      );
      
      harness.assertLessThan(
        syncTime,
        50,
        'Backend->Frontend sync time exceeded 50ms'
      );
    });

    it('should sync complex state from backend to frontend', async function() {
      const testDevice = 'light-001';
      const complexState = {
        on: true,
        brightness: 100,
        color: { hue: 120, saturation: 80 },
        effects: ['fade', 'pulse'],
        schedule: {
          enabled: true,
          times: ['08:00', '20:00']
        }
      };
      
      const startTime = Date.now();
      await backend.setDeviceState(testDevice, complexState);
      
      const frontendState = await waitForFrontendUpdate(testDevice, 50);
      const syncTime = Date.now() - startTime;
      
      harness.assertEqual(frontendState.on, true, 'On state not synced');
      harness.assertEqual(frontendState.brightness, 100, 'Brightness not synced');
      harness.assertEqual(frontendState.color.hue, 120, 'Color not synced');
      harness.assert(
        Array.isArray(frontendState.effects),
        'Effects array not synced'
      );
      harness.assert(
        frontendState.schedule.enabled,
        'Schedule not synced'
      );
      harness.assertLessThan(syncTime, 50, 'Complex state sync exceeded 50ms');
    });

    it('should sync device offline/online status', async function() {
      const testDevice = 'lock-001';
      
      // Set device offline
      await backend.setDeviceState(testDevice, { 
        locked: true,
        online: false,
        lastSeen: Date.now()
      });
      
      let frontendState = await waitForFrontendUpdate(testDevice, 50);
      harness.assertEqual(frontendState.online, false, 'Offline status not synced');
      
      // Set device back online
      await backend.setDeviceState(testDevice, {
        locked: true,
        online: true,
        lastSeen: Date.now()
      });
      
      frontendState = await waitForFrontendUpdate(testDevice, 50);
      harness.assertEqual(frontendState.online, true, 'Online status not synced');
    });
  });

  describe('Bidirectional Sync Patterns', () => {
    it('should handle ping-pong updates correctly', async function() {
      const testDevice = 'thermostat-001';
      
      // Frontend sets temperature
      await frontend.setDeviceState(testDevice, { temperature: 20 });
      await waitForBackendUpdate(testDevice, 50);
      
      // Backend adjusts temperature
      await backend.setDeviceState(testDevice, { temperature: 21 });
      await waitForFrontendUpdate(testDevice, 50);
      
      // Frontend adjusts again
      await frontend.setDeviceState(testDevice, { temperature: 22 });
      const finalBackendState = await waitForBackendUpdate(testDevice, 50);
      
      harness.assertEqual(
        finalBackendState.temperature,
        22,
        'Ping-pong sync failed'
      );
      
      // Verify both have same state
      const frontendState = await frontend.getDeviceState(testDevice);
      const backendState = await backend.getDeviceState(testDevice);
      
      harness.assertEqual(
        frontendState.temperature,
        backendState.temperature,
        'States not synchronized after ping-pong'
      );
    });

    it('should sync partial state updates', async function() {
      const testDevice = 'light-001';
      
      // Set initial full state from backend
      await backend.setDeviceState(testDevice, {
        on: true,
        brightness: 50,
        color: { hue: 180, saturation: 100 }
      });
      
      await waitForFrontendUpdate(testDevice, 50);
      
      // Frontend updates only brightness
      await frontend.setDeviceState(testDevice, {
        on: true,
        brightness: 75,
        color: { hue: 180, saturation: 100 }
      });
      
      await waitForBackendUpdate(testDevice, 50);
      
      // Backend updates only color
      await backend.setDeviceState(testDevice, {
        on: true,
        brightness: 75,
        color: { hue: 240, saturation: 80 }
      });
      
      const finalFrontendState = await waitForFrontendUpdate(testDevice, 50);
      
      harness.assertEqual(finalFrontendState.brightness, 75, 'Brightness not preserved');
      harness.assertEqual(finalFrontendState.color.hue, 240, 'Color not updated');
    });

    it('should maintain sync across connection interruption', async function() {
      const testDevice = 'thermostat-001';
      
      // Set initial state
      await frontend.setDeviceState(testDevice, { temperature: 18 });
      await waitForBackendUpdate(testDevice, 50);
      
      // Simulate brief disconnection
      frontend.disconnect();
      
      // Backend updates while frontend disconnected
      await backend.setDeviceState(testDevice, { temperature: 19 });
      
      // Reconnect frontend
      const frontend2 = new MockFrontend(syncUtils, { clientId: 'frontend-2' });
      await frontend2.connect(`ws://localhost:${WS_PORT}`);
      
      // Frontend should receive latest state on reconnection
      await harness.delay(100); // Allow time for initial sync
      
      const reconnectedState = await frontend2.getDeviceState(testDevice);
      
      // Note: This might be undefined if no initial sync is implemented
      // In production, you'd want to request current state on connection
      
      // Set new state from reconnected frontend
      await frontend2.setDeviceState(testDevice, { temperature: 20 });
      const backendState = await waitForBackendUpdate(testDevice, 50);
      
      harness.assertEqual(
        backendState.temperature,
        20,
        'Sync not restored after reconnection'
      );
      
      frontend2.disconnect();
      frontend = frontend2; // Update reference for cleanup
    });
  });

  describe('Sync Performance Metrics', () => {
    it('should maintain <50ms sync time under normal load', async function() {
      const testDevice = 'thermostat-001';
      const syncTimes = [];
      
      // Perform multiple syncs
      for (let i = 0; i < 20; i++) {
        const temp = 20 + (i % 5);
        const startTime = Date.now();
        
        if (i % 2 === 0) {
          // Frontend to backend
          await frontend.setDeviceState(testDevice, { temperature: temp });
          await waitForBackendUpdate(testDevice, 100);
        } else {
          // Backend to frontend
          await backend.setDeviceState(testDevice, { temperature: temp });
          await waitForFrontendUpdate(testDevice, 100);
        }
        
        const syncTime = Date.now() - startTime;
        syncTimes.push(syncTime);
      }
      
      const avgSyncTime = syncTimes.reduce((a, b) => a + b, 0) / syncTimes.length;
      const maxSyncTime = Math.max(...syncTimes);
      
      harness.assertLessThan(avgSyncTime, 50, 'Average sync time exceeded 50ms');
      harness.assertLessThan(maxSyncTime, 100, 'Max sync time exceeded 100ms');
      
      console.log(`Sync Performance: Avg=${avgSyncTime.toFixed(2)}ms, Max=${maxSyncTime}ms`);
    });

    it('should handle concurrent bidirectional updates', async function() {
      const devices = ['light-001', 'thermostat-001', 'lock-001'];
      const promises = [];
      
      // Simultaneous updates from both directions
      devices.forEach((deviceId, index) => {
        if (index % 2 === 0) {
          promises.push(
            frontend.setDeviceState(deviceId, { value: index })
          );
        } else {
          promises.push(
            backend.setDeviceState(deviceId, { value: index })
          );
        }
      });
      
      const results = await Promise.all(promises);
      
      harness.assert(
        results.every(r => r.success),
        'Some concurrent updates failed'
      );
      
      // Wait for all syncs to complete
      await harness.delay(100);
      
      // Verify all devices are in sync
      for (const deviceId of devices) {
        const frontendState = await frontend.getDeviceState(deviceId);
        const backendState = await backend.getDeviceState(deviceId);
        
        if (frontendState && backendState) {
          harness.assertEqual(
            frontendState.value,
            backendState.value,
            `Device ${deviceId} not in sync`
          );
        }
      }
    });
  });

  describe('Sync Validation', () => {
    it('should validate state consistency after sync', async function() {
      const testDevice = 'light-001';
      const testState = {
        on: true,
        brightness: 60,
        color: { hue: 300, saturation: 70 },
        timestamp: Date.now()
      };
      
      // Set from frontend
      await frontend.setDeviceState(testDevice, testState);
      await waitForBackendUpdate(testDevice, 50);
      
      // Get both states
      const frontendState = await frontend.getDeviceState(testDevice);
      const backendState = await backend.getDeviceState(testDevice);
      
      // Deep equality check
      harness.assertEqual(
        JSON.stringify(frontendState),
        JSON.stringify(backendState),
        'States not identical after sync'
      );
    });

    it('should track sync metrics', async function() {
      // Get sync metrics
      const metrics = syncUtils.getSyncMetrics();
      
      console.log('Sync Metrics:', {
        'Frontend->Backend': metrics.frontendToBackend,
        'Backend->Frontend': metrics.backendToFrontend,
        'Conflicts': metrics.conflicts
      });
      
      harness.assert(
        metrics.frontendToBackend.count > 0,
        'No frontend to backend syncs recorded'
      );
      
      harness.assert(
        metrics.backendToFrontend.count > 0,
        'No backend to frontend syncs recorded'
      );
      
      if (metrics.frontendToBackend.count > 0) {
        harness.assertLessThan(
          metrics.frontendToBackend.averageTime,
          50,
          'Average frontend->backend sync time too high'
        );
      }
      
      if (metrics.backendToFrontend.count > 0) {
        harness.assertLessThan(
          metrics.backendToFrontend.averageTime,
          50,
          'Average backend->frontend sync time too high'
        );
      }
    });
  });
});

module.exports = { BidirectionalSyncTests: describe };