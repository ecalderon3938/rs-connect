/**
 * Advanced Analytics Dashboard
 * Professional-grade monitoring, reporting, and optimization tools
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import {
  Card,
  Button,
  Chip,
  ProgressBar,
  IconButton,
  Menu,
  Divider,
  DataTable,
} from 'react-native-paper';
import { LineChart, BarChart, PieChart } from 'react-native-chart-kit';
import { analyticsService, SystemPerformanceMetrics, EnergyAnalytics, DeviceHealthReport, ROIMetrics } from '../../services/professional/analyticsService';

const screenWidth = Dimensions.get('window').width;

interface AnalyticsDashboardProps {
  propertyId?: string;
  onExport?: (data: any) => void;
}

const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  propertyId,
  onExport,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'performance' | 'energy' | 'devices' | 'roi'>('overview');
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | '90d'>('7d');
  const [loading, setLoading] = useState(true);
  const [menuVisible, setMenuVisible] = useState(false);

  // Data states
  const [performanceMetrics, setPerformanceMetrics] = useState<SystemPerformanceMetrics[]>([]);
  const [energyAnalytics, setEnergyAnalytics] = useState<EnergyAnalytics | null>(null);
  const [deviceHealth, setDeviceHealth] = useState<DeviceHealthReport[]>([]);
  const [roiMetrics, setROIMetrics] = useState<ROIMetrics | null>(null);

  useEffect(() => {
    loadAnalyticsData();
  }, [timeRange, propertyId]);

  const loadAnalyticsData = async () => {
    try {
      setLoading(true);
      const endDate = new Date();
      const startDate = new Date();
      
      switch (timeRange) {
        case '24h':
          startDate.setHours(startDate.getHours() - 24);
          break;
        case '7d':
          startDate.setDate(startDate.getDate() - 7);
          break;
        case '30d':
          startDate.setDate(startDate.getDate() - 30);
          break;
        case '90d':
          startDate.setDate(startDate.getDate() - 90);
          break;
      }

      const [performance, energy, devices, roi] = await Promise.all([
        analyticsService.getSystemPerformance({ start: startDate, end: endDate }),
        analyticsService.getEnergyAnalytics(propertyId, { start: startDate, end: endDate }),
        analyticsService.getDeviceHealthReports(propertyId),
        analyticsService.getROIMetrics(propertyId),
      ]);

      setPerformanceMetrics(performance);
      setEnergyAnalytics(energy);
      setDeviceHealth(devices);
      setROIMetrics(roi);
    } catch (error) {
      console.error('Failed to load analytics data:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportData = async (format: 'csv' | 'excel' | 'pdf') => {
    try {
      const result = await analyticsService.exportAnalytics({
        type: 'comprehensive',
        format,
        timeRange: getTimeRangeForAPI(),
        propertyId,
        includeCharts: true,
      });
      
      onExport?.(result);
    } catch (error) {
      console.error('Failed to export data:', error);
    }
  };

  const getTimeRangeForAPI = () => {
    const endDate = new Date();
    const startDate = new Date();
    
    switch (timeRange) {
      case '24h':
        startDate.setHours(startDate.getHours() - 24);
        break;
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(startDate.getDate() - 90);
        break;
    }
    
    return { start: startDate, end: endDate };
  };

  const renderOverviewTab = () => {
    const currentMetrics = performanceMetrics[performanceMetrics.length - 1];
    
    return (
      <ScrollView style={styles.tabContent}>
        {/* Key Performance Indicators */}
        <Card style={styles.card}>
          <Card.Title title="System Overview" />
          <Card.Content>
            <View style={styles.kpiGrid}>
              <View style={styles.kpiItem}>
                <Text style={styles.kpiValue}>{currentMetrics?.overall.health.toFixed(0) || '0'}%</Text>
                <Text style={styles.kpiLabel}>System Health</Text>
                <ProgressBar 
                  progress={(currentMetrics?.overall.health || 0) / 100} 
                  color="#4CAF50"
                  style={styles.kpiProgress}
                />
              </View>
              <View style={styles.kpiItem}>
                <Text style={styles.kpiValue}>{currentMetrics?.overall.uptime.toFixed(1) || '0.0'}%</Text>
                <Text style={styles.kpiLabel}>Uptime</Text>
                <ProgressBar 
                  progress={(currentMetrics?.overall.uptime || 0) / 100} 
                  color="#2196F3"
                  style={styles.kpiProgress}
                />
              </View>
              <View style={styles.kpiItem}>
                <Text style={styles.kpiValue}>{currentMetrics?.devices.online || 0}</Text>
                <Text style={styles.kpiLabel}>Online Devices</Text>
                <Text style={styles.kpiSubtext}>
                  of {(currentMetrics?.devices.total || 0)} total
                </Text>
              </View>
              <View style={styles.kpiItem}>
                <Text style={styles.kpiValue}>
                  {energyAnalytics?.cost.current.toFixed(2) || '0.00'}
                </Text>
                <Text style={styles.kpiLabel}>Energy Cost ($/h)</Text>
                <Text style={[
                  styles.kpiSubtext,
                  { color: (energyAnalytics?.cost.savings || 0) > 0 ? '#4CAF50' : '#666' }
                ]}>
                  ${energyAnalytics?.cost.savings.toFixed(2) || '0.00'} saved
                </Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Performance Trend Chart */}
        <Card style={styles.card}>
          <Card.Title title="Performance Trends" />
          <Card.Content>
            {performanceMetrics.length > 0 && (
              <LineChart
                data={{
                  labels: performanceMetrics.slice(-7).map((_, index) => `Day ${index + 1}`),
                  datasets: [
                    {
                      data: performanceMetrics.slice(-7).map(m => m.overall.health),
                      color: (opacity = 1) => `rgba(76, 175, 80, ${opacity})`,
                      strokeWidth: 2,
                    },
                  ],
                }}
                width={screenWidth - 64}
                height={220}
                chartConfig={{
                  backgroundColor: '#ffffff',
                  backgroundGradientFrom: '#ffffff',
                  backgroundGradientTo: '#ffffff',
                  decimalPlaces: 0,
                  color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                  style: { borderRadius: 16 },
                }}
                style={styles.chart}
              />
            )}
          </Card.Content>
        </Card>

        {/* Device Status Summary */}
        <Card style={styles.card}>
          <Card.Title title="Device Health Summary" />
          <Card.Content>
            <View style={styles.deviceSummary}>
              <View style={styles.deviceStatusItem}>
                <View style={[styles.statusIndicator, { backgroundColor: '#4CAF50' }]} />
                <Text style={styles.statusLabel}>Excellent</Text>
                <Text style={styles.statusCount}>
                  {deviceHealth.filter(d => d.status === 'excellent').length}
                </Text>
              </View>
              <View style={styles.deviceStatusItem}>
                <View style={[styles.statusIndicator, { backgroundColor: '#8BC34A' }]} />
                <Text style={styles.statusLabel}>Good</Text>
                <Text style={styles.statusCount}>
                  {deviceHealth.filter(d => d.status === 'good').length}
                </Text>
              </View>
              <View style={styles.deviceStatusItem}>
                <View style={[styles.statusIndicator, { backgroundColor: '#FF9800' }]} />
                <Text style={styles.statusLabel}>Fair</Text>
                <Text style={styles.statusCount}>
                  {deviceHealth.filter(d => d.status === 'fair').length}
                </Text>
              </View>
              <View style={styles.deviceStatusItem}>
                <View style={[styles.statusIndicator, { backgroundColor: '#F44336' }]} />
                <Text style={styles.statusLabel}>Poor</Text>
                <Text style={styles.statusCount}>
                  {deviceHealth.filter(d => d.status === 'poor').length}
                </Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Energy Breakdown */}
        {energyAnalytics && (
          <Card style={styles.card}>
            <Card.Title title="Energy Usage Breakdown" />
            <Card.Content>
              <PieChart
                data={energyAnalytics.breakdown.slice(0, 5).map((item, index) => ({
                  name: item.category,
                  population: item.percentage,
                  color: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF'][index],
                  legendFontColor: '#7F7F7F',
                  legendFontSize: 12,
                }))}
                width={screenWidth - 64}
                height={220}
                chartConfig={{
                  color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                }}
                accessor="population"
                backgroundColor="transparent"
                paddingLeft="15"
                style={styles.chart}
              />
            </Card.Content>
          </Card>
        )}
      </ScrollView>
    );
  };

  const renderEnergyTab = () => (
    <ScrollView style={styles.tabContent}>
      {energyAnalytics && (
        <>
          {/* Energy Summary */}
          <Card style={styles.card}>
            <Card.Title title="Energy Analytics" />
            <Card.Content>
              <View style={styles.energyGrid}>
                <View style={styles.energyItem}>
                  <Text style={styles.energyValue}>
                    {energyAnalytics.totalUsage.daily.toFixed(1)} kWh
                  </Text>
                  <Text style={styles.energyLabel}>Daily Usage</Text>
                </View>
                <View style={styles.energyItem}>
                  <Text style={styles.energyValue}>
                    ${energyAnalytics.cost.current.toFixed(2)}
                  </Text>
                  <Text style={styles.energyLabel}>Current Cost</Text>
                </View>
                <View style={styles.energyItem}>
                  <Text style={[styles.energyValue, { color: '#4CAF50' }]}>
                    ${energyAnalytics.cost.savings.toFixed(2)}
                  </Text>
                  <Text style={styles.energyLabel}>Savings</Text>
                </View>
                <View style={styles.energyItem}>
                  <Text style={styles.energyValue}>
                    {energyAnalytics.optimization.potentialSavings.toFixed(1)} kWh
                  </Text>
                  <Text style={styles.energyLabel}>Potential Savings</Text>
                </View>
              </View>
            </Card.Content>
          </Card>

          {/* Usage Trends */}
          <Card style={styles.card}>
            <Card.Title title="Usage Trends" />
            <Card.Content>
              <LineChart
                data={{
                  labels: energyAnalytics.trends.slice(-7).map((_, index) => `Day ${index + 1}`),
                  datasets: [
                    {
                      data: energyAnalytics.trends.slice(-7).map(t => t.usage),
                      color: (opacity = 1) => `rgba(255, 99, 132, ${opacity})`,
                      strokeWidth: 2,
                    },
                  ],
                }}
                width={screenWidth - 64}
                height={220}
                chartConfig={{
                  backgroundColor: '#ffffff',
                  backgroundGradientFrom: '#ffffff',
                  backgroundGradientTo: '#ffffff',
                  decimalPlaces: 1,
                  color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                  suffix: ' kWh',
                }}
                style={styles.chart}
              />
            </Card.Content>
          </Card>

          {/* Optimization Recommendations */}
          <Card style={styles.card}>
            <Card.Title title="Optimization Recommendations" />
            <Card.Content>
              {energyAnalytics.optimization.recommendations.map((rec, index) => (
                <View key={index} style={styles.recommendationItem}>
                  <Text style={styles.recommendationTitle}>{rec.title}</Text>
                  <Text style={styles.recommendationDescription}>{rec.description}</Text>
                  <View style={styles.recommendationMetrics}>
                    <Chip mode="outlined" style={styles.metricChip}>
                      {rec.impact.toFixed(1)} kWh saved
                    </Chip>
                    <Chip mode="outlined" style={styles.metricChip}>
                      ${rec.cost} cost
                    </Chip>
                    <Chip mode="outlined" style={styles.metricChip}>
                      {rec.payback} month ROI
                    </Chip>
                  </View>
                </View>
              ))}
            </Card.Content>
          </Card>

          {/* Carbon Footprint */}
          <Card style={styles.card}>
            <Card.Title title="Environmental Impact" />
            <Card.Content>
              <View style={styles.carbonGrid}>
                <View style={styles.carbonItem}>
                  <Text style={styles.carbonValue}>
                    {energyAnalytics.carbonFootprint.current.toFixed(1)} kg
                  </Text>
                  <Text style={styles.carbonLabel}>CO₂ This Month</Text>
                </View>
                <View style={styles.carbonItem}>
                  <Text style={[styles.carbonValue, { color: '#4CAF50' }]}>
                    {energyAnalytics.carbonFootprint.reduction.toFixed(1)}%
                  </Text>
                  <Text style={styles.carbonLabel}>Reduction</Text>
                </View>
                <View style={styles.carbonItem}>
                  <Text style={styles.carbonValue}>
                    {energyAnalytics.carbonFootprint.equivalent}
                  </Text>
                  <Text style={styles.carbonLabel}>Equivalent</Text>
                </View>
              </View>
            </Card.Content>
          </Card>
        </>
      )}
    </ScrollView>
  );

  const renderDevicesTab = () => (
    <ScrollView style={styles.tabContent}>
      <Card style={styles.card}>
        <Card.Title title="Device Health Reports" />
        <Card.Content>
          <DataTable>
            <DataTable.Header>
              <DataTable.Title>Device</DataTable.Title>
              <DataTable.Title>Room</DataTable.Title>
              <DataTable.Title>Health</DataTable.Title>
              <DataTable.Title>Status</DataTable.Title>
            </DataTable.Header>

            {deviceHealth.map((device) => (
              <DataTable.Row key={device.deviceId}>
                <DataTable.Cell>{device.name}</DataTable.Cell>
                <DataTable.Cell>{device.room}</DataTable.Cell>
                <DataTable.Cell>
                  <View style={styles.healthCell}>
                    <ProgressBar
                      progress={device.healthScore / 100}
                      color={getHealthColor(device.healthScore)}
                      style={styles.healthBar}
                    />
                    <Text style={styles.healthText}>{device.healthScore}%</Text>
                  </View>
                </DataTable.Cell>
                <DataTable.Cell>
                  <Chip
                    mode="outlined"
                    textStyle={{
                      color: getStatusColor(device.status),
                      fontSize: 10,
                    }}
                  >
                    {device.status}
                  </Chip>
                </DataTable.Cell>
              </DataTable.Row>
            ))}
          </DataTable>
        </Card.Content>
      </Card>

      {/* Device Issues */}
      <Card style={styles.card}>
        <Card.Title title="Device Issues" />
        <Card.Content>
          {deviceHealth
            .filter(device => device.issues.length > 0)
            .map((device) => (
              <View key={device.deviceId} style={styles.issueItem}>
                <Text style={styles.issueDevice}>{device.name}</Text>
                {device.issues.map((issue, index) => (
                  <View key={index} style={styles.issue}>
                    <View style={[
                      styles.severityIndicator,
                      { backgroundColor: getSeverityColor(issue.severity) }
                    ]} />
                    <View style={styles.issueContent}>
                      <Text style={styles.issueDescription}>{issue.description}</Text>
                      <Text style={styles.issueRecommendation}>{issue.recommendation}</Text>
                      <Text style={styles.issueUrgency}>
                        Urgency: {issue.urgency} days
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ))}
        </Card.Content>
      </Card>
    </ScrollView>
  );

  const renderROITab = () => (
    <ScrollView style={styles.tabContent}>
      {roiMetrics && (
        <>
          {/* ROI Summary */}
          <Card style={styles.card}>
            <Card.Title title="Return on Investment" />
            <Card.Content>
              <View style={styles.roiGrid}>
                <View style={styles.roiItem}>
                  <Text style={styles.roiValue}>{roiMetrics.roi.toFixed(1)}%</Text>
                  <Text style={styles.roiLabel}>Current ROI</Text>
                </View>
                <View style={styles.roiItem}>
                  <Text style={styles.roiValue}>{roiMetrics.paybackPeriod.toFixed(0)}</Text>
                  <Text style={styles.roiLabel}>Payback (months)</Text>
                </View>
                <View style={styles.roiItem}>
                  <Text style={styles.roiValue}>
                    ${roiMetrics.totalSavings.toLocaleString()}
                  </Text>
                  <Text style={styles.roiLabel}>Total Savings</Text>
                </View>
                <View style={styles.roiItem}>
                  <Text style={styles.roiValue}>
                    ${roiMetrics.netPresentValue.toLocaleString()}
                  </Text>
                  <Text style={styles.roiLabel}>Net Present Value</Text>
                </View>
              </View>
            </Card.Content>
          </Card>

          {/* ROI Projections */}
          <Card style={styles.card}>
            <Card.Title title="10-Year Projections" />
            <Card.Content>
              <BarChart
                data={{
                  labels: roiMetrics.projections.slice(0, 5).map(p => `Year ${p.year}`),
                  datasets: [
                    {
                      data: roiMetrics.projections.slice(0, 5).map(p => p.savings),
                    },
                  ],
                }}
                width={screenWidth - 64}
                height={220}
                chartConfig={{
                  backgroundColor: '#ffffff',
                  backgroundGradientFrom: '#ffffff',
                  backgroundGradientTo: '#ffffff',
                  decimalPlaces: 0,
                  color: (opacity = 1) => `rgba(54, 162, 235, ${opacity})`,
                  prefix: '$',
                }}
                style={styles.chart}
              />
            </Card.Content>
          </Card>

          {/* Savings Breakdown */}
          <Card style={styles.card}>
            <Card.Title title="Savings Breakdown" />
            <Card.Content>
              <View style={styles.savingsGrid}>
                <View style={styles.savingsItem}>
                  <Text style={styles.savingsValue}>
                    ${roiMetrics.energySavings.yearly.toLocaleString()}
                  </Text>
                  <Text style={styles.savingsLabel}>Annual Energy Savings</Text>
                </View>
                <View style={styles.savingsItem}>
                  <Text style={styles.savingsValue}>
                    ${roiMetrics.maintenanceSavings.preventive.toLocaleString()}
                  </Text>
                  <Text style={styles.savingsLabel}>Maintenance Savings</Text>
                </View>
                <View style={styles.savingsItem}>
                  <Text style={styles.savingsValue}>
                    ${roiMetrics.maintenanceSavings.avoided_failures.toLocaleString()}
                  </Text>
                  <Text style={styles.savingsLabel}>Avoided Failures</Text>
                </View>
                <View style={styles.savingsItem}>
                  <Text style={styles.savingsValue}>
                    ${roiMetrics.maintenanceSavings.efficiency_gains.toLocaleString()}
                  </Text>
                  <Text style={styles.savingsLabel}>Efficiency Gains</Text>
                </View>
              </View>
            </Card.Content>
          </Card>
        </>
      )}
    </ScrollView>
  );

  const getHealthColor = (score: number) => {
    if (score >= 90) return '#4CAF50';
    if (score >= 70) return '#8BC34A';
    if (score >= 50) return '#FF9800';
    return '#F44336';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'excellent': return '#4CAF50';
      case 'good': return '#8BC34A';
      case 'fair': return '#FF9800';
      case 'poor': return '#F44336';
      case 'critical': return '#D32F2F';
      default: return '#666';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'low': return '#4CAF50';
      case 'medium': return '#FF9800';
      case 'high': return '#F44336';
      case 'critical': return '#D32F2F';
      default: return '#666';
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Analytics Dashboard</Text>
        <View style={styles.headerActions}>
          <Menu
            visible={menuVisible}
            onDismiss={() => setMenuVisible(false)}
            anchor={
              <IconButton
                icon="download"
                onPress={() => setMenuVisible(true)}
              />
            }
          >
            <Menu.Item onPress={() => exportData('csv')} title="Export CSV" />
            <Menu.Item onPress={() => exportData('excel')} title="Export Excel" />
            <Menu.Item onPress={() => exportData('pdf')} title="Export PDF" />
          </Menu>
          <IconButton icon="refresh" onPress={loadAnalyticsData} />
        </View>
      </View>

      {/* Time Range Selector */}
      <View style={styles.timeRangeContainer}>
        {(['24h', '7d', '30d', '90d'] as const).map((range) => (
          <Chip
            key={range}
            selected={timeRange === range}
            onPress={() => setTimeRange(range)}
            style={styles.timeRangeChip}
          >
            {range}
          </Chip>
        ))}
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabNavigation}>
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'performance', label: 'Performance' },
          { key: 'energy', label: 'Energy' },
          { key: 'devices', label: 'Devices' },
          { key: 'roi', label: 'ROI' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.activeTab]}
            onPress={() => setActiveTab(tab.key as any)}
          >
            <Text style={[styles.tabText, activeTab === tab.key && styles.activeTabText]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Tab Content */}
      {activeTab === 'overview' && renderOverviewTab()}
      {activeTab === 'performance' && renderOverviewTab()} {/* Reuse overview for now */}
      {activeTab === 'energy' && renderEnergyTab()}
      {activeTab === 'devices' && renderDevicesTab()}
      {activeTab === 'roi' && renderROITab()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    elevation: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  headerActions: {
    flexDirection: 'row',
  },
  timeRangeContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#fff',
  },
  timeRangeChip: {
    marginRight: 8,
  },
  tabNavigation: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    elevation: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#2196F3',
  },
  tabText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#2196F3',
    fontWeight: '600',
  },
  tabContent: {
    flex: 1,
    padding: 16,
  },
  card: {
    marginBottom: 16,
    elevation: 2,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  kpiItem: {
    width: '48%',
    marginBottom: 16,
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  kpiLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  kpiSubtext: {
    fontSize: 10,
    color: '#666',
    marginTop: 2,
  },
  kpiProgress: {
    marginTop: 8,
    height: 4,
  },
  chart: {
    borderRadius: 8,
  },
  deviceSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  deviceStatusItem: {
    alignItems: 'center',
    width: '23%',
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginBottom: 4,
  },
  statusLabel: {
    fontSize: 10,
    color: '#666',
    textAlign: 'center',
  },
  statusCount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  energyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  energyItem: {
    width: '48%',
    marginBottom: 16,
  },
  energyValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  energyLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  recommendationItem: {
    marginBottom: 16,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  recommendationTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  recommendationDescription: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  recommendationMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  metricChip: {
    marginRight: 8,
    marginBottom: 4,
    height: 28,
  },
  carbonGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  carbonItem: {
    alignItems: 'center',
    flex: 1,
  },
  carbonValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  carbonLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 4,
  },
  healthCell: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  healthBar: {
    flex: 1,
    height: 4,
    marginRight: 8,
  },
  healthText: {
    fontSize: 10,
    color: '#666',
  },
  issueItem: {
    marginBottom: 16,
    padding: 12,
    backgroundColor: '#fff3e0',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#ff9800',
  },
  issueDevice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  issue: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  severityIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 2,
    marginRight: 8,
  },
  issueContent: {
    flex: 1,
  },
  issueDescription: {
    fontSize: 12,
    color: '#333',
    marginBottom: 2,
  },
  issueRecommendation: {
    fontSize: 11,
    color: '#666',
    marginBottom: 2,
  },
  issueUrgency: {
    fontSize: 10,
    color: '#f44336',
    fontWeight: '500',
  },
  roiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  roiItem: {
    width: '48%',
    marginBottom: 16,
    alignItems: 'center',
  },
  roiValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  roiLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 4,
  },
  savingsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  savingsItem: {
    width: '48%',
    marginBottom: 16,
  },
  savingsValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  savingsLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
});

export default AnalyticsDashboard;