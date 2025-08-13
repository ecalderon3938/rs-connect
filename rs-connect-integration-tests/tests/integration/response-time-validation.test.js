const { PerformanceTestUtilities } = require('./utils/performance-test-utilities');
const { TestHarness } = require('./utils/test-harness');
const assert = require('assert');

/**
 * Response Time Validation Tests
 * Validates that all system operations meet performance requirements
 */
describe('Response Time Validation Tests', () => {
  let harness;
  let perfUtils;
  let testResults;

  before(async function() {
    this.timeout(30000);
    
    harness = new TestHarness();
    await harness.initialize();
    
    perfUtils = new PerformanceTestUtilities();
    await perfUtils.initialize({
      deviceToggleTime: 100,
      aiInferenceTime: 500,
      automationExecutionTime: 200,
      voiceProcessingTime: 1000
    });
    
    testResults = new Map();
  });

  after(async function() {
    // Generate performance report
    console.log('\n📊 Performance Test Summary:');
    for (const [action, results] of testResults) {
      const stats = calculateStats(results);
      console.log(`\n${action}:`);
      console.log(`  Samples: ${stats.count}`);
      console.log(`  Average: ${stats.avg.toFixed(2)}ms`);
      console.log(`  Min: ${stats.min}ms`);
      console.log(`  Max: ${stats.max}ms`);
      console.log(`  P95: ${stats.p95}ms`);
      console.log(`  P99: ${stats.p99}ms`);
    }
    
    perfUtils.cleanup();
    await harness.cleanup();
  });

  // Helper to calculate statistics
  function calculateStats(times) {
    const sorted = [...times].sort((a, b) => a - b);
    return {
      count: times.length,
      avg: times.reduce((a, b) => a + b, 0) / times.length,
      min: Math.min(...times),
      max: Math.max(...times),
      p50: sorted[Math.floor(sorted.length * 0.5)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)]
    };
  }

  describe('Device Toggle Performance', () => {
    it('should meet 100ms response time requirement', async function() {
      this.timeout(60000);
      
      const testCase = { action: 'device_toggle', maxTime: 100 };
      const times = [];
      
      // Run test 100 times
      for (let i = 0; i < 100; i++) {
        const startTime = Date.now();
        const result = await perfUtils.executeAction(testCase.action);
        const endTime = Date.now();
        const executionTime = endTime - startTime;
        
        times.push(executionTime);
        
        harness.assert(result.success, `Execution ${i} failed`);
      }
      
      testResults.set(testCase.action, times);
      
      const avgTime = times.reduce((a, b) => a + b) / times.length;
      const maxTime = Math.max(...times);
      
      harness.assert(
        avgTime < testCase.maxTime,
        `${testCase.action} avg time ${avgTime.toFixed(2)}ms > ${testCase.maxTime}ms`
      );
      
      harness.assert(
        maxTime < testCase.maxTime * 2,
        `${testCase.action} max time ${maxTime}ms > ${testCase.maxTime * 2}ms`
      );
      
      console.log(`✅ Device toggle: avg=${avgTime.toFixed(2)}ms, max=${maxTime}ms`);
    });

    it('should handle rapid device toggles', async function() {
      const times = [];
      const promises = [];
      
      // Fire 20 simultaneous toggles
      for (let i = 0; i < 20; i++) {
        const promise = perfUtils.executeAction('device_toggle', {
          device: { id: `device-${i}`, state: { on: false } }
        });
        promises.push(promise);
      }
      
      const startTime = Date.now();
      const results = await Promise.all(promises);
      const totalTime = Date.now() - startTime;
      
      harness.assert(
        results.every(r => r.success),
        'Some toggles failed'
      );
      
      harness.assertLessThan(
        totalTime,
        500,
        'Parallel toggles took too long'
      );
      
      console.log(`✅ 20 parallel toggles completed in ${totalTime}ms`);
    });

    it('should maintain performance under load', async function() {
      const times = [];
      
      // Simulate load with background operations
      const backgroundOps = [];
      for (let i = 0; i < 10; i++) {
        backgroundOps.push(
          perfUtils.executeAction('device_toggle', {
            device: { id: `background-${i}`, state: { on: false } }
          })
        );
      }
      
      // Measure performance during load
      for (let i = 0; i < 20; i++) {
        const result = await perfUtils.executeAction('device_toggle');
        times.push(result.executionTime);
      }
      
      // Wait for background operations
      await Promise.all(backgroundOps);
      
      const avgTime = times.reduce((a, b) => a + b) / times.length;
      
      harness.assertLessThan(
        avgTime,
        150,
        'Performance degraded too much under load'
      );
      
      console.log(`✅ Under load avg time: ${avgTime.toFixed(2)}ms`);
    });
  });

  describe('AI Inference Performance', () => {
    it('should meet 500ms inference time requirement', async function() {
      this.timeout(60000);
      
      const testCase = { action: 'ai_inference', maxTime: 500 };
      const times = [];
      
      // Run test 100 times
      for (let i = 0; i < 100; i++) {
        const startTime = Date.now();
        const result = await perfUtils.executeAction(testCase.action, {
          input: { data: Array(10).fill(Math.random()) }
        });
        const endTime = Date.now();
        const executionTime = endTime - startTime;
        
        times.push(executionTime);
        
        harness.assert(result.success, `Inference ${i} failed`);
        harness.assert(result.prediction, 'No prediction returned');
      }
      
      testResults.set(testCase.action, times);
      
      const avgTime = times.reduce((a, b) => a + b) / times.length;
      const maxTime = Math.max(...times);
      
      harness.assert(
        avgTime < testCase.maxTime,
        `${testCase.action} avg time ${avgTime.toFixed(2)}ms > ${testCase.maxTime}ms`
      );
      
      harness.assert(
        maxTime < testCase.maxTime * 2,
        `${testCase.action} max time ${maxTime}ms > ${testCase.maxTime * 2}ms`
      );
      
      console.log(`✅ AI inference: avg=${avgTime.toFixed(2)}ms, max=${maxTime}ms`);
    });

    it('should handle batch inference efficiently', async function() {
      const batchSizes = [1, 5, 10, 20];
      const results = [];
      
      for (const batchSize of batchSizes) {
        const startTime = Date.now();
        
        const promises = [];
        for (let i = 0; i < batchSize; i++) {
          promises.push(perfUtils.executeAction('ai_inference', {
            input: { data: Array(5).fill(Math.random()) }
          }));
        }
        
        await Promise.all(promises);
        const totalTime = Date.now() - startTime;
        const avgTime = totalTime / batchSize;
        
        results.push({
          batchSize,
          totalTime,
          avgTime
        });
        
        console.log(`  Batch ${batchSize}: total=${totalTime}ms, avg=${avgTime.toFixed(2)}ms`);
      }
      
      // Verify batch processing is more efficient
      const singleAvg = results[0].avgTime;
      const batch20Avg = results[3].avgTime;
      
      harness.assert(
        batch20Avg < singleAvg * 1.5,
        'Batch processing not efficient enough'
      );
    });
  });

  describe('Automation Execution Performance', () => {
    it('should meet 200ms execution time requirement', async function() {
      this.timeout(60000);
      
      const testCase = { action: 'automation_execution', maxTime: 200 };
      const times = [];
      
      // Run test 100 times
      for (let i = 0; i < 100; i++) {
        const startTime = Date.now();
        const result = await perfUtils.executeAction(testCase.action, {
          automation: {
            trigger: 'test_trigger',
            actions: ['action1', 'action2', 'action3']
          }
        });
        const endTime = Date.now();
        const executionTime = endTime - startTime;
        
        times.push(executionTime);
        
        harness.assert(result.success, `Automation ${i} failed`);
        harness.assert(
          result.executedActions?.length > 0,
          'No actions executed'
        );
      }
      
      testResults.set(testCase.action, times);
      
      const avgTime = times.reduce((a, b) => a + b) / times.length;
      const maxTime = Math.max(...times);
      
      harness.assert(
        avgTime < testCase.maxTime,
        `${testCase.action} avg time ${avgTime.toFixed(2)}ms > ${testCase.maxTime}ms`
      );
      
      harness.assert(
        maxTime < testCase.maxTime * 2,
        `${testCase.action} max time ${maxTime}ms > ${testCase.maxTime * 2}ms`
      );
      
      console.log(`✅ Automation: avg=${avgTime.toFixed(2)}ms, max=${maxTime}ms`);
    });

    it('should handle complex automations', async function() {
      const complexAutomation = {
        trigger: 'complex_trigger',
        actions: Array(10).fill('action').map((a, i) => `${a}_${i}`)
      };
      
      const times = [];
      
      for (let i = 0; i < 20; i++) {
        const result = await perfUtils.executeAction('automation_execution', {
          automation: complexAutomation
        });
        
        times.push(result.executionTime);
        
        harness.assertEqual(
          result.executedActions?.length,
          10,
          'Not all actions executed'
        );
      }
      
      const avgTime = times.reduce((a, b) => a + b) / times.length;
      
      harness.assertLessThan(
        avgTime,
        400,
        'Complex automation too slow'
      );
      
      console.log(`✅ Complex automation (10 actions): avg=${avgTime.toFixed(2)}ms`);
    });
  });

  describe('Voice Processing Performance', () => {
    it('should meet 1000ms processing time requirement', async function() {
      this.timeout(120000);
      
      const testCase = { action: 'voice_processing', maxTime: 1000 };
      const times = [];
      
      // Run test 100 times
      for (let i = 0; i < 100; i++) {
        const startTime = Date.now();
        const result = await perfUtils.executeAction(testCase.action, {
          command: `Test command ${i}`
        });
        const endTime = Date.now();
        const executionTime = endTime - startTime;
        
        times.push(executionTime);
        
        harness.assert(result.success, `Voice processing ${i} failed`);
        harness.assert(result.intent, 'No intent extracted');
      }
      
      testResults.set(testCase.action, times);
      
      const avgTime = times.reduce((a, b) => a + b) / times.length;
      const maxTime = Math.max(...times);
      
      harness.assert(
        avgTime < testCase.maxTime,
        `${testCase.action} avg time ${avgTime.toFixed(2)}ms > ${testCase.maxTime}ms`
      );
      
      harness.assert(
        maxTime < testCase.maxTime * 2,
        `${testCase.action} max time ${maxTime}ms > ${testCase.maxTime * 2}ms`
      );
      
      console.log(`✅ Voice processing: avg=${avgTime.toFixed(2)}ms, max=${maxTime}ms`);
    });

    it('should handle various command lengths', async function() {
      const commands = [
        "Turn on",
        "Turn on the lights",
        "Turn on the living room lights and set temperature to 22",
        "Activate movie mode and dim all lights to 20 percent then lock the doors"
      ];
      
      const results = [];
      
      for (const command of commands) {
        const result = await perfUtils.executeAction('voice_processing', {
          command
        });
        
        results.push({
          command: command.substring(0, 30) + '...',
          length: command.length,
          time: result.executionTime
        });
        
        harness.assertLessThan(
          result.executionTime,
          1500,
          `Command too slow: ${command}`
        );
      }
      
      console.log('  Command processing times:');
      results.forEach(r => {
        console.log(`    ${r.length} chars: ${r.time}ms`);
      });
    });
  });

  describe('End-to-End Performance', () => {
    it('should handle mixed workload efficiently', async function() {
      this.timeout(30000);
      
      const workload = [
        { action: 'device_toggle', count: 30 },
        { action: 'ai_inference', count: 10 },
        { action: 'automation_execution', count: 20 },
        { action: 'voice_processing', count: 5 }
      ];
      
      const promises = [];
      
      for (const work of workload) {
        for (let i = 0; i < work.count; i++) {
          promises.push(perfUtils.executeAction(work.action));
        }
      }
      
      const startTime = Date.now();
      const results = await Promise.all(promises);
      const totalTime = Date.now() - startTime;
      
      const successCount = results.filter(r => r.success).length;
      const successRate = (successCount / results.length) * 100;
      
      harness.assert(
        successRate > 95,
        `Success rate too low: ${successRate.toFixed(1)}%`
      );
      
      console.log(`✅ Mixed workload (${results.length} operations):`);
      console.log(`   Total time: ${totalTime}ms`);
      console.log(`   Success rate: ${successRate.toFixed(1)}%`);
      console.log(`   Throughput: ${(results.length / (totalTime / 1000)).toFixed(1)} ops/sec`);
    });

    it('should maintain SLA under sustained load', async function() {
      this.timeout(60000);
      
      const duration = 10000; // 10 seconds
      const startTime = Date.now();
      const results = [];
      let operations = 0;
      
      // Generate sustained load
      while (Date.now() - startTime < duration) {
        const action = ['device_toggle', 'ai_inference', 'automation_execution'][
          Math.floor(Math.random() * 3)
        ];
        
        const resultPromise = perfUtils.executeAction(action);
        results.push(resultPromise);
        operations++;
        
        // Don't overwhelm the system
        if (operations % 10 === 0) {
          await harness.delay(50);
        }
      }
      
      const completedResults = await Promise.all(results);
      
      // Calculate SLA metrics
      const deviceToggles = completedResults.filter(r => r.action === 'device_toggle');
      const aiInferences = completedResults.filter(r => r.action === 'ai_inference');
      const automations = completedResults.filter(r => r.action === 'automation_execution');
      
      const deviceToggleP95 = perfUtils.percentile(
        deviceToggles.map(r => r.executionTime),
        95
      );
      const aiInferenceP95 = perfUtils.percentile(
        aiInferences.map(r => r.executionTime),
        95
      );
      const automationP95 = perfUtils.percentile(
        automations.map(r => r.executionTime),
        95
      );
      
      console.log(`✅ Sustained load test (${duration}ms):`);
      console.log(`   Total operations: ${operations}`);
      console.log(`   Device toggle P95: ${deviceToggleP95}ms (SLA: 200ms)`);
      console.log(`   AI inference P95: ${aiInferenceP95}ms (SLA: 1000ms)`);
      console.log(`   Automation P95: ${automationP95}ms (SLA: 400ms)`);
      
      harness.assertLessThan(deviceToggleP95, 200, 'Device toggle P95 exceeds SLA');
      harness.assertLessThan(aiInferenceP95, 1000, 'AI inference P95 exceeds SLA');
      harness.assertLessThan(automationP95, 400, 'Automation P95 exceeds SLA');
    });
  });

  describe('Performance Degradation Detection', () => {
    it('should detect performance degradation', async function() {
      const baseline = [];
      const degraded = [];
      
      // Establish baseline
      for (let i = 0; i < 20; i++) {
        const result = await perfUtils.executeAction('device_toggle');
        baseline.push(result.executionTime);
      }
      
      // Simulate degradation
      await perfUtils.simulateCPUSpike(1000, 0.3);
      
      // Measure during degradation
      for (let i = 0; i < 20; i++) {
        const result = await perfUtils.executeAction('device_toggle');
        degraded.push(result.executionTime);
      }
      
      const baselineAvg = baseline.reduce((a, b) => a + b) / baseline.length;
      const degradedAvg = degraded.reduce((a, b) => a + b) / degraded.length;
      const degradation = ((degradedAvg - baselineAvg) / baselineAvg) * 100;
      
      console.log(`  Baseline avg: ${baselineAvg.toFixed(2)}ms`);
      console.log(`  Degraded avg: ${degradedAvg.toFixed(2)}ms`);
      console.log(`  Degradation: ${degradation.toFixed(1)}%`);
      
      harness.assert(
        degradedAvg > baselineAvg,
        'Should detect performance degradation'
      );
    });

    it('should identify performance bottlenecks', async function() {
      const metrics = [];
      
      // Collect detailed metrics
      for (let i = 0; i < 50; i++) {
        const result = await perfUtils.executeAction('voice_processing');
        metrics.push(result);
      }
      
      // Analyze for bottlenecks
      const slowest = metrics.sort((a, b) => b.executionTime - a.executionTime).slice(0, 5);
      
      console.log('  Top 5 slowest operations:');
      slowest.forEach((op, i) => {
        console.log(`    ${i + 1}. ${op.executionTime}ms`);
      });
      
      // Check for outliers (>2 standard deviations)
      const times = metrics.map(m => m.executionTime);
      const mean = times.reduce((a, b) => a + b) / times.length;
      const variance = times.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / times.length;
      const stdDev = Math.sqrt(variance);
      
      const outliers = times.filter(t => Math.abs(t - mean) > 2 * stdDev);
      
      console.log(`  Outliers: ${outliers.length} (${(outliers.length / times.length * 100).toFixed(1)}%)`);
      
      harness.assertLessThan(
        outliers.length / times.length,
        0.1,
        'Too many performance outliers'
      );
    });
  });
});

module.exports = { ResponseTimeValidationTests: describe };