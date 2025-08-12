import { RSaEngine } from '../core/RSaEngine';
import { trainingData } from '../training/trainingData';
import { Message, SessionContext } from '../types';

describe('RSaEngine', () => {
  let engine: RSaEngine;
  let mockContext: SessionContext;

  beforeEach(async () => {
    engine = new RSaEngine();
    await engine.initialize(trainingData);
    
    mockContext = {
      userId: 'test-user',
      sessionId: 'test-session',
      history: [],
      devices: [
        {
          id: 'test-light',
          name: 'Test Light',
          type: 'light' as any,
          status: 'online' as any,
          capabilities: ['on', 'off', 'dim'],
          location: 'test room'
        }
      ],
      preferences: {}
    };
  });

  describe('initialization', () => {
    test('should initialize successfully with training data', async () => {
      const newEngine = new RSaEngine();
      await expect(newEngine.initialize(trainingData)).resolves.not.toThrow();
    });

    test('should emit initialized event', (done) => {
      const newEngine = new RSaEngine();
      newEngine.on('initialized', () => {
        done();
      });
      newEngine.initialize(trainingData);
    });
  });

  describe('message processing', () => {
    test('should process control_light intent', async () => {
      const message: Message = {
        id: '1',
        userId: 'test-user',
        text: 'turn on the lights',
        timestamp: new Date()
      };

      const response = await engine.processMessage(message, mockContext);
      
      expect(response.intent.name).toBe('control_light');
      expect(response.confidence).toBeGreaterThan(0.5);
      expect(response.text).toBeTruthy();
    });

    test('should process set_scene intent', async () => {
      const message: Message = {
        id: '2',
        userId: 'test-user',
        text: 'set evening scene',
        timestamp: new Date()
      };

      const response = await engine.processMessage(message, mockContext);
      
      expect(response.intent.name).toBe('set_scene');
      expect(response.actions).toBeDefined();
    });

    test('should handle unknown intent', async () => {
      const message: Message = {
        id: '3',
        userId: 'test-user',
        text: 'random gibberish text',
        timestamp: new Date()
      };

      const response = await engine.processMessage(message, mockContext);
      
      expect(response.intent.name).toBe('unknown');
      expect(response.text).toContain('understand');
    });

    test('should generate device actions for light control', async () => {
      const message: Message = {
        id: '4',
        userId: 'test-user',
        text: 'turn off test room lights',
        timestamp: new Date()
      };

      const response = await engine.processMessage(message, mockContext);
      
      expect(response.actions).toBeDefined();
      expect(response.actions!.length).toBeGreaterThan(0);
      expect(response.actions![0].action).toBe('off');
    });
  });

  describe('confidence threshold', () => {
    test('should get default confidence threshold', () => {
      expect(engine.getConfidenceThreshold()).toBe(0.7);
    });

    test('should set confidence threshold', () => {
      engine.setConfidenceThreshold(0.8);
      expect(engine.getConfidenceThreshold()).toBe(0.8);
    });
  });

  describe('training updates', () => {
    test('should update training with new data', async () => {
      const newData = [{
        intent: 'test_intent',
        patterns: ['test pattern'],
        responses: ['test response'],
        entities: []
      }];

      await expect(engine.updateTraining(newData)).resolves.not.toThrow();
    });
  });
});