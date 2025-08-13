# RS Connect Integration Test Suite

Comprehensive integration testing suite for the RS Connect smart home automation platform, validating local-first operation, AI capabilities, protocol support, real-time synchronization, voice control, and system performance.

## 📋 Test Coverage

### 1. Local-First Integration Tests
- **Offline Operation**: Validates device control without internet connectivity
- **State Synchronization**: Tests real-time state sync between components
- **Local Data Persistence**: Ensures data integrity during offline periods

### 2. AI Integration Tests
- **Local AI Inference**: Tests on-device AI processing without cloud
- **Edge AI Processing**: Validates <500ms inference requirements
- **Predictive UI**: Tests AI-driven UI predictions and suggestions

### 3. Protocol Integration Tests
- **Universal Device Support**: Tests Zigbee, Z-Wave, Matter, WiFi protocols
- **Device Discovery**: Validates automatic device discovery
- **Device Control**: Tests cross-protocol device control
- **Protocol Translation**: Validates seamless protocol bridging

### 4. Real-time Sync Tests
- **Bidirectional Sync**: Tests frontend ↔ backend synchronization
- **Event-Driven Updates**: Validates event propagation
- **WebSocket Communication**: Tests real-time WebSocket connections

### 5. Voice Integration Tests
- **Local Voice Processing**: Tests offline voice command processing
- **Intent Recognition**: Validates NLP and intent extraction
- **Command Execution**: Tests voice-driven device control

### 6. Performance Tests
- **Response Time Validation**: Ensures operations meet SLA requirements
  - Device toggle: <100ms
  - AI inference: <500ms
  - Automation: <200ms
  - Voice processing: <1000ms
- **Chaos Engineering**: Tests system resilience
  - Random device failures
  - Hub failover
  - Network partitions
  - Resource exhaustion

## 🚀 Quick Start

### Installation

```bash
# Install dependencies
npm install

# Create required directories
npm run setup
```

### Running Tests

```bash
# Run all integration tests
npm test

# Run tests in parallel (faster)
npm run test:integration:parallel

# Run with verbose output
npm run test:integration:verbose

# Run with automatic retry on failure
npm run test:integration:retry

# Run specific test suites
npm run test:local-first   # Local-first functionality
npm run test:ai            # AI integration tests
npm run test:protocols     # Protocol tests
npm run test:sync          # Synchronization tests
npm run test:voice         # Voice processing tests
npm run test:performance   # Performance tests
npm run test:chaos         # Chaos engineering tests
```

### Viewing Results

```bash
# View summary of latest test run
npm run report:summary

# View full report
npm run report:view

# Reports are saved to: reports/integration-test-{timestamp}.json
```

## 📊 Test Orchestrator

The test orchestrator (`test-orchestrator.js`) manages test execution and reporting:

### Features
- Sequential or parallel test execution
- Automatic retry on failure
- Comprehensive reporting
- Performance metrics
- Failure tracking

### Command Line Options

```bash
node tests/integration/test-orchestrator.js [options]

Options:
  --parallel         Run test suites in parallel
  --verbose          Show detailed test output
  --fail-fast        Stop on first failure
  --retry            Retry failed tests
  --max-retries=N    Maximum retry attempts (default: 2)
  --timeout=MS       Test timeout in milliseconds (default: 300000)
  --report-dir=PATH  Report directory (default: reports)
  --help             Show help message
```

## 📁 Project Structure

```
rs-connect-integration-tests/
├── tests/
│   ├── integration/
│   │   ├── utils/                    # Test utilities
│   │   │   ├── test-harness.js      # Core test harness
│   │   │   ├── ai-test-utilities.js # AI testing utilities
│   │   │   ├── protocol-test-utilities.js
│   │   │   ├── realtime-sync-utilities.js
│   │   │   ├── voice-test-utilities.js
│   │   │   └── performance-test-utilities.js
│   │   ├── offline-operation.test.js
│   │   ├── state-synchronization.test.js
│   │   ├── local-ai-inference.test.js
│   │   ├── edge-ai-processing.test.js
│   │   ├── predictive-ui.test.js
│   │   ├── protocol-integration.test.js
│   │   ├── device-discovery.test.js
│   │   ├── device-control.test.js
│   │   ├── bidirectional-sync.test.js
│   │   ├── event-driven-updates.test.js
│   │   ├── local-voice-processing.test.js
│   │   ├── response-time-validation.test.js
│   │   ├── chaos-engineering.test.js
│   │   └── test-orchestrator.js     # Main test runner
│   ├── unit/                         # Unit tests
│   └── e2e/                          # End-to-end tests
├── reports/                          # Test reports
├── scripts/                          # Utility scripts
│   └── report-summary.js            # Report viewer
├── package.json
└── README.md
```

## 📈 Test Metrics

Each test run generates comprehensive metrics:

- **Performance Metrics**
  - Response times (avg, min, max, p50, p95, p99)
  - Throughput (operations/second)
  - Resource usage (CPU, memory)

- **Reliability Metrics**
  - Success rates
  - Error rates
  - Recovery times

- **Chaos Engineering Metrics**
  - Resilience score
  - Mean time to recovery (MTTR)
  - Failure injection results

## 🛠️ Development

### Adding New Tests

1. Create test file in `tests/integration/`
2. Follow naming convention: `{feature}.test.js`
3. Add to test orchestrator in `test-orchestrator.js`
4. Update this README with test description

### Test Utilities

Each domain has specialized test utilities:
- **TestHarness**: Core testing infrastructure
- **AITestUtilities**: AI and ML testing helpers
- **ProtocolTestUtilities**: Protocol and device testing
- **RealtimeSyncUtilities**: WebSocket and sync testing
- **VoiceTestUtilities**: NLP and voice testing
- **PerformanceTestUtilities**: Performance and chaos testing

## 📋 Requirements

- Node.js >= 18.0.0
- npm >= 9.0.0
- 2GB+ RAM for AI tests
- Network access for protocol tests

## 🔍 Continuous Integration

The test suite is designed for CI/CD integration:

```yaml
# Example GitHub Actions workflow
- name: Run Integration Tests
  run: |
    npm install
    npm run test:integration:parallel
    npm run report:summary
```

## 📊 Success Criteria

All tests must pass with:
- ✅ 100% of critical paths tested
- ✅ <100ms device response time
- ✅ <500ms AI inference time
- ✅ >95% success rate under normal conditions
- ✅ >80% success rate during chaos scenarios
- ✅ Full recovery from all failure scenarios

## 🐛 Troubleshooting

### Common Issues

1. **Tests timing out**
   - Increase timeout: `--timeout=600000`
   - Check network connectivity
   - Verify service availability

2. **AI tests failing**
   - Ensure TensorFlow.js is installed
   - Check available memory (2GB+ recommended)

3. **Protocol tests failing**
   - Verify mock devices are initialized
   - Check protocol adapter configuration

4. **Sync tests failing**
   - Ensure WebSocket server is running
   - Check port availability (3001, 3002)

## 📝 License

MIT License - See LICENSE file for details

## 🤝 Contributing

1. Fork the repository
2. Create feature branch
3. Add tests for new features
4. Ensure all tests pass
5. Submit pull request

## 📧 Support

For issues or questions:
- Create an issue in the repository
- Contact the RS Connect team
- Check documentation at docs.rsconnect.io