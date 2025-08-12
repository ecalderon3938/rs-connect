import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { 
  Card, 
  Text, 
  Button, 
  Switch, 
  Chip,
  useTheme,
  Surface,
  IconButton,
  Divider,
  ProgressBar,
  SegmentedButtons,
} from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Rect, Path, G, Defs, Stop, Polygon, Line } from 'react-native-svg';
import { 
  ProfessionalFeatures,
  EnergyOptimizationSettings,
  HealthWellnessSettings,
  AnalyticsSettings 
} from '../../types/advanced-devices';

interface AnalyticsDashboardProps {
  onNavigateToDevice?: (deviceId: string) => void;
}

const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  onNavigateToDevice,
}) => {
  const theme = useTheme();
  const screenWidth = Dimensions.get('window').width;
  const [timeRange, setTimeRange] = useState('day');
  const [showEnergyDetails, setShowEnergyDetails] = useState(false);

  // Mock analytics data
  const analyticsData = {
    energy: {
      totalConsumption: 42.7, // kWh today
      costToday: 6.85,
      carbonFootprint: 18.2, // kg CO2
      efficiencyRating: 'A+',
      peakHours: ['18:00', '19:00', '20:00'],
      savings: {
        monthlyEstimate: 127.50,
        yearlyProjection: 1530.00,
        co2Reduction: 324.5,
      },
      deviceBreakdown: [
        { name: 'HVAC System', consumption: 18.3, percentage: 43 },
        { name: 'Lighting', consumption: 8.7, percentage: 20 },
        { name: 'Entertainment', consumption: 6.2, percentage: 15 },
        { name: 'Security', consumption: 4.8, percentage: 11 },
        { name: 'Other', consumption: 4.7, percentage: 11 },
      ],
    },
    performance: {
      responseTime: 95, // ms average
      reliability: 99.7, // percentage
      networkHealth: 87, // percentage
      deviceOptimization: 92, // percentage
    },
    usage: {
      activeDevices: 23,
      totalDevices: 28,
      automations: 15,
      scenes: 8,
      weeklyTrends: [85, 92, 78, 95, 87, 91, 89], // efficiency percentages
    },
    wellness: {
      airQualityScore: 78,
      circadianOptimization: 91,
      sleepQuality: 85,
      comfortIndex: 93,
    },
  };

  // Energy consumption chart
  const EnergyChart: React.FC<{ data: number[]; height?: number }> = ({ 
    data, 
    height = 120 
  }) => {
    const chartWidth = screenWidth - 80;
    const maxValue = Math.max(...data);
    const barWidth = chartWidth / data.length - 4;

    return (
      <View style={styles.chartContainer}>
        <Svg width={chartWidth} height={height}>
          <Defs>
            <linearGradient id="energyGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#4CAF50" stopOpacity="0.8" />
              <Stop offset="100%" stopColor="#4CAF50" stopOpacity="0.3" />
            </linearGradient>
          </Defs>
          
          {data.map((value, index) => {
            const barHeight = (value / maxValue) * (height - 20);
            const x = index * (barWidth + 4);
            const y = height - barHeight - 10;
            
            return (
              <Rect
                key={index}
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                fill="url(#energyGradient)"
                rx="2"
              />
            );
          })}
          
          {/* Time labels */}
          {data.map((_, index) => (
            <Text
              key={`label-${index}`}
              x={index * (barWidth + 4) + barWidth / 2}
              y={height - 2}
              textAnchor="middle"
              fontSize="10"
              fill={theme.colors.onSurface}
            >
              {index * 4}h
            </Text>
          ))}
        </Svg>
      </View>
    );
  };

  // Circular progress indicator
  const CircularProgress: React.FC<{
    progress: number;
    size?: number;
    strokeWidth?: number;
    color?: string;
    children?: React.ReactNode;
  }> = ({ 
    progress, 
    size = 80, 
    strokeWidth = 8, 
    color = '#4CAF50',
    children 
  }) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const strokeDasharray = `${circumference} ${circumference}`;
    const strokeDashoffset = circumference - (progress / 100) * circumference;

    return (
      <View style={[styles.circularProgress, { width: size, height: size }]}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#E0E0E0"
            strokeWidth={strokeWidth}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={styles.circularProgressContent}>
          {children}
        </View>
      </View>
    );
  };

  // Energy overview card
  const EnergyOverview: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Energy Overview</Text>
          <Chip icon="leaf" style={styles.efficiencyChip}>
            {analyticsData.energy.efficiencyRating}
          </Chip>
        </View>

        <View style={styles.energyMetrics}>
          <View style={styles.energyMetric}>
            <Text variant="bodySmall">Today's Usage</Text>
            <Text variant="headlineSmall">{analyticsData.energy.totalConsumption} kWh</Text>
            <Text variant="bodySmall" style={styles.costText}>
              ${analyticsData.energy.costToday.toFixed(2)}
            </Text>
          </View>
          
          <View style={styles.energyMetric}>
            <Text variant="bodySmall">Carbon Footprint</Text>
            <Text variant="headlineSmall">{analyticsData.energy.carbonFootprint} kg</Text>
            <Text variant="bodySmall">CO2 equivalent</Text>
          </View>
          
          <View style={styles.energyMetric}>
            <Text variant="bodySmall">Monthly Savings</Text>
            <Text variant="headlineSmall" style={styles.savingsText}>
              ${analyticsData.energy.savings.monthlyEstimate.toFixed(0)}
            </Text>
            <Text variant="bodySmall">vs. baseline</Text>
          </View>
        </View>

        {/* Time range selector */}
        <View style={styles.timeRangeSelector}>
          <SegmentedButtons
            value={timeRange}
            onValueChange={setTimeRange}
            buttons={[
              { value: 'day', label: 'Day' },
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' },
            ]}
            style={styles.segmentedButtons}
          />
        </View>

        {/* Energy consumption chart */}
        <View style={styles.chartSection}>
          <Text variant="titleSmall" style={styles.chartTitle}>
            Energy Consumption Pattern
          </Text>
          <EnergyChart data={[12, 8, 6, 4, 3, 5, 8, 15, 22, 28, 25, 20, 18, 24, 32, 35, 42, 38, 29, 22, 18, 15, 14, 13]} />
        </View>

        <Button
          mode="outlined"
          compact
          icon="chart-line"
          onPress={() => setShowEnergyDetails(true)}
          style={styles.detailsButton}
        >
          Detailed Analysis
        </Button>
      </Card.Content>
    </Card>
  );

  // Device breakdown card
  const DeviceBreakdown: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Device Energy Breakdown</Text>
          <Text variant="bodySmall">Last 24 hours</Text>
        </View>

        <View style={styles.deviceBreakdownList}>
          {analyticsData.energy.deviceBreakdown.map((device, index) => (
            <View key={index} style={styles.deviceBreakdownItem}>
              <View style={styles.deviceInfo}>
                <Text variant="bodyMedium">{device.name}</Text>
                <Text variant="bodySmall" style={styles.deviceConsumption}>
                  {device.consumption} kWh
                </Text>
              </View>
              <View style={styles.deviceProgress}>
                <ProgressBar
                  progress={device.percentage / 100}
                  color={getDeviceColor(index)}
                  style={styles.deviceProgressBar}
                />
                <Text variant="bodySmall" style={styles.devicePercentage}>
                  {device.percentage}%
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Peak hours */}
        <View style={styles.peakHours}>
          <Text variant="titleSmall">Peak Usage Hours</Text>
          <View style={styles.peakHourChips}>
            {analyticsData.energy.peakHours.map((hour, index) => (
              <Chip key={index} compact style={styles.peakHourChip}>
                {hour}
              </Chip>
            ))}
          </View>
        </View>
      </Card.Content>
    </Card>
  );

  // Performance metrics card
  const PerformanceMetrics: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">System Performance</Text>
          <Chip icon="speedometer" style={styles.performanceChip}>
            Optimal
          </Chip>
        </View>

        <View style={styles.performanceGrid}>
          <View style={styles.performanceMetric}>
            <CircularProgress 
              progress={analyticsData.performance.responseTime} 
              color="#4CAF50"
              size={60}
            >
              <Text variant="bodySmall">Response</Text>
            </CircularProgress>
            <Text variant="bodySmall">{analyticsData.performance.responseTime}ms avg</Text>
          </View>
          
          <View style={styles.performanceMetric}>
            <CircularProgress 
              progress={analyticsData.performance.reliability} 
              color="#2196F3"
              size={60}
            >
              <Text variant="bodySmall">Reliability</Text>
            </CircularProgress>
            <Text variant="bodySmall">{analyticsData.performance.reliability}% uptime</Text>
          </View>
          
          <View style={styles.performanceMetric}>
            <CircularProgress 
              progress={analyticsData.performance.networkHealth} 
              color="#FF9800"
              size={60}
            >
              <Text variant="bodySmall">Network</Text>
            </CircularProgress>
            <Text variant="bodySmall">{analyticsData.performance.networkHealth}% health</Text>
          </View>
          
          <View style={styles.performanceMetric}>
            <CircularProgress 
              progress={analyticsData.performance.deviceOptimization} 
              color="#9C27B0"
              size={60}
            >
              <Text variant="bodySmall">Optimization</Text>
            </CircularProgress>
            <Text variant="bodySmall">{analyticsData.performance.deviceOptimization}% optimized</Text>
          </View>
        </View>
      </Card.Content>
    </Card>
  );

  // Usage statistics card
  const UsageStatistics: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Usage Statistics</Text>
          <Text variant="bodySmall">This week</Text>
        </View>

        <View style={styles.usageStats}>
          <View style={styles.usageStat}>
            <Text variant="headlineSmall">{analyticsData.usage.activeDevices}</Text>
            <Text variant="bodySmall">Active Devices</Text>
            <Text variant="bodySmall">of {analyticsData.usage.totalDevices} total</Text>
          </View>
          
          <View style={styles.usageStat}>
            <Text variant="headlineSmall">{analyticsData.usage.automations}</Text>
            <Text variant="bodySmall">Automations</Text>
            <Text variant="bodySmall">running</Text>
          </View>
          
          <View style={styles.usageStat}>
            <Text variant="headlineSmall">{analyticsData.usage.scenes}</Text>
            <Text variant="bodySmall">Active Scenes</Text>
            <Text variant="bodySmall">configured</Text>
          </View>
        </View>

        {/* Weekly efficiency trend */}
        <View style={styles.weeklyTrend}>
          <Text variant="titleSmall">Weekly Efficiency Trend</Text>
          <View style={styles.trendChart}>
            {analyticsData.usage.weeklyTrends.map((efficiency, index) => (
              <View key={index} style={styles.trendDay}>
                <View 
                  style={[
                    styles.trendBar, 
                    { 
                      height: (efficiency / 100) * 40,
                      backgroundColor: efficiency > 90 ? '#4CAF50' : efficiency > 75 ? '#FF9800' : '#F44336'
                    }
                  ]} 
                />
                <Text variant="bodySmall" style={styles.trendLabel}>
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </Card.Content>
    </Card>
  );

  // Health & wellness metrics
  const HealthWellness: React.FC = () => (
    <Card style={styles.sectionCard}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium">Health & Wellness</Text>
          <Chip icon="heart-pulse" style={styles.wellnessChip}>
            Optimal
          </Chip>
        </View>

        <View style={styles.wellnessGrid}>
          <View style={styles.wellnessMetric}>
            <CircularProgress 
              progress={analyticsData.wellness.airQualityScore} 
              color="#4CAF50"
              size={70}
            >
              <Text variant="bodySmall">AQI</Text>
            </CircularProgress>
            <Text variant="bodySmall">Air Quality</Text>
            <Text variant="bodySmall">{analyticsData.wellness.airQualityScore}/100</Text>
          </View>
          
          <View style={styles.wellnessMetric}>
            <CircularProgress 
              progress={analyticsData.wellness.circadianOptimization} 
              color="#2196F3"
              size={70}
            >
              <Text variant="bodySmall">Circadian</Text>
            </CircularProgress>
            <Text variant="bodySmall">Rhythm</Text>
            <Text variant="bodySmall">{analyticsData.wellness.circadianOptimization}% optimized</Text>
          </View>
          
          <View style={styles.wellnessMetric}>
            <CircularProgress 
              progress={analyticsData.wellness.sleepQuality} 
              color="#9C27B0"
              size={70}
            >
              <Text variant="bodySmall">Sleep</Text>
            </CircularProgress>
            <Text variant="bodySmall">Quality</Text>
            <Text variant="bodySmall">{analyticsData.wellness.sleepQuality}% score</Text>
          </View>
          
          <View style={styles.wellnessMetric}>
            <CircularProgress 
              progress={analyticsData.wellness.comfortIndex} 
              color="#FF9800"
              size={70}
            >
              <Text variant="bodySmall">Comfort</Text>
            </CircularProgress>
            <Text variant="bodySmall">Index</Text>
            <Text variant="bodySmall">{analyticsData.wellness.comfortIndex}% optimal</Text>
          </View>
        </View>

        <View style={styles.wellnessRecommendations}>
          <Text variant="titleSmall">AI Recommendations</Text>
          <Surface style={styles.recommendationCard}>
            <Text variant="bodySmall">
              💡 Adjust bedroom lighting 30 minutes before sleep time to improve circadian rhythm
            </Text>
          </Surface>
          <Surface style={styles.recommendationCard}>
            <Text variant="bodySmall">
              🌿 Consider opening windows in the morning for better air quality
            </Text>
          </Surface>
        </View>
      </Card.Content>
    </Card>
  );

  // Helper function to get device colors
  const getDeviceColor = (index: number): string => {
    const colors = ['#4CAF50', '#2196F3', '#FF9800', '#9C27B0', '#F44336'];
    return colors[index % colors.length];
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Dashboard header */}
      <Card style={styles.headerCard}>
        <Card.Content>
          <Text variant="headlineSmall">Analytics Dashboard</Text>
          <Text variant="bodyMedium" style={styles.headerSubtitle}>
            Real-time insights and optimization recommendations
          </Text>
        </Card.Content>
      </Card>

      {/* Energy overview */}
      <EnergyOverview />

      {/* Device breakdown */}
      <DeviceBreakdown />

      {/* Performance metrics */}
      <PerformanceMetrics />

      {/* Usage statistics */}
      <UsageStatistics />

      {/* Health & wellness */}
      <HealthWellness />

      {/* ROI and savings projection */}
      <Card style={styles.sectionCard}>
        <Card.Content>
          <Text variant="titleMedium">Return on Investment</Text>
          
          <View style={styles.roiMetrics}>
            <View style={styles.roiMetric}>
              <Text variant="bodySmall">Yearly Savings</Text>
              <Text variant="headlineMedium" style={styles.savingsText}>
                ${analyticsData.energy.savings.yearlyProjection.toLocaleString()}
              </Text>
            </View>
            
            <View style={styles.roiMetric}>
              <Text variant="bodySmall">CO2 Reduction</Text>
              <Text variant="headlineMedium" style={styles.co2Text}>
                {analyticsData.energy.savings.co2Reduction} kg
              </Text>
            </View>
          </View>

          <View style={styles.roiProjection}>
            <Text variant="titleSmall">5-Year Projection</Text>
            <Text variant="bodySmall">
              Based on current optimization patterns, you're projected to save 
              ${(analyticsData.energy.savings.yearlyProjection * 5).toLocaleString()} 
              over the next 5 years.
            </Text>
          </View>
        </Card.Content>
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
    padding: 16,
  },
  headerCard: {
    marginBottom: 16,
  },
  headerSubtitle: {
    opacity: 0.7,
    marginTop: 4,
  },
  sectionCard: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  efficiencyChip: {
    backgroundColor: '#e8f5e8',
  },
  performanceChip: {
    backgroundColor: '#e3f2fd',
  },
  wellnessChip: {
    backgroundColor: '#fff3e0',
  },
  energyMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  energyMetric: {
    flex: 1,
    alignItems: 'center',
  },
  costText: {
    color: '#666',
    marginTop: 4,
  },
  savingsText: {
    color: '#4CAF50',
  },
  co2Text: {
    color: '#2196F3',
  },
  timeRangeSelector: {
    marginBottom: 20,
  },
  segmentedButtons: {
    height: 36,
  },
  chartSection: {
    marginBottom: 20,
  },
  chartTitle: {
    marginBottom: 12,
    textAlign: 'center',
  },
  chartContainer: {
    alignItems: 'center',
    marginVertical: 8,
  },
  detailsButton: {
    alignSelf: 'center',
  },
  deviceBreakdownList: {
    gap: 12,
    marginBottom: 20,
  },
  deviceBreakdownItem: {
    gap: 8,
  },
  deviceInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  deviceConsumption: {
    opacity: 0.7,
  },
  deviceProgress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  deviceProgressBar: {
    flex: 1,
    height: 6,
  },
  devicePercentage: {
    minWidth: 35,
    textAlign: 'right',
  },
  peakHours: {
    marginTop: 16,
  },
  peakHourChips: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  peakHourChip: {
    backgroundColor: '#fff3e0',
  },
  performanceGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 16,
  },
  performanceMetric: {
    alignItems: 'center',
    minWidth: '45%',
  },
  circularProgress: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  circularProgressContent: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  usageStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  usageStat: {
    flex: 1,
    alignItems: 'center',
  },
  weeklyTrend: {
    marginTop: 16,
  },
  trendChart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 60,
    marginTop: 12,
  },
  trendDay: {
    alignItems: 'center',
    flex: 1,
  },
  trendBar: {
    width: 20,
    borderRadius: 2,
    marginBottom: 4,
  },
  trendLabel: {
    fontSize: 10,
  },
  wellnessGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 20,
  },
  wellnessMetric: {
    alignItems: 'center',
    minWidth: '45%',
  },
  wellnessRecommendations: {
    marginTop: 16,
  },
  recommendationCard: {
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  roiMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 16,
  },
  roiMetric: {
    flex: 1,
    alignItems: 'center',
  },
  roiProjection: {
    marginTop: 16,
    padding: 16,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
});

export default AnalyticsDashboard;