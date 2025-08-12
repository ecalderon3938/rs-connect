/**
 * RS Connect Smart Home App
 * 
 * @format
 */

import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from './src/contexts/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import { rsConnectTheme } from './src/theme';
import ErrorBoundary from './src/components/ErrorBoundary';
import { connectWebSocket } from './src/services/websocket';

function App(): React.JSX.Element {
  useEffect(() => {
    // Initialize WebSocket connection for real-time updates
    const initializeWebSocket = async () => {
      try {
        await connectWebSocket();
      } catch (error) {
        console.log('WebSocket connection failed, continuing with mock data');
      }
    };

    initializeWebSocket();
  }, []);

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <PaperProvider theme={rsConnectTheme}>
          <NavigationContainer>
            <AuthProvider>
              <StatusBar 
                barStyle="light-content" 
                backgroundColor={rsConnectTheme.colors.primary}
              />
              <AppNavigator />
            </AuthProvider>
          </NavigationContainer>
        </PaperProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

export default App;
