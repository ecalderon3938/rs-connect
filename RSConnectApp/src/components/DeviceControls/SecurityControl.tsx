import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Dimensions, Alert } from 'react-native';
import { 
  Card, 
  Text, 
  Button, 
  Switch, 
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
  List,
  Avatar,
} from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Rect, Path, G, Defs, Stop, Polygon } from 'react-native-svg';
import { 
  AdvancedSecurityDevice, 
  SecurityAlert, 
  FamilyMember, 
  BehaviorPattern,
  ThreatAssessment 
} from '../../types/advanced-devices';

interface SecurityControlProps {
  device: AdvancedSecurityDevice;
  onUpdate: (deviceId: string, updates: Partial<AdvancedSecurityDevice>) => void;
  onCommand: (deviceId: string, command: string, params: any) => void;
  compact?: boolean;
}

const SecurityControl: React.FC<SecurityControlProps> = ({
  device,
  onUpdate,
  onCommand,
  compact = false,
}) => {
  const theme = useTheme();
  const screenWidth = Dimensions.get('window').width;
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);
  const [showAccessControl, setShowAccessControl] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState<SecurityAlert | null>(null);

  // Threat level indicator
  const ThreatLevelIndicator: React.FC<{ assessment: ThreatAssessment }> = ({ assessment }) => {
    const getThreatColor = (level: string) => {
      switch (level) {
        case 'green': return '#4CAF50';
        case 'yellow': return '#FFC107';
        case 'orange': return '#FF9800';
        case 'red': return '#F44336';
        default: return '#9E9E9E';
      }
    };

    const getThreatLabel = (level: string) => {
      switch (level) {
        case 'green': return 'Secure';
        case 'yellow': return 'Low Risk';
        case 'orange': return 'Medium Risk';
        case 'red': return 'High Risk';
        default: return 'Unknown';
      }
    };

    return (
      <View style={styles.threatIndicator}>
        <View style={[
          styles.threatLevel,
          { backgroundColor: getThreatColor(assessment.currentLevel) }
        ]}>
          <Text variant="titleMedium" style={styles.threatLevelText}>
            {getThreatLabel(assessment.currentLevel)}
          </Text>
          <Text variant="bodySmall" style={styles.threatConfidence}>
            AI Confidence: {Math.round(assessment.aiConfidence * 100)}%
          </Text>
        </View>
        
        <View style={styles.threatFactors}>
          {assessment.factors.slice(0, 3).map((factor, index) => (
            <Chip 
              key={index}
              compact 
              style={[
                styles.factorChip,
                { backgroundColor: factor.severity > 7 ? '#ffebee' : '#f3e5f5' }
              ]}
            >
              {factor.type} ({factor.severity}/10)
            </Chip>
          ))}
        </View>
      </View>
    );
  };

  // Security status overview
  const SecurityStatusOverview: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Security Status</Text>
          <Chip 
            icon={device.currentSecurity.armingState === 'disarmed' ? 'shield-off' : 'shield-check'}
            style={[
              styles.armingChip,
              device.currentSecurity.armingState === 'disarmed' ? styles.disarmedChip : styles.armedChip
            ]}
          >
            {device.currentSecurity.armingState.toUpperCase()}
          </Chip>
        </View>

        {/* System arming controls */}
        <View style={styles.armingControls}>
          <SegmentedButtons
            value={device.currentSecurity.armingState}
            onValueChange={(value) => onCommand(device.id, 'setArmingState', { state: value })}
            buttons={[
              { value: 'disarmed', label: 'Disarm', icon: 'shield-off' },
              { value: 'home', label: 'Home', icon: 'home' },
              { value: 'away', label: 'Away', icon: 'shield-check' },
              { value: 'night', label: 'Night', icon: 'weather-night' },
            ]}
            style={styles.armingSegmented}
          />
        </View>

        {/* Threat assessment */}
        <View style={styles.threatSection}>
          <Text variant="titleSmall" style={styles.subsectionTitle}>Threat Assessment</Text>
          <ThreatLevelIndicator assessment={device.threatAssessment} />
        </View>

        {/* Active zones */}
        <View style={styles.zonesSection}>
          <View style={styles.zonesHeader}>
            <Text variant="titleSmall">Active Zones ({device.currentSecurity.activeZones.length})</Text>
            <Text variant="bodySmall">Bypassed: {device.currentSecurity.bypassedZones.length}</Text>
          </View>
          
          <View style={styles.zonesList}>
            {device.currentSecurity.activeZones.map((zone, index) => (
              <Chip 
                key={index}
                compact 
                icon="shield-check" 
                style={styles.activeZoneChip}
              >
                {zone}
              </Chip>
            ))}
            {device.currentSecurity.bypassedZones.map((zone, index) => (
              <Chip 
                key={`bypassed-${index}`}
                compact 
                icon="shield-off" 
                style={styles.bypassedZoneChip}
              >
                {zone}
              </Chip>
            ))}
          </View>
        </View>

        {/* Quick actions */}
        <View style={styles.quickActions}>
          <Button
            mode="outlined"
            compact
            icon="alert"
            onPress={() => setShowAlerts(true)}
            style={styles.quickActionButton}
          >
            Alerts ({device.alerts.filter(a => !a.acknowledged).length})
          </Button>
          <Button
            mode="outlined"
            compact
            icon="account-group"
            onPress={() => setShowAccessControl(true)}
            style={styles.quickActionButton}
          >
            Access Control
          </Button>
        </View>
      </Card.Content>
    </Card>
  );

  // AI behavior analysis
  const BehaviorAnalysis: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">AI Behavior Analysis</Text>
          <Switch
            value={device.currentSecurity.aiAnalysisActive}
            onValueChange={(value) => onUpdate(device.id, {
              currentSecurity: { ...device.currentSecurity, aiAnalysisActive: value }
            })}
          />
        </View>

        {device.currentSecurity.aiAnalysisActive && (
          <View style={styles.behaviorContent}>
            {/* Learned patterns */}
            <View style={styles.patternsSection}>
              <Text variant="titleSmall" style={styles.subsectionTitle}>Learned Patterns</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {device.behaviorLearning.slice(0, 5).map((pattern) => (
                  <Surface key={pattern.id} style={[
                    styles.patternCard,
                    pattern.normal ? styles.normalPattern : styles.anomalyPattern
                  ]}>
                    <View style={styles.patternHeader}>
                      <Text variant="bodyMedium" numberOfLines={1}>{pattern.type}</Text>
                      <Badge 
                        style={[
                          styles.confidenceBadge,
                          pattern.confidence > 0.8 ? styles.highConfidence : styles.lowConfidence
                        ]}
                      >
                        {Math.round(pattern.confidence * 100)}%
                      </Badge>
                    </View>
                    
                    <Text variant="bodySmall" numberOfLines={2} style={styles.patternDescription}>
                      {pattern.pattern}
                    </Text>
                    
                    <View style={styles.patternStats}>
                      <Text variant="bodySmall">Frequency: {pattern.frequency}</Text>
                      <Text variant="bodySmall">Last: {new Date(pattern.lastSeen).toLocaleDateString()}</Text>
                    </View>
                    
                    <Chip 
                      compact 
                      style={[
                        styles.patternStatusChip,
                        pattern.normal ? styles.normalChip : styles.anomalyChip
                      ]}
                    >
                      {pattern.normal ? 'Normal' : 'Anomaly'}
                    </Chip>
                  </Surface>
                ))}
              </ScrollView>
            </View>

            {/* Anomaly detection settings */}
            <View style={styles.anomalySettings}>
              <Text variant="titleSmall" style={styles.subsectionTitle}>Detection Sensitivity</Text>
              <View style={styles.sensitivityControls}>
                <SegmentedButtons
                  value="medium"
                  onValueChange={(value) => {/* Update sensitivity */}}
                  buttons={[
                    { value: 'low', label: 'Low' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'high', label: 'High' },
                  ]}
                  style={styles.sensitivitySegmented}
                />
              </View>
            </View>

            {/* AI recommendations */}
            {device.threatAssessment.recommendations.length > 0 && (
              <View style={styles.recommendationsSection}>
                <Text variant="titleSmall" style={styles.subsectionTitle}>AI Recommendations</Text>
                {device.threatAssessment.recommendations.slice(0, 3).map((rec, index) => (
                  <Surface key={index} style={styles.recommendationCard}>
                    <View style={styles.recommendationContent}>
                      <IconButton icon="lightbulb-outline" size={16} />
                      <Text variant="bodySmall" style={styles.recommendationText}>{rec}</Text>
                    </View>
                  </Surface>
                ))}
              </View>
            )}
          </View>
        )}
      </Card.Content>
    </Card>
  );

  // Live monitoring feeds
  const LiveMonitoring: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Live Monitoring</Text>
          <View style={styles.monitoringStatus}>
            <Chip 
              compact 
              icon={device.currentSecurity.recordingActive ? "record-rec" : "record"}
              style={[
                styles.recordingChip,
                device.currentSecurity.recordingActive ? styles.recordingActive : styles.recordingInactive
              ]}
            >
              {device.currentSecurity.recordingActive ? 'Recording' : 'Standby'}
            </Chip>
            <Chip 
              compact 
              icon={device.currentSecurity.livestreamActive ? "video" : "video-off"}
              style={[
                styles.livestreamChip,
                device.currentSecurity.livestreamActive ? styles.livestreamActive : styles.livestreamInactive
              ]}
            >
              {device.currentSecurity.livestreamActive ? 'Live' : 'Offline'}
            </Chip>
          </View>
        </View>

        {/* Camera grid placeholder */}
        <View style={styles.cameraGrid}>
          {[1, 2, 3, 4].map((camera) => (
            <Surface key={camera} style={styles.cameraFeed}>
              <View style={styles.cameraPlaceholder}>
                <IconButton icon="camera" size={32} />
                <Text variant="bodySmall">Camera {camera}</Text>
                <View style={styles.cameraStatus}>
                  <View style={[
                    styles.statusDot,
                    { backgroundColor: camera <= 2 ? '#4CAF50' : '#FF9800' }
                  ]} />
                  <Text variant="bodySmall">
                    {camera <= 2 ? 'Online' : 'Motion'}
                  </Text>
                </View>
              </View>
            </Surface>
          ))}
        </View>

        {/* Quick monitoring actions */}
        <View style={styles.monitoringActions}>
          <Button
            mode={device.currentSecurity.recordingActive ? "contained" : "outlined"}
            compact
            icon="record"
            onPress={() => onCommand(device.id, 'toggleRecording', {})}
            style={styles.monitoringButton}
          >
            {device.currentSecurity.recordingActive ? 'Stop Recording' : 'Start Recording'}
          </Button>
          <Button
            mode={device.currentSecurity.livestreamActive ? "contained" : "outlined"}
            compact
            icon="video"
            onPress={() => onCommand(device.id, 'toggleLivestream', {})}
            style={styles.monitoringButton}
          >
            {device.currentSecurity.livestreamActive ? 'Stop Stream' : 'Start Stream'}
          </Button>
        </View>
      </Card.Content>
    </Card>
  );

  if (compact) {
    // Compact view for 3D floor plan integration
    return (
      <Surface style={styles.compactContainer}>
        <View style={styles.compactHeader}>
          <Text variant="bodyMedium">{device.name}</Text>
          <Chip 
            compact
            icon={device.currentSecurity.armingState === 'disarmed' ? 'shield-off' : 'shield-check'}
            style={[
              styles.compactStatusChip,
              device.currentSecurity.armingState === 'disarmed' ? styles.disarmedChip : styles.armedChip
            ]}
          >
            {device.currentSecurity.armingState.toUpperCase()}
          </Chip>
        </View>
        
        <View style={styles.compactControls}>
          <View style={styles.compactThreatLevel}>
            <View style={[
              styles.compactThreatIndicator,
              { backgroundColor: device.threatAssessment.currentLevel === 'green' ? '#4CAF50' : '#FF9800' }
            ]} />
            <Text variant="bodySmall">
              {device.threatAssessment.currentLevel === 'green' ? 'Secure' : 'Alert'}
            </Text>
          </View>
          {device.alerts.filter(a => !a.acknowledged).length > 0 && (
            <Badge style={styles.compactAlertBadge}>
              {device.alerts.filter(a => !a.acknowledged).length}
            </Badge>
          )}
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
                  icon="shield"
                  compact
                  style={[styles.statusChip, styles.securityChip]}
                >
                  {device.securityLevel}
                </Chip>
              </View>
            </View>
          </View>
        </Card.Content>
      </Card>

      {/* Security status overview */}
      <SecurityStatusOverview />

      {/* AI behavior analysis */}
      <BehaviorAnalysis />

      {/* Live monitoring */}
      <LiveMonitoring />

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
                <Text variant="titleSmall">Security Capabilities</Text>
                <View style={styles.capabilityChips}>
                  {device.securityCapabilities.cameras && (
                    <Chip compact icon="camera" style={styles.capabilityChip}>Cameras</Chip>
                  )}
                  {device.securityCapabilities.faceRecognition && (
                    <Chip compact icon="face-recognition" style={styles.capabilityChip}>Face Recognition</Chip>
                  )}
                  {device.securityCapabilities.motionDetection && (
                    <Chip compact icon="motion-sensor" style={styles.capabilityChip}>Motion Detection</Chip>
                  )}
                  {device.securityCapabilities.smartLocks && (
                    <Chip compact icon="lock-smart" style={styles.capabilityChip}>Smart Locks</Chip>
                  )}
                  {device.securityCapabilities.biometricAccess && (
                    <Chip compact icon="fingerprint" style={styles.capabilityChip}>Biometric Access</Chip>
                  )}
                </View>
              </View>

              {/* Emergency features */}
              <View style={styles.emergencySection}>
                <Text variant="titleSmall">Emergency Features</Text>
                <View style={styles.emergencyControls}>
                  <Button
                    mode="outlined"
                    icon="alert-octagon"
                    onPress={() => {
                      Alert.alert(
                        'Emergency Alert',
                        'This will trigger an immediate emergency response. Continue?',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Trigger', onPress: () => onCommand(device.id, 'emergencyAlert', {}) }
                        ]
                      );
                    }}
                    style={styles.emergencyButton}
                  >
                    Emergency Alert
                  </Button>
                  <Button
                    mode="outlined"
                    icon="lock-open"
                    onPress={() => onCommand(device.id, 'emergencyUnlock', {})}
                    style={styles.emergencyButton}
                  >
                    Emergency Unlock
                  </Button>
                </View>
              </View>
            </View>
          )}
        </Card.Content>
      </Card>

      {/* Alerts modal */}
      <Portal>
        <Modal
          visible={showAlerts}
          onDismiss={() => setShowAlerts(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <Card>
            <Card.Content>
              <Text variant="titleMedium" style={styles.modalTitle}>Security Alerts</Text>
              
              <ScrollView style={styles.alertsList}>
                {device.alerts.map((alert) => (
                  <Surface key={alert.id} style={[
                    styles.alertCard,
                    !alert.acknowledged && styles.unacknowledgedAlert
                  ]}>
                    <View style={styles.alertHeader}>
                      <View style={styles.alertInfo}>
                        <Text variant="bodyMedium">{alert.type.toUpperCase()}</Text>
                        <Chip 
                          compact 
                          style={[
                            styles.severityChip,
                            alert.severity === 'critical' ? styles.criticalSeverity :
                            alert.severity === 'high' ? styles.highSeverity :
                            alert.severity === 'medium' ? styles.mediumSeverity : styles.lowSeverity
                          ]}
                        >
                          {alert.severity}
                        </Chip>
                      </View>
                      <Text variant="bodySmall">
                        {new Date(alert.timestamp).toLocaleString()}
                      </Text>
                    </View>
                    
                    <Text variant="bodySmall" style={styles.alertMessage}>
                      {alert.message}
                    </Text>
                    
                    {alert.location && (
                      <Text variant="bodySmall" style={styles.alertLocation}>
                        Location: {alert.location}
                      </Text>
                    )}
                    
                    {!alert.acknowledged && (
                      <Button
                        mode="outlined"
                        compact
                        onPress={() => onCommand(device.id, 'acknowledgeAlert', { alertId: alert.id })}
                        style={styles.acknowledgeButton}
                      >
                        Acknowledge
                      </Button>
                    )}
                  </Surface>
                ))}
              </ScrollView>
              
              <Button 
                mode="outlined" 
                onPress={() => setShowAlerts(false)}
                style={styles.modalCloseButton}
              >
                Close
              </Button>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      {/* Access control modal */}
      <Portal>
        <Modal
          visible={showAccessControl}
          onDismiss={() => setShowAccessControl(false)}
          contentContainerStyle={styles.modalContainer}
        >
          <Card>
            <Card.Content>
              <Text variant="titleMedium" style={styles.modalTitle}>Access Control</Text>
              
              <ScrollView style={styles.accessList}>
                <Text variant="titleSmall" style={styles.familyMembersTitle}>Family Members</Text>
                {device.accessControl.familyMembers.map((member) => (
                  <List.Item
                    key={member.id}
                    title={member.name}
                    description={`Access Level: ${member.accessLevel}`}
                    left={() => <Avatar.Text size={40} label={member.name.charAt(0)} />}
                    right={() => (
                      <View style={styles.memberActions}>
                        <Chip compact style={styles.accessLevelChip}>
                          {member.accessLevel}
                        </Chip>
                        <Switch value={member.notifications} onValueChange={() => {}} />
                      </View>
                    )}
                    style={styles.memberItem}
                  />
                ))}
                
                <Divider style={styles.modalDivider} />
                
                <Text variant="titleSmall" style={styles.guestAccessTitle}>Guest Access</Text>
                {device.accessControl.guestAccess.map((guest) => (
                  <List.Item
                    key={guest.id}
                    title={guest.name}
                    description={`Valid until: ${new Date(guest.validUntil).toLocaleDateString()}`}
                    left={() => <Avatar.Icon size={40} icon="account-clock" />}
                    right={() => (
                      <Button mode="outlined" compact>
                        Revoke
                      </Button>
                    )}
                    style={styles.guestItem}
                  />
                ))}
              </ScrollView>
              
              <Button 
                mode="outlined" 
                onPress={() => setShowAccessControl(false)}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  compactThreatLevel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compactThreatIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  compactAlertBadge: {
    backgroundColor: '#F44336',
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
  securityChip: {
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
  armingChip: {
    height: 32,
  },
  disarmedChip: {
    backgroundColor: '#ffebee',
  },
  armedChip: {
    backgroundColor: '#e8f5e8',
  },
  armingControls: {
    marginBottom: 20,
  },
  armingSegmented: {
    marginTop: 8,
  },
  threatSection: {
    marginBottom: 20,
  },
  subsectionTitle: {
    marginBottom: 12,
  },
  threatIndicator: {
    alignItems: 'center',
    gap: 12,
  },
  threatLevel: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    minWidth: 150,
  },
  threatLevelText: {
    color: 'white',
    fontWeight: 'bold',
  },
  threatConfidence: {
    color: 'white',
    opacity: 0.9,
    marginTop: 4,
  },
  threatFactors: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  factorChip: {
    height: 24,
  },
  zonesSection: {
    marginBottom: 20,
  },
  zonesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  zonesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  activeZoneChip: {
    backgroundColor: '#e8f5e8',
  },
  bypassedZoneChip: {
    backgroundColor: '#ffebee',
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  quickActionButton: {
    flex: 1,
  },
  behaviorContent: {
    marginTop: 16,
  },
  patternsSection: {
    marginBottom: 20,
  },
  patternCard: {
    width: 200,
    marginRight: 12,
    padding: 12,
    borderRadius: 12,
  },
  normalPattern: {
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  anomalyPattern: {
    borderWidth: 1,
    borderColor: '#FF9800',
  },
  patternHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  confidenceBadge: {
    fontSize: 10,
  },
  highConfidence: {
    backgroundColor: '#4CAF50',
  },
  lowConfidence: {
    backgroundColor: '#FF9800',
  },
  patternDescription: {
    marginBottom: 8,
  },
  patternStats: {
    marginBottom: 8,
  },
  patternStatusChip: {
    height: 24,
    alignSelf: 'flex-start',
  },
  normalChip: {
    backgroundColor: '#e8f5e8',
  },
  anomalyChip: {
    backgroundColor: '#fff3e0',
  },
  anomalySettings: {
    marginBottom: 20,
  },
  sensitivityControls: {
    marginTop: 8,
  },
  sensitivitySegmented: {
    height: 36,
  },
  recommendationsSection: {
    marginTop: 16,
  },
  recommendationCard: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  recommendationContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recommendationText: {
    flex: 1,
    marginLeft: 8,
  },
  monitoringStatus: {
    flexDirection: 'row',
    gap: 8,
  },
  recordingChip: {
    height: 28,
  },
  recordingActive: {
    backgroundColor: '#ffebee',
  },
  recordingInactive: {
    backgroundColor: '#f5f5f5',
  },
  livestreamChip: {
    height: 28,
  },
  livestreamActive: {
    backgroundColor: '#e3f2fd',
  },
  livestreamInactive: {
    backgroundColor: '#f5f5f5',
  },
  cameraGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginVertical: 16,
  },
  cameraFeed: {
    width: '48%',
    aspectRatio: 16/9,
    borderRadius: 8,
    overflow: 'hidden',
  },
  cameraPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  cameraStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  monitoringActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  monitoringButton: {
    flex: 1,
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
  emergencySection: {
    marginBottom: 20,
  },
  emergencyControls: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  emergencyButton: {
    flex: 1,
    borderColor: '#F44336',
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
  alertsList: {
    maxHeight: 300,
  },
  alertCard: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  unacknowledgedAlert: {
    borderWidth: 1,
    borderColor: '#FF9800',
  },
  alertHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  alertInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  severityChip: {
    height: 20,
  },
  criticalSeverity: {
    backgroundColor: '#ffebee',
  },
  highSeverity: {
    backgroundColor: '#fff3e0',
  },
  mediumSeverity: {
    backgroundColor: '#f3e5f5',
  },
  lowSeverity: {
    backgroundColor: '#e8f5e8',
  },
  alertMessage: {
    marginBottom: 8,
  },
  alertLocation: {
    opacity: 0.7,
    marginBottom: 8,
  },
  acknowledgeButton: {
    alignSelf: 'flex-start',
  },
  accessList: {
    maxHeight: 400,
  },
  familyMembersTitle: {
    marginBottom: 8,
  },
  memberItem: {
    paddingHorizontal: 0,
  },
  memberActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  accessLevelChip: {
    height: 24,
  },
  guestAccessTitle: {
    marginBottom: 8,
  },
  guestItem: {
    paddingHorizontal: 0,
  },
});

export default SecurityControl;