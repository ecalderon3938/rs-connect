import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { 
  Card, 
  Text, 
  FAB, 
  useTheme,
  Surface,
  IconButton,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Home, Room, Device } from '../../types';
import { apiService } from '../../services/api';

const HomeScreen: React.FC = () => {
  const [homes, setHomes] = useState<Home[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const theme = useTheme();

  useEffect(() => {
    loadHomes();
  }, []);

  const loadHomes = async () => {
    try {
      const homeData = await apiService.getHomes();
      setHomes(homeData);
    } catch (error) {
      console.error('Error loading homes:', error);
    } finally {
      setIsLoading(false);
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

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <Surface style={styles.header}>
          <Text variant="headlineMedium">Welcome Home</Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.outline }}>
            Control your smart home devices
          </Text>
        </Surface>

        {homes.map((home) => (
          <View key={home.id}>
            <Text variant="headlineSmall" style={styles.homeTitle}>
              {home.name}
            </Text>
            <Text variant="bodySmall" style={styles.homeAddress}>
              {home.address}
            </Text>
            
            {home.rooms.map(renderRoom)}
          </View>
        ))}

        {homes.length === 0 && (
          <Card style={styles.emptyCard}>
            <Card.Content style={styles.emptyContent}>
              <Text variant="titleMedium">No homes found</Text>
              <Text variant="bodyMedium">Add a home to get started</Text>
            </Card.Content>
          </Card>
        )}
      </ScrollView>

      <FAB
        icon="plus"
        style={styles.fab}
        onPress={() => {
          // TODO: Add home or device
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
});

export default HomeScreen;