#!/usr/bin/env node

/**
 * Report Summary Script
 * Displays a summary of the latest test report
 */

const fs = require('fs');
const path = require('path');

function displayReportSummary() {
  const reportPath = path.join(__dirname, '..', 'reports', 'latest-report.json');
  
  try {
    const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    
    console.log('\n=====================================');
    console.log('📊 RS Connect Integration Test Report');
    console.log('=====================================\n');
    
    console.log(`📅 Date: ${new Date(report.timestamp).toLocaleString()}`);
    console.log(`⏱️  Duration: ${(report.duration / 1000).toFixed(2)}s`);
    console.log(`🖥️  Environment: ${report.environment.platform} (${report.environment.arch})`);
    console.log(`📦 Node Version: ${report.environment.node}`);
    
    console.log('\n📈 Test Results:');
    console.log('─────────────────');
    
    const passRate = (report.summary.passed / report.summary.totalSuites * 100).toFixed(1);
    console.log(`Test Suites: ${report.summary.totalSuites}`);
    console.log(`  ✅ Passed: ${report.summary.passed} (${passRate}%)`);
    console.log(`  ❌ Failed: ${report.summary.failed}`);
    console.log(`  ⚠️  Errors: ${report.summary.errors}`);
    
    console.log(`\nTotal Tests: ${report.summary.totalTests}`);
    console.log(`  ✅ Passed: ${report.summary.totalPassed}`);
    console.log(`  ❌ Failed: ${report.summary.totalFailed}`);
    console.log(`  ⏭️  Skipped: ${report.summary.totalSkipped}`);
    
    if (report.performance) {
      console.log('\n⚡ Performance:');
      console.log('──────────────');
      console.log(`  Avg Duration: ${report.performance.avgDuration.toFixed(2)}ms`);
      console.log(`  P50: ${report.performance.p50Duration}ms`);
      console.log(`  P95: ${report.performance.p95Duration}ms`);
      console.log(`  Min: ${report.performance.minDuration}ms`);
      console.log(`  Max: ${report.performance.maxDuration}ms`);
    }
    
    // Show suite details
    console.log('\n📋 Suite Details:');
    console.log('─────────────────');
    
    report.results.forEach(result => {
      const icon = result.status === 'PASSED' ? '✅' : 
                   result.status === 'FAILED' ? '❌' : '⚠️';
      const duration = result.duration ? `(${result.duration}ms)` : '';
      
      console.log(`${icon} ${result.suite} ${duration}`);
      
      if (result.stats) {
        const stats = result.stats;
        console.log(`   Tests: ${stats.passed}/${stats.total} passed`);
        
        if (stats.failed > 0 && result.failures) {
          console.log(`   Failures:`);
          result.failures.slice(0, 2).forEach(f => {
            console.log(`     • ${f.title || f.error}`);
          });
          if (result.failures.length > 2) {
            console.log(`     ... and ${result.failures.length - 2} more`);
          }
        }
      } else if (result.error) {
        console.log(`   Error: ${result.error}`);
      }
    });
    
    // Summary
    console.log('\n=====================================');
    if (report.summary.failed === 0 && report.summary.errors === 0) {
      console.log('✅ All tests PASSED! 🎉');
    } else {
      console.log('❌ Some tests FAILED');
      console.log(`   Failed suites: ${report.summary.failed}`);
      console.log(`   Error suites: ${report.summary.errors}`);
      console.log(`   Failed tests: ${report.summary.totalFailed}`);
    }
    console.log('=====================================\n');
    
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.error('❌ No test report found. Run tests first with: npm test');
    } else {
      console.error('❌ Error reading report:', error.message);
    }
    process.exit(1);
  }
}

// Run the summary
displayReportSummary();