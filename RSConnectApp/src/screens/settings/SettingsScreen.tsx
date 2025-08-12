import React from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { 
  Card, 
  Text, 
  Button, 
  List,
  Divider,
  useTheme,
  Surface,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../../contexts/AuthContext';

const SettingsScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const theme = useTheme();

  const handleLogout = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: logout },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <Surface style={styles.header}>
          <Text variant="headlineMedium">Settings</Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.outline }}>
            Manage your account and preferences
          </Text>
        </Surface>

        {/* User Profile Section */}
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Profile
            </Text>
            <List.Item
              title={user?.name || 'Demo User'}
              description={user?.email || 'demo@rsconnect.com'}
              left={(props) => <List.Icon {...props} icon="account" />}
            />
          </Card.Content>
        </Card>

        {/* App Settings */}
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              App Settings
            </Text>
            
            <List.Item
              title="Notifications"
              description="Manage push notifications"
              left={(props) => <List.Icon {...props} icon="bell" />}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => {
                // TODO: Navigate to notifications settings
              }}
            />
            
            <Divider />
            
            <List.Item
              title="Theme"
              description="Light mode"
              left={(props) => <List.Icon {...props} icon="palette" />}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => {
                // TODO: Navigate to theme settings
              }}
            />
            
            <Divider />
            
            <List.Item
              title="Auto-lock"
              description="Lock app after inactivity"
              left={(props) => <List.Icon {...props} icon="lock" />}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => {
                // TODO: Navigate to security settings
              }}
            />
          </Card.Content>
        </Card>

        {/* Smart Home Settings */}
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Smart Home
            </Text>
            
            <List.Item
              title="Manage Homes"
              description="Add or remove homes"
              left={(props) => <List.Icon {...props} icon="home" />}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => {
                // TODO: Navigate to homes management
              }}
            />
            
            <Divider />
            
            <List.Item
              title="Device Discovery"
              description="Scan for new devices"
              left={(props) => <List.Icon {...props} icon="radar" />}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => {
                // TODO: Navigate to device discovery
              }}
            />
            
            <Divider />
            
            <List.Item
              title="Automations"
              description="Manage smart home rules"
              left={(props) => <List.Icon {...props} icon="cog-clockwise" />}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => {
                // TODO: Navigate to automations
              }}
            />
          </Card.Content>
        </Card>

        {/* Support & Info */}
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Support & Info
            </Text>
            
            <List.Item
              title="Help & Support"
              description="Get help with RS Connect"
              left={(props) => <List.Icon {...props} icon="help-circle" />}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => {
                // TODO: Navigate to help
              }}
            />
            
            <Divider />
            
            <List.Item
              title="About"
              description="Version 1.0.0"
              left={(props) => <List.Icon {...props} icon="information" />}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => {
                // TODO: Navigate to about
              }}
            />
            
            <Divider />
            
            <List.Item
              title="Privacy Policy"
              description="Read our privacy policy"
              left={(props) => <List.Icon {...props} icon="shield-account" />}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => {
                // TODO: Navigate to privacy policy
              }}
            />
          </Card.Content>
        </Card>

        {/* Sign Out */}
        <Card style={[styles.card, styles.logoutCard]}>
          <Card.Content>
            <Button
              mode="outlined"
              onPress={handleLogout}
              icon="logout"
              buttonColor={theme.colors.errorContainer}
              textColor={theme.colors.onErrorContainer}
            >
              Sign Out
            </Button>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  header: {
    padding: 20,
    marginBottom: 16,
    borderRadius: 12,
  },
  card: {
    marginBottom: 12,
  },
  sectionTitle: {
    marginBottom: 8,
  },
  logoutCard: {
    marginTop: 16,
    marginBottom: 32,
  },
});

export default SettingsScreen;