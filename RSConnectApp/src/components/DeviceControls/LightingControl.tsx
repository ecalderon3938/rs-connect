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
} from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Rect, Path, G, Defs, Stop } from 'react-native-svg';
import { 
  AdvancedLightingDevice, 
  LightingScene, 
  ColorProfile, 
  RGBColor,
  CircadianSettings 
} from '../../types/advanced-devices';

interface LightingControlProps {
  device: AdvancedLightingDevice;
  onUpdate: (deviceId: string, updates: Partial<AdvancedLightingDevice>) => void;
  onCommand: (deviceId: string, command: string, params: any) => void;
  compact?: boolean;
}

const LightingControl: React.FC<LightingControlProps> = ({
  device,
  onUpdate,
  onCommand,
  compact = false,
}) => {
  const theme = useTheme();
  const screenWidth = Dimensions.get('window').width;
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [selectedScene, setSelectedScene] = useState(device.currentState.activeScene || '');
  const [circadianMode, setCircadianMode] = useState(device.circadianSettings.enabled);

  // Color wheel for advanced color picking
  const ColorWheel: React.FC<{ onColorSelect: (color: RGBColor) => void }> = ({ onColorSelect }) => {
    const wheelSize = Math.min(screenWidth - 100, 300);
    const centerX = wheelSize / 2;
    const centerY = wheelSize / 2;
    const radius = wheelSize / 2 - 20;

    return (
      <View style={styles.colorWheelContainer}>
        <Svg width={wheelSize} height={wheelSize}>
          <Defs>
            {/* Radial gradient for color wheel */}
            <radialGradient id="colorWheel" cx="50%" cy="50%" r="45%">
              <Stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <Stop offset="100%" stopColor="#ff0000" stopOpacity="1" />
            </radialGradient>
          </Defs>
          
          {/* Color wheel background */}
          <Circle
            cx={centerX}
            cy={centerY}
            r={radius}
            fill="url(#colorWheel)"
            stroke={theme.colors.outline}
            strokeWidth="2"
          />
          
          {/* Current color indicator */}
          {device.currentState.rgbColor && (
            <Circle
              cx={centerX}
              cy={centerY - radius / 2}
              r="8"
              fill={`rgb(${device.currentState.rgbColor.red}, ${device.currentState.rgbColor.green}, ${device.currentState.rgbColor.blue})`}
              stroke={theme.colors.surface}
              strokeWidth="3"
            />
          )}
        </Svg>
        
        {/* Professional color presets */}
        <View style={styles.colorPresets}>
          {device.colorProfiles.map((profile) => (
            <Surface key={profile.id} style={styles.colorPresetCard}>
              <Button
                mode="outlined"
                compact
                onPress={() => onCommand(device.id, 'setColorProfile', { profileId: profile.id })}
                style={[
                  styles.colorPresetButton,
                  profile.id === device.currentState.activeScene && styles.activeColorPreset
                ]}
              >
                {profile.name}
              </Button>
              <Text variant="bodySmall" style={styles.colorPresetDescription}>
                {profile.description}
              </Text>
            </Surface>
          ))}
        </View>
      </View>
    );
  };

  // Professional scene orchestration
  const SceneOrchestration: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Scene Orchestration</Text>
          <IconButton icon="palette" size={20} />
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
                <Text variant="bodySmall">{scene.description}</Text>
                <View style={styles.sceneMetrics}>
                  <Chip 
                    compact 
                    textStyle={styles.chipText}
                    style={styles.sceneChip}
                  >
                    {scene.category}
                  </Chip>
                  {scene.aiOptimized && (
                    <Chip 
                      compact 
                      icon="brain" 
                      textStyle={styles.chipText}
                      style={[styles.sceneChip, styles.aiChip]}
                    >
                      AI
                    </Chip>
                  )}
                </View>
                
                {/* Scene preview */}
                <View style={styles.scenePreview}>
                  <View style={[
                    styles.sceneColorPreview,
                    { 
                      backgroundColor: scene.settings.rgbColor ? 
                        `rgb(${scene.settings.rgbColor.red}, ${scene.settings.rgbColor.green}, ${scene.settings.rgbColor.blue})` :
                        `hsl(${2700 + (scene.settings.colorTemp - 2700) * 240 / (6500 - 2700)}, 100%, ${scene.settings.brightness}%)`
                    }
                  ]} />
                  <Text variant="bodySmall">{scene.settings.brightness}%</Text>
                </View>
              </View>
            </Surface>
          ))}
        </ScrollView>

        {/* Quick scene actions */}
        <View style={styles.quickActions}>
          <Button
            mode="outlined"
            compact
            icon="plus"
            onPress={() => {/* Create custom scene */}}
            style={styles.quickActionButton}
          >
            Create Scene
          </Button>
          <Button
            mode="outlined"
            compact
            icon="download"
            onPress={() => {/* Import from community */}}
            style={styles.quickActionButton}
          >
            Community
          </Button>
        </View>
      </Card.Content>
    </Card>
  );

  // Circadian rhythm controls
  const CircadianControls: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Circadian Optimization</Text>
          <Switch
            value={circadianMode}
            onValueChange={(value) => {
              setCircadianMode(value);
              onUpdate(device.id, {
                circadianSettings: {
                  ...device.circadianSettings,
                  enabled: value
                }
              });
            }}
          />
        </View>

        {circadianMode && (
          <View style={styles.circadianContent}>
            {/* 24-hour circadian curve visualization */}
            <Surface style={styles.circadianGraph}>
              <Text variant="bodySmall" style={styles.graphTitle}>Daily Light Curve</Text>
              <View style={styles.circadianCurve}>
                {/* Simplified curve representation */}
                <LinearGradient
                  colors={['#ff6b35', '#f7931e', '#ffdc00', '#f7931e', '#ff6b35']}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 0}}
                  style={styles.gradientBar}
                />
                <View style={styles.timeMarkers}>
                  <Text variant="bodySmall">6AM</Text>
                  <Text variant="bodySmall">12PM</Text>
                  <Text variant="bodySmall">6PM</Text>
                  <Text variant="bodySmall">12AM</Text>
                </View>
              </View>
            </Surface>

            {/* Circadian settings */}
            <View style={styles.circadianSettings}>
              <View style={styles.settingRow}>
                <Text variant="bodyMedium">Weather Adaptation</Text>
                <Switch
                  value={device.circadianSettings.adaptToWeather}
                  onValueChange={(value) => onUpdate(device.id, {
                    circadianSettings: { ...device.circadianSettings, adaptToWeather: value }
                  })}
                />
              </View>
              
              <View style={styles.settingRow}>
                <Text variant="bodyMedium">Sleep Optimization</Text>
                <Switch
                  value={device.circadianSettings.sleepOptimization}
                  onValueChange={(value) => onUpdate(device.id, {
                    circadianSettings: { ...device.circadianSettings, sleepOptimization: value }
                  })}
                />
              </View>

              <View style={styles.settingRow}>
                <Text variant="bodyMedium">Productivity Boost</Text>
                <Switch
                  value={device.circadianSettings.productivityBoost}
                  onValueChange={(value) => onUpdate(device.id, {
                    circadianSettings: { ...device.circadianSettings, productivityBoost: value }
                  })}
                />
              </View>
            </View>
          </View>
        )}
      </Card.Content>
    </Card>
  );

  // Energy optimization display
  const EnergyOptimization: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Energy Optimization</Text>
          <Chip 
            icon="leaf" 
            compact
            style={styles.energyChip}
          >
            {device.energyProfile.efficiencyRating}
          </Chip>
        </View>

        <View style={styles.energyMetrics}>
          <View style={styles.energyMetric}>
            <Text variant="bodySmall">Daily Consumption</Text>
            <Text variant="titleMedium">{device.energyProfile.dailyConsumption.toFixed(2)} kWh</Text>
            <Text variant="bodySmall" style={styles.energyCost}>
              ${device.energyProfile.costPerDay.toFixed(2)}/day
            </Text>
          </View>

          <View style={styles.energyMetric}>
            <Text variant="bodySmall">Carbon Footprint</Text>
            <Text variant="titleMedium">{device.energyProfile.carbonFootprint.toFixed(1)} kg</Text>
            <Text variant="bodySmall">CO2 equivalent</Text>
          </View>

          <View style={styles.energyMetric}>
            <Text variant="bodySmall">Current Power</Text>
            <Text variant="titleMedium">{device.energyUsage}W</Text>
            <ProgressBar 
              progress={device.energyUsage / device.capabilities.maxBrightness} 
              color={theme.colors.primary}
              style={styles.powerProgress}
            />
          </View>
        </View>

        {/* Energy recommendations */}
        {device.energyProfile.optimizationRecommendations.length > 0 && (
          <View style={styles.recommendations}>
            <Text variant="bodyMedium" style={styles.recommendationsTitle}>
              Optimization Recommendations
            </Text>
            {device.energyProfile.optimizationRecommendations.slice(0, 2).map((rec, index) => (
              <Surface key={index} style={styles.recommendationCard}>
                <Text variant="bodySmall">{rec}</Text>
              </Surface>
            ))}
          </View>
        )}
      </Card.Content>
    </Card>
  );

  if (compact) {
    // Compact view for 3D floor plan integration
    return (
      <Surface style={styles.compactContainer}>
        <View style={styles.compactHeader}>
          <Text variant="bodyMedium">{device.name}</Text>
          <Switch
            value={device.currentState.isOn}
            onValueChange={(value) => onCommand(device.id, 'toggle', { isOn: value })}
          />
        </View>
        
        {device.currentState.isOn && (
          <View style={styles.compactControls}>
            <Slider
              style={styles.compactSlider}
              minimumValue={0}
              maximumValue={100}
              value={device.currentState.brightness}
              onSlidingComplete={(value) => onCommand(device.id, 'setBrightness', { brightness: value })}
              thumbColor={theme.colors.primary}
              minimumTrackTintColor={theme.colors.primary}
            />
            <Text variant="bodySmall">{device.currentState.brightness}%</Text>
          </View>
        )}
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
              </View>
            </View>
            
            <View style={styles.masterControls}>
              <Switch
                value={device.currentState.isOn}
                onValueChange={(value) => onCommand(device.id, 'toggle', { isOn: value })}
              />
            </View>
          </View>
        </Card.Content>
      </Card>

      {device.currentState.isOn && (
        <>
          {/* Primary controls */}
          <Card style={styles.sectionCard}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.sectionTitle}>Primary Controls</Text>
              
              {/* Brightness control */}
              <View style={styles.controlRow}>
                <Text variant="bodyMedium">Brightness</Text>
                <View style={styles.sliderContainer}>
                  <Slider
                    style={styles.slider}
                    minimumValue={0}
                    maximumValue={100}
                    value={device.currentState.brightness}
                    onSlidingComplete={(value) => onCommand(device.id, 'setBrightness', { brightness: value })}
                    thumbColor={theme.colors.primary}
                    minimumTrackTintColor={theme.colors.primary}
                  />
                  <Text variant="bodyMedium" style={styles.sliderValue}>
                    {device.currentState.brightness}%
                  </Text>
                </View>
              </View>

              {/* Color temperature control */}
              {device.capabilities.whiteTemperature && (
                <View style={styles.controlRow}>
                  <Text variant="bodyMedium">Color Temperature</Text>
                  <View style={styles.sliderContainer}>
                    <Slider
                      style={styles.slider}
                      minimumValue={device.capabilities.minColorTemp}
                      maximumValue={device.capabilities.maxColorTemp}
                      value={device.currentState.colorTemp}
                      onSlidingComplete={(value) => onCommand(device.id, 'setColorTemp', { colorTemp: value })}
                      thumbColor={theme.colors.secondary}
                      minimumTrackTintColor={theme.colors.secondary}
                    />
                    <Text variant="bodyMedium" style={styles.sliderValue}>
                      {device.currentState.colorTemp}K
                    </Text>
                  </View>
                </View>
              )}

              {/* Power mode selection */}
              <View style={styles.controlRow}>
                <Text variant="bodyMedium">Power Mode</Text>
                <View style={styles.powerModeContainer}>
                  <SegmentedButtons
                    value={device.currentState.powerMode.id}
                    onValueChange={(value) => onCommand(device.id, 'setPowerMode', { modeId: value })}
                    buttons={device.capabilities.powerModes.map(mode => ({
                      value: mode.id,
                      label: mode.name,
                      style: styles.segmentedButton,
                    }))}
                    style={styles.segmentedButtons}
                  />
                </View>
              </View>
            </Card.Content>
          </Card>

          {/* Scene orchestration */}
          <SceneOrchestration />

          {/* Advanced color controls */}
          {device.capabilities.colorChanging && (
            <Card style={styles.sectionCard}>
              <Card.Content>
                <View style={styles.sectionHeader}>
                  <Text variant="titleMedium">Advanced Color Controls</Text>
                  <Button
                    mode="outlined"
                    compact
                    onPress={() => setShowColorPicker(true)}
                  >
                    Color Picker
                  </Button>
                </View>

                {/* Quick color presets */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {device.colorProfiles.map((profile) => (
                    <Surface key={profile.id} style={styles.quickColorCard}>
                      <Button
                        mode={profile.id === selectedScene ? "contained" : "outlined"}
                        compact
                        onPress={() => onCommand(device.id, 'setColorProfile', { profileId: profile.id })}
                        style={styles.quickColorButton}
                      >
                        {profile.name}
                      </Button>
                    </Surface>
                  ))}
                </ScrollView>
              </Card.Content>
            </Card>
          )}

          {/* Circadian rhythm controls */}
          <CircadianControls />

          {/* Energy optimization */}
          <EnergyOptimization />

          {/* Advanced settings toggle */}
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
                  
                  {/* Maintenance info */}
                  <View style={styles.maintenanceInfo}>
                    <Text variant="titleSmall">Device Health</Text>
                    <ProgressBar 
                      progress={device.maintenanceSchedule?.healthScore ? device.maintenanceSchedule.healthScore / 100 : 1} 
                      color={theme.colors.primary}
                      style={styles.healthProgress}
                    />
                    <Text variant="bodySmall">
                      Health Score: {device.maintenanceSchedule?.healthScore || 100}/100
                    </Text>
                  </View>

                  {/* Firmware info */}
                  <View style={styles.firmwareInfo}>
                    <Text variant="titleSmall">Firmware</Text>
                    <Text variant="bodySmall">Version: {device.firmwareVersion}</Text>
                    <Text variant="bodySmall">Security: {device.securityLevel}</Text>
                  </View>
                </View>
              )}
            </Card.Content>
          </Card>
        </>
      )}

      {/* Color picker modal */}
      <Portal>
        <Modal
          visible={showColorPicker}
          onDismiss={() => setShowColorPicker(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <Card>
            <Card.Content>
              <Text variant="titleMedium" style={styles.modalTitle}>Professional Color Picker</Text>
              <ColorWheel onColorSelect={(color) => {
                onCommand(device.id, 'setColor', { color });
                setShowColorPicker(false);
              }} />
              <Button 
                mode="outlined" 
                onPress={() => setShowColorPicker(false)}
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
  compactControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compactSlider: {
    flex: 1,
    height: 20,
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
  masterControls: {
    alignItems: 'center',
  },
  sectionCard: {
    marginBottom: 16,
  },
  sectionTitle: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  controlRow: {
    marginBottom: 20,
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
    minWidth: 50,
    textAlign: 'right',
  },
  powerModeContainer: {
    marginTop: 8,
  },
  segmentedButtons: {
    marginTop: 8,
  },
  segmentedButton: {
    minWidth: 80,
  },
  scenesScroll: {
    marginVertical: 8,
  },
  sceneCard: {
    width: 160,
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
  sceneMetrics: {
    flexDirection: 'row',
    gap: 4,
  },
  sceneChip: {
    height: 24,
  },
  chipText: {
    fontSize: 10,
  },
  scenePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sceneColorPreview: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ccc',
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  quickActionButton: {
    flex: 1,
  },
  circadianContent: {
    marginTop: 16,
  },
  circadianGraph: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  graphTitle: {
    marginBottom: 12,
    textAlign: 'center',
  },
  circadianCurve: {
    height: 60,
  },
  gradientBar: {
    height: 30,
    borderRadius: 15,
    marginBottom: 8,
  },
  timeMarkers: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  circadianSettings: {
    gap: 12,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  energyMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 16,
  },
  energyMetric: {
    flex: 1,
    alignItems: 'center',
  },
  energyChip: {
    backgroundColor: '#e8f5e8',
  },
  energyCost: {
    color: '#666',
    marginTop: 4,
  },
  powerProgress: {
    width: 60,
    marginTop: 8,
  },
  recommendations: {
    marginTop: 16,
  },
  recommendationsTitle: {
    marginBottom: 8,
  },
  recommendationCard: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  quickColorCard: {
    width: 120,
    marginRight: 8,
    padding: 8,
    borderRadius: 8,
  },
  quickColorButton: {
    width: '100%',
  },
  advancedSettings: {
    marginTop: 16,
  },
  divider: {
    marginVertical: 16,
  },
  maintenanceInfo: {
    marginBottom: 16,
  },
  healthProgress: {
    marginVertical: 8,
  },
  firmwareInfo: {
    gap: 4,
  },
  modalContainer: {
    margin: 20,
  },
  modalTitle: {
    textAlign: 'center',
    marginBottom: 20,
  },
  modalCloseButton: {
    marginTop: 20,
  },
  colorWheelContainer: {
    alignItems: 'center',
    padding: 16,
  },
  colorPresets: {
    marginTop: 20,
    width: '100%',
  },
  colorPresetCard: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  colorPresetButton: {
    marginBottom: 8,
  },
  activeColorPreset: {
    backgroundColor: '#e3f2fd',
  },
  colorPresetDescription: {
    opacity: 0.7,
  },
});

export default LightingControl;