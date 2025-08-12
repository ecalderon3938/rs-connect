import * as natural from 'natural';
import nlp from 'compromise';
import { Logger } from '../utils/Logger';

export class EntityExtractor {
  private logger: Logger;
  private tokenizer: natural.WordTokenizer;
  private devicePatterns: RegExp[];
  private locationPatterns: RegExp[];

  constructor() {
    this.logger = new Logger('EntityExtractor');
    this.tokenizer = new natural.WordTokenizer();
    
    this.devicePatterns = [
      /(?:turn|switch|set|dim|brighten)\s+(?:the\s+)?(\w+(?:\s+\w+)?)\s+(?:light|lamp|chandelier)/gi,
      /(?:open|close|raise|lower)\s+(?:the\s+)?(\w+(?:\s+\w+)?)\s+(?:shade|blind|curtain)/gi,
      /(?:set|adjust)\s+(?:the\s+)?(\w+(?:\s+\w+)?)\s+(?:thermostat|temperature)/gi
    ];
    
    this.locationPatterns = [
      /(?:in|at|on)\s+(?:the\s+)?(\w+(?:\s+\w+)?)\s+(?:room|area|zone)/gi,
      /(?:bedroom|bathroom|kitchen|living room|dining room|office|garage|basement|attic)/gi
    ];
  }

  async initialize(): Promise<void> {
    this.logger.info('Entity extractor initialized');
  }

  async extract(text: string, intent: string): Promise<Record<string, any>> {
    const entities: Record<string, any> = {};
    
    const doc = nlp(text);
    
    entities.numbers = this.extractNumbers(doc);
    entities.percentages = this.extractPercentages(text);
    entities.colors = this.extractColors(doc);
    entities.times = this.extractTimes(doc);
    
    const deviceInfo = this.extractDeviceInfo(text);
    if (deviceInfo) {
      Object.assign(entities, deviceInfo);
    }
    
    const locationInfo = this.extractLocation(text);
    if (locationInfo) {
      entities.location = locationInfo;
    }
    
    const actionInfo = this.extractAction(text, intent);
    if (actionInfo) {
      entities.action = actionInfo;
    }
    
    const levelInfo = this.extractLevel(text);
    if (levelInfo !== null) {
      entities.level = levelInfo;
    }
    
    this.logger.debug('Extracted entities', { text, entities });
    return entities;
  }

  private extractNumbers(doc: any): number[] {
    const numbers: number[] = [];
    doc.numbers().forEach((num: any) => {
      const value = num.toNumber().out();
      if (value) numbers.push(parseFloat(value));
    });
    return numbers;
  }

  private extractPercentages(text: string): number[] {
    const percentages: number[] = [];
    const percentPattern = /(\d+(?:\.\d+)?)\s*%/g;
    let match;
    while ((match = percentPattern.exec(text)) !== null) {
      percentages.push(parseFloat(match[1]));
    }
    return percentages;
  }

  private extractColors(doc: any): string[] {
    const colors: string[] = [];
    const colorTerms = ['red', 'blue', 'green', 'yellow', 'white', 'warm', 'cool', 'daylight'];
    
    colorTerms.forEach(color => {
      if (doc.has(color)) {
        colors.push(color);
      }
    });
    
    return colors;
  }

  private extractTimes(doc: any): string[] {
    const times: string[] = [];
    try {
      if (doc.times) {
        doc.times().forEach((time: any) => {
          times.push(time.out('text'));
        });
      }
    } catch (error) {
      // Fallback time extraction using regex
      const text = doc.out('text');
      const timePattern = /\b(?:at\s+)?(\d{1,2}:\d{2}(?:\s*[ap]m)?)\b/gi;
      let match;
      while ((match = timePattern.exec(text)) !== null) {
        times.push(match[1]);
      }
    }
    return times;
  }

  private extractDeviceInfo(text: string): Record<string, any> | null {
    const lowerText = text.toLowerCase();
    
    if (lowerText.includes('light') || lowerText.includes('lamp')) {
      const match = lowerText.match(/(?:(\w+)\s+)?(?:light|lamp)/);
      if (match && match[1] && !['the', 'a', 'an'].includes(match[1])) {
        return { device: match[1], deviceType: 'light' };
      }
      return { deviceType: 'light' };
    }
    
    if (lowerText.includes('shade') || lowerText.includes('blind') || lowerText.includes('curtain')) {
      return { deviceType: 'shade' };
    }
    
    if (lowerText.includes('thermostat') || lowerText.includes('temperature')) {
      return { deviceType: 'thermostat' };
    }
    
    return null;
  }

  private extractLocation(text: string): string | null {
    const lowerText = text.toLowerCase();
    const locations = [
      'bedroom', 'bathroom', 'kitchen', 'living room', 'dining room',
      'office', 'garage', 'basement', 'attic', 'hallway', 'foyer',
      'master bedroom', 'guest room', 'family room'
    ];
    
    for (const location of locations) {
      if (lowerText.includes(location)) {
        return location;
      }
    }
    
    const match = lowerText.match(/(?:in|at)\s+(?:the\s+)?(\w+(?:\s+\w+)?)/);
    if (match && match[1]) {
      return match[1];
    }
    
    return null;
  }

  private extractAction(text: string, intent: string): string | null {
    const lowerText = text.toLowerCase();
    
    if (intent === 'control_light') {
      if (lowerText.includes('turn on') || lowerText.includes('switch on')) return 'on';
      if (lowerText.includes('turn off') || lowerText.includes('switch off')) return 'off';
      if (lowerText.includes('dim')) return 'dim';
      if (lowerText.includes('brighten')) return 'brighten';
      if (lowerText.includes('toggle')) return 'toggle';
    }
    
    if (intent === 'control_shade') {
      if (lowerText.includes('open') || lowerText.includes('raise')) return 'open';
      if (lowerText.includes('close') || lowerText.includes('lower')) return 'close';
      if (lowerText.includes('stop')) return 'stop';
    }
    
    return null;
  }

  private extractLevel(text: string): number | null {
    const percentages = this.extractPercentages(text);
    if (percentages.length > 0) {
      return percentages[0];
    }
    
    const lowerText = text.toLowerCase();
    if (lowerText.includes('half') || lowerText.includes('50')) return 50;
    if (lowerText.includes('quarter') || lowerText.includes('25')) return 25;
    if (lowerText.includes('three quarter') || lowerText.includes('75')) return 75;
    if (lowerText.includes('full') || lowerText.includes('100') || lowerText.includes('max')) return 100;
    if (lowerText.includes('min') || lowerText.includes('minimum')) return 10;
    
    return null;
  }
}