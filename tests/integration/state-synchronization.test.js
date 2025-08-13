const { TestHarness } = require('./utils/test-harness');
const { RSConnectBackend } = require('../../backend/core');
const { RSConnectFrontend } = require('../../frontend/core');
const WebSocket = require('ws');

/**
 * State Synchronization Integration Tests
 * Validates real-time state synchronization between backend and frontend
 */
describe('State Synchronization Tests', () => {
  let harness;
  let backend;
  let frontend;
  let frontend2; // Second frontend instance for multi-client testing
  let wsClient;

  before(async function() {
    this.timeout(30000);
    
    harness = new TestHarness();
    await harness.initialize();
    
    // Start services
    await harness.startBackend({ port: 3000 });
    await harness.startFrontend({ port: 8080 });
    
    // Initialize instances
    backend = new RSConnectBackend({
      port: 3000,
      syncInterval: 100, // Fast sync for testing
      conflictResolution: 'last-write-wins'
    });
    
    frontend = new RSConnectFrontend({
      apiUrl: 'http://localhost:3000',
      wsUrl: 'ws://localhost:3000',
      clientId: 'client-1'
    });
    
    frontend2 = new RSConnectFrontend({
      apiUrl: 'http://localhost:3000',
      wsUrl: 'ws://localhost:3000',
      clientId: 'client-2'
    });
    
    await backend.initialize();
    await frontend.initialize();
    await frontend2.initialize();
    
    // Setup WebSocket client for monitoring
    wsClient = new WebSocket('ws://localhost:3000');
    await new Promise(resolve => wsClient.on('open', resolve));
    
    // Create test devices
    await harness.createMockDevice({
      id: 'light-001',
      type: 'light',
      name: 'Test Light'
    });
  });

  after(async function() {
    wsClient.close();
    await harness.cleanup();
  });

  describe('Real-time State Updates', () => {
    it('should sync state changes within 100ms', async function() {
      const statePromise = new Promise(resolve => {
        frontend2.onStateChange('light-001', (state) => {
          resolve({ state, timestamp: Date.now() });
        });
      });
      
      const startTime = Date.now();
      
      // Change state in backend
      await backend.setDeviceState('light-001', {
        on: true,
        brightness: 75
      });
      
      // Wait for frontend2 to receive update
      const result = await statePromise;
      const syncTime = result.timestamp - startTime;
      
      harness.assertLessThan(syncTime, 100, 'State sync time');
      harness.assertEqual(result.state.on, true, 'State should be synced');
      harness.assertEqual(result.state.brightness, 75, 'Brightness should be synced');
    });

    it('should sync from frontend to backend instantly', async function() {
      const startTime = Date.now();
      
      // Change state in frontend
      await frontend.controlDevice('light-001', {
        command: 'turn_off'
      });
      
      // Check backend state
      const backendState = await backend.getDeviceState('light-001');
      const syncTime = Date.now() - startTime;
      
      harness.assertLessThan(syncTime, 50, 'Frontend to backend sync time');
      harness.assertEqual(backendState.on, false, 'Backend should have updated state');
    });

    it('should broadcast updates to all connected clients', async function() {
      const promises = [];
      const clients = [frontend, frontend2];
      const startTime = Date.now();
      
      // Setup listeners on all clients
      clients.forEach((client, index) => {
        promises.push(new Promise(resolve => {
          client.onStateChange('light-001', (state) => {
            resolve({
              clientId: `client-${index + 1}`,
              state,
              timestamp: Date.now()
            });
          });
        }));
      });
      
      // Change state
      await backend.setDeviceState('light-001', {
        on: true,
        brightness: 50,
        color: { hue: 120, saturation: 100 }
      });
      
      // Wait for all clients to receive
      const results = await Promise.all(promises);
      
      results.forEach(result => {
        const syncTime = result.timestamp - startTime;
        harness.assertLessThan(syncTime, 100, `Sync time for ${result.clientId}`);
        harness.assertEqual(result.state.brightness, 50, `Brightness synced to ${result.clientId}`);
      });
    });
  });

  describe('Batch State Synchronization', () => {
    it('should sync multiple device changes efficiently', async function() {
      // Create multiple devices
      const deviceIds = [];
      for (let i = 0; i < 10; i++) {
        const device = await harness.createMockDevice({
          id: `device-${i}`,
          type: 'light'
        });
        deviceIds.push(device.id);
      }
      
      const startTime = Date.now();
      
      // Change all devices at once
      const changes = deviceIds.map(id => ({
        deviceId: id,
        state: { on: true, brightness: Math.floor(Math.random() * 100) }
      }));
      
      await backend.batchUpdateStates(changes);
      
      // Wait for sync
      await harness.delay(100);
      
      // Verify all synced
      for (const deviceId of deviceIds) {
        const frontendState = await frontend.getDeviceState(deviceId);
        harness.assertEqual(frontendState.on, true, `Device ${deviceId} should be on`);
      }
      
      const totalTime = Date.now() - startTime;
      harness.assertLessThan(totalTime, 200, 'Batch sync should be fast');
    });

    it('should handle rapid consecutive updates', async function() {
      const updates = [];
      
      // Setup listener
      frontend2.onStateChange('light-001', (state) => {
        updates.push({ state, timestamp: Date.now() });
      });
      
      // Rapid updates
      for (let i = 0; i <= 100; i++) {
        await frontend.controlDevice('light-001', {
          command: 'set_brightness',
          parameters: { brightness: i }
        });
      }
      
      // Wait for all updates
      await harness.delay(500);
      
      // Should have received all updates
      harness.assert(updates.length > 0, 'Should receive updates');
      
      // Final state should be correct
      const finalState = await frontend2.getDeviceState('light-001');
      harness.assertEqual(finalState.brightness, 100, 'Final brightness should be 100');
    });
  });

  describe('Selective Synchronization', () => {
    it('should sync only subscribed devices', async function() {
      // Subscribe to specific devices
      await frontend2.subscribe(['light-001']);
      await frontend2.unsubscribe(['device-0', 'device-1']);
      
      const receivedUpdates = [];
      
      frontend2.onAnyStateChange((deviceId, state) => {
        receivedUpdates.push(deviceId);
      });
      
      // Update multiple devices
      await backend.setDeviceState('light-001', { on: true });
      await backend.setDeviceState('device-0', { on: true });
      await backend.setDeviceState('device-1', { on: true });
      
      await harness.delay(200);
      
      // Should only receive subscribed updates
      harness.assert(receivedUpdates.includes('light-001'), 'Should receive light-001 update');
      harness.assert(!receivedUpdates.includes('device-0'), 'Should not receive device-0 update');
      harness.assert(!receivedUpdates.includes('device-1'), 'Should not receive device-1 update');
    });

    it('should support room-based subscriptions', async function() {
      // Create devices in different rooms
      await backend.assignDeviceToRoom('light-001', 'living-room');
      await backend.assignDeviceToRoom('device-0', 'bedroom');
      await backend.assignDeviceToRoom('device-1', 'living-room');
      
      // Subscribe to room
      await frontend2.subscribeToRoom('living-room');
      
      const updates = [];
      frontend2.onRoomStateChange('living-room', (deviceId, state) => {
        updates.push(deviceId);
      });
      
      // Update devices
      await backend.setDeviceState('light-001', { on: false });
      await backend.setDeviceState('device-0', { on: false });
      await backend.setDeviceState('device-1', { on: false });
      
      await harness.delay(200);
      
      // Should only receive living room updates
      harness.assert(updates.includes('light-001'), 'Should receive living room device');
      harness.assert(updates.includes('device-1'), 'Should receive living room device');
      harness.assert(!updates.includes('device-0'), 'Should not receive bedroom device');
    });
  });

  describe('Offline/Online Synchronization', () => {
    it('should queue changes when offline and sync when reconnected', async function() {
      // Disconnect frontend2
      await frontend2.disconnect();
      
      // Make changes while disconnected
      await backend.setDeviceState('light-001', { on: true, brightness: 90 });
      await backend.setDeviceState('light-001', { on: false });
      await backend.setDeviceState('light-001', { on: true, brightness: 30 });
      
      // Reconnect
      await frontend2.connect();
      
      // Wait for sync
      await harness.delay(200);
      
      // Should have latest state
      const state = await frontend2.getDeviceState('light-001');
      harness.assertEqual(state.on, true, 'Should have latest on state');
      harness.assertEqual(state.brightness, 30, 'Should have latest brightness');
    });

    it('should handle bidirectional offline sync', async function() {
      // Both make changes while offline
      await harness.disconnectInternet();
      
      // Frontend changes
      await frontend.controlDevice('light-001', {
        command: 'turn_on',
        parameters: { brightness: 60 }
      });
      
      // Backend changes (simulated from another source)
      backend.queueOfflineChange('light-001', {
        on: true,
        brightness: 40,
        color: { hue: 200 }
      });
      
      // Reconnect
      await harness.reconnectInternet();
      
      // Wait for conflict resolution
      await harness.delay(300);
      
      // Check resolved state (last-write-wins)
      const finalState = await backend.getDeviceState('light-001');
      harness.assert(finalState.brightness === 60 || finalState.brightness === 40, 
        'Should have one of the values after conflict resolution');
    });
  });

  describe('Delta Synchronization', () => {
    it('should only sync changed properties', async function() {
      // Set initial state
      await backend.setDeviceState('light-001', {
        on: true,
        brightness: 50,
        color: { hue: 100, saturation: 80 },
        temperature: 3000
      });
      
      // Monitor network traffic
      const networkData = [];
      wsClient.on('message', (data) => {
        networkData.push(JSON.parse(data));
      });
      
      // Change only brightness
      await backend.setDeviceState('light-001', {
        brightness: 75
      }, { delta: true });
      
      await harness.delay(100);
      
      // Check that only brightness was sent
      const update = networkData.find(msg => msg.type === 'state_update');
      harness.assert(update, 'Should have state update');
      harness.assert(!update.data.hasOwnProperty('on'), 'Should not send unchanged "on"');
      harness.assert(update.data.brightness === 75, 'Should send changed brightness');
    });

    it('should apply delta updates correctly', async function() {
      // Set initial state
      const initialState = {
        on: true,
        brightness: 50,
        color: { hue: 100, saturation: 80 }
      };
      
      await frontend.setDeviceState('light-001', initialState);
      
      // Apply delta update
      await frontend.applyDeltaUpdate('light-001', {
        brightness: 80,
        color: { saturation: 100 }
      });
      
      // Check merged state
      const finalState = await frontend.getDeviceState('light-001');
      harness.assertEqual(finalState.on, true, 'Should preserve "on"');
      harness.assertEqual(finalState.brightness, 80, 'Should update brightness');
      harness.assertEqual(finalState.color.hue, 100, 'Should preserve hue');
      harness.assertEqual(finalState.color.saturation, 100, 'Should update saturation');
    });
  });

  describe('Synchronization Performance', () => {
    it('should handle 1000 concurrent updates', async function() {
      this.timeout(10000);
      
      const deviceCount = 100;
      const updatesPerDevice = 10;
      const devices = [];
      
      // Create devices
      for (let i = 0; i < deviceCount; i++) {
        devices.push(await harness.createMockDevice({
          id: `perf-device-${i}`,
          type: 'light'
        }));
      }
      
      const startTime = Date.now();
      const promises = [];
      
      // Generate concurrent updates
      for (let i = 0; i < deviceCount; i++) {
        for (let j = 0; j < updatesPerDevice; j++) {
          promises.push(
            backend.setDeviceState(`perf-device-${i}`, {
              on: j % 2 === 0,
              brightness: j * 10
            })
          );
        }
      }
      
      await Promise.all(promises);
      
      // Wait for all syncs
      await harness.delay(1000);
      
      const totalTime = Date.now() - startTime;
      const totalUpdates = deviceCount * updatesPerDevice;
      const updatesPerSecond = totalUpdates / (totalTime / 1000);
      
      console.log(`Processed ${totalUpdates} updates in ${totalTime}ms (${updatesPerSecond.toFixed(0)} updates/sec)`);
      
      harness.assert(updatesPerSecond > 500, 'Should handle >500 updates/sec');
    });

    it('should maintain sync performance under load', async function() {
      const syncTimes = [];
      
      // Measure sync times under load
      for (let i = 0; i < 100; i++) {
        const startTime = Date.now();
        
        await backend.setDeviceState('light-001', {
          brightness: i
        });
        
        await new Promise(resolve => {
          frontend2.onStateChange('light-001', () => resolve());
        });
        
        syncTimes.push(Date.now() - startTime);
      }
      
      const avgSyncTime = syncTimes.reduce((a, b) => a + b, 0) / syncTimes.length;
      const maxSyncTime = Math.max(...syncTimes);
      
      harness.assertLessThan(avgSyncTime, 50, 'Average sync time should be <50ms');
      harness.assertLessThan(maxSyncTime, 200, 'Max sync time should be <200ms');
    });
  });

  describe('State Consistency Verification', () => {
    it('should maintain consistency across all clients', async function() {
      // Make random changes
      for (let i = 0; i < 50; i++) {
        const client = Math.random() > 0.5 ? frontend : frontend2;
        const brightness = Math.floor(Math.random() * 100);
        
        await client.controlDevice('light-001', {
          command: 'set_brightness',
          parameters: { brightness }
        });
        
        await harness.delay(10);
      }
      
      // Wait for stabilization
      await harness.delay(500);
      
      // Get states from all sources
      const backendState = await backend.getDeviceState('light-001');
      const frontend1State = await frontend.getDeviceState('light-001');
      const frontend2State = await frontend2.getDeviceState('light-001');
      
      // All should be identical
      harness.assertEqual(
        frontend1State.brightness,
        backendState.brightness,
        'Frontend1 should match backend'
      );
      
      harness.assertEqual(
        frontend2State.brightness,
        backendState.brightness,
        'Frontend2 should match backend'
      );
    });

    it('should detect and report sync conflicts', async function() {
      // Enable conflict detection
      backend.enableConflictDetection(true);
      
      // Simultaneous conflicting updates
      const [result1, result2] = await Promise.all([
        frontend.controlDevice('light-001', {
          command: 'set_brightness',
          parameters: { brightness: 25 }
        }),
        frontend2.controlDevice('light-001', {
          command: 'set_brightness',
          parameters: { brightness: 75 }
        })
      ]);
      
      // One should report conflict
      const hasConflict = result1.conflict || result2.conflict;
      harness.assert(hasConflict, 'Should detect conflict');
      
      // Check resolution
      const resolvedState = await backend.getDeviceState('light-001');
      harness.assert(
        resolvedState.brightness === 25 || resolvedState.brightness === 75,
        'Should resolve to one of the values'
      );
    });
  });
});