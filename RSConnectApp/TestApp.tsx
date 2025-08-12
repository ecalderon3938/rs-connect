import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

function TestApp(): React.JSX.Element {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>RS Connect Test App</Text>
      <Text style={styles.subtitle}>If you see this, React Native is working!</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
  },
  text: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
});

export default TestApp;