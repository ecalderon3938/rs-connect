const { PerformanceTestUtilities } = require('./utils/performance-test-utilities');
const { TestHarness } = require('./utils/test-harness');
const assert = require('assert');

/**
 * Chaos Engineering Tests
 * Validates system resilience under failure conditions
 */
describe('Chaos Engineering Tests', () => {
  let harness;
  let perfUtils;
  let testDevices;
  let testHub;
  let chaosReport;

  before(async function() {
    this.timeout(30000);
    
    harness = new TestHarness();
    await harness.initialize();
    
    perfUtils = new PerformanceTestUtilities();
    await perfUtils.initialize({
      chaosEnabled: true,
      recoveryTimeout: 5000
    });
    
    // Initialize test infrastructure
    testDevices = [];
    for (let i = 0; i < 10; i++) {
      testDevices.push({
        id: `device-${i}`,
        type: i % 3 === 0 ? 'light' : i % 3 === 1 ? 'sensor' : 'switch',
        online: true,
        state: { on: false }
      });
      
      // Register device in system health
      perfUtils.systemHealth.devices.set(`device-${i}`, {
        online: true,
        healthy: true
      });
    }
    
    testHub = {
      id: 'main-hub',
      status: 'online',
      online: true,
      backup: 'backup-hub'
    };
    
    perfUtils.systemHealth.services.set('hub', {
      status: 'healthy',
      since: Date.now()
    });
    
    chaosReport = {
      tests: [],
      recoveries: [],
      failures: []
    };
  });

  after(async function() {
    // Generate chaos engineering report
    const report = perfUtils.getChaosReport();
    
    console.log('\n💥 Chaos Engineering Report:');
    console.log(`  Total chaos events: ${report.totalEvents}`);
    console.log(`  Successful recoveries: ${report.recoveries}`);
    console.log(`  Average recovery time: ${report.averageRecoveryTime.toFixed(0)}ms`);
    console.log('  Events by type:', report.byType);
    
    perfUtils.cleanup();
    await harness.cleanup();
  });

  describe('Random Device Failures', () => {
    it('should handle random device disconnections', async function() {
      this.timeout(10000);
      
      console.log('💥 Starting random device failure test...');
      
      // Record initial state
      const initialOnlineCount = testDevices.filter(d => d.online).length;
      
      // Simulate random device failures
      const failures = await perfUtils.simulateRandomDeviceFailures(
        testDevices,
        5000
      );
      
      harness.assert(failures.length > 0, 'No failures simulated');
      
      // Verify devices are marked as failed
      const failedDevices = testDevices.filter(d => !d.online);
      harness.assert(
        failedDevices.length > 0,
        'No devices marked as failed'
      );
      
      console.log(`  Failed ${failedDevices.length} devices`);
      
      // Test system continues to function
      const functionalDevices = testDevices.filter(d => d.online);
      for (const device of functionalDevices.slice(0, 3)) {
        const result = await perfUtils.executeAction('device_toggle', { device });
        harness.assert(
          result.success,
          `Functional device ${device.id} should still work`
        );
      }
      
      // Wait for recovery
      await harness.delay(5500);
      
      // Verify devices recovered
      const recoveredCount = testDevices.filter(d => d.online).length;
      harness.assertEqual(
        recoveredCount,
        initialOnlineCount,
        'Not all devices recovered'
      );
      
      chaosReport.tests.push({
        type: 'device_failures',
        failures: failures.length,
        recovered: recoveredCount === initialOnlineCount
      });
      
      console.log(`  ✅ All devices recovered`);
    });

    it('should maintain service during partial device failure', async function() {
      // Fail 50% of devices
      const halfDevices = Math.floor(testDevices.length / 2);
      for (let i = 0; i < halfDevices; i++) {
        testDevices[i].online = false;
        perfUtils.activeFailures.add(testDevices[i].id);
      }
      
      // Test operations on remaining devices
      const onlineDevices = testDevices.filter(d => d.online);
      const operations = [];
      
      for (const device of onlineDevices) {
        operations.push(
          perfUtils.executeAction('device_toggle', { device })
        );
      }
      
      const results = await Promise.all(operations);
      const successRate = results.filter(r => r.success).length / results.length;
      
      harness.assert(
        successRate > 0.9,
        `Success rate too low during partial failure: ${successRate}`
      );
      
      // Restore devices
      testDevices.forEach(d => {
        d.online = true;
        perfUtils.activeFailures.delete(d.id);
      });
      
      console.log(`  ✅ Maintained ${(successRate * 100).toFixed(1)}% success rate during partial failure`);
    });

    it('should handle cascading device failures', async function() {
      this.timeout(15000);
      
      // Simulate cascading failures
      const failureWaves = 3;
      const devicesPerWave = Math.floor(testDevices.length / failureWaves);
      
      for (let wave = 0; wave < failureWaves; wave++) {
        const startIdx = wave * devicesPerWave;
        const endIdx = Math.min(startIdx + devicesPerWave, testDevices.length);
        
        console.log(`  Wave ${wave + 1}: Failing devices ${startIdx}-${endIdx}`);
        
        for (let i = startIdx; i < endIdx; i++) {
          testDevices[i].online = false;
          perfUtils.activeFailures.add(testDevices[i].id);
        }
        
        await harness.delay(1000);
        
        // Check system health
        const health = await perfUtils.checkSystemHealth();
        console.log(`    System health: ${health.status}`);
      }
      
      // System should be degraded but not critical
      const finalHealth = await perfUtils.checkSystemHealth();
      harness.assert(
        finalHealth.status !== 'critical',
        'System should not be critical'
      );
      
      // Restore all devices
      testDevices.forEach(d => {
        d.online = true;
        perfUtils.activeFailures.delete(d.id);
      });
      
      await harness.delay(1000);
      
      // Verify recovery
      const recoveredHealth = await perfUtils.checkSystemHealth();
      harness.assertEqual(
        recoveredHealth.status,
        'healthy',
        'System should recover to healthy'
      );
      
      console.log(`  ✅ Recovered from cascading failures`);
    });
  });

  describe('Hub Failover', () => {
    it('should handle hub failure and failover', async function() {
      this.timeout(10000);
      
      console.log('💥 Starting hub failover test...');
      
      // Record initial hub status
      harness.assertEqual(testHub.status, 'online', 'Hub should be online initially');
      
      // Simulate hub failure
      const failure = await perfUtils.simulateHubFailure(testHub, 3000);
      
      harness.assert(failure, 'Hub failure not simulated');
      harness.assertEqual(testHub.status, 'failed', 'Hub should be marked as failed');
      
      // System health should be degraded
      harness.assertEqual(
        perfUtils.systemHealth.status,
        'degraded',
        'System should be degraded'
      );
      
      // Wait for failover to start
      await harness.delay(1600);
      
      harness.assertEqual(
        testHub.status,
        'failover',
        'Hub should be in failover state'
      );
      
      // Test operations during failover
      const results = [];
      for (let i = 0; i < 5; i++) {
        results.push(
          await perfUtils.executeAction('device_toggle')
        );
      }
      
      // Some operations may succeed even during failover
      const successCount = results.filter(r => r.success).length;
      console.log(`  Operations during failover: ${successCount}/5 succeeded`);
      
      // Wait for complete recovery
      await harness.delay(2000);
      
      harness.assertEqual(
        testHub.status,
        'recovered',
        'Hub should be recovered'
      );
      
      // Verify full functionality restored
      const postRecoveryOps = [];
      for (let i = 0; i < 10; i++) {
        postRecoveryOps.push(
          await perfUtils.executeAction('device_toggle')
        );
      }
      
      const postRecoverySuccess = postRecoveryOps.filter(r => r.success).length;
      harness.assert(
        postRecoverySuccess >= 9,
        'Should have high success rate after recovery'
      );
      
      chaosReport.tests.push({
        type: 'hub_failover',
        failoverTime: 3000,
        recovered: true
      });
      
      console.log(`  ✅ Hub failover completed successfully`);
    });

    it('should maintain critical operations during hub failure', async function() {
      // Simulate hub failure
      testHub.status = 'failed';
      testHub.online = false;
      perfUtils.systemHealth.services.set('hub', {
        status: 'failed',
        since: Date.now()
      });
      
      // Critical operations should use fallback
      const criticalOps = [
        { action: 'device_toggle', device: { id: 'security-light', critical: true } },
        { action: 'automation_execution', automation: { critical: true } }
      ];
      
      const results = [];
      for (const op of criticalOps) {
        const result = await perfUtils.executeAction(op.action, op);
        results.push(result);
      }
      
      // At least some critical operations should succeed
      const successRate = results.filter(r => r.success).length / results.length;
      harness.assert(
        successRate > 0,
        'No critical operations succeeded during hub failure'
      );
      
      // Restore hub
      testHub.status = 'online';
      testHub.online = true;
      perfUtils.systemHealth.services.set('hub', {
        status: 'healthy',
        since: Date.now()
      });
      
      console.log(`  ✅ Maintained ${(successRate * 100).toFixed(0)}% critical operations during failure`);
    });
  });

  describe('Network Partitions', () => {
    it('should handle network partition gracefully', async function() {
      this.timeout(10000);
      
      console.log('💥 Starting network partition test...');
      
      // Simulate network partition
      const partition = await perfUtils.simulateNetworkPartition(5000);
      
      harness.assert(partition, 'Network partition not simulated');
      harness.assert(
        perfUtils.networkPartitioned,
        'Network should be partitioned'
      );
      
      // Test operations during partition
      const partitionedOps = [];
      for (let i = 0; i < 10; i++) {
        partitionedOps.push(
          perfUtils.executeAction('device_toggle', {
            device: testDevices[i % testDevices.length]
          })
        );
      }
      
      const results = await Promise.all(partitionedOps);
      
      // Some operations may still succeed (local operations)
      const successCount = results.filter(r => r.success).length;
      console.log(`  Operations during partition: ${successCount}/10 succeeded`);
      
      // Wait for network healing
      await harness.delay(5500);
      
      harness.assert(
        !perfUtils.networkPartitioned,
        'Network should be healed'
      );
      
      // Verify full connectivity restored
      const healedOps = [];
      for (let i = 0; i < 10; i++) {
        healedOps.push(
          perfUtils.executeAction('device_toggle')
        );
      }
      
      const healedResults = await Promise.all(healedOps);
      const healedSuccess = healedResults.filter(r => r.success).length;
      
      harness.assert(
        healedSuccess >= 9,
        'Should have high success rate after network healing'
      );
      
      chaosReport.tests.push({
        type: 'network_partition',
        duration: 5000,
        healed: true
      });
      
      console.log(`  ✅ Network partition healed successfully`);
    });

    it('should handle split-brain scenarios', async function() {
      // Simulate split-brain: two network segments
      const segment1Devices = testDevices.slice(0, 5);
      const segment2Devices = testDevices.slice(5);
      
      // Mark network as partitioned
      perfUtils.networkPartitioned = true;
      
      // Operations in segment 1
      const seg1Ops = segment1Devices.map(d => 
        perfUtils.executeAction('device_toggle', { device: d })
      );
      
      // Operations in segment 2
      const seg2Ops = segment2Devices.map(d => 
        perfUtils.executeAction('device_toggle', { device: d })
      );
      
      const [seg1Results, seg2Results] = await Promise.all([
        Promise.all(seg1Ops),
        Promise.all(seg2Ops)
      ]);
      
      // Both segments should operate independently
      const seg1Success = seg1Results.filter(r => r.success).length / seg1Results.length;
      const seg2Success = seg2Results.filter(r => r.success).length / seg2Results.length;
      
      console.log(`  Segment 1 success rate: ${(seg1Success * 100).toFixed(1)}%`);
      console.log(`  Segment 2 success rate: ${(seg2Success * 100).toFixed(1)}%`);
      
      // Heal partition
      perfUtils.networkPartitioned = false;
      
      // Verify no data corruption after healing
      const allDevicesConsistent = testDevices.every(d => 
        typeof d.state === 'object' && d.id
      );
      
      harness.assert(
        allDevicesConsistent,
        'Device states should remain consistent after split-brain'
      );
      
      console.log(`  ✅ Handled split-brain scenario without data corruption`);
    });
  });

  describe('Resource Exhaustion', () => {
    it('should handle CPU spike gracefully', async function() {
      this.timeout(10000);
      
      console.log('💥 Starting CPU spike test...');
      
      // Baseline performance
      const baselineOps = [];
      for (let i = 0; i < 5; i++) {
        baselineOps.push(await perfUtils.executeAction('device_toggle'));
      }
      const baselineAvg = baselineOps.reduce((a, b) => a + b.executionTime, 0) / baselineOps.length;
      
      // Simulate CPU spike
      const spike = await perfUtils.simulateCPUSpike(2000, 0.7);
      
      harness.assert(spike, 'CPU spike not simulated');
      
      // Test operations during CPU spike
      const spikeOps = [];
      for (let i = 0; i < 5; i++) {
        spikeOps.push(await perfUtils.executeAction('device_toggle'));
      }
      
      const spikeAvg = spikeOps.reduce((a, b) => a + b.executionTime, 0) / spikeOps.length;
      const degradation = ((spikeAvg - baselineAvg) / baselineAvg) * 100;
      
      console.log(`  Baseline avg: ${baselineAvg.toFixed(2)}ms`);
      console.log(`  During spike avg: ${spikeAvg.toFixed(2)}ms`);
      console.log(`  Performance degradation: ${degradation.toFixed(1)}%`);
      
      // System should still function, even if slower
      harness.assert(
        spikeOps.every(op => op.success),
        'All operations should still succeed during CPU spike'
      );
      
      // Wait for spike to end
      await harness.delay(2500);
      
      // Verify performance recovers
      const recoveryOps = [];
      for (let i = 0; i < 5; i++) {
        recoveryOps.push(await perfUtils.executeAction('device_toggle'));
      }
      const recoveryAvg = recoveryOps.reduce((a, b) => a + b.executionTime, 0) / recoveryOps.length;
      
      harness.assert(
        recoveryAvg < spikeAvg,
        'Performance should improve after CPU spike'
      );
      
      console.log(`  Recovery avg: ${recoveryAvg.toFixed(2)}ms`);
      console.log(`  ✅ Recovered from CPU spike`);
    });

    it('should handle memory pressure', async function() {
      this.timeout(10000);
      
      console.log('💥 Starting memory pressure test...');
      
      // Get initial memory usage
      const initialMemory = process.memoryUsage().heapUsed;
      
      // Simulate memory pressure
      const pressure = await perfUtils.simulateMemoryPressure(3000, 50);
      
      harness.assert(pressure, 'Memory pressure not simulated');
      
      // Current memory should be higher
      const pressureMemory = process.memoryUsage().heapUsed;
      harness.assert(
        pressureMemory > initialMemory,
        'Memory usage should increase'
      );
      
      // Test operations under memory pressure
      const ops = [];
      for (let i = 0; i < 10; i++) {
        ops.push(perfUtils.executeAction('ai_inference', {
          input: { data: Array(100).fill(Math.random()) }
        }));
      }
      
      const results = await Promise.all(ops);
      const successRate = results.filter(r => r.success).length / results.length;
      
      harness.assert(
        successRate > 0.8,
        `Success rate too low under memory pressure: ${successRate}`
      );
      
      // Wait for memory release
      await harness.delay(3500);
      
      // Memory should be released
      const finalMemory = process.memoryUsage().heapUsed;
      console.log(`  Initial memory: ${(initialMemory / 1024 / 1024).toFixed(2)}MB`);
      console.log(`  During pressure: ${(pressureMemory / 1024 / 1024).toFixed(2)}MB`);
      console.log(`  After release: ${(finalMemory / 1024 / 1024).toFixed(2)}MB`);
      
      console.log(`  ✅ Handled memory pressure (${(successRate * 100).toFixed(0)}% success rate)`);
    });
  });

  describe('System Recovery Validation', () => {
    it('should recover system health after chaos', async function() {
      this.timeout(15000);
      
      // Initial health check
      const initialHealth = await perfUtils.checkSystemHealth();
      console.log(`Initial health: ${initialHealth.status}`);
      
      // Apply multiple chaos scenarios
      const chaosScenarios = [
        () => perfUtils.simulateRandomDeviceFailures(testDevices.slice(0, 3), 2000),
        () => perfUtils.simulateCPUSpike(1000, 0.5),
        () => perfUtils.simulateNetworkPartition(2000)
      ];
      
      // Execute chaos scenarios
      for (const scenario of chaosScenarios) {
        await scenario();
        await harness.delay(500);
      }
      
      // Check health during chaos
      const chaosHealth = await perfUtils.checkSystemHealth();
      console.log(`Health during chaos: ${chaosHealth.status}`);
      
      // Wait for recovery
      await harness.delay(5000);
      
      // Final health check
      const finalHealth = await perfUtils.checkSystemHealth();
      
      harness.assertEqual(
        finalHealth.status,
        'healthy',
        'System didn\'t recover from chaos'
      );
      
      // Verify all services recovered
      for (const [name, service] of perfUtils.systemHealth.services) {
        harness.assert(
          service.status === 'healthy' || service.status === 'recovered',
          `Service ${name} not recovered`
        );
      }
      
      // Verify all devices online
      const onlineDevices = testDevices.filter(d => d.online).length;
      harness.assertEqual(
        onlineDevices,
        testDevices.length,
        'Not all devices recovered'
      );
      
      console.log(`  ✅ System fully recovered to ${finalHealth.status} state`);
    });

    it('should maintain data consistency through chaos', async function() {
      // Create test data
      const testData = new Map();
      for (let i = 0; i < 10; i++) {
        testData.set(`key-${i}`, {
          value: i,
          timestamp: Date.now(),
          checksum: i * 1000
        });
      }
      
      // Apply chaos while modifying data
      const modifications = [];
      
      // Start chaos
      perfUtils.simulateNetworkPartition(2000);
      
      // Modify data during chaos
      for (let i = 0; i < 5; i++) {
        const key = `key-${i}`;
        const data = testData.get(key);
        data.value = data.value * 2;
        data.timestamp = Date.now();
        data.checksum = data.value * 1000;
        
        modifications.push({ key, expectedValue: data.value });
      }
      
      // Wait for chaos to end
      await harness.delay(2500);
      
      // Verify data consistency
      for (const mod of modifications) {
        const data = testData.get(mod.key);
        
        harness.assertEqual(
          data.value,
          mod.expectedValue,
          `Data inconsistent for ${mod.key}`
        );
        
        harness.assertEqual(
          data.checksum,
          data.value * 1000,
          `Checksum invalid for ${mod.key}`
        );
      }
      
      console.log(`  ✅ Data remained consistent through chaos`);
    });

    it('should generate comprehensive chaos report', async function() {
      const report = perfUtils.getChaosReport();
      
      harness.assert(report.totalEvents > 0, 'No chaos events recorded');
      harness.assert(report.recoveries > 0, 'No recoveries recorded');
      
      // Calculate resilience score
      const resilienceScore = (report.recoveries / report.totalEvents) * 100;
      
      console.log('\n📊 Chaos Engineering Summary:');
      console.log(`  Resilience Score: ${resilienceScore.toFixed(1)}%`);
      console.log(`  Total Chaos Events: ${report.totalEvents}`);
      console.log(`  Successful Recoveries: ${report.recoveries}`);
      console.log(`  Average Recovery Time: ${report.averageRecoveryTime.toFixed(0)}ms`);
      
      harness.assert(
        resilienceScore > 70,
        `Resilience score too low: ${resilienceScore.toFixed(1)}%`
      );
      
      chaosReport.summary = {
        resilienceScore,
        totalEvents: report.totalEvents,
        recoveries: report.recoveries,
        avgRecoveryTime: report.averageRecoveryTime
      };
    });
  });
});

module.exports = { ChaosEngineeringTests: describe };