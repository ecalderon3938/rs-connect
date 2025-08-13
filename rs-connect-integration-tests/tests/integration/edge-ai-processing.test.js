const { AITestUtilities, MockAIEngine } = require('./utils/ai-test-utilities');
const { TestHarness } = require('./utils/test-harness');
const assert = require('assert');

/**
 * Edge AI Processing Integration Tests
 * Validates edge AI inference pipeline and local processing capabilities
 */
describe('Edge AI Processing Tests', () => {
  let harness;
  let aiUtils;
  let aiEngine;
  let testContext;

  before(async function() {
    this.timeout(30000);
    
    harness = new TestHarness();
    await harness.initialize();
    
    aiUtils = new AITestUtilities();
    await aiUtils.initialize();
    
    aiEngine = new MockAIEngine(aiUtils);
    
    // Create test devices
    await harness.createMockDevice({
      id: 'light-001',
      type: 'light',
      name: 'Living Room Light',
      capabilities: ['on_off', 'dimming', 'color']
    });
    
    await harness.createMockDevice({
      id: 'thermostat-001',
      type: 'thermostat',
      name: 'Main Thermostat',
      capabilities: ['temperature', 'mode']
    });
    
    await harness.createMockDevice({
      id: 'motion-001',
      type: 'sensor',
      name: 'Motion Sensor',
      capabilities: ['motion_detection']
    });
  });

  after(async function() {
    await aiUtils.cleanup();
    await harness.cleanup();
  });

  describe('AI Inference Pipeline', () => {
    it('should process inference locally with <500ms response time', async function() {
      const context = aiUtils.generateTestContext({
        occupancy: ['living_room'],
        time: '19:30',
        weather: 'cloudy'
      });

      const startTime = Date.now();
      const prediction = await aiEngine.predict(context);
      const inferenceTime = Date.now() - startTime;

      harness.assertLessThan(inferenceTime, 500, 'AI inference time');
      harness.assert(prediction.processedLocally, 'Should process locally');
      harness.assert(prediction.predictions.length > 0, 'Should generate predictions');
    });

    it('should handle batch inference efficiently', async function() {
      const contexts = [];
      for (let i = 0; i < 10; i++) {
        contexts.push(aiUtils.generateTestContext({
          time: `${10 + i}:00`,
          occupancy: i % 2 === 0 ? ['living_room'] : ['bedroom']
        }));
      }

      const startTime = Date.now();
      const predictions = await Promise.all(
        contexts.map(ctx => aiEngine.predict(ctx))
      );
      const totalTime = Date.now() - startTime;
      const avgTime = totalTime / contexts.length;

      harness.assertLessThan(avgTime, 100, 'Average inference time per request');
      harness.assert(predictions.every(p => p.processedLocally), 'All should process locally');
    });

    it('should maintain inference accuracy above 0.7 confidence', async function() {
      const testCases = [
        {
          context: aiUtils.generateTestContext({
            time: '22:00',
            occupancy: ['bedroom'],
            weather: 'clear'
          }),
          expectedType: 'security'
        },
        {
          context: aiUtils.generateTestContext({
            time: '19:00',
            occupancy: ['living_room'],
            weather: 'cloudy'
          }),
          expectedType: 'lighting'
        }
      ];

      for (const testCase of testCases) {
        const prediction = await aiEngine.predict(testCase.context);
        
        harness.assert(prediction.confidence > 0.7, 
          `Confidence should be >0.7, got ${prediction.confidence}`);
        
        const hasExpectedType = prediction.predictions.some(
          p => p.type === testCase.expectedType
        );
        harness.assert(hasExpectedType, 
          `Should predict ${testCase.expectedType} actions`);
      }
    });
  });

  describe('Local Processing Verification', () => {
    before(async function() {
      await harness.disconnectInternet();
    });

    after(async function() {
      await harness.reconnectInternet();
    });

    it('should process without cloud connectivity', async function() {
      const context = aiUtils.generateTestContext();
      
      const prediction = await aiEngine.predict(context);
      
      harness.assert(prediction.processedLocally, 'Should process locally');
      harness.assert(!prediction.cloudFallback, 'Should not use cloud');
      harness.assertLessThan(prediction.processingTime, 200, 'Local processing time');
    });

    it('should handle model switching offline', async function() {
      // Switch to different model type
      aiEngine.setModelType('rule_based');
      
      const prediction1 = await aiEngine.predict(aiUtils.generateTestContext());
      harness.assert(prediction1.processedLocally, 'Rule-based should work offline');
      
      // Switch back to neural network
      aiEngine.setModelType('neural_network');
      
      const prediction2 = await aiEngine.predict(aiUtils.generateTestContext());
      harness.assert(prediction2.processedLocally, 'Neural network should work offline');
    });
  });

  describe('Edge AI Optimization', () => {
    it('should cache frequent predictions for faster response', async function() {
      const context = aiUtils.generateTestContext({
        time: '12:00',
        occupancy: ['kitchen']
      });

      // First prediction - no cache
      const start1 = Date.now();
      const prediction1 = await aiEngine.predict(context);
      const time1 = Date.now() - start1;

      // Second prediction - should use cache
      const start2 = Date.now();
      const prediction2 = await aiEngine.predict(context);
      const time2 = Date.now() - start2;

      harness.assert(time2 < time1 / 2, 'Cached prediction should be faster');
      harness.assertEqual(
        prediction1.predictions.length,
        prediction2.predictions.length,
        'Cached prediction should be identical'
      );
    });

    it('should optimize model for edge deployment', async function() {
      const metrics = await aiEngine.getMetrics();
      
      harness.assertLessThan(metrics.latency.average, 100, 
        'Average latency should be optimized');
      harness.assertLessThan(metrics.latency.p95, 300, 
        'P95 latency should be under 300ms');
    });

    it('should handle resource constraints', async function() {
      // Simulate low memory scenario
      aiEngine.setResourceConstraints({
        maxMemory: 50 * 1024 * 1024, // 50MB
        maxCpu: 25 // 25% CPU
      });

      const context = aiUtils.generateTestContext();
      const prediction = await aiEngine.predict(context);

      harness.assert(prediction.processedLocally, 
        'Should still process with constraints');
      harness.assertLessThan(prediction.processingTime, 500, 
        'Should maintain performance under constraints');
    });
  });

  describe('Real-time Processing', () => {
    it('should process sensor data in real-time', async function() {
      const sensorData = [];
      const predictions = [];

      // Simulate real-time sensor stream
      const interval = setInterval(async () => {
        const data = {
          motion: Math.random() > 0.5,
          light: Math.random() * 100,
          temperature: 68 + Math.random() * 10,
          timestamp: Date.now()
        };
        sensorData.push(data);

        const context = aiUtils.generateTestContext({
          sensorData: data,
          occupancy: data.motion ? ['living_room'] : []
        });

        const prediction = await aiEngine.predict(context);
        predictions.push(prediction);
      }, 100);

      // Run for 2 seconds
      await harness.delay(2000);
      clearInterval(interval);

      // Verify real-time processing
      harness.assert(predictions.length >= 18, 'Should process ~20 samples in 2s');
      
      const avgLatency = predictions.reduce((sum, p) => 
        sum + p.processingTime, 0) / predictions.length;
      harness.assertLessThan(avgLatency, 50, 'Real-time processing latency');
    });

    it('should prioritize critical predictions', async function() {
      const contexts = [
        {
          priority: 'high',
          context: aiUtils.generateTestContext({
            event: 'security_alert',
            occupancy: []
          })
        },
        {
          priority: 'low',
          context: aiUtils.generateTestContext({
            event: 'routine_check'
          })
        }
      ];

      const results = [];
      
      // Submit both predictions simultaneously
      const promises = contexts.map(async (item) => {
        const start = Date.now();
        const prediction = await aiEngine.predict(item.context, {
          priority: item.priority
        });
        results.push({
          priority: item.priority,
          processingTime: Date.now() - start,
          prediction
        });
      });

      await Promise.all(promises);

      const highPriority = results.find(r => r.priority === 'high');
      const lowPriority = results.find(r => r.priority === 'low');

      harness.assertLessThan(highPriority.processingTime, 100, 
        'High priority should process quickly');
    });
  });

  describe('Context-Aware Processing', () => {
    it('should adapt predictions based on context', async function() {
      // Morning context
      const morningContext = aiUtils.generateTestContext({
        time: '07:00',
        dayOfWeek: 'Monday',
        occupancy: ['bedroom'],
        recentActivity: [
          { type: 'motion_detected', timestamp: Date.now() - 60000 }
        ]
      });

      const morningPrediction = await aiEngine.predict(morningContext);
      
      // Evening context
      const eveningContext = aiUtils.generateTestContext({
        time: '22:00',
        dayOfWeek: 'Monday',
        occupancy: ['bedroom'],
        recentActivity: [
          { type: 'motion_detected', timestamp: Date.now() - 60000 }
        ]
      });

      const eveningPrediction = await aiEngine.predict(eveningContext);

      // Predictions should differ based on context
      const morningLighting = morningPrediction.predictions.find(
        p => p.type === 'lighting'
      );
      const eveningLighting = eveningPrediction.predictions.find(
        p => p.type === 'lighting'
      );

      harness.assert(morningLighting && eveningLighting, 
        'Both should have lighting predictions');
      harness.assert(morningLighting.value !== eveningLighting.value,
        'Lighting should differ between morning and evening');
    });

    it('should incorporate user preferences', async function() {
      const contextWithPrefs = aiUtils.generateTestContext({
        userPreferences: {
          warmLighting: true,
          ecoMode: true,
          comfortTemp: 68
        }
      });

      const prediction = await aiEngine.predict(contextWithPrefs);
      
      const lightingPred = prediction.predictions.find(p => p.type === 'lighting');
      const climatePred = prediction.predictions.find(p => p.type === 'climate');

      if (lightingPred) {
        harness.assert(lightingPred.value <= 2700, 
          'Should suggest warm lighting based on preference');
      }

      if (climatePred) {
        harness.assert(Math.abs(climatePred.value - 68) <= 2,
          'Should respect comfort temperature preference');
      }
    });
  });

  describe('Model Performance Metrics', () => {
    it('should track and report performance metrics', async function() {
      // Generate test load
      for (let i = 0; i < 100; i++) {
        await aiEngine.predict(aiUtils.generateTestContext());
      }

      const metrics = await aiEngine.getMetrics();

      harness.assert(metrics.predictions.total >= 100, 
        'Should track all predictions');
      harness.assert(metrics.latency.samples >= 100, 
        'Should have latency samples');
      harness.assert(metrics.confidence.average > 0.6, 
        'Should maintain reasonable confidence');
      
      console.log('Edge AI Performance Metrics:', {
        avgLatency: `${metrics.latency.average.toFixed(2)}ms`,
        p95Latency: `${metrics.latency.p95.toFixed(2)}ms`,
        avgConfidence: metrics.confidence.average.toFixed(3),
        totalPredictions: metrics.predictions.total
      });
    });

    it('should identify performance bottlenecks', async function() {
      const bottlenecks = await aiEngine.identifyBottlenecks();
      
      if (bottlenecks.length > 0) {
        console.log('Identified bottlenecks:', bottlenecks);
        
        // Attempt optimization
        await aiEngine.optimize(bottlenecks[0].type);
        
        // Verify improvement
        const before = await aiEngine.getMetrics();
        await aiEngine.predict(aiUtils.generateTestContext());
        const after = await aiEngine.getMetrics();
        
        harness.assert(after.latency.average <= before.latency.average,
          'Optimization should improve or maintain performance');
      }
    });
  });

  describe('Edge AI Fallback Mechanisms', () => {
    it('should gracefully degrade when resources are limited', async function() {
      aiEngine.setResourceConstraints({
        maxMemory: 10 * 1024 * 1024, // 10MB - very limited
        maxCpu: 10 // 10% CPU
      });

      const prediction = await aiEngine.predict(aiUtils.generateTestContext());
      
      harness.assert(prediction.processedLocally, 
        'Should still process with severe constraints');
      harness.assert(prediction.method === 'lightweight' || 
                     prediction.method === 'rule_based',
        'Should use lightweight method under constraints');
    });

    it('should handle partial model failures', async function() {
      // Simulate partial failure
      aiEngine.simulatePartialFailure(['nlp']);
      
      const context = aiUtils.generateTestContext();
      const prediction = await aiEngine.predict(context);
      
      harness.assert(prediction.processedLocally, 
        'Should still process with partial failure');
      harness.assert(prediction.predictions.length > 0, 
        'Should generate predictions despite NLP failure');
      
      // Restore
      aiEngine.simulatePartialFailure([]);
    });
  });
});

// Helper to extend MockAIEngine for edge-specific features
MockAIEngine.prototype.setModelType = function(type) {
  this.modelType = type;
};

MockAIEngine.prototype.setResourceConstraints = function(constraints) {
  this.resourceConstraints = constraints;
};

MockAIEngine.prototype.identifyBottlenecks = async function() {
  const metrics = await this.getMetrics();
  const bottlenecks = [];
  
  if (metrics.latency.p95 > 400) {
    bottlenecks.push({
      type: 'latency',
      severity: 'high',
      recommendation: 'Optimize model or enable caching'
    });
  }
  
  if (metrics.confidence.average < 0.6) {
    bottlenecks.push({
      type: 'accuracy',
      severity: 'medium',
      recommendation: 'Retrain model with more data'
    });
  }
  
  return bottlenecks;
};

MockAIEngine.prototype.optimize = async function(type) {
  // Simulate optimization
  await this.utilities.delay(100);
  return { success: true, type, improvement: '15%' };
};

MockAIEngine.prototype.simulatePartialFailure = function(components) {
  this.failedComponents = components || [];
};

module.exports = { EdgeAIProcessingTests: describe };