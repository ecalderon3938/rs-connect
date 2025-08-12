import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { 
  Card, 
  Text, 
  Switch, 
  Slider,
  Chip,
  useTheme,
  Surface,
  IconButton,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Device } from '../../types';
import { apiService } from '../../services/api';

const DevicesScreen: React.FC = () => {
  const [devices, setDevices] = useState<Device[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const theme = useTheme();

  useEffect(() => {
    loadDevices();
  }, []);

  const loadDevices = async () => {
    try {
      const deviceData = await apiService.getDevices();
      setDevices(deviceData);
    } catch (error) {
      console.error('Error loading devices:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeviceToggle = async (device: Device) => {
    try {
      const newState = !device.properties.isOn;
      await apiService.controlDevice(device.id, { isOn: newState });
      
      setDevices(prev => prev.map(d => 
        d.id === device.id 
          ? { ...d, properties: { ...d.properties, isOn: newState } }
          : d
      ));
    } catch (error) {
      console.error('Error controlling device:', error);
    }
  };

  const handleBrightnessChange = async (device: Device, brightness: number) => {
    try {
      await apiService.controlDevice(device.id, { brightness });
      
      setDevices(prev => prev.map(d => 
        d.id === device.id 
          ? { ...d, properties: { ...d.properties, brightness } }
          : d
      ));
    } catch (error) {
      console.error('Error controlling device:', error);
    }
  };

  const handleTemperatureChange = async (device: Device, temperature: number) => {
    try {
      await apiService.controlDevice(device.id, { targetTemperature: temperature });
      
      setDevices(prev => prev.map(d => 
        d.id === device.id 
          ? { ...d, properties: { ...d.properties, targetTemperature: temperature } }
          : d
      ));
    } catch (error) {
      console.error('Error controlling device:', error);
    }
  };

  const renderLightControls = (device: Device) => (
    <View style={styles.controls}>
      <View style={styles.controlRow}>
        <Text variant="bodyMedium">Power</Text>
        <Switch
          value={device.properties.isOn || false}
          onValueChange={() => handleDeviceToggle(device)}
        />
      </View>
      
      {device.properties.isOn && device.properties.brightness !== undefined && (
        <View style={styles.controlRow}>
          <Text variant="bodyMedium">Brightness</Text>
          <View style={styles.sliderContainer}>
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={100}
              value={device.properties.brightness || 0}
              onSlidingComplete={(value) => handleBrightnessChange(device, Math.round(value))}
              thumbColor={theme.colors.primary}
              minimumTrackTintColor={theme.colors.primary}
            />
            <Text variant="bodySmall">{device.properties.brightness}%</Text>
          </View>
        </View>
      )}
    </View>
  );

  const renderThermostatControls = (device: Device) => (
    <View style={styles.controls}>
      <View style={styles.controlRow}>
        <Text variant="bodyMedium">Current</Text>
        <Text variant="bodyLarge">
          {device.properties.currentTemperature || 0}°C
        </Text>
      </View>
      
      <View style={styles.controlRow}>
        <Text variant="bodyMedium">Target</Text>
        <View style={styles.sliderContainer}>
          <Slider
            style={styles.slider}
            minimumValue={15}
            maximumValue={30}
            value={device.properties.targetTemperature || 20}
            onSlidingComplete={(value) => handleTemperatureChange(device, Math.round(value))}
            thumbColor={theme.colors.primary}
            minimumTrackTintColor={theme.colors.primary}
          />
          <Text variant="bodySmall">{device.properties.targetTemperature || 20}°C</Text>
        </View>
      </View>
    </View>
  );

  const renderDevice = (device: Device) => (
    <Card key={device.id} style={styles.deviceCard}>
      <Card.Content>
        <View style={styles.deviceHeader}>
          <View style={styles.deviceTitleRow}>
            <IconButton
              icon={device.type === 'light' ? 'lightbulb' : 'thermostat'}
              size={28}
              iconColor={device.isOnline ? theme.colors.primary : theme.colors.outline}
            />
            <View style={styles.deviceTitleInfo}>
              <Text variant="titleMedium">{device.name}</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.outline }}>
                {device.type.charAt(0).toUpperCase() + device.type.slice(1)}
              </Text>
            </View>
          </View>
          
          <Chip
            compact
            textStyle={{ fontSize: 12 }}
            style={[
              styles.statusChip,
              { backgroundColor: device.isOnline ? theme.colors.primaryContainer : theme.colors.errorContainer }
            ]}
          >
            {device.isOnline ? 'Online' : 'Offline'}
          </Chip>
        </View>

        {device.isOnline && (
          <>
            {device.type === 'light' && renderLightControls(device)}
            {device.type === 'thermostat' && renderThermostatControls(device)}
          </>
        )}
      </Card.Content>
    </Card>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.centered}>
          <Text>Loading devices...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <Surface style={styles.header}>
          <Text variant="headlineMedium">Devices</Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.outline }}>
            Control your smart devices
          </Text>
        </Surface>

        {devices.map(renderDevice)}

        {devices.length === 0 && (
          <Card style={styles.emptyCard}>
            <Card.Content style={styles.emptyContent}>
              <Text variant="titleMedium">No devices found</Text>
              <Text variant="bodyMedium">Add devices to your home to control them</Text>
            </Card.Content>
          </Card>
        )}
      </ScrollView>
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
  deviceCard: {
    marginBottom: 12,
  },
  deviceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  deviceTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  deviceTitleInfo: {
    marginLeft: 8,
    flex: 1,
  },
  statusChip: {
    marginLeft: 8,
  },
  controls: {
    gap: 16,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginLeft: 16,
  },
  slider: {
    flex: 1,
    height: 40,
  },
  emptyCard: {
    marginTop: 32,
  },
  emptyContent: {
    alignItems: 'center',
    paddingVertical: 24,
  },
});

export default DevicesScreen;