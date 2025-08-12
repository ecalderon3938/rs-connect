/**
 * Enhanced Voice Interface Component
 * Advanced voice control with NLP, conversation memory, and multi-step commands
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Alert,
  Modal,
  ScrollView,
} from 'react-native';
import { Button, Card, Chip, IconButton, ProgressBar } from 'react-native-paper';
import LinearGradient from 'expo-linear-gradient';
import { unifiedAI } from '../../services/ai';
import { ConversationContext, MultiStepCommand } from '../../services/ai/nlpService';

interface EnhancedVoiceInterfaceProps {
  onCommandExecuted?: (result: any) => void;
  onError?: (error: string) => void;
}

const EnhancedVoiceInterface: React.FC<EnhancedVoiceInterfaceProps> = ({
  onCommandExecuted,
  onError,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentTranscript, setCurrentTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [conversationContext, setConversationContext] = useState<ConversationContext | null>(null);
  const [multiStepCommand, setMultiStepCommand] = useState<MultiStepCommand | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [clarificationNeeded, setClarificationNeeded] = useState<any>(null);

  // Animation values
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const waveAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    initializeVoiceInterface();
    loadConversationHistory();
  }, []);

  useEffect(() => {
    if (isListening) {
      startPulseAnimation();
      startWaveAnimation();
    } else {
      stopAnimations();
    }
  }, [isListening]);

  const initializeVoiceInterface = async () => {
    try {
      // Initialize conversation context
      const context = await unifiedAI.nlp.startConversation('default-user');
      setConversationContext(context);

      // Set up voice event listeners
      unifiedAI.voice.on('speechStart', handleSpeechStart);
      unifiedAI.voice.on('speechResults', handleSpeechResults);
      unifiedAI.voice.on('speechEnd', handleSpeechEnd);
      unifiedAI.voice.on('speechError', handleSpeechError);
      unifiedAI.voice.on('speechPartialResults', handlePartialResults);
    } catch (error) {
      console.error('Failed to initialize voice interface:', error);
      onError?.('Failed to initialize voice recognition');
    }
  };

  const loadConversationHistory = async () => {
    try {
      const history = await unifiedAI.nlp.getConversationHistory(20);
      setConversationHistory(history);
    } catch (error) {
      console.error('Failed to load conversation history:', error);
    }
  };

  const startPulseAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  const startWaveAnimation = () => {
    Animated.loop(
      Animated.timing(waveAnim, {
        toValue: 1,
        duration: 2000,
        useNativeDriver: true,
      })
    ).start();
  };

  const stopAnimations = () => {
    pulseAnim.stopAnimation();
    waveAnim.stopAnimation();
    Animated.timing(pulseAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const handleSpeechStart = () => {
    setIsListening(true);
    setCurrentTranscript('');
    setResponse('');
  };

  const handlePartialResults = (transcript: string) => {
    setCurrentTranscript(transcript);
  };

  const handleSpeechResults = async (transcript: string) => {
    setCurrentTranscript(transcript);
    setIsProcessing(true);
    
    try {
      // Process with advanced NLP
      const result = await unifiedAI.nlp.processInput(transcript);
      
      setResponse(result.response);
      
      // Handle clarification if needed
      if (result.clarificationNeeded && result.intent.clarificationMessage) {
        setClarificationNeeded({
          question: result.intent.clarificationMessage,
          options: result.intent.contextualInfo?.ambiguousEntities || [],
        });
      }

      // Handle multi-step commands
      if (result.multiStepCommand) {
        setMultiStepCommand(result.multiStepCommand);
        Alert.alert(
          'Multi-Step Command',
          `I'll help you with: ${result.multiStepCommand.originalCommand}\nThis will take ${result.multiStepCommand.steps.length} steps.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Continue', onPress: () => continueMultiStepCommand() },
          ]
        );
      }

      // Update suggestions
      if (result.suggestions) {
        setSuggestions(result.suggestions);
      }

      // Update conversation context
      if (result.contextUpdated) {
        setConversationContext(unifiedAI.nlp.getCurrentContext());
      }

      onCommandExecuted?.(result);
      await loadConversationHistory();
    } catch (error) {
      console.error('Failed to process voice command:', error);
      setResponse('Sorry, I encountered an error processing your request.');
      onError?.('Failed to process voice command');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSpeechEnd = () => {
    setIsListening(false);
  };

  const handleSpeechError = (error: any) => {
    setIsListening(false);
    setIsProcessing(false);
    console.error('Speech recognition error:', error);
    onError?.(`Voice recognition error: ${error}`);
  };

  const startListening = async () => {
    try {
      await unifiedAI.voice.startListening();
    } catch (error) {
      console.error('Failed to start listening:', error);
      onError?.('Failed to start voice recognition');
    }
  };

  const stopListening = async () => {
    try {
      await unifiedAI.voice.stopListening();
    } catch (error) {
      console.error('Failed to stop listening:', error);
    }
  };

  const continueMultiStepCommand = async () => {
    if (!multiStepCommand) return;

    try {
      const result = await unifiedAI.nlp.continueMultiStepCommand(multiStepCommand.id);
      setResponse(result.stepResponse);
      
      if (result.isComplete) {
        setMultiStepCommand(null);
        Alert.alert('Complete', 'Multi-step command completed successfully!');
      } else if (result.nextStepPreview) {
        Alert.alert('Next Step', result.nextStepPreview);
      }
    } catch (error) {
      console.error('Failed to continue multi-step command:', error);
      setResponse('Failed to continue with the command.');
    }
  };

  const handleSuggestionPress = async (suggestion: string) => {
    try {
      setIsProcessing(true);
      const result = await unifiedAI.nlp.processInput(suggestion);
      setResponse(result.response);
      setCurrentTranscript(suggestion);
      onCommandExecuted?.(result);
      await loadConversationHistory();
    } catch (error) {
      console.error('Failed to process suggestion:', error);
      setResponse('Failed to process suggestion.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClarificationResponse = async (response: any) => {
    if (!clarificationNeeded) return;

    try {
      const result = await unifiedAI.nlp.respondToClarification(
        'current-clarification',
        response
      );
      setResponse(result.response);
      setClarificationNeeded(null);
    } catch (error) {
      console.error('Failed to handle clarification:', error);
      setResponse('Failed to process clarification.');
    }
  };

  const renderVoiceButton = () => {
    const buttonColor = isListening ? '#f44336' : isProcessing ? '#ff9800' : '#4CAF50';
    const buttonIcon = isListening ? 'microphone' : isProcessing ? 'cog' : 'microphone-outline';

    return (
      <View style={styles.voiceButtonContainer}>
        <Animated.View style={[{ transform: [{ scale: pulseAnim }] }]}>
          <TouchableOpacity
            style={[styles.voiceButton, { backgroundColor: buttonColor }]}
            onPress={isListening ? stopListening : startListening}
            disabled={isProcessing}
          >
            <LinearGradient
              colors={[buttonColor, buttonColor + '80']}
              style={styles.voiceButtonGradient}
            >
              <Animated.View style={[
                styles.voiceButtonContent,
                { opacity: waveAnim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }
              ]}>
                <Text style={styles.voiceButtonIcon}>🎤</Text>
              </Animated.View>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
        
        <Text style={styles.voiceStatus}>
          {isListening ? 'Listening...' : isProcessing ? 'Processing...' : 'Tap to speak'}
        </Text>
      </View>
    );
  };

  const renderConversationDisplay = () => (
    <Card style={styles.conversationCard}>
      <Card.Content>
        {currentTranscript ? (
          <View style={styles.transcriptSection}>
            <Text style={styles.transcriptLabel}>You said:</Text>
            <Text style={styles.transcriptText}>{currentTranscript}</Text>
          </View>
        ) : null}

        {response ? (
          <View style={styles.responseSection}>
            <Text style={styles.responseLabel}>RS Connect:</Text>
            <Text style={styles.responseText}>{response}</Text>
          </View>
        ) : null}

        {isProcessing && (
          <View style={styles.processingSection}>
            <ProgressBar indeterminate color="#2196F3" />
            <Text style={styles.processingText}>Processing your request...</Text>
          </View>
        )}
      </Card.Content>
    </Card>
  );

  const renderMultiStepProgress = () => {
    if (!multiStepCommand) return null;

    const progress = multiStepCommand.currentStep / multiStepCommand.steps.length;

    return (
      <Card style={styles.multiStepCard}>
        <Card.Title title="Multi-Step Command" subtitle={multiStepCommand.originalCommand} />
        <Card.Content>
          <ProgressBar progress={progress} color="#4CAF50" style={styles.stepProgress} />
          <Text style={styles.stepText}>
            Step {multiStepCommand.currentStep + 1} of {multiStepCommand.steps.length}
          </Text>
          <Text style={styles.currentStepText}>
            {multiStepCommand.steps[multiStepCommand.currentStep]?.description}
          </Text>
          <Button 
            mode="contained" 
            onPress={continueMultiStepCommand}
            style={styles.continueButton}
          >
            Continue
          </Button>
        </Card.Content>
      </Card>
    );
  };

  const renderSuggestions = () => {
    if (suggestions.length === 0) return null;

    return (
      <Card style={styles.suggestionsCard}>
        <Card.Title title="Suggestions" />
        <Card.Content>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {suggestions.map((suggestion, index) => (
              <Chip
                key={index}
                mode="outlined"
                onPress={() => handleSuggestionPress(suggestion)}
                style={styles.suggestionChip}
              >
                {suggestion}
              </Chip>
            ))}
          </ScrollView>
        </Card.Content>
      </Card>
    );
  };

  const renderClarificationModal = () => (
    <Modal
      visible={clarificationNeeded !== null}
      transparent
      animationType="slide"
      onRequestClose={() => setClarificationNeeded(null)}
    >
      <View style={styles.modalOverlay}>
        <Card style={styles.clarificationCard}>
          <Card.Title title="Clarification Needed" />
          <Card.Content>
            <Text style={styles.clarificationQuestion}>
              {clarificationNeeded?.question}
            </Text>
            {clarificationNeeded?.options.map((option: string, index: number) => (
              <Button
                key={index}
                mode="outlined"
                onPress={() => handleClarificationResponse(option)}
                style={styles.clarificationOption}
              >
                {option}
              </Button>
            ))}
          </Card.Content>
          <Card.Actions>
            <Button onPress={() => setClarificationNeeded(null)}>Cancel</Button>
          </Card.Actions>
        </Card>
      </View>
    </Modal>
  );

  const renderConversationHistory = () => (
    <Modal
      visible={showHistory}
      animationType="slide"
      onRequestClose={() => setShowHistory(false)}
    >
      <View style={styles.historyContainer}>
        <View style={styles.historyHeader}>
          <Text style={styles.historyTitle}>Conversation History</Text>
          <IconButton
            icon="close"
            onPress={() => setShowHistory(false)}
          />
        </View>
        <ScrollView style={styles.historyScroll}>
          {conversationHistory.map((message, index) => (
            <View key={index} style={styles.historyMessage}>
              <Text style={styles.historyTimestamp}>
                {new Date(message.timestamp).toLocaleTimeString()}
              </Text>
              <Text style={[
                styles.historyText,
                { color: message.type === 'user' ? '#2196F3' : '#333' }
              ]}>
                {message.type === 'user' ? 'You: ' : 'RS Connect: '}
                {message.content}
              </Text>
              {message.response && (
                <Text style={styles.historyResponse}>{message.response}</Text>
              )}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      {renderVoiceButton()}
      {renderConversationDisplay()}
      {renderMultiStepProgress()}
      {renderSuggestions()}
      
      <View style={styles.controls}>
        <Button
          mode="outlined"
          onPress={() => setShowHistory(true)}
          icon="history"
          style={styles.controlButton}
        >
          History
        </Button>
        <Button
          mode="outlined"
          onPress={loadConversationHistory}
          icon="refresh"
          style={styles.controlButton}
        >
          Refresh
        </Button>
      </View>

      {renderClarificationModal()}
      {renderConversationHistory()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f5f5f5',
  },
  voiceButtonContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  voiceButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  voiceButtonGradient: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  voiceButtonContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  voiceButtonIcon: {
    fontSize: 32,
  },
  voiceStatus: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '500',
    color: '#666',
  },
  conversationCard: {
    marginBottom: 16,
    elevation: 2,
  },
  transcriptSection: {
    marginBottom: 16,
  },
  transcriptLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2196F3',
    marginBottom: 4,
  },
  transcriptText: {
    fontSize: 16,
    color: '#333',
    fontStyle: 'italic',
  },
  responseSection: {
    marginBottom: 16,
  },
  responseLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4CAF50',
    marginBottom: 4,
  },
  responseText: {
    fontSize: 16,
    color: '#333',
  },
  processingSection: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  processingText: {
    marginTop: 8,
    fontSize: 14,
    color: '#666',
  },
  multiStepCard: {
    marginBottom: 16,
    elevation: 2,
  },
  stepProgress: {
    marginBottom: 8,
  },
  stepText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  currentStepText: {
    fontSize: 16,
    color: '#333',
    marginBottom: 16,
  },
  continueButton: {
    marginTop: 8,
  },
  suggestionsCard: {
    marginBottom: 16,
    elevation: 2,
  },
  suggestionChip: {
    marginRight: 8,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
  },
  controlButton: {
    flex: 1,
    marginHorizontal: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    padding: 16,
  },
  clarificationCard: {
    elevation: 8,
  },
  clarificationQuestion: {
    fontSize: 16,
    color: '#333',
    marginBottom: 16,
  },
  clarificationOption: {
    marginBottom: 8,
  },
  historyContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  historyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  historyScroll: {
    flex: 1,
    padding: 16,
  },
  historyMessage: {
    marginBottom: 16,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  historyTimestamp: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  historyText: {
    fontSize: 14,
    marginBottom: 4,
  },
  historyResponse: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic',
  },
});

export default EnhancedVoiceInterface;