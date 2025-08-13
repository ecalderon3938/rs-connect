/**
 * State Synchronization Tests
 * Tests real-time state sync between components
 */

const { expect } = require('chai');
const { TestHarness } = require('./utils/test-harness');
const { RealtimeSyncUtilities } = require('./utils/realtime-sync-utilities');

describe('State Synchronization Tests', () => {
  let harness;
  let syncUtils;

  beforeEach(async () => {
    harness = new TestHarness();
    syncUtils = new RealtimeSyncUtilities();
    await harness.initialize();
    await syncUtils.initialize();
  });

  afterEach(async () => {
    await harness.cleanup();
    await syncUtils.cleanup();
  });

  describe('Device State Sync', () => {
    it('should sync device state changes in real-time', async () => {
      // Subscribe to state changes
      const stateChanges = [];
      syncUtils.subscribe('device.*', (event) => {
        stateChanges.push(event);
      });

      // Change device state
      await harness.controlDevice('light-1', 'toggle');
      
      // Wait for sync
      await syncUtils.waitForSync();
      
      expect(stateChanges).to.have.lengthOf(1);
      expect(stateChanges[0].deviceId).to.equal('light-1');
    });

    it('should handle rapid state changes', async () => {
      const updates = [];
      syncUtils.subscribe('device.*', (event) => {
        updates.push(event);
      });

      // Rapid state changes
      for (let i = 0; i < 10; i++) {
        await harness.controlDevice('light-1', 'toggle');
      }
      
      await syncUtils.waitForSync();
      
      expect(updates.length).to.be.at.least(10);
    });

    it('should sync across multiple devices', async () => {
      const deviceUpdates = new Map();
      
      syncUtils.subscribe('device.*', (event) => {
        if (!deviceUpdates.has(event.deviceId)) {
          deviceUpdates.set(event.deviceId, []);
        }
        deviceUpdates.get(event.deviceId).push(event);
      });

      // Update multiple devices
      await harness.controlDevice('light-1', 'toggle');
      await harness.controlDevice('thermostat-1', 'set', { temperature: 72 });
      await harness.controlDevice('lock-1', 'lock');
      
      await syncUtils.waitForSync();
      
      expect(deviceUpdates.size).to.equal(3);
    });
  });

  describe('Conflict Resolution', () => {
    it('should resolve concurrent updates', async () => {
      // Simulate concurrent updates
      const update1 = syncUtils.updateState('light-1', { on: true, brightness: 80 });
      const update2 = syncUtils.updateState('light-1', { on: false, brightness: 60 });
      
      await Promise.all([update1, update2]);
      
      const finalState = await syncUtils.getState('light-1');
      
      // Last write wins
      expect(finalState).to.exist;
      expect(finalState.version).to.be.greaterThan(0);
    });

    it('should handle offline sync conflicts', async () => {
      // Make offline change
      await harness.disconnectInternet();
      await harness.controlDevice('light-1', 'toggle');
      
      // Simulate remote change
      await syncUtils.simulateRemoteUpdate('light-1', { on: false });
      
      // Reconnect and resolve
      await harness.reconnectInternet();
      const resolved = await syncUtils.resolveConflicts('light-1');
      
      expect(resolved.success).to.be.true;
      expect(resolved.resolution).to.exist;
    });
  });

  describe('Event Bus', () => {
    it('should propagate events through event bus', async () => {
      const events = [];
      
      syncUtils.on('automation.triggered', (event) => {
        events.push(event);
      });

      // Trigger automation
      await syncUtils.emit('automation.triggered', {
        ruleId: 'rule-1',
        timestamp: Date.now()
      });
      
      await new Promise(resolve => setTimeout(resolve, 50));
      
      expect(events).to.have.lengthOf(1);
    });

    it('should support wildcard subscriptions', async () => {
      const allEvents = [];
      
      syncUtils.subscribe('*', (event) => {
        allEvents.push(event);
      });

      await syncUtils.emit('device.update', { deviceId: 'light-1' });
      await syncUtils.emit('automation.created', { ruleId: 'rule-1' });
      await syncUtils.emit('user.action', { action: 'toggle' });
      
      await new Promise(resolve => setTimeout(resolve, 50));
      
      expect(allEvents).to.have.lengthOf.at.least(3);
    });
  });

  describe('Performance', () => {
    it('should sync with minimal latency', async () => {
      const latencies = [];
      
      syncUtils.subscribe('device.*', (event) => {
        const latency = Date.now() - event.timestamp;
        latencies.push(latency);
      });

      for (let i = 0; i < 10; i++) {
        await syncUtils.emit('device.update', {
          deviceId: 'light-1',
          timestamp: Date.now()
        });
      }
      
      await syncUtils.waitForSync();
      
      const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
      expect(avgLatency).to.be.lessThan(50);
    });
  });
});