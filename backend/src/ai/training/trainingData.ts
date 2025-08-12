import { TrainingData } from '../types';

export const trainingData: TrainingData[] = [
  {
    intent: 'control_light',
    patterns: [
      'turn on the lights',
      'switch on the light',
      'lights on please',
      'turn off the lights',
      'switch off the light',
      'lights off',
      'dim the lights',
      'brighten the lights',
      'set lights to 50%',
      'turn on living room lights',
      'turn off bedroom light',
      'dim kitchen lights to 30%',
      'make the lights brighter',
      'make it darker',
      'toggle the lights',
      'can you turn on the chandelier',
      'please switch off all lights',
      'activate the lights',
      'deactivate the lights'
    ],
    responses: [
      "I've adjusted the lights for you.",
      "The lighting has been updated.",
      "Your lights are now set as requested."
    ],
    entities: ['device', 'action', 'level', 'location']
  },
  {
    intent: 'set_scene',
    patterns: [
      'set evening scene',
      'activate morning mode',
      'enable movie scene',
      'set the scene to evening',
      'activate away mode',
      'turn on party mode',
      'set dinner scene',
      'activate relax mode',
      'enable reading scene',
      'good morning scene',
      'good night scene',
      'romantic scene please',
      'work from home mode'
    ],
    responses: [
      "I've activated the {scene} scene for you.",
      "Your space is now set to {scene} mode.",
      "The {scene} scene has been enabled."
    ],
    entities: ['scene', 'location']
  },
  {
    intent: 'adjust_temperature',
    patterns: [
      'set temperature to 72',
      'make it warmer',
      'make it cooler',
      'increase temperature',
      'decrease temperature',
      'set thermostat to 68 degrees',
      'turn up the heat',
      'turn down the AC',
      'set the temperature to 75',
      'adjust temperature to 70',
      'its too hot',
      'its too cold',
      'change temperature to 72 degrees'
    ],
    responses: [
      "I've set the temperature to {temperature} degrees.",
      "The thermostat is now adjusted to {temperature}°.",
      "Temperature has been updated to {temperature}°."
    ],
    entities: ['temperature', 'mode', 'location']
  },
  {
    intent: 'control_shade',
    patterns: [
      'open the shades',
      'close the blinds',
      'raise the shades',
      'lower the blinds',
      'open living room shades',
      'close bedroom curtains',
      'set shades to 50%',
      'open all window coverings',
      'close all shades',
      'adjust the blinds',
      'let some light in',
      'block the sunlight',
      'privacy mode'
    ],
    responses: [
      "I've adjusted the shades for you.",
      "The window coverings have been updated.",
      "Your shades are now positioned as requested."
    ],
    entities: ['position', 'location', 'device']
  },
  {
    intent: 'query_status',
    patterns: [
      'what is the status',
      'are the lights on',
      'is the door locked',
      'what is the temperature',
      'check device status',
      'show me the current settings',
      'what lights are on',
      'which devices are active',
      'system status',
      'give me a status update',
      'how are things looking',
      'whats the current state'
    ],
    responses: [
      "Here's the current status: {status}",
      "Let me check that for you. {status}",
      "The current status shows: {status}"
    ],
    entities: ['device', 'location']
  },
  {
    intent: 'greeting',
    patterns: [
      'hello',
      'hi',
      'hey',
      'good morning',
      'good evening',
      'good afternoon',
      'hello rsa',
      'hi there',
      'hey rsa',
      'greetings'
    ],
    responses: [
      "Hello! How can I help you with your smart home today?",
      "Hi there! What can I do for you?",
      "Welcome! How may I assist you with your RS Connect devices?"
    ],
    entities: []
  },
  {
    intent: 'help',
    patterns: [
      'help',
      'what can you do',
      'show me commands',
      'how do I use this',
      'what are your capabilities',
      'list features',
      'what commands are available',
      'how does this work',
      'guide me',
      'i need help'
    ],
    responses: [
      "I can help you control lights, adjust temperature, manage shades, and activate scenes. Just tell me what you'd like to do!",
      "You can ask me to turn lights on/off, dim them, set scenes, adjust temperature, or control shades. What would you like to do?",
      "I'm here to help with your smart home. Try commands like 'turn on the lights' or 'set temperature to 72'."
    ],
    entities: []
  },
  {
    intent: 'technical_support',
    patterns: [
      'device not working',
      'connection issue',
      'troubleshoot',
      'something is wrong',
      'device offline',
      'not responding',
      'error message',
      'system problem',
      'cant connect',
      'device malfunction',
      'reset device',
      'fix connection'
    ],
    responses: [
      "I'll help you troubleshoot. Let me check the device status and connection.",
      "Let's diagnose the issue. I'm checking your device connections now.",
      "I understand there's a problem. Let me run some diagnostics."
    ],
    entities: ['device', 'error_type']
  },
  {
    intent: 'sales_inquiry',
    patterns: [
      'product information',
      'pricing',
      'what products do you offer',
      'tell me about your products',
      'product features',
      'compatibility',
      'which devices work with',
      'product recommendations',
      'what should I buy',
      'upgrade options'
    ],
    responses: [
      "I can provide information about our RS Connect compatible devices and solutions.",
      "Let me share details about our smart home products and their features.",
      "I'll help you find the right RS Connect solution for your needs."
    ],
    entities: ['product_type', 'feature']
  },
  {
    intent: 'goodbye',
    patterns: [
      'goodbye',
      'bye',
      'see you later',
      'exit',
      'quit',
      'thanks bye',
      'good night',
      'talk to you later',
      'signing off'
    ],
    responses: [
      "Goodbye! Feel free to return anytime you need assistance.",
      "Have a great day! I'll be here whenever you need help.",
      "See you later! Your smart home is in good hands."
    ],
    entities: []
  }
];