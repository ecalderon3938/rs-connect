const { AITestUtilities, MockAIEngine } = require('./utils/ai-test-utilities');
const { TestHarness } = require('./utils/test-harness');
const assert = require('assert');

/**
 * Predictive UI Integration Tests
 * Validates AI-driven UI predictions and user interaction flows
 */
describe('Predictive UI Tests', () => {
  let harness;
  let aiUtils;
  let aiEngine;
  let frontend;
  let userActivity;

  before(async function() {
    this.timeout(30000);
    
    harness = new TestHarness();
    await harness.initialize();
    
    aiUtils = new AITestUtilities();
    await aiUtils.initialize();
    
    aiEngine = new MockAIEngine(aiUtils);
    
    // Start frontend service
    await harness.startFrontend({ port: 8080 });
    
    // Mock frontend interface
    frontend = {
      displayedSuggestions: [],
      userActions: [],
      acceptedSuggestions: [],
      rejectedSuggestions: [],
      
      displaySuggestion: function(suggestion) {
        this.displayedSuggestions.push({
          ...suggestion,
          displayTime: Date.now()
        });
        return suggestion.id;
      },
      
      trackUserAction: function(action) {
        this.userActions.push({
          ...action,
          timestamp: Date.now()
        });
      },
      
      acceptSuggestion: function(suggestionId) {
        const suggestion = this.displayedSuggestions.find(s => s.id === suggestionId);
        if (suggestion) {
          this.acceptedSuggestions.push(suggestion);
          return true;
        }
        return false;
      },
      
      rejectSuggestion: function(suggestionId, reason) {
        const suggestion = this.displayedSuggestions.find(s => s.id === suggestionId);
        if (suggestion) {
          this.rejectedSuggestions.push({ ...suggestion, reason });
          return true;
        }
        return false;
      },
      
      reset: function() {
        this.displayedSuggestions = [];
        this.userActions = [];
        this.acceptedSuggestions = [];
        this.rejectedSuggestions = [];
      }
    };
    
    // Create test devices
    await harness.createMockDevice({
      id: 'light-001',
      type: 'light',
      name: 'Living Room Light'
    });
    
    await harness.createMockDevice({
      id: 'thermostat-001',
      type: 'thermostat',
      name: 'Main Thermostat'
    });
  });

  after(async function() {
    await aiUtils.cleanup();
    await harness.cleanup();
  });

  describe('AI Suggestion Display', () => {
    beforeEach(function() {
      frontend.reset();
    });

    it('should display AI suggestions in frontend', async function() {
      const context = aiUtils.generateTestContext({
        time: '19:00',
        occupancy: ['living_room'],
        weather: 'cloudy'
      });

      const suggestions = await aiEngine.suggestActions(context);
      
      // Display suggestions in frontend
      for (const suggestion of suggestions) {
        frontend.displaySuggestion(suggestion);
      }

      harness.assertEqual(
        frontend.displayedSuggestions.length,
        suggestions.length,
        'All suggestions should be displayed'
      );
      
      harness.assert(
        frontend.displayedSuggestions.every(s => s.displayTime),
        'All suggestions should have display time'
      );
    });

    it('should prioritize suggestions by confidence', async function() {
      const suggestions = await aiUtils.generateSuggestions(
        aiUtils.generateTestContext(),
        5
      );

      // Sort by confidence
      const sortedSuggestions = [...suggestions].sort(
        (a, b) => b.confidence - a.confidence
      );

      for (const suggestion of sortedSuggestions) {
        frontend.displaySuggestion(suggestion);
      }

      // Verify display order matches confidence order
      for (let i = 1; i < frontend.displayedSuggestions.length; i++) {
        harness.assert(
          frontend.displayedSuggestions[i-1].confidence >= 
          frontend.displayedSuggestions[i].confidence,
          'Suggestions should be ordered by confidence'
        );
      }
    });

    it('should limit displayed suggestions to avoid overwhelming user', async function() {
      const MAX_DISPLAY = 3;
      
      // Generate many suggestions
      const suggestions = await aiUtils.generateSuggestions(
        aiUtils.generateTestContext(),
        10
      );

      // Display only top suggestions
      const topSuggestions = suggestions
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, MAX_DISPLAY);

      for (const suggestion of topSuggestions) {
        frontend.displaySuggestion(suggestion);
      }

      harness.assertLessThan(
        frontend.displayedSuggestions.length,
        MAX_DISPLAY + 1,
        'Should limit displayed suggestions'
      );
    });
  });

  describe('User Acceptance Tracking', () => {
    beforeEach(function() {
      frontend.reset();
    });

    it('should track suggestion acceptance', async function() {
      const suggestions = await aiUtils.generateSuggestions(
        aiUtils.generateTestContext(),
        3
      );

      // Display and accept first suggestion
      const suggestionId = frontend.displaySuggestion(suggestions[0]);
      const accepted = frontend.acceptSuggestion(suggestionId);

      harness.assert(accepted, 'Should accept suggestion');
      harness.assertEqual(
        frontend.acceptedSuggestions.length,
        1,
        'Should track accepted suggestion'
      );
      harness.assertEqual(
        frontend.acceptedSuggestions[0].id,
        suggestionId,
        'Should track correct suggestion'
      );
    });

    it('should track suggestion rejection with reasons', async function() {
      const suggestions = await aiUtils.generateSuggestions(
        aiUtils.generateTestContext(),
        2
      );

      const suggestionId = frontend.displaySuggestion(suggestions[0]);
      const rejected = frontend.rejectSuggestion(suggestionId, 'not_relevant');

      harness.assert(rejected, 'Should reject suggestion');
      harness.assertEqual(
        frontend.rejectedSuggestions.length,
        1,
        'Should track rejected suggestion'
      );
      harness.assertEqual(
        frontend.rejectedSuggestions[0].reason,
        'not_relevant',
        'Should track rejection reason'
      );
    });

    it('should calculate acceptance rate', async function() {
      const suggestions = await aiUtils.generateSuggestions(
        aiUtils.generateTestContext(),
        5
      );

      // Display all suggestions
      const ids = suggestions.map(s => frontend.displaySuggestion(s));

      // Accept some, reject others
      frontend.acceptSuggestion(ids[0]);
      frontend.acceptSuggestion(ids[1]);
      frontend.rejectSuggestion(ids[2], 'not_needed');
      frontend.rejectSuggestion(ids[3], 'incorrect');
      // ids[4] is ignored (neither accepted nor rejected)

      const acceptanceRate = frontend.acceptedSuggestions.length / 
        (frontend.acceptedSuggestions.length + frontend.rejectedSuggestions.length);

      harness.assertEqual(acceptanceRate, 0.5, 'Acceptance rate should be 50%');
    });
  });

  describe('Predictive Actions Based on User Behavior', () => {
    it('should predict next user action', async function() {
      // Simulate user activity pattern
      const activityLog = await aiUtils.simulateUserActivity(1000, 100);
      
      // Track in frontend
      for (const activity of activityLog) {
        frontend.trackUserAction(activity);
      }

      // Generate prediction based on activity
      const lastActivity = activityLog[activityLog.length - 1];
      const prediction = await aiEngine.predict(lastActivity.context);

      harness.assert(
        prediction.predictions.length > 0,
        'Should predict next actions'
      );
      
      // Verify predictions are relevant to recent activity
      const relevantPrediction = prediction.predictions.find(p => {
        const recentDevices = activityLog.slice(-5)
          .filter(a => a.device)
          .map(a => a.device);
        return recentDevices.includes(p.device);
      });

      harness.assert(
        relevantPrediction,
        'Predictions should be relevant to recent activity'
      );
    });

    it('should adapt predictions to user patterns', async function() {
      // Simulate morning routine
      const morningRoutine = [
        { type: 'device_control', device: 'light-001', action: 'turn_on' },
        { type: 'device_control', device: 'thermostat-001', action: 'set_temp', value: 72 }
      ];

      // Repeat pattern for several days
      for (let day = 0; day < 5; day++) {
        for (const action of morningRoutine) {
          frontend.trackUserAction({
            ...action,
            time: '07:00',
            day: day
          });
        }
      }

      // Generate prediction for next morning
      const morningContext = aiUtils.generateTestContext({
        time: '07:00',
        recentActivity: frontend.userActions.slice(-10)
      });

      const prediction = await aiEngine.predict(morningContext);
      
      // Should predict morning routine
      const lightPrediction = prediction.predictions.find(
        p => p.device === 'light-001' && p.action === 'turn_on'
      );
      const thermostatPrediction = prediction.predictions.find(
        p => p.device === 'thermostat-001'
      );

      harness.assert(lightPrediction, 'Should predict light activation');
      harness.assert(thermostatPrediction, 'Should predict thermostat adjustment');
    });
  });

  describe('Suggestion Timing and Relevance', () => {
    it('should time suggestions appropriately', async function() {
      // Simulate evening approaching
      const eveningContext = aiUtils.generateTestContext({
        time: '18:30',
        occupancy: ['living_room'],
        weather: 'getting_dark'
      });

      const suggestions = await aiEngine.suggestActions(eveningContext);
      
      // Should suggest lighting adjustments
      const lightingSuggestion = suggestions.find(s => 
        s.type === 'automation' && 
        s.actions?.some(a => a.device?.includes('light'))
      );

      harness.assert(
        lightingSuggestion,
        'Should suggest lighting automation for evening'
      );
      
      // Display and track timing
      const displayTime = Date.now();
      frontend.displaySuggestion(lightingSuggestion);
      
      // Verify suggestion was timely (within current context)
      const hourDiff = Math.abs(
        new Date(displayTime).getHours() - 
        parseInt(eveningContext.time.split(':')[0])
      );
      
      harness.assertLessThan(
        hourDiff,
        2,
        'Suggestion should be timely'
      );
    });

    it('should avoid repetitive suggestions', async function() {
      const context = aiUtils.generateTestContext();
      
      // Generate and display initial suggestions
      const suggestions1 = await aiEngine.suggestActions(context);
      for (const s of suggestions1) {
        frontend.displaySuggestion(s);
      }
      
      // Reject all suggestions
      for (const s of frontend.displayedSuggestions) {
        frontend.rejectSuggestion(s.id, 'not_interested');
      }
      
      // Generate new suggestions for similar context
      const suggestions2 = await aiEngine.suggestActions(context);
      
      // Should avoid suggesting same things
      const duplicates = suggestions2.filter(s2 => 
        frontend.rejectedSuggestions.some(rejected => 
          rejected.type === s2.type && 
          rejected.title === s2.title
        )
      );
      
      harness.assertEqual(
        duplicates.length,
        0,
        'Should not repeat rejected suggestions'
      );
    });
  });

  describe('Learning from User Feedback', () => {
    it('should improve suggestions based on acceptance', async function() {
      const trainingData = [];
      
      // Generate suggestions and track acceptance
      for (let i = 0; i < 10; i++) {
        const context = aiUtils.generateTestContext({
          time: `${10 + i}:00`
        });
        
        const suggestions = await aiEngine.suggestActions(context);
        
        for (const suggestion of suggestions) {
          const id = frontend.displaySuggestion(suggestion);
          
          // Simulate user preference: accept energy suggestions
          if (suggestion.type === 'energy') {
            frontend.acceptSuggestion(id);
            trainingData.push({
              context,
              suggestion,
              accepted: true
            });
          } else if (Math.random() > 0.7) {
            frontend.acceptSuggestion(id);
            trainingData.push({
              context,
              suggestion,
              accepted: true
            });
          } else {
            frontend.rejectSuggestion(id, 'not_helpful');
            trainingData.push({
              context,
              suggestion,
              accepted: false
            });
          }
        }
      }
      
      // Train on feedback
      await aiEngine.learn(trainingData);
      
      // Generate new suggestions
      const newContext = aiUtils.generateTestContext();
      const newSuggestions = await aiEngine.suggestActions(newContext);
      
      // Should favor energy suggestions
      const energySuggestions = newSuggestions.filter(s => s.type === 'energy');
      const energyRatio = energySuggestions.length / newSuggestions.length;
      
      harness.assert(
        energyRatio >= 0.3,
        'Should increase energy suggestions based on acceptance'
      );
    });

    it('should adjust confidence based on accuracy', async function() {
      const validations = [];
      
      // Make predictions and validate
      for (let i = 0; i < 20; i++) {
        const context = aiUtils.generateTestContext();
        const prediction = await aiEngine.predict(context);
        
        // Simulate actual user action
        const actualAction = {
          type: prediction.predictions[0]?.type || 'manual',
          action: Math.random() > 0.6 ? 
            prediction.predictions[0]?.action : 'different_action',
          device: prediction.predictions[0]?.device || 'device-001'
        };
        
        const validation = await aiUtils.validatePrediction(
          prediction,
          actualAction
        );
        
        validations.push(validation);
      }
      
      // Check confidence adjustment
      const metrics = aiUtils.getPerformanceMetrics();
      const accuracyRate = validations.filter(v => v.accurate).length / 
                          validations.length;
      
      // Confidence should roughly match accuracy
      const confidenceDiff = Math.abs(
        metrics.confidence.average - accuracyRate
      );
      
      harness.assertLessThan(
        confidenceDiff,
        0.2,
        'Confidence should align with actual accuracy'
      );
    });
  });

  describe('UI Performance with Predictions', () => {
    it('should not block UI while generating predictions', async function() {
      const uiOperations = [];
      const predictions = [];
      
      // Simulate concurrent UI operations and predictions
      const uiPromise = (async () => {
        for (let i = 0; i < 10; i++) {
          const start = Date.now();
          await harness.delay(10); // Simulate UI operation
          uiOperations.push({
            operation: `ui-op-${i}`,
            duration: Date.now() - start
          });
        }
      })();
      
      const predictionPromise = (async () => {
        for (let i = 0; i < 5; i++) {
          const context = aiUtils.generateTestContext();
          const prediction = await aiEngine.predict(context);
          predictions.push(prediction);
        }
      })();
      
      await Promise.all([uiPromise, predictionPromise]);
      
      // UI operations should not be blocked
      const maxUIDuration = Math.max(...uiOperations.map(op => op.duration));
      harness.assertLessThan(
        maxUIDuration,
        100,
        'UI operations should not be blocked'
      );
      
      harness.assertEqual(
        predictions.length,
        5,
        'All predictions should complete'
      );
    });

    it('should cache UI suggestions for instant display', async function() {
      const context = aiUtils.generateTestContext();
      
      // First generation
      const start1 = Date.now();
      const suggestions1 = await aiEngine.suggestActions(context);
      const time1 = Date.now() - start1;
      
      // Display them
      for (const s of suggestions1) {
        frontend.displaySuggestion(s);
      }
      
      // Second generation (should be cached)
      const start2 = Date.now();
      const suggestions2 = await aiEngine.suggestActions(context);
      const time2 = Date.now() - start2;
      
      harness.assertLessThan(
        time2,
        time1 / 3,
        'Cached suggestions should be much faster'
      );
      
      harness.assertEqual(
        suggestions1.length,
        suggestions2.length,
        'Cached suggestions should be identical'
      );
    });
  });

  describe('Contextual UI Adaptations', () => {
    it('should adapt UI based on user context', async function() {
      const contexts = [
        {
          scenario: 'morning_rush',
          context: aiUtils.generateTestContext({
            time: '07:30',
            dayOfWeek: 'Monday',
            occupancy: ['bedroom', 'bathroom', 'kitchen']
          }),
          expectedSuggestionTypes: ['scene', 'automation']
        },
        {
          scenario: 'evening_relax',
          context: aiUtils.generateTestContext({
            time: '20:00',
            dayOfWeek: 'Friday',
            occupancy: ['living_room']
          }),
          expectedSuggestionTypes: ['comfort', 'scene']
        },
        {
          scenario: 'away_mode',
          context: aiUtils.generateTestContext({
            time: '14:00',
            dayOfWeek: 'Tuesday',
            occupancy: []
          }),
          expectedSuggestionTypes: ['energy', 'security']
        }
      ];
      
      for (const test of contexts) {
        frontend.reset();
        
        const suggestions = await aiEngine.suggestActions(test.context);
        
        for (const s of suggestions) {
          frontend.displaySuggestion(s);
        }
        
        // Verify context-appropriate suggestions
        const hasExpectedTypes = test.expectedSuggestionTypes.some(type =>
          frontend.displayedSuggestions.some(s => s.type === type)
        );
        
        harness.assert(
          hasExpectedTypes,
          `${test.scenario} should have appropriate suggestions`
        );
      }
    });

    it('should provide quick actions for predicted needs', async function() {
      // Simulate pattern: user always dims lights before watching TV
      const pattern = [];
      for (let i = 0; i < 7; i++) {
        pattern.push({
          time: '20:00',
          sequence: [
            { device: 'light-001', action: 'dim', value: 20 },
            { device: 'tv-001', action: 'turn_on' }
          ]
        });
      }
      
      // Learn pattern
      await aiEngine.learn(pattern);
      
      // Predict quick action
      const context = aiUtils.generateTestContext({
        time: '20:00',
        lastAction: { device: 'remote-001', action: 'picked_up' }
      });
      
      const prediction = await aiEngine.predict(context);
      
      // Should suggest dimming lights as quick action
      const quickAction = prediction.predictions.find(p => 
        p.device === 'light-001' && 
        p.action === 'dim_lights'
      );
      
      harness.assert(
        quickAction,
        'Should predict light dimming as quick action'
      );
      
      // Display as quick action button
      if (quickAction) {
        const quickActionUI = {
          type: 'quick_action',
          label: 'Movie Mode',
          action: quickAction,
          displayPriority: 'high'
        };
        
        frontend.displaySuggestion(quickActionUI);
        
        harness.assert(
          frontend.displayedSuggestions.some(s => 
            s.type === 'quick_action' && 
            s.displayPriority === 'high'
          ),
          'Quick action should be displayed with high priority'
        );
      }
    });
  });
});

module.exports = { PredictiveUITests: describe };