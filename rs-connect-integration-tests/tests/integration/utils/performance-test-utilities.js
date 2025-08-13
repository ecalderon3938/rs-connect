/**
 * Performance Test Utilities
 * Provides utilities for performance testing and chaos engineering
 */

const EventEmitter = require('events');

class PerformanceTestUtilities {
  constructor() {
    this.eventBus = new EventEmitter();
    this.performanceMetrics = new Map();
    this.chaosEvents = [];
    this.systemHealth = {
      status: 'healthy',
      services: new Map(),
      devices: new Map(),
      lastCheck: null
    };
    this.activeFailures = new Set();
  }

  /**
   * Initialize performance test utilities
   */
  async initialize(config = {}) {
    console.log('⚡ Initializing performance test utilities...');
    
    this.config = {
      deviceToggleTime: config.deviceToggleTime || 100,
      aiInferenceTime: config.aiInferenceTime || 500,
      automationExecutionTime: config.automationExecutionTime || 200,
      voiceProcessingTime: config.voiceProcessingTime || 1000,
      chaosEnabled: config.chaosEnabled !== false,
      recoveryTimeout: config.recoveryTimeout || 5000,
      ...config
    };
    
    // Initialize performance monitoring
    this.startPerformanceMonitoring();
    
    // Initialize chaos monkey if enabled
    if (this.config.chaosEnabled) {
      this.initializeChaosMonkey();
    }
    
    console.log('✅ Performance test utilities initialized');
  }

  /**
   * Start performance monitoring
   */
  startPerformanceMonitoring() {
    this.monitoringInterval = setInterval(() => {
      this.collectMetrics();
    }, 100);
  }

  /**
   * Stop performance monitoring
   */
  stopPerformanceMonitoring() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }
  }

  /**
   * Collect performance metrics
   */
  collectMetrics() {
    const metrics = {
      timestamp: Date.now(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      activeRequests: this.getActiveRequests(),
      queueDepth: this.getQueueDepth()
    };
    
    // Store metrics with timestamp as key
    this.performanceMetrics.set(metrics.timestamp, metrics);
    
    // Keep only last 1000 metrics
    if (this.performanceMetrics.size > 1000) {
      const oldest = Math.min(...this.performanceMetrics.keys());
      this.performanceMetrics.delete(oldest);
    }
  }

  /**
   * Execute action with timing
   */
  async executeAction(action, context = {}) {
    const startTime = Date.now();
    let result = { success: false };
    
    try {
      switch (action) {
        case 'device_toggle':
          result = await this.executeDeviceToggle(context);
          break;
        case 'ai_inference':
          result = await this.executeAIInference(context);
          break;
        case 'automation_execution':
          result = await this.executeAutomation(context);
          break;
        case 'voice_processing':
          result = await this.executeVoiceProcessing(context);
          break;
        default:
          throw new Error(`Unknown action: ${action}`);
      }
    } catch (error) {
      result.error = error.message;
    }
    
    const endTime = Date.now();
    const executionTime = endTime - startTime;
    
    return {
      ...result,
      action,
      executionTime,
      startTime,
      endTime
    };
  }

  /**
   * Execute device toggle
   */
  async executeDeviceToggle(context) {
    const device = context.device || { id: 'test-device', state: { on: false } };
    
    // Simulate device toggle with variable delay
    const baseDelay = 20;
    const variability = Math.random() * 30;
    await this.delay(baseDelay + variability);
    
    // Toggle device state
    device.state.on = !device.state.on;
    
    // Simulate occasional slow responses
    if (Math.random() < 0.05) {
      await this.delay(50);
    }
    
    return {
      success: true,
      device: device.id,
      newState: device.state
    };
  }

  /**
   * Execute AI inference
   */
  async executeAIInference(context) {
    const input = context.input || { data: [1, 2, 3, 4, 5] };
    
    // Simulate model loading if first time
    if (!this.modelLoaded) {
      await this.delay(100);
      this.modelLoaded = true;
    }
    
    // Simulate inference with variable delay
    const baseDelay = 50;
    const complexity = input.data ? input.data.length * 5 : 50;
    await this.delay(baseDelay + complexity + Math.random() * 100);
    
    // Generate mock prediction
    const prediction = {
      confidence: 0.85 + Math.random() * 0.15,
      result: Math.random() > 0.5 ? 'action_needed' : 'no_action',
      processingTime: baseDelay + complexity
    };
    
    return {
      success: true,
      prediction,
      modelVersion: '1.0.0'
    };
  }

  /**
   * Execute automation
   */
  async executeAutomation(context) {
    const automation = context.automation || {
      trigger: 'motion_detected',
      actions: ['turn_on_light', 'adjust_temperature']
    };
    
    const executedActions = [];
    
    // Execute each action
    for (const action of automation.actions) {
      await this.delay(20 + Math.random() * 30);
      executedActions.push({
        action,
        executed: true,
        timestamp: Date.now()
      });
    }
    
    return {
      success: true,
      automation: automation.trigger,
      executedActions,
      totalActions: executedActions.length
    };
  }

  /**
   * Execute voice processing
   */
  async executeVoiceProcessing(context) {
    const command = context.command || "Turn on the lights";
    
    // Simulate audio processing
    await this.delay(50);
    
    // Simulate speech-to-text
    await this.delay(100 + Math.random() * 200);
    
    // Simulate NLP processing
    await this.delay(50 + Math.random() * 100);
    
    // Simulate intent extraction
    const intent = {
      action: 'device_control',
      target: 'lights',
      operation: 'turn_on',
      confidence: 0.9 + Math.random() * 0.1
    };
    
    // Simulate command execution
    await this.delay(50);
    
    return {
      success: true,
      command,
      intent,
      transcription: command.toLowerCase()
    };
  }

  /**
   * Initialize chaos monkey
   */
  initializeChaosMonkey() {
    this.chaosMonkey = {
      enabled: true,
      actions: [
        'device_disconnect',
        'network_delay',
        'service_failure',
        'memory_pressure',
        'cpu_spike'
      ],
      probability: 0.1
    };
    
    console.log('🐵 Chaos Monkey initialized');
  }

  /**
   * Simulate random device failures
   */
  async simulateRandomDeviceFailures(devices = [], duration = 5000) {
    console.log('💥 Simulating random device failures...');
    
    const failures = [];
    const failureCount = Math.floor(devices.length * 0.3); // Fail 30% of devices
    
    for (let i = 0; i < failureCount; i++) {
      const device = devices[Math.floor(Math.random() * devices.length)];
      if (device && !this.activeFailures.has(device.id)) {
        this.activeFailures.add(device.id);
        
        const failure = {
          device: device.id,
          type: 'disconnect',
          timestamp: Date.now()
        };
        
        failures.push(failure);
        this.chaosEvents.push(failure);
        
        // Simulate device going offline
        device.online = false;
        device.lastError = 'Chaos monkey disconnect';
        
        // Schedule recovery
        setTimeout(() => {
          device.online = true;
          device.lastError = null;
          this.activeFailures.delete(device.id);
          
          this.chaosEvents.push({
            device: device.id,
            type: 'recovered',
            timestamp: Date.now()
          });
        }, Math.random() * duration);
      }
    }
    
    return failures;
  }

  /**
   * Simulate hub failure
   */
  async simulateHubFailure(hub = {}, duration = 3000) {
    console.log('💥 Simulating hub failure...');
    
    const failure = {
      component: 'hub',
      type: 'complete_failure',
      timestamp: Date.now()
    };
    
    this.chaosEvents.push(failure);
    
    // Mark hub as failed
    hub.status = 'failed';
    hub.online = false;
    
    // Update system health
    this.systemHealth.status = 'degraded';
    this.systemHealth.services.set('hub', {
      status: 'failed',
      since: Date.now()
    });
    
    // Simulate failover to backup
    setTimeout(() => {
      console.log('🔄 Initiating hub failover...');
      
      hub.status = 'failover';
      
      this.chaosEvents.push({
        component: 'hub',
        type: 'failover_started',
        timestamp: Date.now()
      });
      
      // Complete failover
      setTimeout(() => {
        hub.status = 'recovered';
        hub.online = true;
        
        this.systemHealth.services.set('hub', {
          status: 'recovered',
          since: Date.now()
        });
        
        this.chaosEvents.push({
          component: 'hub',
          type: 'recovered',
          timestamp: Date.now()
        });
        
        this.updateSystemHealth();
      }, duration / 2);
    }, duration / 2);
    
    return failure;
  }

  /**
   * Simulate network partition
   */
  async simulateNetworkPartition(duration = 5000) {
    console.log('💥 Simulating network partition...');
    
    const partition = {
      type: 'network_partition',
      segments: ['segment_a', 'segment_b'],
      timestamp: Date.now()
    };
    
    this.chaosEvents.push(partition);
    
    // Simulate partition effects
    this.networkPartitioned = true;
    
    // Update system health
    this.systemHealth.status = 'degraded';
    this.systemHealth.services.set('network', {
      status: 'partitioned',
      since: Date.now()
    });
    
    // Simulate network healing
    setTimeout(() => {
      console.log('🔄 Healing network partition...');
      
      this.networkPartitioned = false;
      
      this.systemHealth.services.set('network', {
        status: 'healed',
        since: Date.now()
      });
      
      this.chaosEvents.push({
        type: 'network_healed',
        timestamp: Date.now()
      });
      
      this.updateSystemHealth();
    }, duration);
    
    return partition;
  }

  /**
   * Simulate CPU spike
   */
  async simulateCPUSpike(duration = 2000, intensity = 0.8) {
    console.log('💥 Simulating CPU spike...');
    
    const spike = {
      type: 'cpu_spike',
      intensity,
      timestamp: Date.now()
    };
    
    this.chaosEvents.push(spike);
    
    // Simulate CPU-intensive operation
    const endTime = Date.now() + duration;
    let iterations = 0;
    
    const cpuBurn = setInterval(() => {
      // Perform CPU-intensive calculations
      for (let i = 0; i < 1000000 * intensity; i++) {
        Math.sqrt(Math.random());
      }
      iterations++;
      
      if (Date.now() >= endTime) {
        clearInterval(cpuBurn);
        
        this.chaosEvents.push({
          type: 'cpu_spike_ended',
          iterations,
          timestamp: Date.now()
        });
      }
    }, 10);
    
    return spike;
  }

  /**
   * Simulate memory pressure
   */
  async simulateMemoryPressure(duration = 3000, sizeMB = 100) {
    console.log('💥 Simulating memory pressure...');
    
    const pressure = {
      type: 'memory_pressure',
      sizeMB,
      timestamp: Date.now()
    };
    
    this.chaosEvents.push(pressure);
    
    // Allocate memory
    const buffers = [];
    const chunkSize = 1024 * 1024; // 1MB chunks
    
    for (let i = 0; i < sizeMB; i++) {
      buffers.push(Buffer.alloc(chunkSize));
    }
    
    // Hold memory for duration
    setTimeout(() => {
      // Release memory
      buffers.length = 0;
      
      this.chaosEvents.push({
        type: 'memory_pressure_released',
        timestamp: Date.now()
      });
      
      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }
    }, duration);
    
    return pressure;
  }

  /**
   * Check system health
   */
  async checkSystemHealth() {
    const checks = {
      services: [],
      devices: [],
      network: true,
      resources: {}
    };
    
    // Check services
    for (const [name, service] of this.systemHealth.services) {
      checks.services.push({
        name,
        status: service.status,
        healthy: service.status !== 'failed'
      });
    }
    
    // Check devices
    for (const [id, device] of this.systemHealth.devices) {
      checks.devices.push({
        id,
        online: device.online !== false,
        healthy: !this.activeFailures.has(id)
      });
    }
    
    // Check network
    checks.network = !this.networkPartitioned;
    
    // Check resources
    const memUsage = process.memoryUsage();
    checks.resources = {
      memory: {
        used: memUsage.heapUsed,
        total: memUsage.heapTotal,
        percentage: (memUsage.heapUsed / memUsage.heapTotal) * 100
      }
    };
    
    // Determine overall health
    const healthyServices = checks.services.filter(s => s.healthy).length;
    const healthyDevices = checks.devices.filter(d => d.healthy).length;
    
    let status = 'healthy';
    if (healthyServices < checks.services.length * 0.8 ||
        healthyDevices < checks.devices.length * 0.8 ||
        !checks.network) {
      status = 'degraded';
    }
    
    if (healthyServices < checks.services.length * 0.5) {
      status = 'critical';
    }
    
    this.systemHealth.status = status;
    this.systemHealth.lastCheck = Date.now();
    
    return {
      status,
      checks,
      timestamp: Date.now()
    };
  }

  /**
   * Update system health
   */
  updateSystemHealth() {
    const allServicesHealthy = Array.from(this.systemHealth.services.values())
      .every(s => s.status === 'recovered' || s.status === 'healthy');
    
    const allDevicesHealthy = this.activeFailures.size === 0;
    
    if (allServicesHealthy && allDevicesHealthy && !this.networkPartitioned) {
      this.systemHealth.status = 'healthy';
    } else {
      this.systemHealth.status = 'degraded';
    }
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats(action) {
    const metrics = Array.from(this.performanceMetrics.values());
    const actionMetrics = metrics.filter(m => m.action === action);
    
    if (actionMetrics.length === 0) {
      return null;
    }
    
    const times = actionMetrics.map(m => m.executionTime);
    
    return {
      action,
      count: times.length,
      average: times.reduce((a, b) => a + b, 0) / times.length,
      min: Math.min(...times),
      max: Math.max(...times),
      p50: this.percentile(times, 50),
      p95: this.percentile(times, 95),
      p99: this.percentile(times, 99)
    };
  }

  /**
   * Calculate percentile
   */
  percentile(arr, p) {
    if (arr.length === 0) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  /**
   * Get chaos engineering report
   */
  getChaosReport() {
    const report = {
      totalEvents: this.chaosEvents.length,
      byType: {},
      recoveries: 0,
      averageRecoveryTime: 0
    };
    
    // Count events by type
    for (const event of this.chaosEvents) {
      const type = event.type;
      report.byType[type] = (report.byType[type] || 0) + 1;
      
      if (type === 'recovered' || type === 'healed') {
        report.recoveries++;
      }
    }
    
    // Calculate recovery times
    const failures = this.chaosEvents.filter(e => 
      e.type === 'disconnect' || e.type === 'complete_failure'
    );
    
    const recoveries = this.chaosEvents.filter(e => 
      e.type === 'recovered'
    );
    
    if (failures.length > 0 && recoveries.length > 0) {
      const recoveryTimes = [];
      
      for (const recovery of recoveries) {
        const failure = failures.find(f => 
          f.device === recovery.device || f.component === recovery.component
        );
        
        if (failure) {
          recoveryTimes.push(recovery.timestamp - failure.timestamp);
        }
      }
      
      if (recoveryTimes.length > 0) {
        report.averageRecoveryTime = 
          recoveryTimes.reduce((a, b) => a + b, 0) / recoveryTimes.length;
      }
    }
    
    return report;
  }

  /**
   * Utility methods
   */
  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getActiveRequests() {
    // Simulate active request count
    return Math.floor(Math.random() * 10);
  }

  getQueueDepth() {
    // Simulate queue depth
    return Math.floor(Math.random() * 20);
  }

  /**
   * Reset utilities
   */
  reset() {
    this.performanceMetrics.clear();
    this.chaosEvents = [];
    this.activeFailures.clear();
    this.systemHealth = {
      status: 'healthy',
      services: new Map(),
      devices: new Map(),
      lastCheck: null
    };
    this.networkPartitioned = false;
  }

  /**
   * Cleanup
   */
  cleanup() {
    this.stopPerformanceMonitoring();
    this.reset();
    this.eventBus.removeAllListeners();
  }
}

module.exports = { PerformanceTestUtilities };