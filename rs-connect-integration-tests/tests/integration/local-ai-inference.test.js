/**
 * Local AI Inference Tests
 * Tests on-device AI processing without cloud dependencies
 */

const { expect } = require('chai');
const { AITestUtilities } = require('./utils/ai-test-utilities');
const { TestHarness } = require('./utils/test-harness');

describe('Local AI Inference Tests', () => {
  let aiUtils;
  let harness;

  beforeEach(async () => {
    aiUtils = new AITestUtilities();
    harness = new TestHarness();
    await aiUtils.initialize();
    await harness.initialize();
  });

  afterEach(async () => {
    aiUtils.reset();
    await harness.cleanup();
  });

  describe('Offline AI Processing', () => {
    it('should perform AI inference without internet', async () => {
      await harness.disconnectInternet();
      
      const prediction = await aiUtils.generatePrediction({
        type: 'user_behavior',
        time: '18:00',
        location: 'home'
      });
      
      expect(prediction).to.exist;
      expect(prediction.confidence).to.be.greaterThan(0.5);
      expect(prediction.action).to.exist;
    });

    it('should maintain <500ms inference time', async () => {
      await harness.disconnectInternet();
      
      const times = [];
      for (let i = 0; i < 10; i++) {
        await aiUtils.generatePrediction({
          type: 'energy_optimization',
          temperature: 72,
          occupancy: true
        });
        times.push(aiUtils.inferenceTime);
      }
      
      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      expect(avgTime).to.be.lessThan(500);
    });
  });

  describe('Predictive Capabilities', () => {
    it('should predict user behavior patterns', async () => {
      const contexts = [
        { type: 'user_behavior', time: '07:00', day: 'Monday' },
        { type: 'user_behavior', time: '18:00', day: 'Monday' },
        { type: 'user_behavior', time: '22:00', day: 'Monday' }
      ];
      
      for (const context of contexts) {
        const prediction = await aiUtils.generatePrediction(context);
        expect(prediction.action).to.exist;
        expect(prediction.reasoning).to.exist;
      }
    });

    it('should optimize energy usage predictions', async () => {
      const prediction = await aiUtils.generatePrediction({
        type: 'energy_optimization',
        currentTemp: 75,
        targetTemp: 70,
        occupancy: false
      });
      
      expect(prediction.action).to.include('thermostat');
      expect(prediction.confidence).to.be.greaterThan(0.7);
    });
  });

  describe('Learning and Adaptation', () => {
    it('should learn from user feedback', async () => {
      const prediction = await aiUtils.generatePrediction({
        type: 'comfort',
        temperature: 68,
        humidity: 45
      });
      
      const initialConfidence = prediction.confidence;
      
      // Provide feedback
      const result = await aiUtils.learnFromFeedback(
        aiUtils.predictions[0].id,
        'correct'
      );
      
      expect(result.success).to.be.true;
      expect(result.newConfidence).to.be.greaterThan(initialConfidence);
    });

    it('should adjust predictions based on learning', async () => {
      // Generate initial predictions
      for (let i = 0; i < 5; i++) {
        const pred = await aiUtils.generatePrediction({
          type: 'security',
          time: '23:00',
          motion: false
        });
        
        await aiUtils.learnFromFeedback(
          aiUtils.predictions[i].id,
          i % 2 === 0 ? 'correct' : 'incorrect'
        );
      }
      
      const metrics = aiUtils.getMetrics();
      expect(metrics.learningEvents).to.equal(5);
    });
  });

  describe('Natural Language Processing', () => {
    it('should process voice commands locally', async () => {
      await harness.disconnectInternet();
      
      const result = await aiUtils.processNaturalLanguage(
        "Turn on the living room lights"
      );
      
      expect(result.intent).to.equal('device.on');
      expect(result.entities).to.have.lengthOf.at.least(1);
      expect(result.inferenceTime).to.be.lessThan(500);
    });

    it('should extract entities from commands', async () => {
      const commands = [
        "Set thermostat to 72 degrees",
        "Lock the front door",
        "Dim bedroom lights to 50%"
      ];
      
      for (const command of commands) {
        const result = await aiUtils.processNaturalLanguage(command);
        expect(result.entities).to.have.lengthOf.at.least(1);
        expect(result.confidence).to.be.greaterThan(0.7);
      }
    });
  });

  describe('Edge AI Performance', () => {
    it('should process on edge device', async () => {
      const data = {
        sensors: Array(10).fill({ temp: 72, humidity: 45 }),
        devices: Array(5).fill({ state: 'on' })
      };
      
      const result = await aiUtils.processOnEdge(data);
      
      expect(result.location).to.equal('edge');
      expect(result.processingTime).to.be.lessThan(500);
    });

    it('should handle concurrent AI requests', async () => {
      const requests = [];
      
      for (let i = 0; i < 5; i++) {
        requests.push(aiUtils.generatePrediction({
          type: 'user_behavior',
          index: i
        }));
      }
      
      const results = await Promise.all(requests);
      
      results.forEach(result => {
        expect(result).to.exist;
        expect(result.confidence).to.be.greaterThan(0.5);
      });
    });
  });

  describe('AI Metrics', () => {
    it('should track AI performance metrics', async () => {
      // Generate predictions
      for (let i = 0; i < 10; i++) {
        await aiUtils.generatePrediction({
          type: 'comfort',
          iteration: i
        });
      }
      
      const metrics = aiUtils.getMetrics();
      
      expect(metrics.totalPredictions).to.equal(10);
      expect(metrics.avgInferenceTime).to.be.lessThan(500);
      expect(metrics.modelState).to.equal('ready');
    });
  });
});