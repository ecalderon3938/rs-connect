/**
 * Professional Installation & Commissioning Wizard
 * Guided workflow for device discovery, configuration, and validation
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {
  Card,
  Button,
  Stepper,
  TextInput,
  Chip,
  ProgressBar,
  List,
  IconButton,
  Divider,
} from 'react-native-paper';
import { installationService, CommissioningProject, DiscoveredDevice, ValidationTest } from '../../services/professional/installationService';

interface InstallationWizardProps {
  onComplete?: (project: CommissioningProject) => void;
  onCancel?: () => void;
}

const InstallationWizard: React.FC<InstallationWizardProps> = ({
  onComplete,
  onCancel,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [project, setProject] = useState<CommissioningProject | null>(null);
  const [loading, setLoading] = useState(false);
  const [discoveredDevices, setDiscoveredDevices] = useState<DiscoveredDevice[]>([]);
  const [validationTests, setValidationTests] = useState<ValidationTest[]>([]);
  const [discoveryProgress, setDiscoveryProgress] = useState(0);

  // Project creation form data
  const [projectForm, setProjectForm] = useState({
    name: '',
    clientName: '',
    propertyAddress: '',
    installerName: '',
    targetCompletionDate: new Date(),
    projectType: 'residential' as const,
    systemComplexity: 'basic' as const,
    estimatedValue: 0,
  });

  const steps = [
    'Project Setup',
    'Device Discovery',
    'Configuration',
    'Network Optimization',
    'Validation & Testing',
    'Documentation',
    'Completion',
  ];

  useEffect(() => {
    if (project && currentStep === 1) {
      startDeviceDiscovery();
    }
  }, [project, currentStep]);

  const createProject = async () => {
    try {
      setLoading(true);
      const newProject = await installationService.createProject(projectForm);
      setProject(newProject);
      setCurrentStep(1);
    } catch (error) {
      Alert.alert('Error', 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  const startDeviceDiscovery = async () => {
    if (!project) return;

    try {
      setLoading(true);
      await installationService.startDeviceDiscovery(project.id);
      
      // Poll for discovered devices
      const pollInterval = setInterval(async () => {
        try {
          const devices = await installationService.getDiscoveredDevices(project.id);
          setDiscoveredDevices(devices);
          setDiscoveryProgress(Math.min(devices.length * 10, 100));
          
          if (!installationService.isDiscoveryActive()) {
            clearInterval(pollInterval);
            setLoading(false);
          }
        } catch (error) {
          console.error('Discovery polling error:', error);
        }
      }, 2000);
    } catch (error) {
      Alert.alert('Error', 'Failed to start device discovery');
      setLoading(false);
    }
  };

  const configureDevice = async (deviceId: string, config: any) => {
    if (!project) return;

    try {
      await installationService.configureDevice(project.id, deviceId, config);
      
      // Update device status in local state
      setDiscoveredDevices(prev =>
        prev.map(device =>
          device.id === deviceId
            ? { ...device, configurationStatus: 'configured' }
            : device
        )
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to configure device');
    }
  };

  const runNetworkOptimization = async () => {
    if (!project) return;

    try {
      setLoading(true);
      const diagnostics = await installationService.performNetworkDiagnostics(project.id);
      
      if (diagnostics.overallHealth < 80) {
        const result = await installationService.optimizeNetwork(project.id, {
          channelOptimization: true,
          meshOptimization: true,
          qosConfiguration: true,
          devicePrioritization: true,
        });
        
        Alert.alert(
          'Network Optimized',
          `Applied optimizations: ${result.appliedOptimizations.join(', ')}`
        );
      }
      
      setCurrentStep(4);
    } catch (error) {
      Alert.alert('Error', 'Failed to optimize network');
    } finally {
      setLoading(false);
    }
  };

  const runValidationTests = async () => {
    if (!project) return;

    try {
      setLoading(true);
      const tests = await installationService.runValidationTests(project.id);
      setValidationTests(tests);
      
      // Check for critical failures
      const criticalFailures = tests.filter(test => test.status === 'failed' && test.criticalFailure);
      if (criticalFailures.length > 0) {
        Alert.alert(
          'Critical Test Failures',
          `${criticalFailures.length} critical tests failed. Please address these issues before proceeding.`
        );
      } else {
        setCurrentStep(5);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to run validation tests');
    } finally {
      setLoading(false);
    }
  };

  const generateDocumentation = async () => {
    if (!project) return;

    try {
      setLoading(true);
      await installationService.generateDocumentation(project.id, {
        systemDiagram: true,
        deviceList: true,
        configurationDetails: true,
        networkTopology: true,
        userManual: true,
        maintenanceSchedule: true,
        troubleshootingGuide: true,
      });
      
      setCurrentStep(6);
    } catch (error) {
      Alert.alert('Error', 'Failed to generate documentation');
    } finally {
      setLoading(false);
    }
  };

  const completeCommissioning = async () => {
    if (!project) return;

    try {
      setLoading(true);
      const result = await installationService.completeCommissioning(project.id, {
        clientSignature: 'Digital signature placeholder',
        installerSignature: 'Digital signature placeholder',
        completionNotes: 'Installation completed successfully',
        handoverDocuments: ['System Manual', 'Warranty Information'],
        warrantyInformation: '2-year warranty on all devices',
        maintenanceSchedule: 'Quarterly maintenance recommended',
      });
      
      Alert.alert(
        'Commission Complete',
        'Project has been successfully commissioned!',
        [
          {
            text: 'OK',
            onPress: () => onComplete?.(project),
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to complete commissioning');
    } finally {
      setLoading(false);
    }
  };

  const renderProjectSetup = () => (
    <Card style={styles.stepCard}>
      <Card.Title title="Project Setup" subtitle="Create a new commissioning project" />
      <Card.Content>
        <TextInput
          label="Project Name"
          value={projectForm.name}
          onChangeText={(text) => setProjectForm(prev => ({ ...prev, name: text }))}
          style={styles.input}
        />
        <TextInput
          label="Client Name"
          value={projectForm.clientName}
          onChangeText={(text) => setProjectForm(prev => ({ ...prev, clientName: text }))}
          style={styles.input}
        />
        <TextInput
          label="Property Address"
          value={projectForm.propertyAddress}
          onChangeText={(text) => setProjectForm(prev => ({ ...prev, propertyAddress: text }))}
          style={styles.input}
          multiline
        />
        <TextInput
          label="Installer Name"
          value={projectForm.installerName}
          onChangeText={(text) => setProjectForm(prev => ({ ...prev, installerName: text }))}
          style={styles.input}
        />
        
        <View style={styles.chipGroup}>
          <Text style={styles.chipLabel}>Project Type:</Text>
          {(['residential', 'commercial', 'industrial'] as const).map((type) => (
            <Chip
              key={type}
              selected={projectForm.projectType === type}
              onPress={() => setProjectForm(prev => ({ ...prev, projectType: type }))}
              style={styles.chip}
            >
              {type.charAt(0).toUpperCase() + type.slice(1)}
            </Chip>
          ))}
        </View>

        <View style={styles.chipGroup}>
          <Text style={styles.chipLabel}>System Complexity:</Text>
          {(['basic', 'advanced', 'enterprise'] as const).map((complexity) => (
            <Chip
              key={complexity}
              selected={projectForm.systemComplexity === complexity}
              onPress={() => setProjectForm(prev => ({ ...prev, systemComplexity: complexity }))}
              style={styles.chip}
            >
              {complexity.charAt(0).toUpperCase() + complexity.slice(1)}
            </Chip>
          ))}
        </View>
      </Card.Content>
      <Card.Actions>
        <Button mode="contained" onPress={createProject} loading={loading}>
          Create Project
        </Button>
      </Card.Actions>
    </Card>
  );

  const renderDeviceDiscovery = () => (
    <Card style={styles.stepCard}>
      <Card.Title title="Device Discovery" subtitle="Scanning for smart home devices" />
      <Card.Content>
        <ProgressBar progress={discoveryProgress / 100} style={styles.progressBar} />
        <Text style={styles.progressText}>
          {loading ? 'Scanning network...' : `Found ${discoveredDevices.length} devices`}
        </Text>
        
        {discoveredDevices.map((device) => (
          <List.Item
            key={device.id}
            title={device.name || device.type}
            description={`${device.manufacturer} ${device.model} - ${device.ipAddress}`}
            left={(props) => <List.Icon {...props} icon="devices" />}
            right={() => (
              <Chip
                mode="outlined"
                textStyle={{
                  color: device.configurationStatus === 'configured' ? '#4CAF50' : '#FF9800'
                }}
              >
                {device.configurationStatus}
              </Chip>
            )}
            onPress={() => {
              // Show device configuration modal
              Alert.prompt(
                'Configure Device',
                `Configure ${device.name}`,
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Configure',
                    onPress: (room) => configureDevice(device.id, {
                      name: device.name,
                      room: room || 'Living Room',
                      settings: {},
                    }),
                  },
                ],
                'plain-text',
                'Living Room'
              );
            }}
          />
        ))}
      </Card.Content>
      <Card.Actions>
        <Button
          mode="outlined"
          onPress={() => installationService.stopDeviceDiscovery()}
          disabled={!loading}
        >
          Stop Discovery
        </Button>
        <Button
          mode="contained"
          onPress={() => setCurrentStep(3)}
          disabled={discoveredDevices.length === 0}
        >
          Continue
        </Button>
      </Card.Actions>
    </Card>
  );

  const renderConfiguration = () => (
    <Card style={styles.stepCard}>
      <Card.Title title="Device Configuration" subtitle="Configure discovered devices" />
      <Card.Content>
        <Text style={styles.sectionTitle}>Configuration Summary</Text>
        <Text>Configured Devices: {discoveredDevices.filter(d => d.configurationStatus === 'configured').length}</Text>
        <Text>Pending Devices: {discoveredDevices.filter(d => d.configurationStatus === 'discovered').length}</Text>
        
        <Divider style={styles.divider} />
        
        {discoveredDevices.filter(d => d.configurationStatus === 'discovered').map((device) => (
          <List.Item
            key={device.id}
            title={device.name || device.type}
            description="Needs configuration"
            right={() => (
              <Button
                mode="outlined"
                onPress={() => {
                  Alert.prompt(
                    'Configure Device',
                    'Enter room name:',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Configure',
                        onPress: (room) => configureDevice(device.id, {
                          name: device.name,
                          room: room || 'Living Room',
                          settings: {},
                        }),
                      },
                    ],
                    'plain-text',
                    'Living Room'
                  );
                }}
              >
                Configure
              </Button>
            )}
          />
        ))}
      </Card.Content>
      <Card.Actions>
        <Button mode="contained" onPress={runNetworkOptimization}>
          Optimize Network
        </Button>
      </Card.Actions>
    </Card>
  );

  const renderValidation = () => (
    <Card style={styles.stepCard}>
      <Card.Title title="Validation & Testing" subtitle="Running system validation tests" />
      <Card.Content>
        {validationTests.length === 0 ? (
          <Button mode="contained" onPress={runValidationTests} loading={loading}>
            Run Validation Tests
          </Button>
        ) : (
          <>
            {validationTests.map((test) => (
              <List.Item
                key={test.id}
                title={test.name}
                description={test.description}
                left={(props) => (
                  <List.Icon
                    {...props}
                    icon={
                      test.status === 'passed' ? 'check-circle' :
                      test.status === 'failed' ? 'alert-circle' :
                      test.status === 'warning' ? 'alert' :
                      'clock'
                    }
                    color={
                      test.status === 'passed' ? '#4CAF50' :
                      test.status === 'failed' ? '#f44336' :
                      test.status === 'warning' ? '#ff9800' :
                      '#2196f3'
                    }
                  />
                )}
                right={() => (
                  <Text style={{
                    color: test.status === 'passed' ? '#4CAF50' :
                           test.status === 'failed' ? '#f44336' :
                           test.status === 'warning' ? '#ff9800' :
                           '#2196f3'
                  }}>
                    {test.status}
                  </Text>
                )}
              />
            ))}
            
            <Button
              mode="contained"
              onPress={generateDocumentation}
              style={styles.continueButton}
              disabled={validationTests.some(t => t.status === 'failed' && t.criticalFailure)}
            >
              Generate Documentation
            </Button>
          </>
        )}
      </Card.Content>
    </Card>
  );

  const renderDocumentation = () => (
    <Card style={styles.stepCard}>
      <Card.Title title="Documentation" subtitle="Generate system documentation" />
      <Card.Content>
        <Text style={styles.sectionTitle}>Documentation Package</Text>
        <List.Item
          title="System Diagram"
          description="Network topology and device layout"
          left={(props) => <List.Icon {...props} icon="file-document" />}
        />
        <List.Item
          title="Device Configuration"
          description="Complete device settings and parameters"
          left={(props) => <List.Icon {...props} icon="file-table" />}
        />
        <List.Item
          title="User Manual"
          description="Client operation instructions"
          left={(props) => <List.Icon {...props} icon="book-open" />}
        />
        <List.Item
          title="Maintenance Schedule"
          description="Recommended maintenance timeline"
          left={(props) => <List.Icon {...props} icon="calendar-clock" />}
        />
      </Card.Content>
      <Card.Actions>
        <Button mode="contained" onPress={() => setCurrentStep(6)}>
          Complete Installation
        </Button>
      </Card.Actions>
    </Card>
  );

  const renderCompletion = () => (
    <Card style={styles.stepCard}>
      <Card.Title title="Commission Complete" subtitle="Finalize the installation" />
      <Card.Content>
        <Text style={styles.sectionTitle}>Installation Summary</Text>
        <Text>Project: {project?.name}</Text>
        <Text>Client: {project?.clientName}</Text>
        <Text>Devices Installed: {discoveredDevices.length}</Text>
        <Text>Tests Passed: {validationTests.filter(t => t.status === 'passed').length}</Text>
        
        <Divider style={styles.divider} />
        
        <Text style={styles.sectionTitle}>Next Steps</Text>
        <Text>• Client handover documentation ready</Text>
        <Text>• System warranty activated</Text>
        <Text>• Maintenance schedule created</Text>
        <Text>• Support contact information provided</Text>
      </Card.Content>
      <Card.Actions>
        <Button mode="contained" onPress={completeCommissioning} loading={loading}>
          Complete Commission
        </Button>
      </Card.Actions>
    </Card>
  );

  const renderStepContent = () => {
    switch (currentStep) {
      case 0: return renderProjectSetup();
      case 1: return renderDeviceDiscovery();
      case 2: return renderConfiguration();
      case 3: return renderNetworkOptimization();
      case 4: return renderValidation();
      case 5: return renderDocumentation();
      case 6: return renderCompletion();
      default: return null;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Installation & Commissioning Wizard</Text>
        <IconButton icon="close" onPress={onCancel} />
      </View>
      
      <Stepper
        steps={steps}
        currentStep={currentStep}
        onStepPress={(step) => {
          if (step < currentStep) {
            setCurrentStep(step);
          }
        }}
        style={styles.stepper}
      />
      
      <ScrollView style={styles.content}>
        {renderStepContent()}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    elevation: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  stepper: {
    backgroundColor: '#fff',
    paddingVertical: 16,
    elevation: 1,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  stepCard: {
    marginBottom: 16,
    elevation: 2,
  },
  input: {
    marginBottom: 16,
  },
  chipGroup: {
    marginBottom: 16,
  },
  chipLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    color: '#333',
  },
  chip: {
    marginRight: 8,
    marginBottom: 8,
  },
  progressBar: {
    marginBottom: 16,
  },
  progressText: {
    textAlign: 'center',
    marginBottom: 16,
    fontSize: 16,
    color: '#666',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  divider: {
    marginVertical: 16,
  },
  continueButton: {
    marginTop: 16,
  },
});

export default InstallationWizard;