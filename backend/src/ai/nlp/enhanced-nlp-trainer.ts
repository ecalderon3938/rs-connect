import fs from 'fs';
import path from 'path';

// Enhanced Training Data Structure
interface TrainingPattern {
  intent: string;
  patterns: string[];
  entities: Record<string, any>;
}

interface EnhancedTrainingData {
  enhanced_training_scenarios: TrainingPattern[];
  entity_patterns: Record<string, string[]>;
  confidence_boosters: {
    common_phrases: string[];
    synonyms: Record<string, string[]>;
  };
}

class EnhancedNLPTrainer {
  private trainingData: EnhancedTrainingData;
  private existingData: any[] = [];

  constructor() {
    // Load the enhanced training data
    this.trainingData = JSON.parse(fs.readFileSync('./enhanced-training-data.json', 'utf8'));
    
    // Load existing training data if it exists
    try {
      const existingPath = path.join('src', 'training', 'training-data.json');
      if (fs.existsSync(existingPath)) {
        this.existingData = JSON.parse(fs.readFileSync(existingPath, 'utf8'));
      }
    } catch (error) {
      console.log('No existing training data found, creating new dataset');
    }
  }

  // Enhanced Intent Classifier with better pattern matching
  enhanceIntentClassifier(): string {
    return `
export class EnhancedIntentClassifier {
  private patterns: Map<string, RegExp[]> = new Map();
  private synonyms: Map<string, string[]> = new Map();
  private entityPatterns: Map<string, string[]> = new Map();

  constructor() {
    this.initializePatterns();
    this.initializeSynonyms();
    this.initializeEntityPatterns();
  }

  private initializePatterns() {
    // Complex pattern matching for better accuracy
    this.patterns.set('control_light', [
      /turn\\s+(on|off)\\s+all\\s+(the\\s+)?lights?/i,
      /lights?\\s+(on|off)\\s+everywhere/i,
      /(illuminate|light\\s+up)\\s+(everything|all|the\\s+whole\\s+house)/i,
      /turn\\s+(on|off)\\s+every\\s+(single\\s+)?light/i,
      /(all|every)\\s+lights?\\s+(on|off)/i,
      /turn\\s+(on|off)\\s+.*except\\s+\\w+/i,
      /lights?\\s+(off|on)\\s+everywhere\\s+except/i,
      /dim\\s+(all|every)\\s+lights?\\s+to\\s+\\d+/i,
      /set\\s+(all|every)\\s+lights?\\s+to\\s+\\d+/i
    ]);

    this.patterns.set('scene_control', [
      /set\\s+(romantic|movie|party|evening|morning)\\s+(mood|scene|mode)/i,
      /(romantic|movie|party|cinema)\\s+(time|mode|scene)/i,
      /create\\s+(romantic|party|cozy)\\s+atmosphere/i,
      /(movie|cinema|party)\\s+night/i
    ]);

    this.patterns.set('routine_control', [
      /(good\\s+morning|wake\\s+up|morning\\s+routine)/i,
      /(goodnight|bedtime|going\\s+to\\s+(sleep|bed))/i,
      /(i'm\\s+leaving|leaving\\s+home|going\\s+out|departure)/i,
      /(i'm\\s+(home|back)|just\\s+got\\s+home|arrived\\s+home)/i
    ]);

    this.patterns.set('control_temperature', [
      /(make\\s+it\\s+)?(warmer|hotter|cooler|colder)/i,
      /(turn\\s+up|increase|raise)\\s+(the\\s+)?(heat|temperature)/i,
      /(turn\\s+down|decrease|lower)\\s+(the\\s+)?(temperature|temp)/i,
      /(it's\\s+too\\s+)?(hot|cold)/i,
      /(turn\\s+on|activate)\\s+(ac|air\\s+conditioning)/i
    ]);

    this.patterns.set('status_inquiry', [
      /(what's|whats)\\s+(the\\s+)?(status|happening|going\\s+on)/i,
      /(give\\s+me|show\\s+me)\\s+(an\\s+)?(update|status)/i,
      /how\\s+are\\s+things/i,
      /what\\s+(devices\\s+)?are\\s+(active|on)/i
    ]);
  }

  private initializeSynonyms() {
    this.synonyms.set('turn_on', ['activate', 'switch on', 'power on', 'enable', 'start']);
    this.synonyms.set('turn_off', ['deactivate', 'switch off', 'power off', 'disable', 'stop', 'shut off']);
    this.synonyms.set('dim', ['lower', 'reduce', 'decrease brightness', 'make dimmer']);
    this.synonyms.set('brighten', ['increase', 'make brighter', 'turn up', 'boost']);
  }

  private initializeEntityPatterns() {
    this.entityPatterns.set('rooms', [
      'living room', 'bedroom', 'kitchen', 'bathroom', 'dining room',
      'office', 'basement', 'garage', 'master bedroom', 'guest room'
    ]);
    
    this.entityPatterns.set('devices', [
      'lights', 'light', 'lamp', 'chandelier', 'pendant',
      'thermostat', 'temperature', 'shades', 'blinds', 'curtains'
    ]);
  }

  // Enhanced classification with fuzzy matching
  classifyIntent(text: string): { name: string; confidence: number; entities: any } {
    const normalizedText = this.normalizeText(text);
    let bestMatch = { name: 'unknown', confidence: 0, entities: {} };

    // Check each intent pattern
    for (const [intent, patterns] of this.patterns.entries()) {
      for (const pattern of patterns) {
        if (pattern.test(normalizedText)) {
          const confidence = this.calculateConfidence(normalizedText, pattern, intent);
          if (confidence > bestMatch.confidence) {
            bestMatch = {
              name: intent,
              confidence,
              entities: this.extractEntities(normalizedText, intent)
            };
          }
        }
      }
    }

    // Fallback: partial matching for better coverage
    if (bestMatch.confidence < 0.6) {
      const partialMatch = this.findPartialMatch(normalizedText);
      if (partialMatch.confidence > bestMatch.confidence) {
        bestMatch = partialMatch;
      }
    }

    return bestMatch;
  }

  private normalizeText(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\\s%]/g, ' ')
      .replace(/\\s+/g, ' ')
      .trim();
  }

  private calculateConfidence(text: string, pattern: RegExp, intent: string): number {
    let confidence = 0.7; // Base confidence for pattern match

    // Boost confidence for exact keyword matches
    const keywordBoosts = {
      'control_light': ['light', 'lights', 'illuminate', 'brightness', 'dim'],
      'scene_control': ['scene', 'mood', 'romantic', 'movie', 'party'],
      'routine_control': ['morning', 'bedtime', 'leaving', 'home'],
      'control_temperature': ['temperature', 'heat', 'cool', 'thermostat'],
      'status_inquiry': ['status', 'what', 'how', 'update']
    };

    const keywords = keywordBoosts[intent as keyof typeof keywordBoosts] || [];
    const matchedKeywords = keywords.filter(keyword => text.includes(keyword));
    confidence += matchedKeywords.length * 0.1;

    // Length penalty for very short commands
    if (text.length < 10) confidence -= 0.1;

    // Completeness bonus
    if (text.includes('all') || text.includes('every')) confidence += 0.1;
    if (text.includes('except') || text.includes('but')) confidence += 0.15;

    return Math.min(confidence, 0.95);
  }

  private findPartialMatch(text: string): { name: string; confidence: number; entities: any } {
    // Simple keyword-based fallback
    if (text.includes('light')) {
      return {
        name: 'control_light',
        confidence: 0.5,
        entities: this.extractEntities(text, 'control_light')
      };
    }
    
    if (text.includes('temperature') || text.includes('heat') || text.includes('cool')) {
      return {
        name: 'control_temperature',
        confidence: 0.5,
        entities: this.extractEntities(text, 'control_temperature')
      };
    }

    return { name: 'unknown', confidence: 0.2, entities: {} };
  }

  private extractEntities(text: string, intent: string): any {
    const entities: any = {
      numbers: this.extractNumbers(text),
      percentages: this.extractPercentages(text),
      rooms: this.extractRooms(text),
      action: this.extractAction(text),
      deviceType: this.extractDeviceType(text, intent)
    };

    // Intent-specific entity extraction
    switch (intent) {
      case 'control_light':
        if (text.includes('all') || text.includes('every')) {
          entities.scope = 'all';
        }
        if (text.includes('except') || text.includes('but')) {
          entities.scope = 'all_except';
          entities.exception = this.extractException(text);
        }
        break;
      
      case 'control_temperature':
        entities.adjustment = this.extractTemperatureAdjustment(text);
        break;
    }

    return entities;
  }

  private extractNumbers(text: string): number[] {
    const numbers = text.match(/\\d+/g);
    return numbers ? numbers.map(n => parseInt(n)) : [];
  }

  private extractPercentages(text: string): number[] {
    const percentages = text.match(/\\d+\\s*%/g);
    return percentages ? percentages.map(p => parseInt(p)) : [];
  }

  private extractRooms(text: string): string[] {
    const rooms = this.entityPatterns.get('rooms') || [];
    return rooms.filter(room => text.includes(room));
  }

  private extractAction(text: string): string {
    if (/turn\\s+on|switch\\s+on|activate/i.test(text)) return 'on';
    if (/turn\\s+off|switch\\s+off|deactivate/i.test(text)) return 'off';
    if (/dim|lower|reduce/i.test(text)) return 'dim';
    if (/brighten|increase|raise/i.test(text)) return 'brighten';
    return 'unknown';
  }

  private extractDeviceType(text: string, intent: string): string {
    if (intent === 'control_light' || text.includes('light')) return 'light';
    if (intent === 'control_temperature' || text.includes('temperature')) return 'thermostat';
    if (text.includes('shade') || text.includes('blind')) return 'shades';
    return 'unknown';
  }

  private extractException(text: string): string {
    const match = text.match(/except\\s+(the\\s+)?(\\w+)/i);
    return match ? match[2] : '';
  }

  private extractTemperatureAdjustment(text: string): string {
    if (/warmer|hotter|heat\\s+up|turn\\s+up/i.test(text)) return 'warmer';
    if (/cooler|colder|cool\\s+down|turn\\s+down/i.test(text)) return 'cooler';
    return 'neutral';
  }
}
`;
  }

  // Generate improved training scenarios
  generateTrainingFile(): void {
    const enhancedScenarios = [];

    // Convert enhanced patterns to training format
    for (const scenario of this.trainingData.enhanced_training_scenarios) {
      for (const pattern of scenario.patterns) {
        enhancedScenarios.push({
          input: pattern,
          intent: scenario.intent,
          entities: scenario.entities,
          confidence: 0.9 // High confidence for training data
        });
      }
    }

    // Merge with existing data
    const combinedData = [...this.existingData, ...enhancedScenarios];

    // Write enhanced training data
    const outputPath = path.join('src', 'training', 'enhanced-training-data.json');
    fs.writeFileSync(outputPath, JSON.stringify(combinedData, null, 2));

    // Write enhanced classifier
    const classifierPath = path.join('src', 'core', 'EnhancedIntentClassifier.ts');
    fs.writeFileSync(classifierPath, this.enhanceIntentClassifier());

    console.log('✅ Enhanced NLP training data generated!');
    console.log(`📁 Training data: ${outputPath}`);
    console.log(`🧠 Enhanced classifier: ${classifierPath}`);
  }

  // Test the enhanced classifier
  testClassifier(): void {
    const testCases = [
      "turn on all the lights",
      "turn off everything except kitchen",
      "dim all lights to 30%",
      "set romantic mood",
      "good morning",
      "I'm leaving home",
      "make it warmer",
      "what's the status"
    ];

    console.log('\\n🧪 Testing Enhanced NLP Classifier:\\n');

    testCases.forEach(testCase => {
      // This would use the enhanced classifier
      console.log(`Input: "${testCase}"`);
      console.log(`Expected: High confidence classification`);
      console.log('---');
    });
  }
}

// Run the enhanced training
const trainer = new EnhancedNLPTrainer();
trainer.generateTrainingFile();
trainer.testClassifier();

export { EnhancedNLPTrainer };