import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { 
  Card, 
  Text, 
  Button, 
  Switch, 
  Slider,
  Chip,
  FAB,
  Portal,
  Modal,
  useTheme,
  Surface,
  IconButton,
  Divider,
  SegmentedButtons,
  ProgressBar,
  Badge,
  Menu,
} from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Rect, Path, G, Defs, Stop, Polygon } from 'react-native-svg';
import { 
  AdvancedEntertainmentDevice, 
  EntertainmentScene, 
  ContentInfo,
  MultiRoomSettings,
  GamingOptimization 
} from '../../types/advanced-devices';

interface EntertainmentControlProps {
  device: AdvancedEntertainmentDevice;
  onUpdate: (deviceId: string, updates: Partial<AdvancedEntertainmentDevice>) => void;
  onCommand: (deviceId: string, command: string, params: any) => void;
  compact?: boolean;
}

const EntertainmentControl: React.FC<EntertainmentControlProps> = ({
  device,
  onUpdate,
  onCommand,
  compact = false,
}) => {
  const theme = useTheme();
  const screenWidth = Dimensions.get('window').width;
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showScenes, setShowScenes] = useState(false);
  const [showMultiRoom, setShowMultiRoom] = useState(false);
  const [selectedScene, setSelectedScene] = useState(device.currentMedia.activeScene);
  const [sourceMenuVisible, setSourceMenuVisible] = useState(false);

  // Media player controls
  const MediaPlayerControls: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Now Playing</Text>
          <Chip 
            icon={device.currentMedia.playing ? "play" : "pause"}
            style={[
              styles.playingChip,
              device.currentMedia.playing ? styles.playingActive : styles.playingInactive
            ]}
          >
            {device.currentMedia.playing ? 'Playing' : 'Paused'}
          </Chip>
        </View>

        {/* Current content info */}
        <View style={styles.contentInfo}>
          <View style={styles.contentHeader}>
            <Text variant="headlineSmall" numberOfLines={1}>
              {device.currentMedia.content.title || 'No Content'}
            </Text>
            <View style={styles.contentMeta}>
              <Chip compact style={styles.contentTypeChip}>
                {device.currentMedia.content.type}
              </Chip>
              {device.currentMedia.content.platform && (
                <Chip compact style={styles.platformChip}>
                  {device.currentMedia.content.platform}
                </Chip>
              )}
              {device.currentMedia.content.aiRecommended && (
                <Chip compact icon="brain" style={styles.aiRecommendedChip}>
                  AI Recommended
                </Chip>
              )}
            </View>
          </View>

          {device.currentMedia.content.genre && (
            <Text variant="bodyMedium" style={styles.contentGenre}>
              {device.currentMedia.content.genre}
            </Text>
          )}
        </View>

        {/* Playback controls */}
        <View style={styles.playbackControls}>
          <IconButton
            icon="skip-previous"
            mode="contained"
            size={24}
            onPress={() => onCommand(device.id, 'previousTrack', {})}
          />
          <IconButton
            icon={device.currentMedia.playing ? "pause" : "play"}
            mode="contained"
            size={32}
            onPress={() => onCommand(device.id, 'togglePlayback', {})}
            style={styles.playPauseButton}
          />
          <IconButton
            icon="skip-next"
            mode="contained"
            size={24}
            onPress={() => onCommand(device.id, 'nextTrack', {})}
          />
        </View>

        {/* Progress bar */}
        {device.currentMedia.content.duration && (
          <View style={styles.progressSection}>
            <View style={styles.progressTimes}>
              <Text variant="bodySmall">
                {formatDuration(device.currentMedia.content.position || 0)}
              </Text>
              <Text variant="bodySmall">
                {formatDuration(device.currentMedia.content.duration)}
              </Text>
            </View>
            <ProgressBar
              progress={(device.currentMedia.content.position || 0) / device.currentMedia.content.duration}
              color={theme.colors.primary}
              style={styles.progressBar}
            />
          </View>
        )}

        {/* Volume and source controls */}
        <View style={styles.mediaControls}>
          <View style={styles.volumeControl}>
            <IconButton icon="volume-low" size={20} />
            <Slider
              style={styles.volumeSlider}
              minimumValue={0}
              maximumValue={100}
              value={device.currentMedia.volume}
              onSlidingComplete={(value) => onCommand(device.id, 'setVolume', { volume: value })}
              thumbColor={theme.colors.primary}
              minimumTrackTintColor={theme.colors.primary}
            />
            <Text variant="bodySmall" style={styles.volumeValue}>
              {device.currentMedia.volume}%
            </Text>
          </View>

          <View style={styles.sourceControl}>
            <Menu
              visible={sourceMenuVisible}
              onDismiss={() => setSourceMenuVisible(false)}
              anchor={
                <Button
                  mode="outlined"
                  compact
                  onPress={() => setSourceMenuVisible(true)}
                  icon="source-branch"
                >
                  {device.currentMedia.source}
                </Button>
              }
            >
              {device.entertainmentCapabilities.musicServices.map(service => (
                <Menu.Item
                  key={service}
                  onPress={() => {
                    onCommand(device.id, 'changeSource', { source: service });
                    setSourceMenuVisible(false);
                  }}
                  title={service}
                />
              ))}
            </Menu>
          </View>
        </View>
      </Card.Content>
    </Card>
  );

  // Entertainment scenes
  const EntertainmentScenes: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Entertainment Scenes</Text>
          <Button
            mode="outlined"
            compact
            icon="palette"
            onPress={() => setShowScenes(true)}
          >
            Manage
          </Button>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scenesScroll}>
          {device.scenes.map((scene) => (
            <Surface key={scene.id} style={[
              styles.sceneCard,
              selectedScene === scene.id && styles.activeScene
            ]}>
              <Button
                mode={selectedScene === scene.id ? "contained" : "outlined"}
                compact
                onPress={() => {
                  setSelectedScene(scene.id);
                  onCommand(device.id, 'activateScene', { sceneId: scene.id });
                }}
                style={styles.sceneButton}
              >
                {scene.name}
              </Button>
              
              <View style={styles.sceneDetails}>
                <Text variant="bodySmall" numberOfLines={2}>{scene.description}</Text>
                <Chip 
                  compact 
                  style={styles.sceneCategoryChip}
                >
                  {scene.category}
                </Chip>

                {/* Scene settings preview */}
                <View style={styles.sceneSettings}>
                  <View style={styles.sceneSettingRow}>
                    <Text variant="bodySmall">Volume: {scene.audioSettings.volume}%</Text>
                  </View>
                  <View style={styles.sceneSettingRow}>
                    <Text variant="bodySmall">Surround: {scene.audioSettings.surround ? 'On' : 'Off'}</Text>
                  </View>
                  {scene.lightingSync && (
                    <Chip compact icon="lightbulb" style={styles.syncChip}>
                      Lighting
                    </Chip>
                  )}
                  {scene.environmentalSync && (
                    <Chip compact icon="air-conditioner" style={styles.syncChip}>
                      Climate
                    </Chip>
                  )}
                </View>
              </View>
            </Surface>
          ))}
        </ScrollView>
      </Card.Content>
    </Card>
  );

  // Audio/Video optimization
  const AVOptimization: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Audio/Video Optimization</Text>
          <Switch
            value={device.currentMedia.gamingMode}
            onValueChange={(value) => onUpdate(device.id, {
              currentMedia: { ...device.currentMedia, gamingMode: value }
            })}
          />
        </View>

        <View style={styles.avSettings}>
          {/* Audio settings */}
          <View style={styles.audioSection}>
            <Text variant="titleSmall" style={styles.subsectionTitle}>Audio</Text>
            
            <View style={styles.audioModeSelector}>
              <SegmentedButtons
                value={device.currentMedia.audioMode}
                onValueChange={(value) => onCommand(device.id, 'setAudioMode', { mode: value })}
                buttons={[
                  { value: 'stereo', label: 'Stereo' },
                  { value: 'surround', label: 'Surround' },
                  { value: 'atmos', label: 'Atmos' },
                ]}
                style={styles.segmentedButtons}
              />
            </View>

            <View style={styles.audioControls}>
              <View style={styles.controlRow}>
                <Text variant="bodyMedium">Bass</Text>
                <View style={styles.sliderContainer}>
                  <Slider
                    style={styles.slider}
                    minimumValue={-10}
                    maximumValue={10}
                    value={0}
                    onSlidingComplete={(value) => onCommand(device.id, 'setBass', { bass: value })}
                    thumbColor={theme.colors.primary}
                    minimumTrackTintColor={theme.colors.primary}
                  />
                  <Text variant="bodySmall" style={styles.sliderValue}>0</Text>
                </View>
              </View>

              <View style={styles.controlRow}>
                <Text variant="bodyMedium">Treble</Text>
                <View style={styles.sliderContainer}>
                  <Slider
                    style={styles.slider}
                    minimumValue={-10}
                    maximumValue={10}
                    value={0}
                    onSlidingComplete={(value) => onCommand(device.id, 'setTreble', { treble: value })}
                    thumbColor={theme.colors.primary}
                    minimumTrackTintColor={theme.colors.primary}
                  />
                  <Text variant="bodySmall" style={styles.sliderValue}>0</Text>
                </View>
              </View>

              <View style={styles.audioToggles}>
                <View style={styles.toggleRow}>
                  <Text variant="bodyMedium">Night Mode</Text>
                  <Switch value={false} onValueChange={() => {}} />
                </View>
                <View style={styles.toggleRow}>
                  <Text variant="bodyMedium">Dynamic Range</Text>
                  <Switch value={true} onValueChange={() => {}} />
                </View>
              </View>
            </View>
          </View>

          {/* Video settings */}
          <View style={styles.videoSection}>
            <Text variant="titleSmall" style={styles.subsectionTitle}>Video</Text>
            
            <View style={styles.videoModeSelector}>
              <SegmentedButtons
                value={device.currentMedia.videoMode}
                onValueChange={(value) => onCommand(device.id, 'setVideoMode', { mode: value })}
                buttons={[
                  { value: 'standard', label: 'Standard' },
                  { value: 'cinema', label: 'Cinema' },
                  { value: 'vivid', label: 'Vivid' },
                ]}
                style={styles.segmentedButtons}
              />
            </View>

            <View style={styles.videoToggles}>
              <View style={styles.toggleRow}>
                <Text variant="bodyMedium">HDR</Text>
                <Switch 
                  value={device.entertainmentCapabilities.hdr} 
                  onValueChange={() => {}} 
                  disabled
                />
              </View>
              <View style={styles.toggleRow}>
                <Text variant="bodyMedium">Game Mode</Text>
                <Switch 
                  value={device.currentMedia.gamingMode} 
                  onValueChange={(value) => onUpdate(device.id, {
                    currentMedia: { ...device.currentMedia, gamingMode: value }
                  })} 
                />
              </View>
            </View>
          </View>
        </View>
      </Card.Content>
    </Card>
  );

  // Gaming optimization
  const GamingOptimization: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Gaming Optimization</Text>
          <Switch
            value={device.currentMedia.gamingMode}
            onValueChange={(value) => onUpdate(device.id, {
              currentMedia: { ...device.currentMedia, gamingMode: value }
            })}
          />
        </View>

        {device.currentMedia.gamingMode && (
          <View style={styles.gamingContent}>
            <View style={styles.gamingMetrics}>
              <View style={styles.gamingMetric}>
                <Text variant="bodySmall">Input Lag</Text>
                <Text variant="titleMedium">12ms</Text>
                <ProgressBar 
                  progress={0.2} 
                  color="#4CAF50"
                  style={styles.metricProgress}
                />
              </View>
              
              <View style={styles.gamingMetric}>
                <Text variant="bodySmall">Frame Rate</Text>
                <Text variant="titleMedium">60fps</Text>
                <ProgressBar 
                  progress={1.0} 
                  color="#4CAF50"
                  style={styles.metricProgress}
                />
              </View>
              
              <View style={styles.gamingMetric}>
                <Text variant="bodySmall">Latency</Text>
                <Text variant="titleMedium">8ms</Text>
                <ProgressBar 
                  progress={0.15} 
                  color="#4CAF50"
                  style={styles.metricProgress}
                />
              </View>
            </View>

            <View style={styles.gamingFeatures}>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Low Latency Mode</Text>
                <Switch value={device.gamingOptimization.lowLatencyMode} onValueChange={() => {}} />
              </View>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Frame Rate Optimization</Text>
                <Switch value={device.gamingOptimization.frameRateOptimization} onValueChange={() => {}} />
              </View>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">HDR Gaming</Text>
                <Switch value={device.gamingOptimization.hdrGaming} onValueChange={() => {}} />
              </View>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Immersive Lighting</Text>
                <Switch value={device.gamingOptimization.immersiveLighting} onValueChange={() => {}} />
              </View>
              <View style={styles.featureRow}>
                <Text variant="bodyMedium">Network Optimization</Text>
                <Switch value={device.gamingOptimization.networkOptimization} onValueChange={() => {}} />
              </View>
            </View>
          </View>
        )}
      </Card.Content>
    </Card>
  );

  // Multi-room audio
  const MultiRoomAudio: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Multi-Room Audio</Text>
          <Button
            mode="outlined"
            compact
            icon="home-group"
            onPress={() => setShowMultiRoom(true)}
          >
            Rooms ({device.multiRoom.syncedRooms.length})
          </Button>
        </View>

        <View style={styles.multiRoomControls}>
          <View style={styles.toggleRow}>
            <Text variant="bodyMedium">Multi-Room Enabled</Text>
            <Switch 
              value={device.multiRoom.enabled} 
              onValueChange={(value) => onUpdate(device.id, {
                multiRoom: { ...device.multiRoom, enabled: value }
              })} 
            />
          </View>
          
          {device.multiRoom.enabled && (
            <>
              <View style={styles.toggleRow}>
                <Text variant="bodyMedium">Follow Me</Text>
                <Switch 
                  value={device.multiRoom.followMe} 
                  onValueChange={(value) => onUpdate(device.id, {
                    multiRoom: { ...device.multiRoom, followMe: value }
                  })} 
                />
              </View>
              
              <View style={styles.toggleRow}>
                <Text variant="bodyMedium">Individual Control</Text>
                <Switch 
                  value={device.multiRoom.individualControl} 
                  onValueChange={(value) => onUpdate(device.id, {
                    multiRoom: { ...device.multiRoom, individualControl: value }
                  })} 
                />
              </View>

              <View style={styles.syncedRooms}>
                <Text variant="titleSmall" style={styles.syncedRoomsTitle}>Synced Rooms</Text>
                <View style={styles.roomChips}>
                  {device.multiRoom.syncedRooms.map((room, index) => (
                    <Chip 
                      key={index}
                      compact 
                      icon="speaker" 
                      style={styles.roomChip}
                    >
                      {room}
                    </Chip>
                  ))}
                </View>
              </View>
            </>
          )}
        </View>
      </Card.Content>
    </Card>
  );

  // Helper function to format duration
  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (compact) {
    // Compact view for 3D floor plan integration
    return (
      <Surface style={styles.compactContainer}>
        <View style={styles.compactHeader}>
          <Text variant="bodyMedium">{device.name}</Text>
          <Chip 
            compact
            icon={device.currentMedia.playing ? "play" : "pause"}
            style={[
              styles.compactStatusChip,
              device.currentMedia.playing ? styles.playingActive : styles.playingInactive
            ]}
          >
            {device.currentMedia.playing ? 'Playing' : 'Paused'}
          </Chip>
        </View>
        
        <View style={styles.compactControls}>
          <Text variant="bodySmall" numberOfLines={1}>
            {device.currentMedia.content.title || 'No Content'}
          </Text>
          <View style={styles.compactPlayback}>
            <IconButton
              icon={device.currentMedia.playing ? "pause" : "play"}
              size={16}
              onPress={() => onCommand(device.id, 'togglePlayback', {})}
            />
            <Text variant="bodySmall">{device.currentMedia.volume}%</Text>
          </View>
        </View>
      </Surface>
    );
  }

  // Full detailed view
  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Device header with status */}
      <Card style={styles.headerCard}>
        <Card.Content>
          <View style={styles.deviceHeader}>
            <View style={styles.deviceInfo}>
              <Text variant="headlineSmall">{device.name}</Text>
              <Text variant="bodyMedium" style={styles.deviceModel}>
                {device.manufacturer} {device.model}
              </Text>
              <View style={styles.deviceStatus}>
                <Chip 
                  icon={device.isOnline ? "wifi" : "wifi-off"}
                  compact
                  style={[
                    styles.statusChip,
                    device.isOnline ? styles.onlineChip : styles.offlineChip
                  ]}
                >
                  {device.isOnline ? 'Online' : 'Offline'}
                </Chip>
                {device.aiLearningEnabled && (
                  <Chip 
                    icon="brain" 
                    compact
                    style={[styles.statusChip, styles.aiChip]}
                  >
                    AI Learning
                  </Chip>
                )}
                <Chip 
                  icon="surround-sound"
                  compact
                  style={[styles.statusChip, styles.surroundChip]}
                >
                  {device.entertainmentCapabilities.surround}
                </Chip>
              </View>
            </View>
          </View>
        </Card.Content>
      </Card>

      {/* Media player controls */}
      <MediaPlayerControls />

      {/* Entertainment scenes */}
      <EntertainmentScenes />

      {/* Audio/Video optimization */}
      <AVOptimization />

      {/* Gaming optimization */}
      <GamingOptimization />

      {/* Multi-room audio */}
      <MultiRoomAudio />

      {/* Advanced settings */}
      <Card style={styles.sectionCard}>
        <Card.Content>
          <Button
            mode="outlined"
            onPress={() => setShowAdvanced(!showAdvanced)}
            icon={showAdvanced ? "chevron-up" : "chevron-down"}
          >
            {showAdvanced ? "Hide" : "Show"} Advanced Settings
          </Button>

          {showAdvanced && (
            <View style={styles.advancedSettings}>
              <Divider style={styles.divider} />
              
              {/* System capabilities */}
              <View style={styles.capabilitiesSection}>
                <Text variant="titleSmall">Entertainment Capabilities</Text>
                <View style={styles.capabilityChips}>
                  <Chip compact style={styles.capabilityChip}>
                    {device.entertainmentCapabilities.audioZones} Audio Zones
                  </Chip>
                  <Chip compact style={styles.capabilityChip}>
                    {device.entertainmentCapabilities.videoDisplays} Displays
                  </Chip>
                  <Chip compact icon="surround-sound" style={styles.capabilityChip}>
                    {device.entertainmentCapabilities.surround}
                  </Chip>
                  {device.entertainmentCapabilities.hdr && (
                    <Chip compact icon="high-definition" style={styles.capabilityChip}>HDR</Chip>
                  )}
                  {device.entertainmentCapabilities.gameMode && (
                    <Chip compact icon="gamepad-variant" style={styles.capabilityChip}>Gaming</Chip>
                  )}
                  {device.entertainmentCapabilities.immersiveLighting && (
                    <Chip compact icon="lightbulb-multiple" style={styles.capabilityChip}>Immersive Lighting</Chip>
                  )}
                </View>
              </View>

              {/* Connected services */}
              <View style={styles.servicesSection}>
                <Text variant="titleSmall">Connected Services</Text>
                <View style={styles.servicesList}>
                  <Text variant="bodyMedium">Music Services:</Text>
                  <View style={styles.serviceChips}>
                    {device.entertainmentCapabilities.musicServices.map(service => (
                      <Chip key={service} compact style={styles.serviceChip}>{service}</Chip>
                    ))}
                  </View>
                  <Text variant="bodyMedium">Streaming Platforms:</Text>
                  <View style={styles.serviceChips}>
                    {device.entertainmentCapabilities.streamingPlatforms.map(platform => (
                      <Chip key={platform} compact style={styles.serviceChip}>{platform}</Chip>
                    ))}
                  </View>
                </View>
              </View>
            </View>
          )}
        </Card.Content>
      </Card>

      {/* Scenes modal */}
      <Portal>
        <Modal
          visible={showScenes}
          onDismiss={() => setShowScenes(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <Card>
            <Card.Content>
              <Text variant="titleMedium" style={styles.modalTitle}>Entertainment Scenes</Text>
              
              <ScrollView style={styles.scenesList}>
                {device.scenes.map((scene) => (
                  <Surface key={scene.id} style={styles.sceneDetailCard}>
                    <View style={styles.sceneDetailHeader}>
                      <Text variant="titleSmall">{scene.name}</Text>
                      <Chip compact style={styles.sceneCategoryChip}>
                        {scene.category}
                      </Chip>
                    </View>
                    
                    <Text variant="bodySmall" style={styles.sceneDescription}>
                      {scene.description}
                    </Text>
                    
                    <View style={styles.sceneDetailSettings}>
                      <View style={styles.sceneDetailRow}>
                        <Text variant="bodySmall">Volume: {scene.audioSettings.volume}%</Text>
                        <Text variant="bodySmall">Bass: {scene.audioSettings.bass}</Text>
                      </View>
                      <View style={styles.sceneDetailRow}>
                        <Text variant="bodySmall">Brightness: {scene.videoSettings.brightness}%</Text>
                        <Text variant="bodySmall">Contrast: {scene.videoSettings.contrast}%</Text>
                      </View>
                    </View>
                    
                    <Button
                      mode={selectedScene === scene.id ? "contained" : "outlined"}
                      compact
                      onPress={() => {
                        setSelectedScene(scene.id);
                        onCommand(device.id, 'activateScene', { sceneId: scene.id });
                      }}
                      style={styles.sceneActivateButton}
                    >
                      {selectedScene === scene.id ? 'Active' : 'Activate'}
                    </Button>
                  </Surface>
                ))}
              </ScrollView>
              
              <Button 
                mode="outlined" 
                onPress={() => setShowScenes(false)}
                style={styles.modalCloseButton}
              >
                Close
              </Button>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      {/* Multi-room modal */}
      <Portal>
        <Modal
          visible={showMultiRoom}
          onDismiss={() => setShowMultiRoom(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <Card>
            <Card.Content>
              <Text variant="titleMedium" style={styles.modalTitle}>Multi-Room Audio</Text>
              
              <View style={styles.multiRoomDetails}>
                <Text variant="titleSmall">Currently Synced Rooms</Text>
                <View style={styles.syncedRoomsList}>
                  {device.multiRoom.syncedRooms.map((room, index) => (
                    <View key={index} style={styles.syncedRoomItem}>
                      <IconButton icon="speaker" size={24} />
                      <Text variant="bodyMedium">{room}</Text>
                      <Button mode="outlined" compact>
                        Remove
                      </Button>
                    </View>
                  ))}
                </View>
                
                <Divider style={styles.modalDivider} />
                
                <Text variant="titleSmall">Available Rooms</Text>
                <View style={styles.availableRoomsList}>
                  {['Master Bedroom', 'Kitchen', 'Patio'].map((room, index) => (
                    <View key={index} style={styles.availableRoomItem}>
                      <IconButton icon="speaker-off" size={24} />
                      <Text variant="bodyMedium">{room}</Text>
                      <Button mode="contained" compact>
                        Add
                      </Button>
                    </View>
                  ))}
                </View>
              </View>
              
              <Button 
                mode="outlined" 
                onPress={() => setShowMultiRoom(false)}
                style={styles.modalCloseButton}
              >
                Close
              </Button>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  compactContainer: {
    padding: 12,
    borderRadius: 8,
    marginVertical: 4,
  },
  compactHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  compactStatusChip: {
    height: 24,
  },
  compactControls: {
    marginTop: 8,
  },
  compactPlayback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  headerCard: {
    marginBottom: 16,
  },
  deviceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  deviceInfo: {
    flex: 1,
  },
  deviceModel: {
    opacity: 0.7,
    marginTop: 4,
  },
  deviceStatus: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  statusChip: {
    height: 28,
  },
  onlineChip: {
    backgroundColor: '#e8f5e8',
  },
  offlineChip: {
    backgroundColor: '#ffebee',
  },
  aiChip: {
    backgroundColor: '#e3f2fd',
  },
  surroundChip: {
    backgroundColor: '#f3e5f5',
  },
  sectionCard: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  playingChip: {
    height: 28,
  },
  playingActive: {
    backgroundColor: '#e8f5e8',
  },
  playingInactive: {
    backgroundColor: '#ffebee',
  },
  contentInfo: {
    marginBottom: 20,
  },
  contentHeader: {
    marginBottom: 8,
  },
  contentMeta: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  contentTypeChip: {
    backgroundColor: '#e3f2fd',
  },
  platformChip: {
    backgroundColor: '#f3e5f5',
  },
  aiRecommendedChip: {
    backgroundColor: '#e8f5e8',
  },
  contentGenre: {
    opacity: 0.7,
  },
  playbackControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    marginBottom: 20,
  },
  playPauseButton: {
    backgroundColor: '#1976D2',
  },
  progressSection: {
    marginBottom: 20,
  },
  progressTimes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressBar: {
    height: 4,
  },
  mediaControls: {
    gap: 16,
  },
  volumeControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  volumeSlider: {
    flex: 1,
    height: 40,
  },
  volumeValue: {
    minWidth: 40,
    textAlign: 'right',
  },
  sourceControl: {
    alignItems: 'flex-start',
  },
  scenesScroll: {
    marginVertical: 8,
  },
  sceneCard: {
    width: 180,
    marginRight: 12,
    padding: 12,
    borderRadius: 12,
  },
  activeScene: {
    borderWidth: 2,
    borderColor: '#1976D2',
  },
  sceneButton: {
    marginBottom: 8,
  },
  sceneDetails: {
    gap: 8,
  },
  sceneCategoryChip: {
    backgroundColor: '#f0f0f0',
    height: 24,
  },
  sceneSettings: {
    gap: 4,
  },
  sceneSettingRow: {
    marginBottom: 4,
  },
  syncChip: {
    backgroundColor: '#e8f5e8',
    height: 20,
  },
  subsectionTitle: {
    marginBottom: 12,
  },
  avSettings: {
    gap: 20,
  },
  audioSection: {
    marginBottom: 20,
  },
  audioModeSelector: {
    marginBottom: 16,
  },
  segmentedButtons: {
    marginTop: 8,
  },
  audioControls: {
    gap: 16,
  },
  controlRow: {
    marginBottom: 16,
  },
  sliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  slider: {
    flex: 1,
    height: 40,
  },
  sliderValue: {
    minWidth: 40,
    textAlign: 'right',
  },
  audioToggles: {
    gap: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  videoSection: {
    marginBottom: 20,
  },
  videoModeSelector: {
    marginBottom: 16,
  },
  videoToggles: {
    gap: 12,
  },
  gamingContent: {
    marginTop: 16,
  },
  gamingMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  gamingMetric: {
    flex: 1,
    alignItems: 'center',
  },
  metricProgress: {
    width: 60,
    marginTop: 8,
  },
  gamingFeatures: {
    gap: 12,
  },
  featureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  multiRoomControls: {
    gap: 12,
  },
  syncedRooms: {
    marginTop: 16,
  },
  syncedRoomsTitle: {
    marginBottom: 8,
  },
  roomChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roomChip: {
    backgroundColor: '#e8f5e8',
  },
  advancedSettings: {
    marginTop: 16,
  },
  divider: {
    marginVertical: 16,
  },
  capabilitiesSection: {
    marginBottom: 20,
  },
  capabilityChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  capabilityChip: {
    backgroundColor: '#f0f0f0',
  },
  servicesSection: {
    marginBottom: 20,
  },
  servicesList: {
    gap: 8,
    marginTop: 8,
  },
  serviceChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  serviceChip: {
    backgroundColor: '#e3f2fd',
  },
  modalContainer: {
    margin: 20,
    maxHeight: '80%',
  },
  modalTitle: {
    textAlign: 'center',
    marginBottom: 20,
  },
  modalCloseButton: {
    marginTop: 20,
  },
  modalDivider: {
    marginVertical: 16,
  },
  scenesList: {
    maxHeight: 400,
  },
  sceneDetailCard: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  sceneDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sceneDescription: {
    marginBottom: 12,
    opacity: 0.7,
  },
  sceneDetailSettings: {
    marginBottom: 12,
  },
  sceneDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sceneActivateButton: {
    alignSelf: 'flex-start',
  },
  multiRoomDetails: {
    gap: 16,
  },
  syncedRoomsList: {
    gap: 8,
    marginTop: 8,
    marginBottom: 16,
  },
  syncedRoomItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  availableRoomsList: {
    gap: 8,
    marginTop: 8,
  },
  availableRoomItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
});

export default EntertainmentControl;