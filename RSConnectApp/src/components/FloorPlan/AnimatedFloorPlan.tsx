import React, { useRef, useEffect, useState } from 'react';
import { Animated, View, StyleSheet } from 'react-native';
import { FAB, useTheme, Portal, Modal, Surface, Text, Button, IconButton, ActivityIndicator } from 'react-native-paper';
import IsometricFloorPlan from './IsometricFloorPlan';
import { Room } from '../../types';
import { aiService } from '../../services/aiService';

interface AnimatedFloorPlanProps {
  rooms: Room[];
  onRoomPress: (roomId: string) => void;
  onDevicePress: (deviceId: string) => void;
  screenWidth?: number;
  screenHeight?: number;
  enableVoiceControl?: boolean;
}

const AnimatedFloorPlan: React.FC<AnimatedFloorPlanProps> = (props) => {
  const { enableVoiceControl = false, ...otherProps } = props;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  
  // Voice control state
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceResult, setVoiceResult] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const theme = useTheme();

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    // Setup voice listeners if voice control is enabled
    if (enableVoiceControl) {
      setupVoiceListeners();
      return () => cleanupVoiceListeners();
    }
  }, [enableVoiceControl]);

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
      setIsProcessing(false);
      setShowVoiceModal(false);
      
      if (result.success && result.actions) {
        // Execute actions on floor plan devices
        result.actions.forEach((action: any) => {
          if (action.type === 'device_control' && action.deviceId) {
            otherProps.onDevicePress(action.deviceId);
          }
        });
      }
    });

    aiService.on('commandError', (error: any) => {
      setIsProcessing(false);
      setShowVoiceModal(false);
    });
  };

  const cleanupVoiceListeners = () => {
    aiService.off('speechStart', () => {});
    aiService.off('speechEnd', () => {});
    aiService.off('speechResults', () => {});
    aiService.off('commandProcessed', () => {});
    aiService.off('commandError', () => {});
  };

  const handleVoiceCommand = async () => {
    try {
      const isAvailable = await aiService.isAvailable();
      if (!isAvailable) {
        return;
      }

      setShowVoiceModal(true);
      setVoiceResult('');
      setIsProcessing(false);

      // Add context about the current floor plan view
      const context = {
        floorPlanView: true,
        availableRooms: otherProps.rooms.map(room => ({
          id: room.id,
          name: room.name,
          devices: room.devices.map(device => ({
            id: device.id,
            name: device.name,
            type: device.type
          }))
        }))
      };

      await aiService.updateContext(context);
      await aiService.startListening();
    } catch (error) {
      console.error('Voice command error:', error);
      setShowVoiceModal(false);
    }
  };

  const stopVoiceCommand = async () => {
    try {
      await aiService.stopListening();
      if (voiceResult) {
        setIsProcessing(true);
      } else {
        setShowVoiceModal(false);
      }
    } catch (error) {
      setShowVoiceModal(false);
    }
  };

  const cancelVoiceCommand = async () => {
    try {
      await aiService.cancelListening();
      setShowVoiceModal(false);
      setVoiceResult('');
      setIsProcessing(false);
    } catch (error) {
      setShowVoiceModal(false);
    }
  };

  return (
    <View style={styles.container}>
      <Animated.View
        style={{
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }],
        }}
      >
        <IsometricFloorPlan {...otherProps} />
      </Animated.View>

      {/* Voice Control FAB */}
      {enableVoiceControl && (
        <FAB
          icon="microphone"
          style={[styles.voiceFab, { backgroundColor: theme.colors.secondary }]}
          onPress={handleVoiceCommand}
          mode="elevated"
          size="medium"
        />
      )}

      {/* Voice Control Modal */}
      {enableVoiceControl && (
        <Portal>
          <Modal 
            visible={showVoiceModal} 
            onDismiss={cancelVoiceCommand} 
            contentContainerStyle={styles.voiceModal}
          >
            <Surface style={styles.voiceModalContent}>
              <View style={styles.voiceModalHeader}>
                <Text variant="headlineSmall">Floor Plan Voice Control</Text>
                <IconButton icon="close" onPress={cancelVoiceCommand} />
              </View>

              <View style={styles.voiceIndicator}>
                {isListening && (
                  <View style={styles.listeningIndicator}>
                    <ActivityIndicator size="large" color={theme.colors.primary} />
                    <Text variant="bodyLarge" style={styles.listeningText}>
                      Listening for room commands...
                    </Text>
                    <Text variant="bodySmall" style={styles.voiceHint}>
                      Try: "Turn on living room lights" or "Set bedroom temperature to 72"
                    </Text>
                  </View>
                )}

                {!isListening && !isProcessing && (
                  <View style={styles.waitingIndicator}>
                    <IconButton
                      icon="microphone"
                      size={48}
                      iconColor={theme.colors.primary}
                      onPress={handleVoiceCommand}
                    />
                    <Text variant="bodyMedium">Control your smart home with voice</Text>
                    <Text variant="bodySmall" style={styles.voiceHint}>
                      Speak naturally about your devices and rooms
                    </Text>
                  </View>
                )}

                {isProcessing && (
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
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  voiceFab: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    zIndex: 10,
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
    textAlign: 'center',
  },
  voiceHint: {
    opacity: 0.7,
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 8,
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
});

export default AnimatedFloorPlan;