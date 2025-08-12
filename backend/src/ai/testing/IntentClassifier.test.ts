import { IntentClassifier } from '../core/IntentClassifier';
import { TrainingData } from '../types';

describe('IntentClassifier', () => {
  let classifier: IntentClassifier;
  const mockTrainingData: TrainingData[] = [
    {
      intent: 'greeting',
      patterns: ['hello', 'hi', 'hey'],
      responses: ['Hello!'],
      entities: []
    },
    {
      intent: 'control_light',
      patterns: ['turn on lights', 'lights on', 'switch on the light'],
      responses: ['Turning on lights'],
      entities: ['device', 'action']
    }
  ];

  beforeEach(async () => {
    classifier = new IntentClassifier();
    await classifier.train(mockTrainingData);
  });

  describe('training', () => {
    test('should train with provided data', async () => {
      const newClassifier = new IntentClassifier();
      await expect(newClassifier.train(mockTrainingData)).resolves.not.toThrow();
    });

    test('should store intents after training', () => {
      const intents = classifier.getIntents();
      expect(intents).toContain('greeting');
      expect(intents).toContain('control_light');
    });
  });

  describe('classification', () => {
    test('should classify greeting intent correctly', async () => {
      const intent = await classifier.classify('hello there');
      expect(intent.name).toBe('greeting');
      expect(intent.confidence).toBeGreaterThan(0);
    });

    test('should classify control_light intent correctly', async () => {
      const intent = await classifier.classify('please turn on the lights');
      expect(intent.name).toBe('control_light');
    });

    test('should return unknown for low confidence', async () => {
      classifier.setConfidenceThreshold(0.9);
      const intent = await classifier.classify('completely unrelated text');
      expect(intent.name).toBe('unknown');
    });
  });

  describe('confidence threshold', () => {
    test('should have default threshold of 0.7', () => {
      expect(classifier.getConfidenceThreshold()).toBe(0.7);
    });

    test('should update confidence threshold', () => {
      classifier.setConfidenceThreshold(0.5);
      expect(classifier.getConfidenceThreshold()).toBe(0.5);
    });

    test('should throw error for invalid threshold', () => {
      expect(() => classifier.setConfidenceThreshold(1.5)).toThrow();
      expect(() => classifier.setConfidenceThreshold(-0.1)).toThrow();
    });
  });

  describe('sample patterns', () => {
    test('should return sample patterns for known intent', () => {
      const patterns = classifier.getSamplePatterns('greeting');
      expect(patterns).toContain('hello');
      expect(patterns).toContain('hi');
    });

    test('should return empty array for unknown intent', () => {
      const patterns = classifier.getSamplePatterns('unknown_intent');
      expect(patterns).toEqual([]);
    });
  });
});