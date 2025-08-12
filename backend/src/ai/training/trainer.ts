import { RSaEngine } from '../core/RSaEngine';
import { trainingData } from './trainingData';
import { Logger } from '../utils/Logger';
import * as fs from 'fs';
import * as path from 'path';

class Trainer {
  private engine: RSaEngine;
  private logger: Logger;

  constructor() {
    this.engine = new RSaEngine();
    this.logger = new Logger('Trainer');
  }

  async train(): Promise<void> {
    try {
      this.logger.info('Starting training process...');
      
      await this.engine.initialize(trainingData);
      
      this.logger.info(`Training completed with ${trainingData.length} intents`);
      
      this.saveTrainingReport();
      
    } catch (error) {
      this.logger.error('Training failed', error);
      throw error;
    }
  }

  private saveTrainingReport(): void {
    const report = {
      timestamp: new Date().toISOString(),
      intents: trainingData.map(data => ({
        name: data.intent,
        patterns: data.patterns.length,
        responses: data.responses.length,
        entities: data.entities?.length || 0
      })),
      totalPatterns: trainingData.reduce((sum, data) => sum + data.patterns.length, 0),
      totalResponses: trainingData.reduce((sum, data) => sum + data.responses.length, 0)
    };

    const reportPath = path.join(__dirname, '../../dist/training-report.json');
    
    if (!fs.existsSync(path.dirname(reportPath))) {
      fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    }
    
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    this.logger.info('Training report saved', { path: reportPath });
  }

  async validateTraining(): Promise<void> {
    this.logger.info('Validating training data...');
    
    const testCases = [
      { input: 'turn on the lights', expectedIntent: 'control_light' },
      { input: 'set evening scene', expectedIntent: 'set_scene' },
      { input: 'make it warmer', expectedIntent: 'adjust_temperature' },
      { input: 'open the shades', expectedIntent: 'control_shade' },
      { input: 'hello', expectedIntent: 'greeting' }
    ];
    
    for (const testCase of testCases) {
      const message = {
        id: Math.random().toString(),
        userId: 'trainer',
        text: testCase.input,
        timestamp: new Date()
      };
      
      const context = {
        userId: 'trainer',
        sessionId: 'training-session',
        history: [],
        devices: []
      };
      
      const response = await this.engine.processMessage(message, context);
      
      if (response.intent.name === testCase.expectedIntent) {
        this.logger.info(`✓ Test passed: "${testCase.input}" -> ${testCase.expectedIntent}`);
      } else {
        this.logger.warn(`✗ Test failed: "${testCase.input}" expected ${testCase.expectedIntent}, got ${response.intent.name}`);
      }
    }
  }
}

async function main() {
  const trainer = new Trainer();
  
  await trainer.train();
  await trainer.validateTraining();
  
  console.log('Training completed successfully!');
}

if (require.main === module) {
  main().catch(console.error);
}

export { Trainer };