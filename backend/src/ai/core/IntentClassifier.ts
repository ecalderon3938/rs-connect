import * as natural from 'natural';
import { Intent, TrainingData } from '../types';
import { Logger } from '../utils/Logger';

export class IntentClassifier {
  private classifier: natural.BayesClassifier;
  private logger: Logger;
  private confidenceThreshold: number = 0.0001;
  private intents: Map<string, string[]> = new Map();

  constructor() {
    this.classifier = new natural.BayesClassifier();
    this.logger = new Logger('IntentClassifier');
  }

  async train(trainingData: TrainingData[]): Promise<void> {
    this.logger.info('Training intent classifier...');
    
    for (const data of trainingData) {
      for (const pattern of data.patterns) {
        this.classifier.addDocument(pattern, data.intent);
      }
      
      if (!this.intents.has(data.intent)) {
        this.intents.set(data.intent, []);
      }
      this.intents.get(data.intent)!.push(...data.patterns);
    }
    
    this.classifier.train();
    this.logger.info(`Trained with ${trainingData.length} intents`);
  }

  async classify(text: string): Promise<Intent> {
    const classifications = this.classifier.getClassifications(text);
    const topIntent = classifications[0];
    
    const confidence = topIntent.value;
    const intent: Intent = {
      name: confidence >= this.confidenceThreshold ? topIntent.label : 'unknown',
      confidence: confidence
    };
    
    this.logger.debug('Classified intent', { text, intent, classifications: classifications.slice(0, 3) });
    return intent;
  }

  getConfidenceThreshold(): number {
    return this.confidenceThreshold;
  }

  setConfidenceThreshold(threshold: number): void {
    if (threshold < 0 || threshold > 1) {
      throw new Error('Confidence threshold must be between 0 and 1');
    }
    this.confidenceThreshold = threshold;
  }

  getIntents(): string[] {
    return Array.from(this.intents.keys());
  }

  getSamplePatterns(intent: string): string[] {
    return this.intents.get(intent) || [];
  }
}