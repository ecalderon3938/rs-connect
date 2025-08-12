import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { 
  Card, 
  Text, 
  Button, 
  Switch, 
  Chip,
  Portal,
  Modal,
  useTheme,
  Surface,
  IconButton,
  Divider,
  ProgressBar,
  FAB,
  Snackbar,
  Badge,
} from 'react-native-paper';
import { 
  AnyAdvancedDevice,
  AIIntegrationSettings,
  VoiceAssistantSettings,
  PredictiveMaintenanceSettings,
  CrossDeviceLearningSettings,
  EcosystemAnalysisSettings,
  PerformanceOptimizationSettings
} from '../../types/advanced-devices';
import LightingControl from './LightingControl';
import ClimateControl from './ClimateControl';
import SecurityControl from './SecurityControl';
import EntertainmentControl from './EntertainmentControl';
import { aiService, AIRecommendation } from '../../services/aiService';

interface AdvancedDeviceControlProps {
  device: AnyAdvancedDevice;
  onUpdate: (deviceId: string, updates: Partial<AnyAdvancedDevice>) => void;
  onCommand: (deviceId: string, command: string, params: any) => void;
  compact?: boolean;
}

const AdvancedDeviceControl: React.FC<AdvancedDeviceControlProps> = ({
  device,
  onUpdate,
  onCommand,
  compact = false,
}) => {
  const theme = useTheme();
  const [showAI, setShowAI] = useState(false);
  const [showVoiceConfig, setShowVoiceConfig] = useState(false);
  const [showMaintenance, setShowMaintenance] = useState(false);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [aiProcessing, setAiProcessing] = useState(false);
  const [deviceRecommendations, setDeviceRecommendations] = useState<AIRecommendation[]>([]);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);

  // Mock AI integration settings (would come from device in real implementation)
  const [aiSettings] = useState<AIIntegrationSettings>({
    voiceAssistant: {
      enabled: true,
      wakeWord: 'Hey RS Connect',
      language: 'en-US',
      personalizedVoice: true,
      contextualUnderstanding: true,
      proactiveRecommendations: true,
      privacyMode: false,
      offlineProcessing: true,
    },
    predictiveMaintenance: {
      enabled: true,
      alertThreshold: 7,
      automaticOrdering: false,
      serviceTechScheduling: true,
      performanceBaseline: true,
      usagePatternAnalysis: true,
    },
    crossDeviceLearning: {
      enabled: true,
      sharePatterns: true,
      privacyLevel: 'household',
      learningSpeed: 'moderate',
      manualOverride: true,
    },
    ecosystemAnalysis: {
      deviceInteractionMapping: true,
      bottleneckDetection: true,
      optimizationRecommendations: true,
      performanceBaseline: true,
      networkAnalysis: true,
    },
    performanceOptimization: {
      realtimeMonitoring: true,
      automaticTuning: true,
      resourceAllocation: true,
      priorityManagement: true,
      loadBalancing: true,
    },
  });

  useEffect(() => {
    loadDeviceRecommendations();
  }, [device.id]);

  // Load device-specific AI recommendations
  const loadDeviceRecommendations = async () => {
    try {
      setLoadingRecommendations(true);
      const allRecommendations = await aiService.getRecommendations();
      
      // Filter recommendations relevant to this device
      const deviceSpecificRecs = allRecommendations.filter(rec => 
        rec.devices.includes(device.id) || 
        rec.description.toLowerCase().includes(device.type.toLowerCase()) ||
        rec.description.toLowerCase().includes(device.name.toLowerCase())
      );
      
      setDeviceRecommendations(deviceSpecificRecs);
    } catch (error) {
      console.error('Error loading device recommendations:', error);
    } finally {
      setLoadingRecommendations(false);
    }
  };

  // Show notification helper
  const showNotification = (message: string) => {
    setSnackbarMessage(message);
    setSnackbarVisible(true);
  };

  // Execute AI recommendation
  const executeRecommendation = async (recommendation: AIRecommendation) => {
    try {
      Alert.alert(
        'Execute AI Recommendation',
        `Would you like to execute: "${recommendation.title}"?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Execute',
            onPress: async () => {
              try {
                for (const action of recommendation.actions) {
                  await onCommand(device.id, action.type, action.params);
                }
                showNotification('AI recommendation executed successfully');
                
                // Provide positive feedback to AI
                await aiService.trainWithFeedback(recommendation.id, 'positive');
              } catch (error) {
                showNotification('Failed to execute recommendation');
                
                // Provide negative feedback to AI
                await aiService.trainWithFeedback(recommendation.id, 'negative');
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('Execute recommendation error:', error);
    }
  };

  // AI voice assistant configuration
  const VoiceAssistantConfig: React.FC = () => (
    <Card style={styles.aiCard}>
      <Card.Content>
        <View style={styles.aiSectionHeader}>
          <Text variant="titleMedium">Voice Assistant</Text>
          <Switch
            value={aiSettings.voiceAssistant.enabled}
            onValueChange={(value) => {
              // Update voice assistant settings
              showNotification(value ? 'Voice assistant enabled' : 'Voice assistant disabled');
            }}
          />
        </View>

        {aiSettings.voiceAssistant.enabled && (
          <View style={styles.voiceContent}>
            <View style={styles.voiceStatus}>
              <View style={styles.statusIndicator}>
                <View style={[styles.statusDot, { backgroundColor: '#4CAF50' }]} />
                <Text variant="bodyMedium">Listening for "{aiSettings.voiceAssistant.wakeWord}"</Text>
              </View>
              <Chip compact icon="microphone" style={styles.voiceChip}>
                {aiSettings.voiceAssistant.language}
              </Chip>
            </View>

            <View style={styles.voiceFeatures}>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Personalized Voice</Text>
                <Switch value={aiSettings.voiceAssistant.personalizedVoice} onValueChange={() => {}} />
              </View>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Contextual Understanding</Text>
                <Switch value={aiSettings.voiceAssistant.contextualUnderstanding} onValueChange={() => {}} />
              </View>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Proactive Recommendations</Text>
                <Switch value={aiSettings.voiceAssistant.proactiveRecommendations} onValueChange={() => {}} />
              </View>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Privacy Mode</Text>
                <Switch value={aiSettings.voiceAssistant.privacyMode} onValueChange={() => {}} />
              </View>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Offline Processing</Text>
                <Switch value={aiSettings.voiceAssistant.offlineProcessing} onValueChange={() => {}} />
              </View>
            </View>

            <View style={styles.voiceCommands}>
              <Text variant="titleSmall" style={styles.commandsTitle}>Recent Voice Commands</Text>
              <Surface style={styles.commandCard}>
                <Text variant="bodySmall">"Turn on living room lights to 75%"</Text>
                <Text variant="bodySmall" style={styles.commandTime}>2 minutes ago</Text>
              </Surface>
              <Surface style={styles.commandCard}>
                <Text variant="bodySmall">"Set temperature to 72 degrees"</Text>
                <Text variant="bodySmall" style={styles.commandTime}>5 minutes ago</Text>
              </Surface>
              <Surface style={styles.commandCard}>
                <Text variant="bodySmall">"Activate movie night scene"</Text>
                <Text variant="bodySmall" style={styles.commandTime}>1 hour ago</Text>
              </Surface>
            </View>
          </View>
        )}
      </Card.Content>
    </Card>
  );

  // Predictive maintenance display
  const PredictiveMaintenance: React.FC = () => (
    <Card style={styles.aiCard}>
      <Card.Content>
        <View style={styles.aiSectionHeader}>
          <Text variant="titleMedium">Predictive Maintenance</Text>
          <Switch
            value={aiSettings.predictiveMaintenance.enabled}
            onValueChange={(value) => {
              showNotification(value ? 'Predictive maintenance enabled' : 'Predictive maintenance disabled');
            }}
          />
        </View>

        {aiSettings.predictiveMaintenance.enabled && (
          <View style={styles.maintenanceContent}>
            {/* Health score */}
            <View style={styles.healthSection}>
              <Text variant="titleSmall">Device Health Score</Text>
              <View style={styles.healthDisplay}>
                <ProgressBar
                  progress={device.maintenanceSchedule?.healthScore ? device.maintenanceSchedule.healthScore / 100 : 0.95}
                  color={device.maintenanceSchedule?.healthScore && device.maintenanceSchedule.healthScore > 80 ? '#4CAF50' : '#FF9800'}
                  style={styles.healthProgress}
                />
                <Text variant="headlineSmall" style={styles.healthScore}>
                  {device.maintenanceSchedule?.healthScore || 95}/100
                </Text>
              </View>
            </View>

            {/* Predictive insights */}
            <View style={styles.predictiveInsights}>
              <Text variant="titleSmall">AI Insights</Text>
              <Surface style={styles.insightCard}>
                <View style={styles.insightHeader}>
                  <IconButton icon="lightbulb-outline" size={20} />
                  <Text variant="bodyMedium">Performance Optimization</Text>
                </View>
                <Text variant="bodySmall">
                  Based on usage patterns, consider adjusting fan speed during peak hours to reduce wear.
                </Text>
              </Surface>
              
              <Surface style={styles.insightCard}>
                <View style={styles.insightHeader}>
                  <IconButton icon="calendar-clock" size={20} />
                  <Text variant="bodyMedium">Maintenance Prediction</Text>
                </View>
                <Text variant="bodySmall">
                  Filter replacement recommended in 23 days based on air quality trends.
                </Text>
              </Surface>
            </View>

            {/* Maintenance settings */}
            <View style={styles.maintenanceSettings}>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Automatic Parts Ordering</Text>
                <Switch value={aiSettings.predictiveMaintenance.automaticOrdering} onValueChange={() => {}} />
              </View>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Service Tech Scheduling</Text>
                <Switch value={aiSettings.predictiveMaintenance.serviceTechScheduling} onValueChange={() => {}} />
              </View>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Usage Pattern Analysis</Text>
                <Switch value={aiSettings.predictiveMaintenance.usagePatternAnalysis} onValueChange={() => {}} />
              </View>
            </View>
          </View>
        )}
      </Card.Content>
    </Card>
  );

  // Cross-device learning
  const CrossDeviceLearning: React.FC = () => (
    <Card style={styles.aiCard}>
      <Card.Content>
        <View style={styles.aiSectionHeader}>
          <Text variant="titleMedium">Cross-Device Learning</Text>
          <Switch
            value={aiSettings.crossDeviceLearning.enabled}
            onValueChange={(value) => {
              showNotification(value ? 'Cross-device learning enabled' : 'Cross-device learning disabled');
            }}
          />
        </View>

        {aiSettings.crossDeviceLearning.enabled && (
          <View style={styles.learningContent}>
            <View style={styles.learningStats}>
              <View style={styles.learningStat}>
                <Text variant="bodySmall">Patterns Learned</Text>
                <Text variant="titleMedium">47</Text>
              </View>
              <View style={styles.learningStat}>
                <Text variant="bodySmall">Accuracy</Text>
                <Text variant="titleMedium">92%</Text>
              </View>
              <View style={styles.learningStat}>
                <Text variant="bodySmall">Energy Saved</Text>
                <Text variant="titleMedium">18%</Text>
              </View>
            </View>

            <View style={styles.learningInsights}>
              <Text variant="titleSmall">Recent Learnings</Text>
              <Surface style={styles.learningCard}>
                <Text variant="bodySmall">
                  🧠 When bedroom lights dim, living room TV volume automatically decreases
                </Text>
              </Surface>
              <Surface style={styles.learningCard}>
                <Text variant="bodySmall">
                  🧠 Thermostat adjusts 30 minutes before typical arrival time
                </Text>
              </Surface>
              <Surface style={styles.learningCard}>
                <Text variant="bodySmall">
                  🧠 Security system arms when all lights turn off after 11 PM
                </Text>
              </Surface>
            </View>

            <View style={styles.learningSettings}>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Share Patterns</Text>
                <Switch value={aiSettings.crossDeviceLearning.sharePatterns} onValueChange={() => {}} />
              </View>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Manual Override</Text>
                <Switch value={aiSettings.crossDeviceLearning.manualOverride} onValueChange={() => {}} />
              </View>
            </View>
          </View>
        )}
      </Card.Content>
    </Card>
  );

  // Performance optimization
  const PerformanceOptimization: React.FC = () => (
    <Card style={styles.aiCard}>
      <Card.Content>
        <View style={styles.aiSectionHeader}>
          <Text variant="titleMedium">Performance Optimization</Text>
          <Button
            mode="outlined"
            compact
            icon="auto-fix"
            onPress={() => {
              setAiProcessing(true);
              setTimeout(() => {
                setAiProcessing(false);
                showNotification('Performance optimization complete');
              }, 3000);
            }}
          >
            Optimize Now
          </Button>
        </View>

        <View style={styles.performanceContent}>
          <View style={styles.performanceMetrics}>
            <View style={styles.performanceMetric}>
              <Text variant="bodySmall">Response Time</Text>
              <Text variant="titleMedium">125ms</Text>
              <ProgressBar progress={0.8} color="#4CAF50" style={styles.metricProgress} />
            </View>
            <View style={styles.performanceMetric}>
              <Text variant="bodySmall">Reliability</Text>
              <Text variant="titleMedium">99.2%</Text>
              <ProgressBar progress={0.992} color="#4CAF50" style={styles.metricProgress} />
            </View>
            <View style={styles.performanceMetric}>
              <Text variant="bodySmall">Efficiency</Text>
              <Text variant="titleMedium">87%</Text>
              <ProgressBar progress={0.87} color="#4CAF50" style={styles.metricProgress} />
            </View>
          </View>

          <View style={styles.optimizationFeatures}>
            <View style={styles.featureRow}>
              <Text variant="bodyMedium">Real-time Monitoring</Text>
              <Switch value={aiSettings.performanceOptimization.realtimeMonitoring} onValueChange={() => {}} />
            </View>
            <View style={styles.featureRow}>
              <Text variant="bodyMedium">Automatic Tuning</Text>
              <Switch value={aiSettings.performanceOptimization.automaticTuning} onValueChange={() => {}} />
            </View>
            <View style={styles.featureRow}>
              <Text variant="bodyMedium">Load Balancing</Text>
              <Switch value={aiSettings.performanceOptimization.loadBalancing} onValueChange={() => {}} />
            </View>
          </View>

          {aiProcessing && (
            <View style={styles.processingIndicator}>
              <ProgressBar indeterminate color={theme.colors.primary} />
              <Text variant="bodySmall" style={styles.processingText}>
                AI optimizing performance...
              </Text>
            </View>
          )}
        </View>
      </Card.Content>
    </Card>
  );

  // AI Recommendations component
  const AIRecommendations: React.FC = () => (
    <Card style={styles.aiCard}>
      <Card.Content>
        <View style={styles.aiSectionHeader}>
          <Text variant="titleMedium">AI Recommendations</Text>
          <View style={styles.recommendationsBadge}>
            {deviceRecommendations.length > 0 && (
              <Badge size={20}>{deviceRecommendations.length}</Badge>
            )}
            <Button
              mode="text"
              compact
              onPress={loadDeviceRecommendations}
              loading={loadingRecommendations}
            >
              Refresh
            </Button>
          </View>
        </View>

        {loadingRecommendations ? (
          <View style={styles.loadingContainer}>
            <ProgressBar indeterminate color={theme.colors.primary} />
            <Text variant="bodySmall" style={styles.loadingText}>
              Loading AI recommendations...
            </Text>
          </View>
        ) : deviceRecommendations.length > 0 ? (
          <View style={styles.recommendationsContent}>
            {deviceRecommendations.map((rec) => (
              <Surface key={rec.id} style={styles.recommendationCard}>
                <View style={styles.recommendationHeader}>
                  <View style={styles.recommendationTitleRow}>
                    <IconButton
                      icon={
                        rec.type === 'automation' ? 'robot' :
                        rec.type === 'optimization' ? 'tune' :
                        rec.type === 'pattern' ? 'brain' : 'alert'
                      }
                      size={20}
                      iconColor={
                        rec.priority === 'high' ? theme.colors.error :
                        rec.priority === 'medium' ? theme.colors.primary :
                        theme.colors.outline
                      }
                    />
                    <View style={styles.recommendationInfo}>
                      <Text variant="bodyMedium" style={styles.recommendationTitle}>
                        {rec.title}
                      </Text>
                      <Text variant="bodySmall" style={styles.recommendationType}>
                        {rec.type.toUpperCase()}
                      </Text>
                    </View>
                    <Text variant="labelSmall" style={[
                      styles.confidenceScore,
                      { color: rec.confidence > 0.8 ? '#4CAF50' : '#FF9800' }
                    ]}>
                      {Math.round(rec.confidence * 100)}%
                    </Text>
                  </View>
                  
                  <Text variant="bodySmall" style={styles.recommendationDescription}>
                    {rec.description}
                  </Text>
                </View>

                <View style={styles.recommendationActions}>
                  <Button
                    mode="outlined"
                    compact
                    onPress={() => executeRecommendation(rec)}
                    style={styles.executeButton}
                  >
                    Execute
                  </Button>
                  <Button
                    mode="text"
                    compact
                    onPress={() => aiService.trainWithFeedback(rec.id, 'negative')}
                    style={styles.dismissButton}
                  >
                    Dismiss
                  </Button>
                </View>
              </Surface>
            ))}
          </View>
        ) : (
          <View style={styles.noRecommendationsContainer}>
            <IconButton icon="lightbulb-outline" size={32} />
            <Text variant="bodyMedium">No AI recommendations available</Text>
            <Text variant="bodySmall" style={styles.noRecommendationsSubtext}>
              AI will learn your usage patterns and provide suggestions
            </Text>
          </View>
        )}
      </Card.Content>
    </Card>
  );

  // Render the appropriate device control based on type
  const renderDeviceControl = () => {
    switch (device.type) {
      case 'advanced_lighting':
        return (
          <LightingControl
            device={device as any}
            onUpdate={onUpdate}
            onCommand={onCommand}
            compact={compact}
          />
        );
      case 'advanced_climate':
        return (
          <ClimateControl
            device={device as any}
            onUpdate={onUpdate}
            onCommand={onCommand}
            compact={compact}
          />
        );
      case 'advanced_security':
        return (
          <SecurityControl
            device={device as any}
            onUpdate={onUpdate}
            onCommand={onCommand}
            compact={compact}
          />
        );
      case 'advanced_entertainment':
        return (
          <EntertainmentControl
            device={device as any}
            onUpdate={onUpdate}
            onCommand={onCommand}
            compact={compact}
          />
        );
      default:
        return (
          <Card style={styles.unknownDevice}>
            <Card.Content>
              <Text variant="bodyMedium">Unknown device type: {device.type}</Text>
            </Card.Content>
          </Card>
        );
    }
  };

  if (compact) {
    return renderDeviceControl();
  }

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Main device control */}
        {renderDeviceControl()}

        {/* AI Integration section */}
        <Card style={styles.aiIntegrationCard}>
          <Card.Content>
            <View style={styles.aiHeader}>
              <Text variant="headlineSmall">AI Integration</Text>
              <Chip icon="brain" style={styles.aiStatusChip}>
                {device.aiLearningEnabled ? 'Active' : 'Inactive'}
              </Chip>
            </View>

            <View style={styles.aiQuickActions}>
              <Button
                mode="outlined"
                compact
                icon="lightbulb"
                onPress={() => setShowRecommendations(true)}
                style={styles.aiActionButton}
              >
                <View style={styles.buttonWithBadge}>
                  Recommendations
                  {deviceRecommendations.length > 0 && (
                    <Badge size={16} style={styles.actionBadge}>
                      {deviceRecommendations.length}
                    </Badge>
                  )}
                </View>
              </Button>
              <Button
                mode="outlined"
                compact
                icon="microphone"
                onPress={() => setShowVoiceConfig(true)}
                style={styles.aiActionButton}
              >
                Voice
              </Button>
              <Button
                mode="outlined"
                compact
                icon="brain"
                onPress={() => setShowAI(true)}
                style={styles.aiActionButton}
              >
                AI Features
              </Button>
            </View>
          </Card.Content>
        </Card>
      </ScrollView>

      {/* AI Features FAB */}
      <FAB
        icon="brain"
        style={styles.aiFab}
        onPress={() => setShowAI(true)}
        label="AI"
      />

      {/* AI Recommendations Modal */}
      <Portal>
        <Modal
          visible={showRecommendations}
          onDismiss={() => setShowRecommendations(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <ScrollView>
            <AIRecommendations />
            <Button 
              mode="outlined" 
              onPress={() => setShowRecommendations(false)}
              style={styles.modalCloseButton}
            >
              Close
            </Button>
          </ScrollView>
        </Modal>
      </Portal>

      {/* AI Features Modal */}
      <Portal>
        <Modal
          visible={showAI}
          onDismiss={() => setShowAI(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <ScrollView>
            <AIRecommendations />
            <VoiceAssistantConfig />
            <PredictiveMaintenance />
            <CrossDeviceLearning />
            <PerformanceOptimization />
            
            <Button 
              mode="outlined" 
              onPress={() => setShowAI(false)}
              style={styles.modalCloseButton}
            >
              Close
            </Button>
          </ScrollView>
        </Modal>
      </Portal>

      {/* Voice Configuration Modal */}
      <Portal>
        <Modal
          visible={showVoiceConfig}
          onDismiss={() => setShowVoiceConfig(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <VoiceAssistantConfig />
          <Button 
            mode="outlined" 
            onPress={() => setShowVoiceConfig(false)}
            style={styles.modalCloseButton}
          >
            Close
          </Button>
        </Modal>
      </Portal>

      {/* Maintenance Modal */}
      <Portal>
        <Modal
          visible={showMaintenance}
          onDismiss={() => setShowMaintenance(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <PredictiveMaintenance />
          <Button 
            mode="outlined" 
            onPress={() => setShowMaintenance(false)}
            style={styles.modalCloseButton}
          >
            Close
          </Button>
        </Modal>
      </Portal>

      {/* Snackbar for notifications */}
      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={3000}
      >
        {snackbarMessage}
      </Snackbar>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  unknownDevice: {
    marginBottom: 16,
  },
  aiIntegrationCard: {
    marginBottom: 16,
  },
  aiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  aiStatusChip: {
    backgroundColor: '#e3f2fd',
  },
  aiQuickActions: {
    flexDirection: 'row',
    gap: 12,
  },
  aiActionButton: {
    flex: 1,
  },
  aiFab: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    backgroundColor: '#1976D2',
  },
  modalContainer: {
    margin: 20,
    maxHeight: '90%',
  },
  modalCloseButton: {
    marginTop: 20,
  },
  aiCard: {
    marginBottom: 16,
  },
  aiSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  voiceContent: {
    gap: 16,
  },
  voiceStatus: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  voiceChip: {
    backgroundColor: '#e8f5e8',
  },
  voiceFeatures: {
    gap: 12,
  },
  featureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  voiceCommands: {
    marginTop: 16,
  },
  commandsTitle: {
    marginBottom: 8,
  },
  commandCard: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  commandTime: {
    opacity: 0.7,
    marginTop: 4,
  },
  maintenanceContent: {
    gap: 16,
  },
  healthSection: {
    alignItems: 'center',
  },
  healthDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 8,
    width: '100%',
  },
  healthProgress: {
    flex: 1,
    height: 8,
  },
  healthScore: {
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  predictiveInsights: {
    gap: 12,
  },
  insightCard: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  maintenanceSettings: {
    gap: 12,
  },
  learningContent: {
    gap: 16,
  },
  learningStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  learningStat: {
    alignItems: 'center',
    flex: 1,
  },
  learningInsights: {
    gap: 12,
  },
  learningCard: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  learningSettings: {
    gap: 12,
  },
  performanceContent: {
    gap: 16,
  },
  performanceMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  performanceMetric: {
    alignItems: 'center',
    flex: 1,
  },
  metricProgress: {
    width: 60,
    marginTop: 8,
  },
  optimizationFeatures: {
    gap: 12,
  },
  processingIndicator: {
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  processingText: {
    opacity: 0.7,
  },
  buttonWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionBadge: {
    backgroundColor: '#FF6B35',
  },
  recommendationsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingContainer: {
    alignItems: 'center',
    padding: 20,
    gap: 12,
  },
  loadingText: {
    opacity: 0.7,
  },
  recommendationsContent: {
    gap: 12,
  },
  recommendationCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  recommendationHeader: {
    marginBottom: 12,
  },
  recommendationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  recommendationInfo: {
    flex: 1,
    marginLeft: 8,
  },
  recommendationTitle: {
    fontWeight: '600',
    marginBottom: 2,
  },
  recommendationType: {
    opacity: 0.7,
    fontSize: 11,
  },
  confidenceScore: {
    fontWeight: '600',
    marginLeft: 8,
  },
  recommendationDescription: {
    lineHeight: 18,
    opacity: 0.8,
    marginLeft: 40,
  },
  recommendationActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
  },
  executeButton: {
    minWidth: 80,
  },
  dismissButton: {
    minWidth: 80,
  },
  noRecommendationsContainer: {
    alignItems: 'center',
    padding: 32,
    gap: 8,
  },
  noRecommendationsSubtext: {
    opacity: 0.7,
    textAlign: 'center',
    marginTop: 4,
  },
});

export default AdvancedDeviceControl;