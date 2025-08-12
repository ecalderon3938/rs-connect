import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Dimensions, Alert } from 'react-native';
import { 
  Card, 
  Text, 
  FAB, 
  useTheme,
  Surface,
  IconButton,
  Button,
  Portal,
  Modal,
  ActivityIndicator,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Home, Room, Device } from '../../types';
import { apiService } from '../../services/api';
import { aiService, AIRecommendation } from '../../services/aiService';
import AnimatedFloorPlan from '../../components/FloorPlan/AnimatedFloorPlan';
import AIInsightsPanel from '../../components/AI/AIInsightsPanel';

const HomeScreen: React.FC = () => {
  const [homes, setHomes] = useState<Home[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedHome, setSelectedHome] = useState<Home | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | 'list'>('3d');
  const [isListening, setIsListening] = useState(false);
  const [voiceResult, setVoiceResult] = useState<string>('');
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [showAIInsights, setShowAIInsights] = useState(false);
  const theme = useTheme();
  
  const screenWidth = Dimensions.get('window').width;

  useEffect(() => {
    loadHomes();
    loadRecommendations();
    setupVoiceListeners();

    return () => {
      cleanupVoiceListeners();
    };
  }, []);

  const setupVoiceListeners = () => {
    aiService.on('speechStart', () => {
      setIsListening(true);
      setVoiceResult('');
    });

    aiService.on('speechEnd', () => {
      setIsListening(false);
    });

    aiService.on('speechResults', (result: string) => {
      setVoiceResult(result);
    });

    aiService.on('commandProcessed', (result: any) => {
      setIsProcessingVoice(false);
      setShowVoiceModal(false);
      
      if (result.success) {
        Alert.alert('Command Executed', result.response);
        // Refresh home data to reflect changes
        loadHomes();
      } else {
        Alert.alert('Command Failed', 'Could not process your command');
      }
    });

    aiService.on('commandError', (error: any) => {
      setIsProcessingVoice(false);
      setShowVoiceModal(false);
      Alert.alert('Voice Command Error', 'Failed to process voice command');
    });
  };

  const cleanupVoiceListeners = () => {
    aiService.off('speechStart', () => {});
    aiService.off('speechEnd', () => {});
    aiService.off('speechResults', () => {});
    aiService.off('commandProcessed', () => {});
    aiService.off('commandError', () => {});
  };

  const loadHomes = async () => {
    try {
      const homeData = await apiService.getHomes();
      setHomes(homeData);
      if (homeData.length > 0) {
        setSelectedHome(homeData[0]); // Select first home by default
      }
    } catch (error) {
      console.error('Error loading homes:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadRecommendations = async () => {
    try {
      const recs = await aiService.getRecommendations();
      setRecommendations(recs);
    } catch (error) {
      console.error('Error loading recommendations:', error);
    }
  };

  const handleVoiceCommand = async () => {
    try {
      const isAvailable = await aiService.isAvailable();
      if (!isAvailable) {
        Alert.alert('Voice Recognition', 'Voice recognition is not available on this device');
        return;
      }

      setShowVoiceModal(true);
      setVoiceResult('');
      setIsProcessingVoice(false);

      await aiService.startListening();
    } catch (error) {
      console.error('Voice command error:', error);
      Alert.alert('Voice Error', 'Failed to start voice recognition');
      setShowVoiceModal(false);
    }
  };

  const stopVoiceCommand = async () => {
    try {
      await aiService.stopListening();
      if (voiceResult) {
        setIsProcessingVoice(true);
        // The voice command will be automatically processed via the event listener
      } else {
        setShowVoiceModal(false);
      }
    } catch (error) {
      console.error('Stop voice error:', error);
      setShowVoiceModal(false);
    }
  };

  const cancelVoiceCommand = async () => {
    try {
      await aiService.cancelListening();
      setShowVoiceModal(false);
      setVoiceResult('');
      setIsProcessingVoice(false);
    } catch (error) {
      console.error('Cancel voice error:', error);
      setShowVoiceModal(false);
    }
  };

  const handleRoomPress = (roomId: string) => {
    if (!selectedHome) return;
    const room = selectedHome.rooms.find(r => r.id === roomId);
    if (room) {
      Alert.alert(
        room.name,
        `${room.devices.length} devices in this room`,
        [
          { text: 'OK', style: 'default' },
          { text: 'View Devices', onPress: () => setViewMode('list') },
        ]
      );
    }
  };

  const handleDevicePress = async (deviceId: string) => {
    try {
      const device = selectedHome?.rooms
        .flatMap(room => room.devices)
        .find(d => d.id === deviceId);
      
      if (!device) return;

      // Toggle device state
      if (device.type === 'light' || device.type === 'switch') {
        const newState = !device.properties.isOn;
        await apiService.controlDevice(device.id, { isOn: newState });
        
        // Update local state
        setSelectedHome(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            rooms: prev.rooms.map(room => ({
              ...room,
              devices: room.devices.map(d => 
                d.id === deviceId 
                  ? { ...d, properties: { ...d.properties, isOn: newState } }
                  : d
              )
            }))
          };
        });
      }
      
      Alert.alert(
        device.name,
        `Type: ${device.type}\nStatus: ${device.isOnline ? 'Online' : 'Offline'}`,
        [{ text: 'OK' }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to control device');
    }
  };

  const renderDevice = (device: Device) => (
    <Surface key={device.id} style={styles.deviceCard}>
      <View style={styles.deviceHeader}>
        <IconButton
          icon={device.type === 'light' ? 'lightbulb' : 'thermostat'}
          size={24}
          iconColor={device.isOnline ? theme.colors.primary : theme.colors.outline}
        />
        <View style={styles.deviceInfo}>
          <Text variant="bodyMedium">{device.name}</Text>
          <Text variant="bodySmall" style={{ color: theme.colors.outline }}>
            {device.isOnline ? 'Online' : 'Offline'}
          </Text>
        </View>
      </View>
    </Surface>
  );

  const renderRoom = (room: Room) => (
    <Card key={room.id} style={styles.roomCard}>
      <Card.Content>
        <Text variant="titleMedium" style={styles.roomTitle}>
          {room.name}
        </Text>
        <Text variant="bodySmall" style={styles.deviceCount}>
          {room.devices.length} devices
        </Text>
        <View style={styles.devicesContainer}>
          {room.devices.map(renderDevice)}
        </View>
      </Card.Content>
    </Card>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.centered}>
          <Text>Loading home data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!selectedHome) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.centered}>
          <Text variant="titleMedium">No homes available</Text>
          <Text variant="bodyMedium" style={{ marginTop: 8 }}>
            Add a home to get started with RS Connect
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <Surface style={styles.header}>
          <View style={styles.headerContent}>
            <View>
              <Text variant="headlineMedium">Welcome Home</Text>
              <Text variant="bodyMedium" style={{ color: theme.colors.outline }}>
                {selectedHome.name} • {selectedHome.address}
              </Text>
            </View>
            
            <View style={styles.headerActions}>
              <Button
                mode="outlined"
                compact
                icon="brain"
                onPress={() => setShowAIInsights(true)}
                style={styles.aiInsightsButton}
              >
                AI Insights
              </Button>
              
              <View style={styles.viewModeButtons}>
                <Button
                  mode={viewMode === '3d' ? 'contained' : 'outlined'}
                  compact
                  onPress={() => setViewMode('3d')}
                  style={styles.viewModeButton}
                >
                  3D
                </Button>
                <Button
                  mode={viewMode === 'list' ? 'contained' : 'outlined'}
                  compact
                  onPress={() => setViewMode('list')}
                  style={styles.viewModeButton}
                >
                  List
                </Button>
              </View>
            </View>
          </View>
        </Surface>

        {/* 3D Floor Plan View */}
        {viewMode === '3d' && (
          <Card style={styles.floorPlanCard}>
            <Card.Content style={styles.floorPlanContent}>
              <Text variant="titleMedium" style={styles.floorPlanTitle}>
                Interactive Floor Plan
              </Text>
              <Text variant="bodySmall" style={styles.floorPlanSubtitle}>
                Tap rooms and devices to interact
              </Text>
              
              <AnimatedFloorPlan
                rooms={selectedHome.rooms}
                onRoomPress={handleRoomPress}
                onDevicePress={handleDevicePress}
                screenWidth={screenWidth - 32}
                screenHeight={350}
                enableVoiceControl={true}
              />
            </Card.Content>
          </Card>
        )}

        {/* List View */}
        {viewMode === 'list' && selectedHome.rooms.map(renderRoom)}

        {/* AI Recommendations */}
        {recommendations.length > 0 && (
          <Surface style={styles.recommendationsCard}>
            <View style={styles.recommendationsHeader}>
              <Text variant="titleMedium" style={styles.recommendationsTitle}>
                AI Recommendations
              </Text>
              <Button
                mode="text"
                onPress={() => setShowRecommendations(!showRecommendations)}
                compact
              >
                {showRecommendations ? 'Hide' : 'Show'} ({recommendations.length})
              </Button>
            </View>
            
            {showRecommendations && (
              <View style={styles.recommendationsList}>
                {recommendations.slice(0, 3).map((rec) => (
                  <Surface key={rec.id} style={styles.recommendationItem}>
                    <View style={styles.recommendationContent}>
                      <Text variant="bodyMedium" style={styles.recommendationTitle}>
                        {rec.title}
                      </Text>
                      <Text variant="bodySmall" style={styles.recommendationDescription}>
                        {rec.description}
                      </Text>
                      <View style={styles.recommendationFooter}>
                        <Text variant="labelSmall" style={styles.recommendationConfidence}>
                          {Math.round(rec.confidence * 100)}% confidence
                        </Text>
                        <Text variant="labelSmall" style={[
                          styles.recommendationPriority,
                          { color: rec.priority === 'high' ? theme.colors.error : 
                                   rec.priority === 'medium' ? theme.colors.primary : 
                                   theme.colors.outline }
                        ]}>
                          {rec.priority.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                  </Surface>
                ))}
              </View>
            )}
          </Surface>
        )}

        {/* Home Statistics */}
        <Surface style={styles.statsCard}>
          <Text variant="titleMedium" style={styles.statsTitle}>
            Home Statistics
          </Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text variant="headlineSmall" style={{ color: theme.colors.primary }}>
                {selectedHome.rooms.length}
              </Text>
              <Text variant="bodySmall">Rooms</Text>
            </View>
            <View style={styles.statItem}>
              <Text variant="headlineSmall" style={{ color: theme.colors.secondary }}>
                {selectedHome.rooms.reduce((total, room) => total + room.devices.length, 0)}
              </Text>
              <Text variant="bodySmall">Devices</Text>
            </View>
            <View style={styles.statItem}>
              <Text variant="headlineSmall" style={{ color: theme.colors.tertiary }}>
                {selectedHome.rooms
                  .flatMap(room => room.devices)
                  .filter(device => device.isOnline).length}
              </Text>
              <Text variant="bodySmall">Online</Text>
            </View>
          </View>
        </Surface>
      </ScrollView>

      {/* Voice Command FAB */}
      <FAB
        icon="microphone"
        style={[styles.voiceFab, { backgroundColor: theme.colors.secondary }]}
        onPress={handleVoiceCommand}
        mode="elevated"
      />

      {/* Add Device FAB */}
      <FAB
        icon="plus"
        style={styles.fab}
        onPress={() => {
          Alert.alert('Add Device', 'Device discovery feature coming soon!');
        }}
      />

      {/* Voice Command Modal */}
      <Portal>
        <Modal visible={showVoiceModal} onDismiss={cancelVoiceCommand} contentContainerStyle={styles.voiceModal}>
          <Surface style={styles.voiceModalContent}>
            <View style={styles.voiceModalHeader}>
              <Text variant="headlineSmall">Voice Command</Text>
              <IconButton icon="close" onPress={cancelVoiceCommand} />
            </View>

            <View style={styles.voiceIndicator}>
              {isListening && (
                <View style={styles.listeningIndicator}>
                  <ActivityIndicator size="large" color={theme.colors.primary} />
                  <Text variant="bodyLarge" style={styles.listeningText}>
                    Listening...
                  </Text>
                </View>
              )}

              {!isListening && !isProcessingVoice && (
                <View style={styles.waitingIndicator}>
                  <IconButton
                    icon="microphone"
                    size={48}
                    iconColor={theme.colors.primary}
                    onPress={handleVoiceCommand}
                  />
                  <Text variant="bodyMedium">Tap to speak</Text>
                </View>
              )}

              {isProcessingVoice && (
                <View style={styles.processingIndicator}>
                  <ActivityIndicator size="large" color={theme.colors.secondary} />
                  <Text variant="bodyLarge" style={styles.processingText}>
                    Processing command...
                  </Text>
                </View>
              )}
            </View>

            {voiceResult && (
              <View style={styles.voiceResult}>
                <Text variant="labelMedium" style={styles.voiceResultLabel}>
                  You said:
                </Text>
                <Text variant="bodyMedium" style={styles.voiceResultText}>
                  "{voiceResult}"
                </Text>
              </View>
            )}

            <View style={styles.voiceModalButtons}>
              {isListening && (
                <Button mode="contained" onPress={stopVoiceCommand}>
                  Stop Listening
                </Button>
              )}
              <Button mode="outlined" onPress={cancelVoiceCommand}>
                Cancel
              </Button>
            </View>
          </Surface>
        </Modal>
      </Portal>

      {/* AI Insights Modal */}
      <Portal>
        <Modal 
          visible={showAIInsights} 
          onDismiss={() => setShowAIInsights(false)} 
          contentContainerStyle={styles.insightsModal}
        >
          <AIInsightsPanel onClose={() => setShowAIInsights(false)} />
        </Modal>
      </Portal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 80,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: 20,
    marginBottom: 16,
    borderRadius: 12,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerActions: {
    alignItems: 'flex-end',
    gap: 12,
  },
  aiInsightsButton: {
    alignSelf: 'flex-end',
  },
  viewModeButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  viewModeButton: {
    minWidth: 40,
  },
  floorPlanCard: {
    marginBottom: 16,
  },
  floorPlanContent: {
    padding: 16,
  },
  floorPlanTitle: {
    marginBottom: 4,
    textAlign: 'center',
  },
  floorPlanSubtitle: {
    marginBottom: 16,
    textAlign: 'center',
    opacity: 0.7,
  },
  statsCard: {
    padding: 20,
    marginBottom: 16,
    borderRadius: 12,
  },
  statsTitle: {
    marginBottom: 16,
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  homeTitle: {
    marginTop: 16,
    marginBottom: 4,
  },
  homeAddress: {
    marginBottom: 16,
    opacity: 0.7,
  },
  roomCard: {
    marginBottom: 12,
  },
  roomTitle: {
    marginBottom: 4,
  },
  deviceCount: {
    marginBottom: 12,
    opacity: 0.7,
  },
  devicesContainer: {
    gap: 8,
  },
  deviceCard: {
    padding: 12,
    borderRadius: 8,
  },
  deviceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deviceInfo: {
    flex: 1,
    marginLeft: 8,
  },
  emptyCard: {
    marginTop: 32,
  },
  emptyContent: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
  },
  voiceFab: {
    position: 'absolute',
    margin: 16,
    right: 80, // Position to the left of the add FAB
    bottom: 0,
  },
  recommendationsCard: {
    padding: 20,
    marginBottom: 16,
    borderRadius: 12,
  },
  recommendationsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  recommendationsTitle: {
    flex: 1,
  },
  recommendationsList: {
    gap: 12,
  },
  recommendationItem: {
    padding: 16,
    borderRadius: 8,
  },
  recommendationContent: {
    gap: 8,
  },
  recommendationTitle: {
    fontWeight: '600',
  },
  recommendationDescription: {
    opacity: 0.8,
    lineHeight: 18,
  },
  recommendationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  recommendationConfidence: {
    opacity: 0.7,
  },
  recommendationPriority: {
    fontWeight: '600',
  },
  voiceModal: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  voiceModalContent: {
    width: '100%',
    maxWidth: 400,
    padding: 24,
    borderRadius: 16,
  },
  voiceModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  voiceIndicator: {
    alignItems: 'center',
    minHeight: 120,
    justifyContent: 'center',
    marginBottom: 20,
  },
  listeningIndicator: {
    alignItems: 'center',
    gap: 16,
  },
  listeningText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  waitingIndicator: {
    alignItems: 'center',
    gap: 12,
  },
  processingIndicator: {
    alignItems: 'center',
    gap: 16,
  },
  processingText: {
    color: '#FF6B35',
    fontWeight: '600',
  },
  voiceResult: {
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  voiceResultLabel: {
    marginBottom: 8,
    opacity: 0.7,
  },
  voiceResultText: {
    fontStyle: 'italic',
    lineHeight: 20,
  },
  voiceModalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: 16,
  },
  insightsModal: {
    margin: 16,
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 16,
  },
});

export default HomeScreen;