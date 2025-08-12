import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { 
  Card, 
  Text, 
  TextInput, 
  Button, 
  useTheme,
  Surface,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../../contexts/AuthContext';
import { LoginCredentials } from '../../types';

const AuthScreen: React.FC = () => {
  const [credentials, setCredentials] = useState<LoginCredentials>({
    email: 'demo@rsconnect.com',
    password: 'password123',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const { login } = useAuth();
  const theme = useTheme();

  const handleLogin = async () => {
    if (!credentials.email || !credentials.password) {
      Alert.alert('Error', 'Please enter both email and password');
      return;
    }

    setIsLoading(true);
    try {
      await login(credentials);
    } catch (error) {
      Alert.alert('Login Failed', 'Please check your credentials and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <Surface style={[styles.logoContainer, { backgroundColor: theme.colors.primary }]}>
          <Text variant="headlineMedium" style={{ color: theme.colors.onPrimary }}>
            RS Connect
          </Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.onPrimary, opacity: 0.8 }}>
            Smart Home Control
          </Text>
        </Surface>

        <Card style={styles.card}>
          <Card.Content>
            <Text variant="headlineSmall" style={styles.title}>
              Sign In
            </Text>
            
            <TextInput
              label="Email"
              value={credentials.email}
              onChangeText={(email) => setCredentials(prev => ({ ...prev, email }))}
              keyboardType="email-address"
              autoCapitalize="none"
              mode="outlined"
              style={styles.input}
              left={<TextInput.Icon icon="email" />}
            />
            
            <TextInput
              label="Password"
              value={credentials.password}
              onChangeText={(password) => setCredentials(prev => ({ ...prev, password }))}
              secureTextEntry={!showPassword}
              mode="outlined"
              style={styles.input}
              left={<TextInput.Icon icon="lock" />}
              right={
                <TextInput.Icon
                  icon={showPassword ? 'eye-off' : 'eye'}
                  onPress={() => setShowPassword(!showPassword)}
                />
              }
            />

            <Button
              mode="contained"
              onPress={handleLogin}
              loading={isLoading}
              disabled={isLoading}
              style={styles.loginButton}
              contentStyle={styles.buttonContent}
            >
              Sign In
            </Button>

            <Text variant="bodySmall" style={styles.demoText}>
              Demo credentials are pre-filled
            </Text>
          </Card.Content>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
  },
  logoContainer: {
    padding: 32,
    alignItems: 'center',
    marginBottom: 32,
    borderRadius: 16,
  },
  card: {
    marginHorizontal: 8,
  },
  title: {
    textAlign: 'center',
    marginBottom: 24,
  },
  input: {
    marginBottom: 16,
  },
  loginButton: {
    marginTop: 8,
    marginBottom: 16,
  },
  buttonContent: {
    paddingVertical: 8,
  },
  demoText: {
    textAlign: 'center',
    opacity: 0.7,
  },
});

export default AuthScreen;