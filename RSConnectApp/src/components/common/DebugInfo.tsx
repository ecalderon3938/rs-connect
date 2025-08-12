import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Card, Text, useTheme, Chip } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import developmentConfig from '../../config/development';

interface DebugInfoProps {
  visible?: boolean;
}

const DebugInfo: React.FC<DebugInfoProps> = ({ visible = false }) => {
  const theme = useTheme();
  const [debugData, setDebugData] = React.useState<any>({});

  React.useEffect(() => {
    if (visible) {
      loadDebugInfo();
    }
  }, [visible]);

  const loadDebugInfo = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      const userData = await AsyncStorage.getItem('userData');
      
      setDebugData({
        apiBaseUrl: developmentConfig.apiBaseUrl,
        wsUrl: developmentConfig.wsUrl,
        hasToken: !!token,
        hasUserData: !!userData,
        mockDataEnabled: developmentConfig.useMockData,
        isDev: __DEV__,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error loading debug info:', error);
    }
  };

  if (!visible || !__DEV__) {
    return null;
  }

  return (
    <Card style={styles.card}>
      <Card.Content>
        <Text variant="titleMedium" style={styles.title}>
          Debug Information
        </Text>
        
        <ScrollView style={styles.scrollView}>
          <View style={styles.infoRow}>
            <Text variant="bodyMedium">API Base URL:</Text>
            <Text variant="bodySmall" style={styles.value}>
              {debugData.apiBaseUrl}
            </Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text variant="bodyMedium">WebSocket URL:</Text>
            <Text variant="bodySmall" style={styles.value}>
              {debugData.wsUrl}
            </Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text variant="bodyMedium">Authentication:</Text>
            <View style={styles.chipRow}>
              <Chip 
                compact 
                style={[styles.chip, { 
                  backgroundColor: debugData.hasToken ? theme.colors.primaryContainer : theme.colors.errorContainer 
                }]}
              >
                {debugData.hasToken ? 'Token Present' : 'No Token'}
              </Chip>
              <Chip 
                compact 
                style={[styles.chip, { 
                  backgroundColor: debugData.hasUserData ? theme.colors.primaryContainer : theme.colors.errorContainer 
                }]}
              >
                {debugData.hasUserData ? 'User Data' : 'No User Data'}
              </Chip>
            </View>
          </View>
          
          <View style={styles.infoRow}>
            <Text variant="bodyMedium">Mock Data:</Text>
            <Chip 
              compact 
              style={[styles.chip, { 
                backgroundColor: debugData.mockDataEnabled ? theme.colors.secondaryContainer : theme.colors.surface 
              }]}
            >
              {debugData.mockDataEnabled ? 'Enabled' : 'Disabled'}
            </Chip>
          </View>
          
          <View style={styles.infoRow}>
            <Text variant="bodyMedium">Environment:</Text>
            <Chip 
              compact 
              style={[styles.chip, { 
                backgroundColor: debugData.isDev ? theme.colors.tertiaryContainer : theme.colors.surface 
              }]}
            >
              {debugData.isDev ? 'Development' : 'Production'}
            </Chip>
          </View>
          
          <Text variant="bodySmall" style={styles.timestamp}>
            Last updated: {debugData.timestamp}
          </Text>
        </ScrollView>
      </Card.Content>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    margin: 16,
  },
  title: {
    marginBottom: 16,
    textAlign: 'center',
  },
  scrollView: {
    maxHeight: 200,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  value: {
    flex: 1,
    textAlign: 'right',
    marginLeft: 16,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    height: 24,
  },
  timestamp: {
    marginTop: 12,
    textAlign: 'center',
    opacity: 0.7,
  },
});

export default DebugInfo;