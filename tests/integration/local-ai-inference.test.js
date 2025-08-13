const { TestHarness } = require('./utils/test-harness');
const { RSConnectBackend } = require('../../backend/core');
const { RSConnectFrontend } = require('../../frontend/core');
const { LocalAIEngine } = require('../../backend/ai/local-engine');

/**
 * Local AI Inference Integration Tests
 * Validates that AI features work locally without cloud dependency
 */
describe('Local AI Inference Tests', () => {
  let harness;
  let backend;
  let frontend;
  let aiEngine;
  
  before(async function() {
    this.timeout(60000); // AI model loading can take time
    
    harness = new TestHarness();
    await harness.initialize();
    
    // Start services with local AI
    await harness.startBackend({
      port: 3000,
      aiMode: 'local',
      aiModelPath: './models/rsa-ai-local-v1'
    });
    
    await harness.startFrontend({ port: 8080 });
    
    // Initialize components
    backend = new RSConnectBackend({
      port: 3000,
      aiMode: 'local'
    });
    
    frontend = new RSConnectFrontend({
      apiUrl: 'http://localhost:3000'
    });
    
    aiEngine = new LocalAIEngine({
      modelPath: './models/rsa-ai-local-v1',
      cacheSize: 1000,
      maxBatchSize: 10
    });
    
    await backend.initialize();
    await frontend.initialize();
    await aiEngine.initialize();
    
    // Create test devices
    await harness.createMockDevice({ id: 'light-001', type: 'light', name: 'Living Room Light' });
    await harness.createMockDevice({ id: 'thermostat-001', type: 'thermostat', name: 'Main Thermostat' });
    await harness.createMockDevice({ id: 'lock-001', type: 'lock', name: 'Front Door' });
  });
  
  after(async function() {
    await aiEngine.cleanup();
    await harness.cleanup();
  });
  
  describe('Natural Language Processing', () => {
    before(async function() {
      await harness.disconnectInternet();
    });
    
    after(async function() {
      await harness.reconnectInternet();
    });
    
    it('should process voice commands locally', async function() {
      const startTime = Date.now();
      
      const result = await aiEngine.processCommand('Turn on the living room light');
      
      const processingTime = Date.now() - startTime;
      
      harness.assertLessThan(processingTime, 200, 'Local NLP processing time');
      harness.assert(result.processedLocally, 'Should process locally');
      harness.assertEqual(result.intent, 'device_control', 'Should identify intent');
      harness.assertEqual(result.device, 'light-001', 'Should identify device');
      harness.assertEqual(result.action, 'turn_on', 'Should identify action');
    });
    
    it('should handle complex commands offline', async function() {
      const commands = [
        {
          input: 'Set the temperature to 72 degrees and dim the lights to 50%',
          expectedActions: [
            { device: 'thermostat-001', action: 'set_temperature', value: 72 },
            { device: 'light-001', action: 'set_brightness', value: 50 }
          ]
        },
        {
          input: 'Lock all doors and turn off everything',
          expectedActions: [
            { device: 'lock-001', action: 'lock' },
            { device: 'light-001', action: 'turn_off' },
            { device: 'thermostat-001', action: 'set_mode', value: 'off' }
          ]
        }
      ];
      
      for (const test of commands) {
        const result = await aiEngine.processCommand(test.input);
        
        harness.assert(result.processedLocally, `Should process "${test.input}" locally`);
        harness.assertEqual(result.actions.length, test.expectedActions.length, 'Should identify all actions');
        
        for (const expected of test.expectedActions) {
          const action = result.actions.find(a => a.device === expected.device);
          harness.assert(action, `Should include action for ${expected.device}`);
          harness.assertEqual(action.action, expected.action, `Correct action for ${expected.device}`);
        }
      }
    });
    
    it('should understand contextual commands', async function() {
      // Set context
      await aiEngine.setContext({
        lastDevice: 'light-001',
        lastAction: 'turn_on',
        room: 'living_room'
      });
      
      // Contextual command
      const result = await aiEngine.processCommand('Make it brighter');
      
      harness.assert(result.processedLocally, 'Should process contextual command locally');
      harness.assertEqual(result.device, 'light-001', 'Should use context device');
      harness.assertEqual(result.action, 'increase_brightness', 'Should understand relative command');
    });
  });
  
  describe('Pattern Recognition', () => {
    it('should detect usage patterns locally', async function() {
      // Simulate usage pattern
      const pattern = [];
      for (let day = 0; day < 7; day++) {
        pattern.push({
          time: '07:00',
          actions: [
            { device: 'light-001', action: 'turn_on' },
            { device: 'thermostat-001', action: 'set_temperature', value: 72 }
          ]
        });
      }
      
      await aiEngine.learnPattern(pattern);
      
      // Check pattern detection
      const detected = await aiEngine.detectPatterns();
      
      harness.assert(detected.patterns.length > 0, 'Should detect patterns');
      harness.assert(detected.processedLocally, 'Pattern detection should be local');
      
      const morningPattern = detected.patterns.find(p => p.type === 'daily_routine');
      harness.assert(morningPattern, 'Should detect morning routine');
      harness.assertEqual(morningPattern.confidence, 1.0, 'Should have high confidence');
    });
    
    it('should suggest automations based on patterns', async function() {
      const suggestions = await aiEngine.suggestAutomations();
      
      harness.assert(suggestions.processedLocally, 'Suggestions should be generated locally');
      harness.assert(suggestions.automations.length > 0, 'Should suggest automations');
      
      const morningSuggestion = suggestions.automations.find(a => 
        a.trigger.type === 'time' && a.trigger.value === '07:00'
      );
      
      harness.assert(morningSuggestion, 'Should suggest morning automation');
    });
  });
  
  describe('Predictive Control', () => {
    before(async function() {
      // Train with historical data
      await aiEngine.trainOnHistory([
        { timestamp: '2024-01-15T18:30:00', event: 'arrival', actions: [
          { device: 'light-001', action: 'turn_on' },
          { device: 'thermostat-001', action: 'set_temperature', value: 72 }
        ]},
        { timestamp: '2024-01-14T18:32:00', event: 'arrival', actions: [
          { device: 'light-001', action: 'turn_on' },
          { device: 'thermostat-001', action: 'set_temperature', value: 71 }
        ]},
        { timestamp: '2024-01-13T18:28:00', event: 'arrival', actions: [
          { device: 'light-001', action: 'turn_on' },
          { device: 'thermostat-001', action: 'set_temperature', value: 72 }
        ]}
      ]);
    });
    
    it('should predict user actions locally', async function() {
      await harness.disconnectInternet();
      
      const prediction = await aiEngine.predictActions({
        event: 'arrival',
        time: '18:30',
        context: { dayOfWeek: 'monday', weather: 'cold' }
      });
      
      harness.assert(prediction.processedLocally, 'Prediction should be local');
      harness.assert(prediction.predictions.length > 0, 'Should make predictions');
      
      const lightPrediction = prediction.predictions.find(p => p.device === 'light-001');
      harness.assert(lightPrediction, 'Should predict light action');
      harness.assert(lightPrediction.confidence > 0.8, 'Should have high confidence');
      
      await harness.reconnectInternet();
    });
    
    it('should adapt predictions based on feedback', async function() {
      // Initial prediction
      const prediction1 = await aiEngine.predictActions({
        event: 'bedtime',
        context: {}
      });
      
      // User feedback (corrects prediction)
      await aiEngine.recordFeedback({
        prediction: prediction1,
        actual: [
          { device: 'light-001', action: 'turn_off' },
          { device: 'lock-001', action: 'lock' }
        ],
        accepted: false
      });
      
      // New prediction should adapt
      const prediction2 = await aiEngine.predictActions({
        event: 'bedtime',
        context: {}
      });
      
      harness.assert(prediction2.predictions.some(p => 
        p.device === 'lock-001' && p.action === 'lock'
      ), 'Should adapt to include lock action');
    });
  });
  
  describe('Scene Recognition', () => {
    it('should recognize scenes from device states', async function() {
      // Set device states
      await backend.setDeviceState('light-001', { on: true, brightness: 20, color: { hue: 250 } });
      await backend.setDeviceState('thermostat-001', { temperature: 70 });
      
      const scene = await aiEngine.recognizeScene();
      
      harness.assert(scene.processedLocally, 'Scene recognition should be local');
      harness.assertEqual(scene.name, 'movie_time', 'Should recognize movie scene');
      harness.assert(scene.confidence > 0.7, 'Should have good confidence');
    });
    
    it('should suggest scene adjustments', async function() {
      const suggestions = await aiEngine.suggestSceneAdjustments('movie_time', {
        timeOfDay: 'evening',
        ambientLight: 'dark',
        occupancy: 2
      });
      
      harness.assert(suggestions.processedLocally, 'Suggestions should be local');
      harness.assert(suggestions.adjustments.length > 0, 'Should suggest adjustments');
      
      const brightnessSuggestion = suggestions.adjustments.find(a => 
        a.device === 'light-001' && a.property === 'brightness'
      );
      
      harness.assert(brightnessSuggestion, 'Should suggest brightness adjustment');
    });
  });
  
  describe('Anomaly Detection', () => {
    it('should detect unusual device behavior locally', async function() {
      // Normal pattern
      for (let i = 0; i < 10; i++) {
        await backend.setDeviceState('thermostat-001', { temperature: 70 + i % 2 });
        await harness.delay(100);
      }
      
      // Anomaly
      await backend.setDeviceState('thermostat-001', { temperature: 95 });
      
      const anomalies = await aiEngine.detectAnomalies();
      
      harness.assert(anomalies.processedLocally, 'Anomaly detection should be local');
      harness.assert(anomalies.detected.length > 0, 'Should detect anomaly');
      
      const thermostatAnomaly = anomalies.detected.find(a => a.device === 'thermostat-001');
      harness.assert(thermostatAnomaly, 'Should detect thermostat anomaly');
      harness.assertEqual(thermostatAnomaly.type, 'unusual_value', 'Should identify type');
    });
    
    it('should detect security anomalies', async function() {
      // Unusual access pattern
      await backend.setDeviceState('lock-001', { locked: false });
      await harness.delay(50);
      await backend.setDeviceState('lock-001', { locked: true });
      await harness.delay(50);
      await backend.setDeviceState('lock-001', { locked: false });
      
      const securityCheck = await aiEngine.checkSecurity();
      
      harness.assert(securityCheck.processedLocally, 'Security check should be local');
      
      if (securityCheck.alerts.length > 0) {
        const lockAlert = securityCheck.alerts.find(a => a.device === 'lock-001');
        harness.assert(lockAlert, 'Should detect unusual lock activity');
      }
    });
  });
  
  describe('AI Performance Optimization', () => {
    it('should cache frequent predictions', async function() {
      const command = 'Turn on the lights';
      
      // First call - no cache
      const start1 = Date.now();
      const result1 = await aiEngine.processCommand(command);
      const time1 = Date.now() - start1;
      
      // Second call - should be cached
      const start2 = Date.now();
      const result2 = await aiEngine.processCommand(command);
      const time2 = Date.now() - start2;
      
      harness.assert(result1.processedLocally, 'First call should be local');
      harness.assert(result2.processedLocally, 'Second call should be local');
      harness.assert(result2.cached === true, 'Second call should be cached');
      harness.assert(time2 < time1 / 2, 'Cached call should be much faster');
    });
    
    it('should batch process multiple commands efficiently', async function() {
      const commands = [
        'Turn on the living room light',
        'Set temperature to 72',
        'Lock the front door',
        'Dim the lights to 50%',
        'Turn off the bedroom light'
      ];
      
      const startTime = Date.now();
      
      const results = await aiEngine.batchProcess(commands);
      
      const totalTime = Date.now() - startTime;
      const avgTime = totalTime / commands.length;
      
      harness.assert(results.every(r => r.processedLocally), 'All should process locally');
      harness.assertLessThan(avgTime, 50, 'Average processing time per command');
    });
    
    it('should handle model updates without downtime', async function() {
      // Start with current model
      const result1 = await aiEngine.processCommand('Turn on lights');
      harness.assert(result1.processedLocally, 'Should work with current model');
      
      // Update model
      const updatePromise = aiEngine.updateModel('./models/rsa-ai-local-v2');
      
      // Should still work during update
      const result2 = await aiEngine.processCommand('Turn off lights');
      harness.assert(result2.processedLocally, 'Should work during update');
      
      // Wait for update
      await updatePromise;
      
      // Should work with new model
      const result3 = await aiEngine.processCommand('Dim lights');
      harness.assert(result3.processedLocally, 'Should work with new model');
    });
  });
  
  describe('Privacy-Preserving AI', () => {
    it('should not send sensitive data to cloud', async function() {
      // Monitor network traffic
      const networkLog = [];
      backend.onNetworkRequest((request) => {
        networkLog.push(request);
      });
      
      // Process sensitive command
      await aiEngine.processCommand('The security code is 1234, unlock the door');
      
      // Check no sensitive data was sent
      const sensitiveRequests = networkLog.filter(req => 
        req.body && req.body.includes('1234')
      );
      
      harness.assertEqual(sensitiveRequests.length, 0, 'Should not send security code');
    });
    
    it('should anonymize learning data', async function() {
      // Record user behavior
      await aiEngine.recordBehavior({
        user: 'john.doe@example.com',
        action: 'unlock',
        device: 'lock-001',
        code: '5678',
        location: { lat: 37.7749, lng: -122.4194 }
      });
      
      // Get learning data
      const learningData = await aiEngine.exportLearningData();
      
      harness.assert(!learningData.includes('john.doe'), 'Should not contain email');
      harness.assert(!learningData.includes('5678'), 'Should not contain code');
      harness.assert(!learningData.includes('37.7749'), 'Should not contain exact location');
    });
  });
  
  describe('AI Fallback Mechanisms', () => {
    it('should fallback to rule-based when AI fails', async function() {
      // Corrupt AI model temporarily
      await aiEngine.simulateFailure(true);
      
      // Should still work with rules
      const result = await aiEngine.processCommand('Turn on the living room light');
      
      harness.assert(result.success, 'Should process with fallback');
      harness.assertEqual(result.method, 'rule_based', 'Should use rule-based fallback');
      harness.assertEqual(result.device, 'light-001', 'Should still identify device');
      
      // Restore AI
      await aiEngine.simulateFailure(false);
    });
    
    it('should handle partial AI availability', async function() {
      // Disable some AI features
      await aiEngine.setFeatures({
        nlp: true,
        prediction: false,
        anomaly: false
      });
      
      // NLP should work
      const nlpResult = await aiEngine.processCommand('Turn on lights');
      harness.assert(nlpResult.success, 'NLP should work');
      
      // Prediction should fallback
      const predictionResult = await aiEngine.predictActions({ event: 'arrival' });
      harness.assertEqual(predictionResult.method, 'statistical', 'Should use statistical fallback');
    });
  });
});