import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { 
  Card, 
  Text, 
  FAB,
  Portal,
  Modal,
  useTheme,
  Surface,
  IconButton,
  Button,
  Chip,
  Searchbar,
  SegmentedButtons,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnyAdvancedDevice } from '../../types/advanced-devices';
import { apiService } from '../../services/api';
import { webSocketService } from '../../services/websocket';
import { aiService } from '../../services/aiService';
import AdvancedDeviceControl from '../../components/DeviceControls/AdvancedDeviceControl';
import AnalyticsDashboard from '../../components/Analytics/AnalyticsDashboard';

const EnhancedDevicesScreen: React.FC = () => {
  const [devices, setDevices] = useState<AnyAdvancedDevice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDevice, setSelectedDevice] = useState<AnyAdvancedDevice | null>(null);
  const [showDeviceModal, setShowDeviceModal] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [searchResults, setSearchResults] = useState<AnyAdvancedDevice[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [useAISearch, setUseAISearch] = useState(false);
  const theme = useTheme();

  useEffect(() => {
    loadDevices();
    setupWebSocketListeners();
    
    return () => {
      // Cleanup WebSocket listeners
      webSocketService.removeEventListener('deviceUpdate', handleDeviceUpdate);
      webSocketService.removeEventListener('deviceOnline', handleDeviceOnline);
      webSocketService.removeEventListener('deviceOffline', handleDeviceOffline);
    };
  }, []);

  const loadDevices = async () => {
    try {
      setIsLoading(true);
      // For demo purposes, create mock advanced devices
      const mockDevices: AnyAdvancedDevice[] = [
        {
          id: 'light_living_room_1',
          name: 'Living Room Smart Lights',
          type: 'advanced_lighting',
          roomId: 'living_room',
          homeId: 'home_1',
          isOnline: true,
          manufacturer: 'Philips',
          model: 'Hue Pro',
          firmwareVersion: '1.2.3',
          energyUsage: 25,
          lastUpdated: new Date().toISOString(),
          installationDate: '2024-01-15',
          warrantyExpiry: '2027-01-15',
          aiLearningEnabled: true,
          securityLevel: 'standard',
          capabilities: {
            dimmable: true,
            colorChanging: true,
            whiteTemperature: true,
            rgbColors: true,
            effects: ['fade', 'pulse', 'rainbow'],
            maxBrightness: 100,
            minColorTemp: 2700,
            maxColorTemp: 6500,
            powerModes: [
              { id: 'eco', name: 'Eco', powerConsumption: 20, performance: 80, description: 'Energy saving mode' },
              { id: 'standard', name: 'Standard', powerConsumption: 50, performance: 100, description: 'Normal operation' },
              { id: 'performance', name: 'Performance', powerConsumption: 80, performance: 120, description: 'Maximum performance' },
            ],
            musicSync: true,
            motionSensitive: true,
          },
          currentState: {
            isOn: true,
            brightness: 75,
            colorTemp: 3000,
            rgbColor: { red: 255, green: 200, blue: 100 },
            activeScene: 'evening',
            powerMode: { id: 'standard', name: 'Standard', powerConsumption: 50, performance: 100, description: 'Normal operation' },
            adaptiveMode: true,
          },
          scenes: [
            {
              id: 'evening',
              name: 'Evening Relaxation',
              description: 'Warm, dimmed lighting for relaxation',
              category: 'relax',
              settings: {
                isOn: true,
                brightness: 60,
                colorTemp: 2700,
                powerMode: { id: 'eco', name: 'Eco', powerConsumption: 20, performance: 80, description: 'Energy saving mode' },
                adaptiveMode: true,
              },
              transitionDuration: 3,
              aiOptimized: true,
            },
          ],
          circadianSettings: {
            enabled: true,
            sunrise: '06:30',
            sunset: '19:00',
            adaptToWeather: true,
            personalizedCurve: true,
            sleepOptimization: true,
            productivityBoost: false,
          },
          energyProfile: {
            dailyConsumption: 1.2,
            peakConsumption: 45,
            efficiencyRating: 'A+',
            costPerDay: 0.18,
            carbonFootprint: 0.5,
            optimizationRecommendations: ['Use eco mode during peak hours', 'Enable adaptive brightness'],
          },
          colorProfiles: [
            {
              id: 'warm',
              name: 'Warm White',
              category: 'warm',
              colors: [{ red: 255, green: 200, blue: 100 }],
              description: 'Cozy warm lighting',
              energyEfficient: true,
            },
          ],
          automationRules: [],
        },
        {
          id: 'climate_main_1',
          name: 'Main Climate System',
          type: 'advanced_climate',
          roomId: 'living_room',
          homeId: 'home_1',
          isOnline: true,
          manufacturer: 'Nest',
          model: 'Learning Thermostat Pro',
          firmwareVersion: '2.1.0',
          energyUsage: 1200,
          lastUpdated: new Date().toISOString(),
          installationDate: '2024-01-10',
          warrantyExpiry: '2029-01-10',
          aiLearningEnabled: true,
          securityLevel: 'professional',
          climateCapabilities: {
            heating: true,
            cooling: true,
            dehumidification: true,
            humidification: true,
            airPurification: true,
            ventilation: true,
            zoneControl: true,
            smartVents: true,
            weatherIntegration: true,
            occupancyDetection: true,
          },
          currentClimate: {
            currentTemp: 72,
            targetTemp: 74,
            humidity: 45,
            targetHumidity: 50,
            mode: 'auto',
            fanSpeed: 60,
            airQualityIndex: 85,
            energyMode: 'eco',
            weatherAdaptation: true,
          },
          zones: [
            {
              id: 'zone_1',
              name: 'Main Floor',
              rooms: ['living_room', 'kitchen', 'dining_room'],
              independentControl: true,
              currentTemp: 72,
              targetTemp: 74,
              occupancyStatus: 'occupied',
              priority: 8,
            },
          ],
          predictiveSettings: {
            enabled: true,
            learningPeriod: 30,
            weatherForecasting: true,
            occupancyPrediction: true,
            energyOptimization: true,
            comfortPriority: 7,
            adaptationSpeed: 'moderate',
          },
          airQuality: {
            pm25: 12,
            pm10: 18,
            co2: 420,
            voc: 150,
            humidity: 45,
            temperature: 72,
            aqi: 85,
            recommendations: ['Air quality is good', 'Consider opening windows for fresh air'],
          },
          energyOptimization: {
            smartScheduling: true,
            occupancyBased: true,
            weatherAdaptive: true,
            loadShifting: true,
            preconditioning: true,
            ecoMode: true,
            peakAvoidance: true,
            gridIntegration: false,
          },
          occupancyLearning: [
            {
              roomId: 'living_room',
              dayOfWeek: 1,
              hourlyOccupancy: new Array(24).fill(0).map((_, i) => 
                i >= 6 && i <= 22 ? Math.random() * 0.8 + 0.2 : Math.random() * 0.3
              ),
              seasonal: false,
              confidence: 0.85,
              lastLearned: new Date().toISOString(),
            },
          ],
        },
      ];
      
      setDevices(mockDevices);
    } catch (error) {
      console.error('Error loading devices:', error);
      Alert.alert('Error', 'Failed to load devices');
    } finally {
      setIsLoading(false);
    }
  };

  const setupWebSocketListeners = () => {
    webSocketService.addEventListener('deviceUpdate', handleDeviceUpdate);
    webSocketService.addEventListener('deviceOnline', handleDeviceOnline);
    webSocketService.addEventListener('deviceOffline', handleDeviceOffline);
  };

  const handleDeviceUpdate = (event: any) => {
    setDevices(prevDevices => 
      prevDevices.map(device => 
        device.id === event.deviceId 
          ? { ...device, ...event.data }
          : device
      )
    );
  };

  const handleDeviceOnline = (deviceId: string) => {
    setDevices(prevDevices => 
      prevDevices.map(device => 
        device.id === deviceId 
          ? { ...device, isOnline: true }
          : device
      )
    );
  };

  const handleDeviceOffline = (deviceId: string) => {
    setDevices(prevDevices => 
      prevDevices.map(device => 
        device.id === deviceId 
          ? { ...device, isOnline: false }
          : device
      )
    );
  };

  const handleDeviceUpdateCommand = (deviceId: string, updates: Partial<AnyAdvancedDevice>) => {
    setDevices(prevDevices => 
      prevDevices.map(device => 
        device.id === deviceId 
          ? { ...device, ...updates }
          : device
      )
    );
    
    // Send update through WebSocket
    webSocketService.sendDeviceUpdate(deviceId, updates);
  };

  const handleDeviceCommand = (deviceId: string, command: string, params: any) => {
    console.log('Device command:', deviceId, command, params);
    
    // Send command through WebSocket
    webSocketService.sendDeviceCommand(deviceId, command, params);
    
    // For demo, simulate immediate state changes
    setTimeout(() => {
      handleDeviceUpdateCommand(deviceId, {
        lastUpdated: new Date().toISOString(),
      });
    }, 500);
  };

  // Natural language search with AI
  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    
    if (!query.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    try {
      setIsSearching(true);
      
      if (useAISearch) {
        // Use AI natural language search
        const aiResult = await aiService.naturalSearch(query);
        const aiDeviceIds = aiResult.devices?.map((d: any) => d.id) || [];
        
        // Filter devices based on AI results
        const aiFilteredDevices = devices.filter(device => 
          aiDeviceIds.includes(device.id) ||
          // Fallback to basic search if AI doesn't return matches
          device.name.toLowerCase().includes(query.toLowerCase()) ||
          device.type.toLowerCase().includes(query.toLowerCase())
        );
        
        setSearchResults(aiFilteredDevices);
      } else {
        // Basic text search
        const basicResults = devices.filter(device => {
          const matchesSearch = device.name.toLowerCase().includes(query.toLowerCase()) ||
                                device.type.toLowerCase().includes(query.toLowerCase()) ||
                                device.manufacturer?.toLowerCase().includes(query.toLowerCase()) ||
                                device.model?.toLowerCase().includes(query.toLowerCase());
          return matchesSearch;
        });
        
        setSearchResults(basicResults);
      }
    } catch (error) {
      console.error('Search error:', error);
      // Fallback to basic search on error
      const fallbackResults = devices.filter(device => 
        device.name.toLowerCase().includes(query.toLowerCase())
      );
      setSearchResults(fallbackResults);
    } finally {
      setIsSearching(false);
    }
  };

  const filteredDevices = searchQuery ? searchResults : devices.filter(device => {
    const matchesFilter = filterType === 'all' || device.type.includes(filterType);
    return matchesFilter;
  });

  const getDeviceIcon = (device: AnyAdvancedDevice): string => {
    switch (device.type) {
      case 'advanced_lighting': return 'lightbulb';
      case 'advanced_climate': return 'thermostat';
      case 'advanced_security': return 'shield-home';
      case 'advanced_entertainment': return 'speaker';
      default: return 'devices';
    }
  };

  const getDeviceTypeLabel = (type: string): string => {
    switch (type) {
      case 'advanced_lighting': return 'Smart Lighting';
      case 'advanced_climate': return 'Climate Control';
      case 'advanced_security': return 'Security System';
      case 'advanced_entertainment': return 'Entertainment';
      default: return 'Unknown';
    }
  };

  const renderDeviceCard = (device: AnyAdvancedDevice) => (
    <Card key={device.id} style={styles.deviceCard}>
      <Card.Content>
        <View style={styles.deviceHeader}>
          <View style={styles.deviceInfo}>
            <View style={styles.deviceTitleRow}>
              <IconButton
                icon={getDeviceIcon(device)}
                size={24}
                iconColor={device.isOnline ? theme.colors.primary : theme.colors.outline}
              />
              <View style={styles.deviceTitleInfo}>
                <Text variant="titleMedium">{device.name}</Text>
                <Text variant="bodySmall" style={styles.deviceType}>
                  {getDeviceTypeLabel(device.type)}
                </Text>
              </View>
            </View>
            
            <View style={styles.deviceStatus}>
              <Chip 
                compact 
                icon={device.isOnline ? 'wifi' : 'wifi-off'}
                style={[
                  styles.statusChip,
                  device.isOnline ? styles.onlineChip : styles.offlineChip
                ]}
              >
                {device.isOnline ? 'Online' : 'Offline'}
              </Chip>
              
              {device.aiLearningEnabled && (
                <Chip 
                  compact 
                  icon="brain" 
                  style={[styles.statusChip, styles.aiChip]}
                >
                  AI
                </Chip>
              )}
              
              <Chip 
                compact 
                style={[styles.statusChip, styles.energyChip]}
              >
                {device.energyUsage}W
              </Chip>
            </View>
          </View>
        </View>

        <View style={styles.deviceActions}>
          <Button
            mode="outlined"
            compact
            onPress={() => {
              setSelectedDevice(device);
              setShowDeviceModal(true);
            }}
            style={styles.actionButton}
          >
            Control
          </Button>
          
          <Button
            mode="outlined"
            compact
            icon="chart-line"
            onPress={() => {
              // Navigate to device analytics
              Alert.alert('Analytics', `Analytics for ${device.name} coming soon!`);
            }}
            style={styles.actionButton}
          >
            Analytics
          </Button>
        </View>
      </Card.Content>
    </Card>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.centered}>
          <Text>Loading enhanced devices...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <Surface style={styles.header}>
          <Text variant="headlineMedium">Enhanced Devices</Text>
          <Text variant="bodyMedium" style={styles.headerSubtitle}>
            AI-powered smart home controls with professional features
          </Text>
        </Surface>

        {/* AI-Enhanced Search and Filter */}
        <View style={styles.searchSection}>
          <View style={styles.searchContainer}>
            <Searchbar
              placeholder={useAISearch ? "Try 'lights in living room' or 'all thermostats'" : "Search devices..."}
              onChangeText={handleSearch}
              value={searchQuery}
              style={styles.searchBar}
              loading={isSearching}
              right={() => (
                <IconButton
                  icon={useAISearch ? "brain" : "magnify"}
                  onPress={() => setUseAISearch(!useAISearch)}
                  iconColor={useAISearch ? theme.colors.primary : theme.colors.outline}
                />
              )}
            />
            <View style={styles.searchModeContainer}>
              <Chip
                icon={useAISearch ? "brain" : "magnify"}
                selected={useAISearch}
                onPress={() => setUseAISearch(!useAISearch)}
                compact
                style={styles.searchModeChip}
              >
                {useAISearch ? "AI Search" : "Basic Search"}
              </Chip>
            </View>
          </View>
          
          {useAISearch && searchQuery && (
            <View style={styles.aiSearchInfo}>
              <Text variant="bodySmall" style={styles.aiSearchHint}>
                💡 Try: "bedroom lights", "all security devices", or "energy efficient devices"
              </Text>
            </View>
          )}
          
          <SegmentedButtons
            value={filterType}
            onValueChange={setFilterType}
            buttons={[
              { value: 'all', label: 'All' },
              { value: 'lighting', label: 'Lights' },
              { value: 'climate', label: 'Climate' },
              { value: 'security', label: 'Security' },
              { value: 'entertainment', label: 'Media' },
            ]}
            style={styles.filterButtons}
          />
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <Button
            mode="contained"
            icon="chart-box"
            onPress={() => setShowAnalytics(true)}
            style={styles.quickActionButton}
          >
            Analytics Dashboard
          </Button>
          
          <Button
            mode="outlined"
            icon="brain"
            onPress={() => {
              Alert.alert('AI Assistant', 'Voice commands and AI recommendations available!');
            }}
            style={styles.quickActionButton}
          >
            AI Assistant
          </Button>
        </View>

        {/* Devices List */}
        <View style={styles.devicesSection}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Your Smart Devices ({filteredDevices.length})
          </Text>
          
          {filteredDevices.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Card.Content style={styles.emptyContent}>
                <Text variant="titleMedium">No devices found</Text>
                <Text variant="bodyMedium" style={styles.emptyText}>
                  {searchQuery || filterType !== 'all' 
                    ? 'Try adjusting your search or filter'
                    : 'Add your first smart device to get started'
                  }
                </Text>
              </Card.Content>
            </Card>
          ) : (
            filteredDevices.map(renderDeviceCard)
          )}
        </View>
      </ScrollView>

      {/* Device Control Modal */}
      <Portal>
        <Modal
          visible={showDeviceModal}
          onDismiss={() => {
            setShowDeviceModal(false);
            setSelectedDevice(null);
          }}
          contentContainerStyle={styles.modalContainer}
        >
          {selectedDevice && (
            <AdvancedDeviceControl
              device={selectedDevice}
              onUpdate={handleDeviceUpdateCommand}
              onCommand={handleDeviceCommand}
              compact={false}
            />
          )}
        </Modal>
      </Portal>

      {/* Analytics Modal */}
      <Portal>
        <Modal
          visible={showAnalytics}
          onDismiss={() => setShowAnalytics(false)}
          contentContainerStyle={styles.analyticsModalContainer}
        >
          <AnalyticsDashboard onNavigateToDevice={(deviceId) => {
            const device = devices.find(d => d.id === deviceId);
            if (device) {
              setSelectedDevice(device);
              setShowAnalytics(false);
              setShowDeviceModal(true);
            }
          }} />
        </Modal>
      </Portal>

      <FAB
        icon="plus"
        style={styles.fab}
        onPress={() => {
          Alert.alert('Add Device', 'Smart device discovery and pairing coming soon!');
        }}
      />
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
  headerSubtitle: {
    opacity: 0.7,
    marginTop: 4,
  },
  searchSection: {
    marginBottom: 16,
  },
  searchContainer: {
    marginBottom: 12,
  },
  searchBar: {
    marginBottom: 8,
  },
  searchModeContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 8,
  },
  searchModeChip: {
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
  },
  aiSearchInfo: {
    backgroundColor: 'rgba(0, 122, 255, 0.05)',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  aiSearchHint: {
    fontStyle: 'italic',
    color: '#007AFF',
    textAlign: 'center',
  },
  filterButtons: {
    height: 40,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  quickActionButton: {
    flex: 1,
  },
  devicesSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    marginBottom: 12,
  },
  deviceCard: {
    marginBottom: 12,
  },
  deviceHeader: {
    marginBottom: 16,
  },
  deviceInfo: {
    flex: 1,
  },
  deviceTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  deviceTitleInfo: {
    flex: 1,
    marginLeft: 8,
  },
  deviceType: {
    opacity: 0.7,
    marginTop: 2,
  },
  deviceStatus: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
  energyChip: {
    backgroundColor: '#fff3e0',
  },
  deviceActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
  emptyCard: {
    marginTop: 20,
  },
  emptyContent: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 8,
    opacity: 0.7,
  },
  modalContainer: {
    margin: 20,
    maxHeight: '90%',
    backgroundColor: 'white',
    borderRadius: 12,
  },
  analyticsModalContainer: {
    margin: 10,
    maxHeight: '95%',
    backgroundColor: 'white',
    borderRadius: 12,
  },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
  },
});

export default EnhancedDevicesScreen;