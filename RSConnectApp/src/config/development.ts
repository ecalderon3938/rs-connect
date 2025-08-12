export const developmentConfig = {
  // API Configuration
  apiBaseUrl: __DEV__ 
    ? 'http://127.0.0.1:3000/api/v1'  // iOS Simulator
    : 'http://localhost:3000/api/v1', // Web/other platforms
  
  // WebSocket Configuration  
  wsUrl: __DEV__ 
    ? 'ws://127.0.0.1:3000'
    : 'ws://localhost:3000',
    
  // Demo credentials
  demoCredentials: {
    email: 'demo@rsconnect.com',
    password: 'password123',
  },
  
  // Mock data enabled
  useMockData: true,
  
  // Debug settings
  enableConsoleLogging: __DEV__,
  enableNetworkLogging: __DEV__,
};

export default developmentConfig;