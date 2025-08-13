const { spawn } = require('child_process');
const net = require('net');
const os = require('os');
const path = require('path');
const fs = require('fs').promises;

/**
 * Test Harness for RS Connect Integration Testing
 * Provides utilities for simulating network conditions, device states, and system behaviors
 */
class TestHarness {
  constructor() {
    this.processes = [];
    this.networkState = 'connected';
    this.originalDNS = null;
    this.mockDevices = new Map();
    this.eventLog = [];
    this.performanceMetrics = new Map();
  }

  /**
   * Initialize test environment
   */
  async initialize() {
    console.log('🚀 Initializing RS Connect Test Harness...');
    
    // Create test directories
    await this.createTestDirectories();
    
    // Start mock services
    await this.startMockServices();
    
    // Initialize performance monitoring
    this.startPerformanceMonitoring();
    
    // Set up event logging
    this.setupEventLogging();
    
    console.log('✅ Test harness initialized');
  }

  /**
   * Network Control Methods
   */
  async disconnectInternet() {
    console.log('📡 Disconnecting internet...');
    
    if (os.platform() === 'darwin') {
      // macOS
      await this.exec('sudo ifconfig en0 down');
      await this.exec('sudo route delete default');
    } else if (os.platform() === 'linux') {
      // Linux
      await this.exec('sudo ip link set eth0 down');
      await this.exec('sudo ip route del default');
    } else if (os.platform() === 'win32') {
      // Windows
      await this.exec('netsh interface set interface "Wi-Fi" disable');
    }
    
    this.networkState = 'disconnected';
    console.log('❌ Internet disconnected');
  }

  async reconnectInternet() {
    console.log('📡 Reconnecting internet...');
    
    if (os.platform() === 'darwin') {
      // macOS
      await this.exec('sudo ifconfig en0 up');
      await this.exec('sudo route add default 192.168.1.1');
    } else if (os.platform() === 'linux') {
      // Linux
      await this.exec('sudo ip link set eth0 up');
      await this.exec('sudo dhclient eth0');
    } else if (os.platform() === 'win32') {
      // Windows
      await this.exec('netsh interface set interface "Wi-Fi" enable');
    }
    
    this.networkState = 'connected';
    console.log('✅ Internet reconnected');
  }

  async simulateNetworkLatency(ms) {
    console.log(`🐌 Simulating ${ms}ms network latency...`);
    
    if (os.platform() === 'darwin' || os.platform() === 'linux') {
      // Use tc (traffic control) to add latency
      await this.exec(`sudo tc qdisc add dev lo root netem delay ${ms}ms`);
    } else if (os.platform() === 'win32') {
      // Windows - use clumsy or similar tool
      console.warn('Network latency simulation not implemented for Windows');
    }
  }

  async clearNetworkLatency() {
    console.log('🚀 Clearing network latency...');
    
    if (os.platform() === 'darwin' || os.platform() === 'linux') {
      await this.exec('sudo tc qdisc del dev lo root netem');
    }
  }

  async simulatePacketLoss(percentage) {
    console.log(`📉 Simulating ${percentage}% packet loss...`);
    
    if (os.platform() === 'darwin' || os.platform() === 'linux') {
      await this.exec(`sudo tc qdisc add dev lo root netem loss ${percentage}%`);
    }
  }

  /**
   * Service Management
   */
  async startBackend(config = {}) {
    console.log('🖥️ Starting RS Connect Backend...');
    
    const backendProcess = spawn('node', [
      path.join(__dirname, '../../../backend/server.js'),
      '--test-mode',
      '--port', config.port || '3000',
      '--local-first', 'true'
    ], {
      env: {
        ...process.env,
        NODE_ENV: 'test',
        LOG_LEVEL: 'debug',
        ...config.env
      }
    });

    this.processes.push(backendProcess);
    
    // Wait for backend to be ready
    await this.waitForPort(config.port || 3000);
    
    console.log('✅ Backend started');
    return backendProcess;
  }

  async startFrontend(config = {}) {
    console.log('🎨 Starting RS Connect Frontend...');
    
    const frontendProcess = spawn('npm', ['run', 'start:test'], {
      cwd: path.join(__dirname, '../../../frontend'),
      env: {
        ...process.env,
        PORT: config.port || '8080',
        REACT_APP_API_URL: config.apiUrl || 'http://localhost:3000',
        ...config.env
      }
    });

    this.processes.push(frontendProcess);
    
    // Wait for frontend to be ready
    await this.waitForPort(config.port || 8080);
    
    console.log('✅ Frontend started');
    return frontendProcess;
  }

  async startMockAIService(config = {}) {
    console.log('🤖 Starting Mock AI Service...');
    
    const aiProcess = spawn('node', [
      path.join(__dirname, '../mocks/ai-service.js'),
      '--port', config.port || '3001'
    ]);

    this.processes.push(aiProcess);
    await this.waitForPort(config.port || 3001);
    
    console.log('✅ Mock AI Service started');
    return aiProcess;
  }

  /**
   * Device Simulation
   */
  async createMockDevice(deviceConfig) {
    const device = {
      id: deviceConfig.id || `device-${Date.now()}`,
      type: deviceConfig.type || 'light',
      name: deviceConfig.name || 'Test Device',
      state: deviceConfig.initialState || { on: false },
      capabilities: deviceConfig.capabilities || ['on_off'],
      room: deviceConfig.room || 'test_room',
      online: true,
      lastSeen: new Date(),
      responseTime: deviceConfig.responseTime || 50
    };

    this.mockDevices.set(device.id, device);
    console.log(`📱 Created mock device: ${device.name} (${device.id})`);
    
    return device;
  }

  async simulateDeviceAction(deviceId, action) {
    const device = this.mockDevices.get(deviceId);
    if (!device) throw new Error(`Device ${deviceId} not found`);

    const startTime = Date.now();
    
    // Simulate processing delay
    await this.delay(device.responseTime);
    
    // Update device state based on action
    switch (action.command) {
      case 'turn_on':
        device.state.on = true;
        break;
      case 'turn_off':
        device.state.on = false;
        break;
      case 'set_brightness':
        device.state.brightness = action.value;
        break;
      case 'set_color':
        device.state.color = action.value;
        break;
      default:
        console.warn(`Unknown action: ${action.command}`);
    }

    const responseTime = Date.now() - startTime;
    
    this.eventLog.push({
      type: 'device_action',
      deviceId,
      action,
      responseTime,
      timestamp: new Date()
    });

    return {
      success: true,
      device: device.id,
      state: device.state,
      responseTime
    };
  }

  async simulateDeviceOffline(deviceId) {
    const device = this.mockDevices.get(deviceId);
    if (!device) throw new Error(`Device ${deviceId} not found`);
    
    device.online = false;
    console.log(`📴 Device ${deviceId} is now offline`);
  }

  async simulateDeviceOnline(deviceId) {
    const device = this.mockDevices.get(deviceId);
    if (!device) throw new Error(`Device ${deviceId} not found`);
    
    device.online = true;
    device.lastSeen = new Date();
    console.log(`📶 Device ${deviceId} is now online`);
  }

  /**
   * Performance Monitoring
   */
  startPerformanceMonitoring() {
    this.performanceInterval = setInterval(() => {
      const usage = process.memoryUsage();
      const cpuUsage = process.cpuUsage();
      
      this.performanceMetrics.set(Date.now(), {
        memory: {
          rss: usage.rss,
          heapTotal: usage.heapTotal,
          heapUsed: usage.heapUsed,
          external: usage.external
        },
        cpu: cpuUsage
      });
    }, 100); // Sample every 100ms
  }

  stopPerformanceMonitoring() {
    if (this.performanceInterval) {
      clearInterval(this.performanceInterval);
    }
  }

  getPerformanceReport() {
    const metrics = Array.from(this.performanceMetrics.entries());
    
    if (metrics.length === 0) return null;
    
    const memoryValues = metrics.map(([_, m]) => m.memory.heapUsed);
    const avgMemory = memoryValues.reduce((a, b) => a + b, 0) / memoryValues.length;
    const maxMemory = Math.max(...memoryValues);
    const minMemory = Math.min(...memoryValues);
    
    return {
      memory: {
        average: avgMemory,
        max: maxMemory,
        min: minMemory,
        samples: metrics.length
      },
      duration: metrics[metrics.length - 1][0] - metrics[0][0]
    };
  }

  /**
   * Event Logging
   */
  setupEventLogging() {
    // Override console methods to capture logs
    const originalLog = console.log;
    const originalError = console.error;
    const originalWarn = console.warn;
    
    console.log = (...args) => {
      this.eventLog.push({
        type: 'log',
        level: 'info',
        message: args.join(' '),
        timestamp: new Date()
      });
      originalLog.apply(console, args);
    };
    
    console.error = (...args) => {
      this.eventLog.push({
        type: 'log',
        level: 'error',
        message: args.join(' '),
        timestamp: new Date()
      });
      originalError.apply(console, args);
    };
    
    console.warn = (...args) => {
      this.eventLog.push({
        type: 'log',
        level: 'warn',
        message: args.join(' '),
        timestamp: new Date()
      });
      originalWarn.apply(console, args);
    };
  }

  getEventLog(filter = {}) {
    let logs = [...this.eventLog];
    
    if (filter.type) {
      logs = logs.filter(log => log.type === filter.type);
    }
    
    if (filter.level) {
      logs = logs.filter(log => log.level === filter.level);
    }
    
    if (filter.since) {
      logs = logs.filter(log => log.timestamp > filter.since);
    }
    
    return logs;
  }

  /**
   * State Management
   */
  async saveState(filename) {
    const state = {
      devices: Array.from(this.mockDevices.entries()),
      eventLog: this.eventLog,
      performanceMetrics: Array.from(this.performanceMetrics.entries()),
      networkState: this.networkState,
      timestamp: new Date()
    };
    
    await fs.writeFile(
      path.join(__dirname, '../snapshots', filename),
      JSON.stringify(state, null, 2)
    );
    
    console.log(`💾 State saved to ${filename}`);
  }

  async loadState(filename) {
    const data = await fs.readFile(
      path.join(__dirname, '../snapshots', filename),
      'utf-8'
    );
    
    const state = JSON.parse(data);
    
    this.mockDevices = new Map(state.devices);
    this.eventLog = state.eventLog;
    this.performanceMetrics = new Map(state.performanceMetrics);
    this.networkState = state.networkState;
    
    console.log(`📂 State loaded from ${filename}`);
  }

  /**
   * Cleanup
   */
  async cleanup() {
    console.log('🧹 Cleaning up test harness...');
    
    // Stop performance monitoring
    this.stopPerformanceMonitoring();
    
    // Kill all spawned processes
    for (const process of this.processes) {
      process.kill('SIGTERM');
    }
    
    // Clear network modifications
    if (this.networkState === 'disconnected') {
      await this.reconnectInternet();
    }
    await this.clearNetworkLatency();
    
    // Generate test report
    await this.generateTestReport();
    
    console.log('✅ Cleanup complete');
  }

  async generateTestReport() {
    const report = {
      summary: {
        totalEvents: this.eventLog.length,
        errors: this.eventLog.filter(e => e.level === 'error').length,
        warnings: this.eventLog.filter(e => e.level === 'warn').length,
        deviceActions: this.eventLog.filter(e => e.type === 'device_action').length
      },
      performance: this.getPerformanceReport(),
      devices: Array.from(this.mockDevices.values()).map(d => ({
        id: d.id,
        name: d.name,
        type: d.type,
        online: d.online,
        state: d.state
      })),
      timestamp: new Date()
    };
    
    await fs.writeFile(
      path.join(__dirname, '../reports', `test-report-${Date.now()}.json`),
      JSON.stringify(report, null, 2)
    );
    
    console.log('📊 Test report generated');
    return report;
  }

  /**
   * Utility Methods
   */
  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async exec(command) {
    return new Promise((resolve, reject) => {
      const child = spawn('sh', ['-c', command]);
      let output = '';
      
      child.stdout.on('data', data => output += data);
      child.stderr.on('data', data => output += data);
      
      child.on('close', code => {
        if (code === 0) {
          resolve(output);
        } else {
          reject(new Error(`Command failed: ${command}\n${output}`));
        }
      });
    });
  }

  async waitForPort(port, timeout = 30000) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      try {
        await new Promise((resolve, reject) => {
          const socket = new net.Socket();
          
          socket.on('connect', () => {
            socket.destroy();
            resolve();
          });
          
          socket.on('error', reject);
          
          socket.connect(port, 'localhost');
        });
        
        return true;
      } catch (e) {
        await this.delay(100);
      }
    }
    
    throw new Error(`Port ${port} not available after ${timeout}ms`);
  }

  async createTestDirectories() {
    const dirs = [
      path.join(__dirname, '../snapshots'),
      path.join(__dirname, '../reports'),
      path.join(__dirname, '../logs')
    ];
    
    for (const dir of dirs) {
      await fs.mkdir(dir, { recursive: true });
    }
  }

  /**
   * Assertion Helpers
   */
  assert(condition, message) {
    if (!condition) {
      const error = new Error(`Assertion failed: ${message}`);
      this.eventLog.push({
        type: 'assertion',
        level: 'error',
        message: error.message,
        timestamp: new Date()
      });
      throw error;
    }
    
    this.eventLog.push({
      type: 'assertion',
      level: 'info',
      message: `✓ ${message}`,
      timestamp: new Date()
    });
  }

  assertEqual(actual, expected, message) {
    const isEqual = JSON.stringify(actual) === JSON.stringify(expected);
    if (!isEqual) {
      const error = new Error(`${message}\nExpected: ${JSON.stringify(expected)}\nActual: ${JSON.stringify(actual)}`);
      this.eventLog.push({
        type: 'assertion',
        level: 'error',
        message: error.message,
        timestamp: new Date()
      });
      throw error;
    }
    
    this.eventLog.push({
      type: 'assertion',
      level: 'info',
      message: `✓ ${message}`,
      timestamp: new Date()
    });
  }

  assertLessThan(actual, threshold, message) {
    if (actual >= threshold) {
      const error = new Error(`${message}\nActual: ${actual}\nThreshold: ${threshold}`);
      this.eventLog.push({
        type: 'assertion',
        level: 'error',
        message: error.message,
        timestamp: new Date()
      });
      throw error;
    }
    
    this.eventLog.push({
      type: 'assertion',
      level: 'info',
      message: `✓ ${message} (${actual} < ${threshold})`,
      timestamp: new Date()
    });
  }
}

module.exports = { TestHarness };