/**
 * Offline Operation Tests
 * Validates local-first functionality without internet connectivity
 */

const { expect } = require('chai');
const { TestHarness } = require('./utils/test-harness');

describe('Offline Operation Tests', () => {
  let harness;

  beforeEach(async () => {
    harness = new TestHarness();
    await harness.initialize();
  });

  afterEach(async () => {
    await harness.cleanup();
  });

  describe('Device Control Offline', () => {
    it('should control devices without internet connectivity', async () => {
      // Disconnect from internet
      await harness.disconnectInternet();
      
      // Control device
      const result = await harness.controlDevice('light-1', 'toggle');
      
      expect(result.success).to.be.true;
      expect(result.responseTime).to.be.lessThan(100);
      expect(result.state.on).to.be.true;
    });

    it('should maintain <100ms response time offline', async () => {
      await harness.disconnectInternet();
      
      const operations = [];
      for (let i = 0; i < 10; i++) {
        const result = await harness.controlDevice('light-1', 'toggle');
        operations.push(result.responseTime);
      }
      
      const avgTime = operations.reduce((a, b) => a + b, 0) / operations.length;
      expect(avgTime).to.be.lessThan(100);
    });

    it('should handle multiple device types offline', async () => {
      await harness.disconnectInternet();
      
      // Test different device types
      const devices = [
        { id: 'light-1', action: 'toggle' },
        { id: 'thermostat-1', action: 'set', value: { temperature: 75 } },
        { id: 'lock-1', action: 'lock' }
      ];
      
      for (const device of devices) {
        const result = await harness.controlDevice(device.id, device.action, device.value);
        expect(result.success).to.be.true;
        expect(result.responseTime).to.be.lessThan(100);
      }
    });
  });

  describe('Local Data Persistence', () => {
    it('should persist device states offline', async () => {
      await harness.disconnectInternet();
      
      // Change device states
      await harness.controlDevice('light-1', 'toggle');
      await harness.controlDevice('thermostat-1', 'set', { temperature: 68 });
      
      // Verify states are persisted
      const lightState = harness.getDeviceState('light-1');
      const thermostatState = harness.getDeviceState('thermostat-1');
      
      expect(lightState.on).to.be.true;
      expect(thermostatState.temperature).to.equal(68);
    });

    it('should maintain automation rules offline', async () => {
      // Create automation rule
      const rule = harness.createAutomation({
        trigger: {
          device: 'sensor-1',
          property: 'temperature',
          condition: 'greater',
          value: 75
        },
        action: {
          type: 'device',
          device: 'thermostat-1',
          command: 'set',
          value: { temperature: 70 }
        }
      });
      
      await harness.disconnectInternet();
      
      // Trigger automation
      await harness.controlDevice('sensor-1', 'set', { temperature: 80 });
      
      // Verify automation executed
      const thermostatState = harness.getDeviceState('thermostat-1');
      expect(thermostatState.temperature).to.equal(70);
    });
  });

  describe('Offline to Online Transition', () => {
    it('should resume normal operation when reconnected', async () => {
      await harness.disconnectInternet();
      await harness.controlDevice('light-1', 'toggle');
      
      await harness.reconnectInternet();
      
      // Verify device still responds
      const result = await harness.controlDevice('light-1', 'toggle');
      expect(result.success).to.be.true;
    });

    it('should sync offline changes when reconnected', async () => {
      const offlineChanges = [];
      
      await harness.disconnectInternet();
      
      // Make changes offline
      offlineChanges.push(await harness.controlDevice('light-1', 'toggle'));
      offlineChanges.push(await harness.controlDevice('lock-1', 'unlock'));
      
      await harness.reconnectInternet();
      
      // Verify changes are preserved
      const lightState = harness.getDeviceState('light-1');
      const lockState = harness.getDeviceState('lock-1');
      
      expect(lightState.on).to.be.true;
      expect(lockState.locked).to.be.false;
    });
  });

  describe('Performance Metrics', () => {
    it('should track performance metrics offline', async () => {
      await harness.disconnectInternet();
      
      // Perform operations
      for (let i = 0; i < 5; i++) {
        await harness.controlDevice('light-1', 'toggle');
      }
      
      const metrics = harness.getPerformanceMetrics();
      
      expect(metrics.count).to.equal(5);
      expect(metrics.average).to.be.lessThan(100);
      expect(metrics.p95).to.be.lessThan(100);
    });
  });
});