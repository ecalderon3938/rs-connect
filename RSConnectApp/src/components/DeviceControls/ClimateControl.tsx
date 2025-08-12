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
} from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Rect, Path, G, Defs, Stop, Polygon } from 'react-native-svg';
import { 
  AdvancedClimateDevice, 
  ClimateZone, 
  AirQualityData,
  OccupancyPattern 
} from '../../types/advanced-devices';

interface ClimateControlProps {
  device: AdvancedClimateDevice;
  onUpdate: (deviceId: string, updates: Partial<AdvancedClimateDevice>) => void;
  onCommand: (deviceId: string, command: string, params: any) => void;
  compact?: boolean;
}

const ClimateControl: React.FC<ClimateControlProps> = ({
  device,
  onUpdate,
  onCommand,
  compact = false,
}) => {
  const theme = useTheme();
  const screenWidth = Dimensions.get('window').width;
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showZoneModal, setShowZoneModal] = useState(false);
  const [selectedZone, setSelectedZone] = useState<ClimateZone | null>(null);
  const [predictiveMode, setPredictiveMode] = useState(device.predictiveSettings.enabled);

  // Temperature dial component
  const TemperatureDial: React.FC<{ 
    currentTemp: number; 
    targetTemp: number; 
    onTempChange: (temp: number) => void;
    size?: number;
  }> = ({ currentTemp, targetTemp, onTempChange, size = 200 }) => {
    const centerX = size / 2;
    const centerY = size / 2;
    const radius = size / 2 - 20;
    const minTemp = 50;
    const maxTemp = 85;

    // Calculate angles for temperature indicators
    const currentAngle = ((currentTemp - minTemp) / (maxTemp - minTemp)) * 270 - 135;
    const targetAngle = ((targetTemp - minTemp) / (maxTemp - minTemp)) * 270 - 135;

    const getPointOnCircle = (angle: number, r: number) => {
      const radian = (angle * Math.PI) / 180;
      return {
        x: centerX + r * Math.cos(radian),
        y: centerY + r * Math.sin(radian)
      };
    };

    const currentPoint = getPointOnCircle(currentAngle, radius - 10);
    const targetPoint = getPointOnCircle(targetAngle, radius - 10);

    return (
      <View style={styles.temperatureDialContainer}>
        <Svg width={size} height={size}>
          <Defs>
            <linearGradient id="tempGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor="#4FC3F7" stopOpacity="1" />
              <Stop offset="50%" stopColor="#66BB6A" stopOpacity="1" />
              <Stop offset="100%" stopColor="#FF7043" stopOpacity="1" />
            </linearGradient>
          </Defs>
          
          {/* Outer ring */}
          <Circle
            cx={centerX}
            cy={centerY}
            r={radius}
            fill="none"
            stroke="url(#tempGradient)"
            strokeWidth="12"
            strokeDasharray={`${270 * 2 * Math.PI * radius / 360} ${360 * 2 * Math.PI * radius / 360}`}
            strokeDashoffset={`${45 * 2 * Math.PI * radius / 360}`}
          />

          {/* Inner background */}
          <Circle
            cx={centerX}
            cy={centerY}
            r={radius - 30}
            fill={theme.colors.surface}
            stroke={theme.colors.outline}
            strokeWidth="1"
          />

          {/* Current temperature indicator */}
          <Circle
            cx={currentPoint.x}
            cy={currentPoint.y}
            r="8"
            fill={theme.colors.primary}
            stroke={theme.colors.surface}
            strokeWidth="3"
          />

          {/* Target temperature indicator */}
          <Circle
            cx={targetPoint.x}
            cy={targetPoint.y}
            r="6"
            fill={theme.colors.secondary}
            stroke={theme.colors.surface}
            strokeWidth="2"
          />
        </Svg>

        {/* Center display */}
        <View style={styles.temperatureCenter}>
          <Text variant="headlineMedium" style={styles.currentTemp}>
            {currentTemp}°
          </Text>
          <Text variant="bodySmall" style={styles.targetTemp}>
            Target: {targetTemp}°
          </Text>
          <Text variant="bodySmall" style={styles.tempMode}>
            {device.currentClimate.mode.toUpperCase()}
          </Text>
        </View>

        {/* Temperature adjustment controls */}
        <View style={styles.tempControls}>
          <IconButton
            icon="minus"
            mode="contained"
            size={20}
            onPress={() => onTempChange(targetTemp - 1)}
            style={styles.tempButton}
          />
          <IconButton
            icon="plus"
            mode="contained"
            size={20}
            onPress={() => onTempChange(targetTemp + 1)}
            style={styles.tempButton}
          />
        </View>
      </View>
    );
  };

  // Zone management component
  const ZoneManagement: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Multi-Zone Control</Text>
          <Button
            mode="outlined"
            compact
            icon="home-floor-1"
            onPress={() => setShowZoneModal(true)}
          >
            Zones ({device.zones.length})
          </Button>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.zonesScroll}>
          {device.zones.map((zone) => (
            <Surface key={zone.id} style={[
              styles.zoneCard,
              zone.occupancyStatus === 'occupied' && styles.occupiedZone
            ]}>
              <View style={styles.zoneHeader}>
                <Text variant="bodyMedium" numberOfLines={1}>{zone.name}</Text>
                <Badge 
                  visible={zone.occupancyStatus === 'occupied'} 
                  style={styles.occupancyBadge}
                >
                  {zone.rooms.length}
                </Badge>
              </View>
              
              <View style={styles.zoneTemps}>
                <Text variant="headlineSmall">{zone.currentTemp}°</Text>
                <Text variant="bodySmall" style={styles.zoneTarget}>
                  → {zone.targetTemp}°
                </Text>
              </View>

              <View style={styles.zoneStatus}>
                <Chip 
                  compact 
                  style={[
                    styles.statusChip,
                    zone.occupancyStatus === 'occupied' ? styles.occupiedChip :
                    zone.occupancyStatus === 'sleeping' ? styles.sleepingChip : styles.vacantChip
                  ]}
                >
                  {zone.occupancyStatus}
                </Chip>
                <Text variant="bodySmall">Priority: {zone.priority}</Text>
              </View>

              <Button
                mode={zone.independentControl ? "contained" : "outlined"}
                compact
                onPress={() => {
                  setSelectedZone(zone);
                  setShowZoneModal(true);
                }}
                style={styles.zoneControlButton}
              >
                {zone.independentControl ? 'Independent' : 'Linked'}
              </Button>
            </Surface>
          ))}
        </ScrollView>
      </Card.Content>
    </Card>
  );

  // Air quality monitoring
  const AirQualityMonitor: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Air Quality Intelligence</Text>
          <Chip 
            icon={
              device.airQuality.aqi <= 50 ? "leaf" :
              device.airQuality.aqi <= 100 ? "alert-circle-outline" :
              "alert"
            }
            style={[
              styles.aqiChip,
              device.airQuality.aqi <= 50 ? styles.goodAqi :
              device.airQuality.aqi <= 100 ? styles.moderateAqi : styles.poorAqi
            ]}
          >
            AQI {device.airQuality.aqi}
          </Chip>
        </View>

        <View style={styles.airQualityGrid}>
          <View style={styles.aqiMetric}>
            <Text variant="bodySmall">PM2.5</Text>
            <Text variant="titleMedium">{device.airQuality.pm25}</Text>
            <Text variant="bodySmall">μg/m³</Text>
          </View>
          
          <View style={styles.aqiMetric}>
            <Text variant="bodySmall">CO2</Text>
            <Text variant="titleMedium">{device.airQuality.co2}</Text>
            <Text variant="bodySmall">ppm</Text>
          </View>
          
          <View style={styles.aqiMetric}>
            <Text variant="bodySmall">VOC</Text>
            <Text variant="titleMedium">{device.airQuality.voc}</Text>
            <Text variant="bodySmall">ppb</Text>
          </View>
          
          <View style={styles.aqiMetric}>
            <Text variant="bodySmall">Humidity</Text>
            <Text variant="titleMedium">{device.airQuality.humidity}%</Text>
            <ProgressBar 
              progress={device.airQuality.humidity / 100} 
              color={theme.colors.primary}
              style={styles.humidityProgress}
            />
          </View>
        </View>

        {device.airQuality.recommendations.length > 0 && (
          <View style={styles.aqiRecommendations}>
            <Text variant="bodyMedium" style={styles.recommendationsTitle}>
              Smart Recommendations
            </Text>
            {device.airQuality.recommendations.slice(0, 2).map((rec, index) => (
              <Surface key={index} style={styles.recommendationCard}>
                <Text variant="bodySmall">{rec}</Text>
              </Surface>
            ))}
          </View>
        )}
      </Card.Content>
    </Card>
  );

  // Predictive controls
  const PredictiveControls: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Predictive Intelligence</Text>
          <Switch
            value={predictiveMode}
            onValueChange={(value) => {
              setPredictiveMode(value);
              onUpdate(device.id, {
                predictiveSettings: {
                  ...device.predictiveSettings,
                  enabled: value
                }
              });
            }}
          />
        </View>

        {predictiveMode && (
          <View style={styles.predictiveContent}>
            {/* Occupancy prediction visualization */}
            <Surface style={styles.occupancyGraph}>
              <Text variant="bodySmall" style={styles.graphTitle}>24-Hour Occupancy Prediction</Text>
              <View style={styles.occupancyVisualization}>
                {device.occupancyLearning.slice(0, 1).map((pattern) => (
                  <View key={pattern.roomId} style={styles.hourlyPattern}>
                    {pattern.hourlyOccupancy.map((probability, hour) => (
                      <View
                        key={hour}
                        style={[
                          styles.hourBar,
                          { 
                            height: probability * 40,
                            backgroundColor: probability > 0.7 ? '#4CAF50' : 
                                           probability > 0.3 ? '#FF9800' : '#E0E0E0'
                          }
                        ]}
                      />
                    ))}
                  </View>
                ))}
                <View style={styles.timeLabels}>
                  <Text variant="bodySmall">12AM</Text>
                  <Text variant="bodySmall">6AM</Text>
                  <Text variant="bodySmall">12PM</Text>
                  <Text variant="bodySmall">6PM</Text>
                </View>
              </View>
            </Surface>

            {/* Predictive settings */}
            <View style={styles.predictiveSettings}>
              <View style={styles.settingRow}>
                <Text variant="bodyMedium">Weather Forecasting</Text>
                <Switch
                  value={device.predictiveSettings.weatherForecasting}
                  onValueChange={(value) => onUpdate(device.id, {
                    predictiveSettings: { ...device.predictiveSettings, weatherForecasting: value }
                  })}
                />
              </View>
              
              <View style={styles.settingRow}>
                <Text variant="bodyMedium">Occupancy Prediction</Text>
                <Switch
                  value={device.predictiveSettings.occupancyPrediction}
                  onValueChange={(value) => onUpdate(device.id, {
                    predictiveSettings: { ...device.predictiveSettings, occupancyPrediction: value }
                  })}
                />
              </View>

              <View style={styles.settingRow}>
                <Text variant="bodyMedium">Energy Optimization</Text>
                <Switch
                  value={device.predictiveSettings.energyOptimization}
                  onValueChange={(value) => onUpdate(device.id, {
                    predictiveSettings: { ...device.predictiveSettings, energyOptimization: value }
                  })}
                />
              </View>

              {/* Comfort vs Energy priority slider */}
              <View style={styles.prioritySlider}>
                <Text variant="bodyMedium">Comfort vs Energy Priority</Text>
                <View style={styles.sliderContainer}>
                  <Text variant="bodySmall">Energy</Text>
                  <Slider
                    style={styles.slider}
                    minimumValue={1}
                    maximumValue={10}
                    value={device.predictiveSettings.comfortPriority}
                    onSlidingComplete={(value) => onUpdate(device.id, {
                      predictiveSettings: { ...device.predictiveSettings, comfortPriority: value }
                    })}
                    thumbColor={theme.colors.primary}
                    minimumTrackTintColor={theme.colors.primary}
                  />
                  <Text variant="bodySmall">Comfort</Text>
                </View>
                <Text variant="bodySmall" style={styles.priorityValue}>
                  Priority: {device.predictiveSettings.comfortPriority}/10
                </Text>
              </View>
            </View>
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
          <View style={styles.compactTempDisplay}>
            <Text variant="titleSmall">{device.currentClimate.currentTemp}°</Text>
            <Text variant="bodySmall">→ {device.currentClimate.targetTemp}°</Text>
          </View>
        </View>
        
        <View style={styles.compactControls}>
          <View style={styles.compactModeSelector}>
            <SegmentedButtons
              value={device.currentClimate.mode}
              onValueChange={(value) => onCommand(device.id, 'setMode', { mode: value })}
              buttons={[
                { value: 'cool', label: 'Cool', icon: 'snowflake' },
                { value: 'heat', label: 'Heat', icon: 'fire' },
                { value: 'auto', label: 'Auto', icon: 'auto-mode' },
              ]}
              style={styles.compactSegmented}
            />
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
              </View>
            </View>
          </View>
        </Card.Content>
      </Card>

      {/* Temperature control dial */}
      <Card style={styles.sectionCard}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.sectionTitle}>Temperature Control</Text>
          
          <View style={styles.temperatureSection}>
            <TemperatureDial
              currentTemp={device.currentClimate.currentTemp}
              targetTemp={device.currentClimate.targetTemp}
              onTempChange={(temp) => onCommand(device.id, 'setTargetTemp', { targetTemp: temp })}
            />
          </View>

          {/* Mode and fan controls */}
          <View style={styles.primaryControls}>
            <View style={styles.controlRow}>
              <Text variant="bodyMedium">System Mode</Text>
              <View style={styles.modeSelector}>
                <SegmentedButtons
                  value={device.currentClimate.mode}
                  onValueChange={(value) => onCommand(device.id, 'setMode', { mode: value })}
                  buttons={[
                    { value: 'off', label: 'Off' },
                    { value: 'heat', label: 'Heat' },
                    { value: 'cool', label: 'Cool' },
                    { value: 'auto', label: 'Auto' },
                  ]}
                  style={styles.segmentedButtons}
                />
              </View>
            </View>

            <View style={styles.controlRow}>
              <Text variant="bodyMedium">Fan Speed</Text>
              <View style={styles.sliderContainer}>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={100}
                  value={device.currentClimate.fanSpeed}
                  onSlidingComplete={(value) => onCommand(device.id, 'setFanSpeed', { fanSpeed: value })}
                  thumbColor={theme.colors.primary}
                  minimumTrackTintColor={theme.colors.primary}
                />
                <Text variant="bodyMedium" style={styles.sliderValue}>
                  {device.currentClimate.fanSpeed}%
                </Text>
              </View>
            </View>

            <View style={styles.controlRow}>
              <Text variant="bodyMedium">Energy Mode</Text>
              <View style={styles.energyModeSelector}>
                <SegmentedButtons
                  value={device.currentClimate.energyMode}
                  onValueChange={(value) => onCommand(device.id, 'setEnergyMode', { energyMode: value })}
                  buttons={[
                    { value: 'standard', label: 'Standard' },
                    { value: 'eco', label: 'Eco' },
                    { value: 'performance', label: 'Max' },
                  ]}
                  style={styles.segmentedButtons}
                />
              </View>
            </View>
          </View>
        </Card.Content>
      </Card>

      {/* Zone management */}
      <ZoneManagement />

      {/* Air quality monitoring */}
      <AirQualityMonitor />

      {/* Predictive controls */}
      <PredictiveControls />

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
              <View style={styles.capabilitiesGrid}>
                <Text variant="titleSmall">System Capabilities</Text>
                <View style={styles.capabilityChips}>
                  {device.climateCapabilities.heating && (
                    <Chip compact icon="fire" style={styles.capabilityChip}>Heating</Chip>
                  )}
                  {device.climateCapabilities.cooling && (
                    <Chip compact icon="snowflake" style={styles.capabilityChip}>Cooling</Chip>
                  )}
                  {device.climateCapabilities.airPurification && (
                    <Chip compact icon="air-filter" style={styles.capabilityChip}>Air Purification</Chip>
                  )}
                  {device.climateCapabilities.dehumidification && (
                    <Chip compact icon="water-percent" style={styles.capabilityChip}>Dehumidification</Chip>
                  )}
                  {device.climateCapabilities.zoneControl && (
                    <Chip compact icon="home-floor-1" style={styles.capabilityChip}>Zone Control</Chip>
                  )}
                </View>
              </View>

              {/* Maintenance info */}
              <View style={styles.maintenanceInfo}>
                <Text variant="titleSmall">System Health</Text>
                <ProgressBar 
                  progress={device.maintenanceSchedule?.healthScore ? device.maintenanceSchedule.healthScore / 100 : 1} 
                  color={theme.colors.primary}
                  style={styles.healthProgress}
                />
                <Text variant="bodySmall">
                  Health Score: {device.maintenanceSchedule?.healthScore || 100}/100
                </Text>
              </View>
            </View>
          )}
        </Card.Content>
      </Card>

      {/* Zone detail modal */}
      <Portal>
        <Modal
          visible={showZoneModal}
          onDismiss={() => {
            setShowZoneModal(false);
            setSelectedZone(null);
          }}
          contentContainerStyle={styles.modalContainer}
        >
          <Card>
            <Card.Content>
              <Text variant="titleMedium" style={styles.modalTitle}>
                {selectedZone ? `${selectedZone.name} Zone` : 'Zone Management'}
              </Text>
              
              {selectedZone && (
                <View style={styles.zoneDetails}>
                  <View style={styles.zoneDetailRow}>
                    <Text variant="bodyMedium">Rooms:</Text>
                    <Text variant="bodyMedium">{selectedZone.rooms.join(', ')}</Text>
                  </View>
                  <View style={styles.zoneDetailRow}>
                    <Text variant="bodyMedium">Current Temperature:</Text>
                    <Text variant="titleMedium">{selectedZone.currentTemp}°F</Text>
                  </View>
                  <View style={styles.zoneDetailRow}>
                    <Text variant="bodyMedium">Target Temperature:</Text>
                    <Text variant="titleMedium">{selectedZone.targetTemp}°F</Text>
                  </View>
                  <View style={styles.zoneDetailRow}>
                    <Text variant="bodyMedium">Occupancy Status:</Text>
                    <Chip compact style={styles.occupancyStatusChip}>
                      {selectedZone.occupancyStatus}
                    </Chip>
                  </View>
                </View>
              )}
              
              <Button 
                mode="outlined" 
                onPress={() => {
                  setShowZoneModal(false);
                  setSelectedZone(null);
                }}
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
  compactTempDisplay: {
    alignItems: 'flex-end',
  },
  compactControls: {
    marginTop: 8,
  },
  compactModeSelector: {
    marginTop: 8,
  },
  compactSegmented: {
    height: 32,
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
  temperatureSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  temperatureDialContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  temperatureCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentTemp: {
    fontWeight: 'bold',
  },
  targetTemp: {
    opacity: 0.7,
    marginTop: 4,
  },
  tempMode: {
    marginTop: 4,
    textTransform: 'uppercase',
    fontSize: 10,
  },
  tempControls: {
    position: 'absolute',
    bottom: -30,
    flexDirection: 'row',
    gap: 20,
  },
  tempButton: {
    backgroundColor: '#f5f5f5',
  },
  primaryControls: {
    gap: 20,
  },
  controlRow: {
    marginBottom: 20,
  },
  modeSelector: {
    marginTop: 8,
  },
  energyModeSelector: {
    marginTop: 8,
  },
  segmentedButtons: {
    marginTop: 8,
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
  zonesScroll: {
    marginVertical: 8,
  },
  zoneCard: {
    width: 180,
    marginRight: 12,
    padding: 12,
    borderRadius: 12,
  },
  occupiedZone: {
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  zoneHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  occupancyBadge: {
    backgroundColor: '#4CAF50',
  },
  zoneTemps: {
    alignItems: 'center',
    marginBottom: 12,
  },
  zoneTarget: {
    opacity: 0.7,
  },
  zoneStatus: {
    alignItems: 'center',
    gap: 4,
    marginBottom: 12,
  },
  occupiedChip: {
    backgroundColor: '#e8f5e8',
  },
  sleepingChip: {
    backgroundColor: '#e3f2fd',
  },
  vacantChip: {
    backgroundColor: '#f5f5f5',
  },
  zoneControlButton: {
    marginTop: 8,
  },
  airQualityGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 16,
  },
  aqiMetric: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  aqiChip: {
    height: 28,
  },
  goodAqi: {
    backgroundColor: '#e8f5e8',
  },
  moderateAqi: {
    backgroundColor: '#fff3e0',
  },
  poorAqi: {
    backgroundColor: '#ffebee',
  },
  humidityProgress: {
    width: 60,
    marginTop: 8,
  },
  aqiRecommendations: {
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
  predictiveContent: {
    marginTop: 16,
  },
  occupancyGraph: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  graphTitle: {
    marginBottom: 12,
    textAlign: 'center',
  },
  occupancyVisualization: {
    height: 60,
    position: 'relative',
  },
  hourlyPattern: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 40,
    marginBottom: 8,
  },
  hourBar: {
    width: 8,
    marginRight: 2,
    borderRadius: 2,
  },
  timeLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  predictiveSettings: {
    gap: 12,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  prioritySlider: {
    marginTop: 12,
  },
  priorityValue: {
    textAlign: 'center',
    marginTop: 8,
    opacity: 0.7,
  },
  advancedSettings: {
    marginTop: 16,
  },
  divider: {
    marginVertical: 16,
  },
  capabilitiesGrid: {
    marginBottom: 16,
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
  maintenanceInfo: {
    marginBottom: 16,
  },
  healthProgress: {
    marginVertical: 8,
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
  zoneDetails: {
    gap: 12,
    marginBottom: 20,
  },
  zoneDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  occupancyStatusChip: {
    backgroundColor: '#e8f5e8',
  },
});

export default ClimateControl;