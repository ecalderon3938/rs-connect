#!/usr/bin/env node

/**
 * Integration Test Orchestrator
 * Runs all integration test suites and generates comprehensive reports
 */

const fs = require('fs').promises;
const path = require('path');
const { spawn } = require('child_process');

class IntegrationTestRunner {
  constructor(config = {}) {
    this.config = {
      parallel: config.parallel || false,
      timeout: config.timeout || 300000, // 5 minutes per suite
      reportDir: config.reportDir || 'reports',
      verbose: config.verbose || false,
      continueOnFailure: config.continueOnFailure !== false,
      retryFailedTests: config.retryFailedTests || false,
      maxRetries: config.maxRetries || 2,
      ...config
    };
    
    this.results = [];
    this.startTime = null;
    this.endTime = null;
  }

  /**
   * Get all test suites
   */
  getTestSuites() {
    return [
      {
        name: 'LocalFirstIntegrationTest',
        file: 'offline-operation.test.js',
        description: 'Tests offline-first functionality and local operations'
      },
      {
        name: 'AIIntegrationTest',
        file: 'local-ai-inference.test.js',
        description: 'Tests AI inference and edge processing capabilities'
      },
      {
        name: 'EdgeAIProcessingTest',
        file: 'edge-ai-processing.test.js',
        description: 'Tests edge AI processing with <500ms inference'
      },
      {
        name: 'PredictiveUITest',
        file: 'predictive-ui.test.js',
        description: 'Tests predictive UI and user interaction'
      },
      {
        name: 'ProtocolIntegrationTest',
        file: 'protocol-integration.test.js',
        description: 'Tests universal device protocol support'
      },
      {
        name: 'DeviceDiscoveryTest',
        file: 'device-discovery.test.js',
        description: 'Tests device discovery across protocols'
      },
      {
        name: 'DeviceControlTest',
        file: 'device-control.test.js',
        description: 'Tests device control functionality'
      },
      {
        name: 'RealtimeSyncTest',
        file: 'state-synchronization.test.js',
        description: 'Tests realtime state synchronization'
      },
      {
        name: 'BidirectionalSyncTest',
        file: 'bidirectional-sync.test.js',
        description: 'Tests bidirectional sync between frontend and backend'
      },
      {
        name: 'EventDrivenUpdatesTest',
        file: 'event-driven-updates.test.js',
        description: 'Tests event-driven state updates'
      },
      {
        name: 'VoiceIntegrationTest',
        file: 'local-voice-processing.test.js',
        description: 'Tests local voice processing without cloud'
      },
      {
        name: 'PerformanceTest',
        file: 'response-time-validation.test.js',
        description: 'Tests system performance and response times'
      },
      {
        name: 'ChaosEngineeringTest',
        file: 'chaos-engineering.test.js',
        description: 'Tests system resilience under failure conditions'
      }
    ];
  }

  /**
   * Run all test suites
   */
  async runAllTests() {
    console.log('🚀 Starting Integration Test Suite');
    console.log('=====================================\n');
    
    this.startTime = Date.now();
    
    // Ensure reports directory exists
    await this.ensureReportDirectory();
    
    const testSuites = this.getTestSuites();
    
    if (this.config.parallel) {
      await this.runTestsInParallel(testSuites);
    } else {
      await this.runTestsSequentially(testSuites);
    }
    
    this.endTime = Date.now();
    
    // Generate and save report
    const report = await this.generateReport();
    await this.saveReport(report);
    
    // Print summary
    this.printSummary(report);
    
    // Exit with appropriate code
    const exitCode = report.failed > 0 ? 1 : 0;
    process.exit(exitCode);
  }

  /**
   * Run tests sequentially
   */
  async runTestsSequentially(testSuites) {
    for (const suite of testSuites) {
      console.log(`\n📋 Running ${suite.name}...`);
      console.log(`   ${suite.description}`);
      console.log('   ' + '-'.repeat(50));
      
      const result = await this.runTestSuite(suite);
      this.results.push(result);
      
      if (!this.config.continueOnFailure && result.status === 'FAILED') {
        console.log('\n❌ Test suite failed. Stopping execution.');
        break;
      }
    }
  }

  /**
   * Run tests in parallel
   */
  async runTestsInParallel(testSuites) {
    console.log('🔄 Running tests in parallel...\n');
    
    const promises = testSuites.map(suite => this.runTestSuite(suite));
    const results = await Promise.all(promises);
    
    this.results = results;
  }

  /**
   * Run a single test suite
   */
  async runTestSuite(suite, retryCount = 0) {
    const startTime = Date.now();
    
    try {
      const testResult = await this.executeTest(suite.file);
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      const result = {
        suite: suite.name,
        description: suite.description,
        status: testResult.failed === 0 ? 'PASSED' : 'FAILED',
        duration,
        stats: {
          total: testResult.total,
          passed: testResult.passed,
          failed: testResult.failed,
          skipped: testResult.skipped
        },
        failures: testResult.failures || [],
        timestamp: new Date().toISOString()
      };
      
      if (result.status === 'PASSED') {
        console.log(`   ✅ ${suite.name} PASSED (${duration}ms)`);
      } else {
        console.log(`   ❌ ${suite.name} FAILED (${duration}ms)`);
        
        // Retry if configured
        if (this.config.retryFailedTests && retryCount < this.config.maxRetries) {
          console.log(`   🔄 Retrying ${suite.name} (attempt ${retryCount + 2}/${this.config.maxRetries + 1})`);
          return this.runTestSuite(suite, retryCount + 1);
        }
      }
      
      return result;
      
    } catch (error) {
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      console.log(`   ❌ ${suite.name} ERROR: ${error.message}`);
      
      // Retry on error if configured
      if (this.config.retryFailedTests && retryCount < this.config.maxRetries) {
        console.log(`   🔄 Retrying ${suite.name} after error (attempt ${retryCount + 2}/${this.config.maxRetries + 1})`);
        return this.runTestSuite(suite, retryCount + 1);
      }
      
      return {
        suite: suite.name,
        description: suite.description,
        status: 'ERROR',
        duration,
        error: error.message,
        stack: error.stack,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Execute test file using Mocha
   */
  async executeTest(testFile) {
    return new Promise((resolve, reject) => {
      const testPath = path.join(__dirname, testFile);
      
      // Run test using npx mocha
      const mocha = spawn('npx', [
        'mocha',
        testPath,
        '--reporter', 'json',
        '--timeout', this.config.timeout.toString()
      ], {
        cwd: path.join(__dirname, '..', '..'),
        env: { ...process.env, NODE_ENV: 'test' }
      });
      
      let output = '';
      let errorOutput = '';
      
      mocha.stdout.on('data', (data) => {
        output += data.toString();
        if (this.config.verbose) {
          process.stdout.write(data);
        }
      });
      
      mocha.stderr.on('data', (data) => {
        errorOutput += data.toString();
        if (this.config.verbose) {
          process.stderr.write(data);
        }
      });
      
      mocha.on('close', (code) => {
        try {
          // Parse Mocha JSON output
          const result = JSON.parse(output);
          
          resolve({
            total: result.stats.tests,
            passed: result.stats.passes,
            failed: result.stats.failures,
            skipped: result.stats.pending,
            failures: result.failures?.map(f => ({
              title: f.title,
              fullTitle: f.fullTitle,
              error: f.err?.message,
              stack: f.err?.stack
            }))
          });
        } catch (parseError) {
          // If can't parse JSON, use exit code
          if (code === 0) {
            resolve({
              total: 1,
              passed: 1,
              failed: 0,
              skipped: 0
            });
          } else {
            resolve({
              total: 1,
              passed: 0,
              failed: 1,
              skipped: 0,
              failures: [{
                error: errorOutput || 'Test execution failed'
              }]
            });
          }
        }
      });
      
      mocha.on('error', (error) => {
        reject(error);
      });
    });
  }

  /**
   * Generate test report
   */
  async generateReport() {
    const totalDuration = this.endTime - this.startTime;
    
    const report = {
      timestamp: new Date().toISOString(),
      duration: totalDuration,
      environment: {
        node: process.version,
        platform: process.platform,
        arch: process.arch
      },
      configuration: {
        parallel: this.config.parallel,
        timeout: this.config.timeout,
        retryFailedTests: this.config.retryFailedTests,
        maxRetries: this.config.maxRetries
      },
      summary: {
        totalSuites: this.results.length,
        passed: this.results.filter(r => r.status === 'PASSED').length,
        failed: this.results.filter(r => r.status === 'FAILED').length,
        errors: this.results.filter(r => r.status === 'ERROR').length,
        totalTests: this.results.reduce((sum, r) => sum + (r.stats?.total || 0), 0),
        totalPassed: this.results.reduce((sum, r) => sum + (r.stats?.passed || 0), 0),
        totalFailed: this.results.reduce((sum, r) => sum + (r.stats?.failed || 0), 0),
        totalSkipped: this.results.reduce((sum, r) => sum + (r.stats?.skipped || 0), 0)
      },
      results: this.results,
      performance: this.calculatePerformanceMetrics()
    };
    
    return report;
  }

  /**
   * Calculate performance metrics
   */
  calculatePerformanceMetrics() {
    const durations = this.results
      .filter(r => r.duration)
      .map(r => r.duration);
    
    if (durations.length === 0) {
      return null;
    }
    
    const sorted = [...durations].sort((a, b) => a - b);
    
    return {
      avgDuration: durations.reduce((a, b) => a + b, 0) / durations.length,
      minDuration: Math.min(...durations),
      maxDuration: Math.max(...durations),
      p50Duration: sorted[Math.floor(sorted.length * 0.5)],
      p95Duration: sorted[Math.floor(sorted.length * 0.95)]
    };
  }

  /**
   * Save report to file
   */
  async saveReport(report) {
    const timestamp = Date.now();
    const reportPath = path.join(
      this.config.reportDir,
      `integration-test-${timestamp}.json`
    );
    
    await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
    
    console.log(`\n📄 Report saved to: ${reportPath}`);
    
    // Also save as latest report
    const latestPath = path.join(this.config.reportDir, 'latest-report.json');
    await fs.writeFile(latestPath, JSON.stringify(report, null, 2));
  }

  /**
   * Print test summary
   */
  printSummary(report) {
    console.log('\n=====================================');
    console.log('📊 Integration Test Summary');
    console.log('=====================================\n');
    
    console.log(`Total Duration: ${(report.duration / 1000).toFixed(2)}s`);
    console.log(`Total Test Suites: ${report.summary.totalSuites}`);
    console.log(`  ✅ Passed: ${report.summary.passed}`);
    console.log(`  ❌ Failed: ${report.summary.failed}`);
    console.log(`  ⚠️  Errors: ${report.summary.errors}`);
    
    console.log(`\nTotal Tests: ${report.summary.totalTests}`);
    console.log(`  ✅ Passed: ${report.summary.totalPassed}`);
    console.log(`  ❌ Failed: ${report.summary.totalFailed}`);
    console.log(`  ⏭️  Skipped: ${report.summary.totalSkipped}`);
    
    if (report.performance) {
      console.log('\nPerformance Metrics:');
      console.log(`  Average Duration: ${report.performance.avgDuration.toFixed(2)}ms`);
      console.log(`  Min Duration: ${report.performance.minDuration}ms`);
      console.log(`  Max Duration: ${report.performance.maxDuration}ms`);
      console.log(`  P50 Duration: ${report.performance.p50Duration}ms`);
      console.log(`  P95 Duration: ${report.performance.p95Duration}ms`);
    }
    
    // Print failed tests
    if (report.summary.failed > 0) {
      console.log('\n❌ Failed Test Suites:');
      this.results
        .filter(r => r.status === 'FAILED')
        .forEach(r => {
          console.log(`  - ${r.suite}`);
          if (r.failures && r.failures.length > 0) {
            r.failures.slice(0, 3).forEach(f => {
              console.log(`    • ${f.fullTitle || f.title || f.error}`);
            });
            if (r.failures.length > 3) {
              console.log(`    ... and ${r.failures.length - 3} more`);
            }
          }
        });
    }
    
    // Print errors
    if (report.summary.errors > 0) {
      console.log('\n⚠️  Test Errors:');
      this.results
        .filter(r => r.status === 'ERROR')
        .forEach(r => {
          console.log(`  - ${r.suite}: ${r.error}`);
        });
    }
    
    // Final status
    console.log('\n=====================================');
    if (report.summary.failed === 0 && report.summary.errors === 0) {
      console.log('✅ All integration tests PASSED!');
    } else {
      console.log(`❌ Integration tests FAILED`);
      console.log(`   ${report.summary.failed} suite(s) failed`);
      console.log(`   ${report.summary.errors} suite(s) had errors`);
    }
    console.log('=====================================\n');
  }

  /**
   * Ensure report directory exists
   */
  async ensureReportDirectory() {
    try {
      await fs.mkdir(this.config.reportDir, { recursive: true });
    } catch (error) {
      console.error(`Failed to create report directory: ${error.message}`);
    }
  }
}

/**
 * CLI interface
 */
async function main() {
  const args = process.argv.slice(2);
  
  const config = {
    parallel: args.includes('--parallel'),
    verbose: args.includes('--verbose'),
    continueOnFailure: !args.includes('--fail-fast'),
    retryFailedTests: args.includes('--retry'),
    maxRetries: parseInt(args.find(a => a.startsWith('--max-retries='))?.split('=')[1] || '2'),
    timeout: parseInt(args.find(a => a.startsWith('--timeout='))?.split('=')[1] || '300000'),
    reportDir: args.find(a => a.startsWith('--report-dir='))?.split('=')[1] || 'reports'
  };
  
  // Print usage if help requested
  if (args.includes('--help')) {
    console.log(`
Integration Test Runner

Usage: node test-orchestrator.js [options]

Options:
  --parallel         Run test suites in parallel
  --verbose          Show detailed test output
  --fail-fast        Stop on first failure
  --retry            Retry failed tests
  --max-retries=N    Maximum retry attempts (default: 2)
  --timeout=MS       Test timeout in milliseconds (default: 300000)
  --report-dir=PATH  Report directory (default: reports)
  --help             Show this help message
    `);
    process.exit(0);
  }
  
  const runner = new IntegrationTestRunner(config);
  await runner.runAllTests();
}

// Run if executed directly
if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

module.exports = { IntegrationTestRunner };