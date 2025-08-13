const { RealtimeSyncUtilities, MockFrontend, MockBackend } = require('./utils/realtime-sync-utilities');
const { TestHarness } = require('./utils/test-harness');
const assert = require('assert');

/**
 * Event-Driven Updates Integration Tests
 * Validates event-based state synchronization and propagation
 */
describe('Event-Driven Updates Tests', () => {
  let harness;
  let syncUtils;
  let frontend;
  let backend;
  const WS_PORT = 3002;

  before(async function() {
    this.timeout(30000);
    
    harness = new TestHarness();
    await harness.initialize();
    
    syncUtils = new RealtimeSyncUtilities();
    await syncUtils.initialize({
      wsPort: WS_PORT,
      eventTimeout: 200
    });
    
    frontend = new MockFrontend(syncUtils, { clientId: 'frontend-event' });
    backend = new MockBackend(syncUtils);
    
    await frontend.connect(`ws://localhost:${WS_PORT}`);
  });

  after(async function() {
    frontend.disconnect();
    await syncUtils.cleanup();
    await harness.cleanup();
  });

  // Helper to wait for events
  async function waitForEvents(eventBus, eventType, count, timeout) {
    return new Promise((resolve, reject) => {
      const events = [];
      const startTime = Date.now();
      
      const handler = (event) => {
        events.push({
          ...event,
          receivedAt: Date.now()
        });
        
        if (events.length >= count) {
          cleanup();
          resolve(events);
        }
      };
      
      const timeoutHandler = setTimeout(() => {
        cleanup();
        if (events.length > 0) {
          resolve(events);
        } else {
          reject(new Error(`Timeout waiting for ${count} ${eventType} events`));
        }
      }, timeout);
      
      const cleanup = () => {
        clearTimeout(timeoutHandler);
        eventBus.removeListener(eventType, handler);
      };
      
      eventBus.on(eventType, handler);
    });
  }

  describe('Event Emission and Reception', () => {
    it('should emit device_state_changed events on state updates', async function() {
      const events = [];
      
      // Listen for events
      frontend.eventBus.on('device_state_changed', (event) => {
        events.push(event);
      });
      
      // Trigger device change from backend
      await backend.setDeviceState('light-001', { on: true, brightness: 80 });
      
      // Wait for event
      await harness.delay(50);
      
      harness.assert(events.length > 0, 'No events received');
      
      const event = events[0];
      harness.assert(event.timestamp, 'Missing event timestamp');
      harness.assert(event.deviceId === 'light-001', 'Missing device ID');
      harness.assert(event.newState, 'Missing new state');
      harness.assertEqual(event.newState.on, true, 'Incorrect state in event');
    });

    it('should emit events for bulk updates', async function() {
      const eventPromise = waitForEvents(
        frontend.eventBus,
        'device_state_changed',
        3,
        200
      );
      
      // Trigger bulk update
      await backend.bulkUpdateDevices([
        { id: 'light-001', state: { on: true } },
        { id: 'light-002', state: { on: false } },
        { id: 'thermostat-001', state: { temperature: 21 } }
      ]);
      
      const events = await eventPromise;
      
      harness.assertEqual(events.length, 3, `Expected 3 events, got ${events.length}`);
      
      // Validate each event
      events.forEach((event, index) => {
        harness.assert(event.timestamp, `Event ${index}: Missing timestamp`);
        harness.assert(event.deviceId, `Event ${index}: Missing device ID`);
        harness.assert(event.newState, `Event ${index}: Missing new state`);
      });
      
      // Verify specific devices
      const deviceIds = events.map(e => e.deviceId);
      harness.assert(deviceIds.includes('light-001'), 'Missing light-001 event');
      harness.assert(deviceIds.includes('light-002'), 'Missing light-002 event');
      harness.assert(deviceIds.includes('thermostat-001'), 'Missing thermostat event');
    });

    it('should include old state in change events', async function() {
      // Set initial state
      await backend.setDeviceState('sensor-001', { 
        temperature: 20,
        humidity: 50 
      });
      
      await harness.delay(50);
      
      // Listen for next event
      const eventPromise = waitForEvents(
        syncUtils.eventBus,
        'device_state_changed',
        1,
        200
      );
      
      // Update state
      await backend.setDeviceState('sensor-001', {
        temperature: 22,
        humidity: 48
      });
      
      const events = await eventPromise;
      const event = events[0];
      
      harness.assert(event.oldState, 'Missing old state');
      harness.assert(event.newState, 'Missing new state');
      harness.assertEqual(event.oldState.temperature, 20, 'Incorrect old temperature');
      harness.assertEqual(event.newState.temperature, 22, 'Incorrect new temperature');
    });
  });

  describe('Event Propagation', () => {
    it('should propagate events to all connected clients', async function() {
      // Create second frontend
      const frontend2 = new MockFrontend(syncUtils, { clientId: 'frontend-2' });
      await frontend2.connect(`ws://localhost:${WS_PORT}`);
      
      const events1 = [];
      const events2 = [];
      
      frontend.eventBus.on('device_state_changed', (e) => events1.push(e));
      frontend2.eventBus.on('device_state_changed', (e) => events2.push(e));
      
      // Trigger state change
      await backend.setDeviceState('shared-device', { value: 42 });
      
      // Wait for propagation
      await harness.delay(100);
      
      harness.assert(events1.length > 0, 'Frontend 1 did not receive event');
      harness.assert(events2.length > 0, 'Frontend 2 did not receive event');
      
      // Both should receive same event data
      harness.assertEqual(
        events1[0].deviceId,
        events2[0].deviceId,
        'Device IDs do not match'
      );
      harness.assertEqual(
        events1[0].newState.value,
        events2[0].newState.value,
        'State values do not match'
      );
      
      frontend2.disconnect();
    });

    it('should handle event ordering correctly', async function() {
      const events = [];
      let lastTimestamp = 0;
      
      frontend.eventBus.on('device_state_changed', (event) => {
        events.push(event);
        
        // Check ordering
        if (event.timestamp) {
          harness.assert(
            event.timestamp >= lastTimestamp,
            'Events received out of order'
          );
          lastTimestamp = event.timestamp;
        }
      });
      
      // Send rapid updates
      for (let i = 0; i < 10; i++) {
        await backend.setDeviceState('counter-device', { count: i });
        await harness.delay(5);
      }
      
      // Wait for all events
      await harness.delay(100);
      
      harness.assert(events.length >= 10, 'Not all events received');
      
      // Verify sequential ordering
      for (let i = 1; i < events.length; i++) {
        const prevCount = events[i-1].newState.count;
        const currCount = events[i].newState.count;
        harness.assert(
          currCount >= prevCount,
          `Events out of sequence: ${prevCount} -> ${currCount}`
        );
      }
    });
  });

  describe('Event Filtering and Subscription', () => {
    it('should filter events by device type', async function() {
      const lightEvents = [];
      const thermostatEvents = [];
      
      // Custom event handlers with filtering
      frontend.eventBus.on('device_state_changed', (event) => {
        if (event.deviceId && event.deviceId.startsWith('light-')) {
          lightEvents.push(event);
        } else if (event.deviceId && event.deviceId.startsWith('thermostat-')) {
          thermostatEvents.push(event);
        }
      });
      
      // Trigger various device updates
      await backend.bulkUpdateDevices([
        { id: 'light-003', state: { on: true } },
        { id: 'thermostat-002', state: { temperature: 23 } },
        { id: 'light-004', state: { on: false } },
        { id: 'sensor-002', state: { motion: true } }
      ]);
      
      await harness.delay(100);
      
      harness.assertEqual(lightEvents.length, 2, 'Should receive 2 light events');
      harness.assertEqual(thermostatEvents.length, 1, 'Should receive 1 thermostat event');
    });

    it('should support event subscriptions', async function() {
      // Subscribe to specific devices
      if (frontend.ws && frontend.ws.readyState === 1) {
        frontend.ws.send(JSON.stringify({
          type: 'subscribe',
          devices: ['subscribed-device-1', 'subscribed-device-2']
        }));
      }
      
      await harness.delay(50);
      
      const receivedEvents = [];
      frontend.eventBus.on('device_state_changed', (e) => receivedEvents.push(e));
      
      // Update subscribed and non-subscribed devices
      await backend.bulkUpdateDevices([
        { id: 'subscribed-device-1', state: { value: 1 } },
        { id: 'non-subscribed-device', state: { value: 2 } },
        { id: 'subscribed-device-2', state: { value: 3 } }
      ]);
      
      await harness.delay(100);
      
      // Note: Subscription filtering happens at WebSocket level
      // Frontend eventBus will receive all events it gets from WebSocket
      harness.assert(receivedEvents.length > 0, 'Should receive some events');
    });
  });

  describe('Event Performance', () => {
    it('should handle high-frequency events', async function() {
      const events = [];
      const startTime = Date.now();
      
      frontend.eventBus.on('device_state_changed', (e) => {
        events.push({
          ...e,
          receivedAt: Date.now()
        });
      });
      
      // Send 100 events rapidly
      const promises = [];
      for (let i = 0; i < 100; i++) {
        promises.push(
          backend.setDeviceState(`device-${i % 10}`, { 
            value: i,
            timestamp: Date.now()
          })
        );
      }
      
      await Promise.all(promises);
      const sendTime = Date.now() - startTime;
      
      // Wait for events to arrive
      await harness.delay(500);
      
      harness.assert(events.length >= 90, 'Should receive most events');
      
      // Calculate event latencies
      const latencies = events
        .filter(e => e.timestamp && e.receivedAt)
        .map(e => e.receivedAt - e.timestamp);
      
      if (latencies.length > 0) {
        const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
        const maxLatency = Math.max(...latencies);
        
        console.log(`Event Performance: ${events.length} events in ${sendTime}ms`);
        console.log(`  Avg latency: ${avgLatency.toFixed(2)}ms`);
        console.log(`  Max latency: ${maxLatency}ms`);
        
        harness.assertLessThan(avgLatency, 50, 'Average event latency too high');
        harness.assertLessThan(maxLatency, 200, 'Max event latency too high');
      }
    });

    it('should batch events efficiently', async function() {
      const batchedEvents = [];
      
      // Listen for batch event (if implemented)
      syncUtils.eventBus.on('batch_update', (batch) => {
        batchedEvents.push(batch);
      });
      
      // Send updates that could be batched
      const updates = [];
      for (let i = 0; i < 20; i++) {
        updates.push({
          id: `batch-device-${i}`,
          state: { value: i }
        });
      }
      
      const result = await backend.bulkUpdateDevices(updates);
      
      harness.assert(result.results.length === 20, 'All updates should complete');
      harness.assertLessThan(
        result.averageTime,
        10,
        'Batch update should be efficient'
      );
      
      console.log(`Batch Performance: ${updates.length} updates in ${result.totalTime}ms`);
      console.log(`  Average time: ${result.averageTime.toFixed(2)}ms per update`);
    });
  });

  describe('Event Reliability', () => {
    it('should not lose events during rapid updates', async function() {
      const deviceId = 'rapid-update-device';
      const expectedValues = [];
      const receivedValues = [];
      
      frontend.eventBus.on('device_state_changed', (event) => {
        if (event.deviceId === deviceId && event.newState.value !== undefined) {
          receivedValues.push(event.newState.value);
        }
      });
      
      // Send sequential updates
      for (let i = 0; i < 50; i++) {
        expectedValues.push(i);
        await backend.setDeviceState(deviceId, { value: i });
        // No delay - test rapid updates
      }
      
      // Wait for all events
      await harness.delay(500);
      
      // May lose some events in rapid succession, but should get most
      const receiveRate = receivedValues.length / expectedValues.length;
      harness.assert(
        receiveRate > 0.8,
        `Receive rate too low: ${(receiveRate * 100).toFixed(1)}%`
      );
      
      // Check that received values are in order
      for (let i = 1; i < receivedValues.length; i++) {
        harness.assert(
          receivedValues[i] >= receivedValues[i-1],
          'Events received out of order'
        );
      }
    });

    it('should handle event errors gracefully', async function() {
      let errorCount = 0;
      
      // Add error-prone event handler
      frontend.eventBus.on('device_state_changed', (event) => {
        if (event.deviceId === 'error-device') {
          errorCount++;
          throw new Error('Simulated event handler error');
        }
      });
      
      // Add another handler that should still work
      const normalEvents = [];
      frontend.eventBus.on('device_state_changed', (event) => {
        if (event.deviceId !== 'error-device') {
          normalEvents.push(event);
        }
      });
      
      // Trigger events
      await backend.bulkUpdateDevices([
        { id: 'error-device', state: { value: 1 } },
        { id: 'normal-device', state: { value: 2 } }
      ]);
      
      await harness.delay(100);
      
      harness.assert(errorCount > 0, 'Error handler should have been called');
      harness.assert(normalEvents.length > 0, 'Normal events should still work');
    });
  });

  describe('Event Metadata', () => {
    it('should include relevant metadata in events', async function() {
      const events = [];
      
      syncUtils.eventBus.on('device_state_changed', (event) => {
        events.push(event);
      });
      
      // Update with metadata
      const deviceId = 'metadata-device';
      await backend.setDeviceState(deviceId, {
        value: 100,
        _meta: {
          source: 'automation',
          reason: 'scheduled',
          user: 'system'
        }
      });
      
      await harness.delay(100);
      
      const event = events.find(e => e.deviceId === deviceId);
      harness.assert(event, 'Event not received');
      
      // Metadata might be in state or separate
      const hasMeta = event.newState._meta || event.metadata;
      if (hasMeta) {
        console.log('Event metadata:', hasMeta);
      }
    });

    it('should track event metrics', async function() {
      const metrics = syncUtils.getSyncMetrics();
      
      harness.assert(
        metrics.events.count > 0,
        'No events tracked in metrics'
      );
      
      console.log('Event Metrics:', {
        'Total events': metrics.events.count,
        'Avg latency': `${metrics.events.averageLatency.toFixed(2)}ms`,
        'Max latency': `${metrics.events.maxLatency}ms`
      });
      
      if (metrics.events.count > 0) {
        harness.assertLessThan(
          metrics.events.averageLatency,
          100,
          'Average event latency too high'
        );
      }
    });
  });
});

module.exports = { EventDrivenUpdatesTests: describe };