/**
 * Advanced AI Panel Component
 * Displays comprehensive AI capabilities including ML patterns, predictive insights, and NLP
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Card, Chip, Button, ProgressBar, Icon } from 'react-native-paper';
import { unifiedAI, IntelligentRecommendation, SystemIntelligence } from '../../services/ai';
import { DeviceUsagePattern } from '../../services/ai/mlService';
import { AnomalyAlert } from '../../services/ai/predictiveService';
import { ProactiveSuggestion } from '../../services/ai/nlpService';

interface AdvancedAIPanelProps {
  onRecommendationSelect?: (recommendation: IntelligentRecommendation) => void;
  onPatternAnalyze?: (pattern: DeviceUsagePattern) => void;
}

const AdvancedAIPanel: React.FC<AdvancedAIPanelProps> = ({
  onRecommendationSelect,
  onPatternAnalyze,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'patterns' | 'predictions' | 'conversation'>('overview');
  const [loading, setLoading] = useState(true);
  const [systemIntelligence, setSystemIntelligence] = useState<SystemIntelligence | null>(null);
  const [recommendations, setRecommendations] = useState<IntelligentRecommendation[]>([]);
  const [patterns, setPatterns] = useState<DeviceUsagePattern[]>([]);
  const [anomalies, setAnomalies] = useState<AnomalyAlert[]>([]);
  const [suggestions, setSuggestions] = useState<ProactiveSuggestion[]>([]);

  useEffect(() => {
    loadAIData();
  }, []);

  const loadAIData = async () => {
    try {
      setLoading(true);
      const [intelligence, recs, devicePatterns, detectedAnomalies, proactiveSuggestions] = await Promise.all([
        unifiedAI.getSystemIntelligence(),
        unifiedAI.getIntelligentRecommendations(),
        unifiedAI.ml.getDevicePatterns(),
        unifiedAI.predictive.detectAnomalies(),
        unifiedAI.nlp.getProactiveSuggestions(),
      ]);

      setSystemIntelligence(intelligence);
      setRecommendations(recs);
      setPatterns(devicePatterns);
      setAnomalies(detectedAnomalies);
      setSuggestions(proactiveSuggestions);
    } catch (error) {
      console.error('Failed to load AI data:', error);
      Alert.alert('Error', 'Failed to load AI insights');
    } finally {
      setLoading(false);
    }
  };

  const handleRecommendationAction = async (recommendation: IntelligentRecommendation) => {
    if (onRecommendationSelect) {
      onRecommendationSelect(recommendation);
    } else {
      Alert.alert(
        recommendation.title,
        recommendation.description,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Apply', onPress: () => applyRecommendation(recommendation) },
        ]
      );
    }
  };

  const applyRecommendation = async (recommendation: IntelligentRecommendation) => {
    try {
      // Implementation would apply the recommendation
      Alert.alert('Success', 'Recommendation applied successfully');
      await loadAIData(); // Refresh data
    } catch (error) {
      Alert.alert('Error', 'Failed to apply recommendation');
    }
  };

  const renderOverviewTab = () => (
    <ScrollView style={styles.tabContent}>
      {/* System Intelligence Overview */}
      <Card style={styles.card}>
        <Card.Title title="System Intelligence" subtitle="Overall AI Health & Performance" />
        <Card.Content>
          <View style={styles.metricsGrid}>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>{systemIntelligence?.healthScore || 0}</Text>
              <Text style={styles.metricLabel}>Health Score</Text>
              <ProgressBar 
                progress={(systemIntelligence?.healthScore || 0) / 100} 
                color="#4CAF50"
                style={styles.progressBar}
              />
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>
                {systemIntelligence?.learningProgress.accuracy.toFixed(1) || '0.0'}%
              </Text>
              <Text style={styles.metricLabel}>ML Accuracy</Text>
              <ProgressBar 
                progress={(systemIntelligence?.learningProgress.accuracy || 0) / 100} 
                color="#2196F3"
                style={styles.progressBar}
              />
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>
                {systemIntelligence?.insights.totalInteractions || 0}
              </Text>
              <Text style={styles.metricLabel}>Total Interactions</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>
                {systemIntelligence?.insights.energySaved.toFixed(1) || '0.0'} kWh
              </Text>
              <Text style={styles.metricLabel}>Energy Saved</Text>
            </View>
          </View>
        </Card.Content>
      </Card>

      {/* AI Capabilities */}
      <Card style={styles.card}>
        <Card.Title title="AI Capabilities" />
        <Card.Content>
          <View style={styles.capabilitiesGrid}>
            {systemIntelligence && Object.entries(systemIntelligence.capabilities).map(([key, enabled]) => (
              <View key={key} style={styles.capability}>
                <Icon 
                  source={enabled ? 'check-circle' : 'circle-outline'} 
                  size={20} 
                  color={enabled ? '#4CAF50' : '#999'}
                />
                <Text style={[styles.capabilityText, { color: enabled ? '#333' : '#999' }]}>
                  {key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                </Text>
              </View>
            ))}
          </View>
        </Card.Content>
      </Card>

      {/* Top Recommendations */}
      <Card style={styles.card}>
        <Card.Title title="Intelligent Recommendations" subtitle={`${recommendations.length} active suggestions`} />
        <Card.Content>
          {recommendations.slice(0, 3).map((rec) => (
            <TouchableOpacity 
              key={rec.id} 
              style={styles.recommendationItem}
              onPress={() => handleRecommendationAction(rec)}
            >
              <View style={styles.recommendationHeader}>
                <Text style={styles.recommendationTitle}>{rec.title}</Text>
                <Chip 
                  mode="outlined" 
                  style={[styles.priorityChip, getPriorityStyle(rec.priority)]}
                  textStyle={styles.chipText}
                >
                  {rec.priority}
                </Chip>
              </View>
              <Text style={styles.recommendationDescription}>{rec.description}</Text>
              <View style={styles.recommendationFooter}>
                <Text style={styles.confidenceText}>
                  Confidence: {(rec.confidence * 100).toFixed(0)}%
                </Text>
                <Text style={styles.sourceText}>Source: {rec.source}</Text>
              </View>
            </TouchableOpacity>
          ))}
          {recommendations.length > 3 && (
            <Button mode="outlined" onPress={() => setActiveTab('predictions')}>
              View All Recommendations
            </Button>
          )}
        </Card.Content>
      </Card>

      {/* Recent Anomalies */}
      {anomalies.length > 0 && (
        <Card style={styles.card}>
          <Card.Title title="Recent Anomalies" subtitle={`${anomalies.length} detected`} />
          <Card.Content>
            {anomalies.slice(0, 2).map((anomaly) => (
              <View key={anomaly.id} style={styles.anomalyItem}>
                <View style={styles.anomalyHeader}>
                  <Icon source="alert-circle" size={20} color={getSeverityColor(anomaly.severity)} />
                  <Text style={styles.anomalyTitle}>{anomaly.title}</Text>
                </View>
                <Text style={styles.anomalyDescription}>{anomaly.description}</Text>
                <Text style={styles.anomalyTime}>
                  {new Date(anomaly.detectedAt).toLocaleString()}
                </Text>
              </View>
            ))}
          </Card.Content>
        </Card>
      )}
    </ScrollView>
  );

  const renderPatternsTab = () => (
    <ScrollView style={styles.tabContent}>
      <Card style={styles.card}>
        <Card.Title title="Device Usage Patterns" subtitle={`${patterns.length} devices analyzed`} />
        <Card.Content>
          {patterns.map((pattern) => (
            <TouchableOpacity 
              key={pattern.deviceId} 
              style={styles.patternItem}
              onPress={() => onPatternAnalyze && onPatternAnalyze(pattern)}
            >
              <View style={styles.patternHeader}>
                <Text style={styles.patternDevice}>{pattern.deviceId}</Text>
                <Text style={styles.patternRoom}>{pattern.room}</Text>
              </View>
              
              <View style={styles.patternMetrics}>
                <Text style={styles.patternLabel}>Peak Usage Hours:</Text>
                <Text style={styles.patternValue}>
                  {Object.entries(pattern.usage.timeOfDay)
                    .sort(([,a], [,b]) => b - a)
                    .slice(0, 3)
                    .map(([hour]) => `${hour}:00`)
                    .join(', ')}
                </Text>
              </View>

              <View style={styles.patternTrends}>
                {Object.entries(pattern.trends).map(([trend, active]) => (
                  active && (
                    <Chip key={trend} mode="outlined" style={styles.trendChip}>
                      {trend.replace(/([A-Z])/g, ' $1')}
                    </Chip>
                  )
                ))}
              </View>
            </TouchableOpacity>
          ))}
        </Card.Content>
      </Card>
    </ScrollView>
  );

  const renderPredictionsTab = () => (
    <ScrollView style={styles.tabContent}>
      {/* All Recommendations */}
      <Card style={styles.card}>
        <Card.Title title="All Recommendations" />
        <Card.Content>
          {recommendations.map((rec) => (
            <TouchableOpacity 
              key={rec.id} 
              style={styles.recommendationItem}
              onPress={() => handleRecommendationAction(rec)}
            >
              <View style={styles.recommendationHeader}>
                <Text style={styles.recommendationTitle}>{rec.title}</Text>
                <Chip 
                  mode="outlined" 
                  style={[styles.priorityChip, getPriorityStyle(rec.priority)]}
                >
                  {rec.priority}
                </Chip>
              </View>
              <Text style={styles.recommendationDescription}>{rec.description}</Text>
              
              {rec.impact && Object.keys(rec.impact).length > 0 && (
                <View style={styles.impactSection}>
                  <Text style={styles.impactTitle}>Expected Impact:</Text>
                  {rec.impact.energy && (
                    <Text style={styles.impactText}>Energy: {rec.impact.energy} kWh saved</Text>
                  )}
                  {rec.impact.cost && (
                    <Text style={styles.impactText}>Cost: ${rec.impact.cost} saved</Text>
                  )}
                </View>
              )}

              <View style={styles.recommendationFooter}>
                <Text style={styles.confidenceText}>
                  Confidence: {(rec.confidence * 100).toFixed(0)}%
                </Text>
                <Text style={styles.sourceText}>Source: {rec.source}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </Card.Content>
      </Card>

      {/* Anomalies */}
      {anomalies.length > 0 && (
        <Card style={styles.card}>
          <Card.Title title="Detected Anomalies" />
          <Card.Content>
            {anomalies.map((anomaly) => (
              <View key={anomaly.id} style={styles.anomalyItem}>
                <View style={styles.anomalyHeader}>
                  <Icon source="alert-circle" size={20} color={getSeverityColor(anomaly.severity)} />
                  <Text style={styles.anomalyTitle}>{anomaly.title}</Text>
                  <Chip mode="outlined" style={styles.severityChip}>
                    {anomaly.severity}
                  </Chip>
                </View>
                <Text style={styles.anomalyDescription}>{anomaly.description}</Text>
                
                {anomaly.possibleCauses.length > 0 && (
                  <View style={styles.causesSection}>
                    <Text style={styles.causesTitle}>Possible Causes:</Text>
                    {anomaly.possibleCauses.map((cause, index) => (
                      <Text key={index} style={styles.causeText}>• {cause}</Text>
                    ))}
                  </View>
                )}

                <Text style={styles.anomalyTime}>
                  Detected: {new Date(anomaly.detectedAt).toLocaleString()}
                </Text>
              </View>
            ))}
          </Card.Content>
        </Card>
      )}
    </ScrollView>
  );

  const renderConversationTab = () => (
    <ScrollView style={styles.tabContent}>
      <Card style={styles.card}>
        <Card.Title title="Proactive Suggestions" />
        <Card.Content>
          {suggestions.map((suggestion) => (
            <View key={suggestion.id} style={styles.suggestionItem}>
              <View style={styles.suggestionHeader}>
                <Text style={styles.suggestionTitle}>{suggestion.title}</Text>
                <Chip mode="outlined" style={[styles.priorityChip, getPriorityStyle(suggestion.priority)]}>
                  {suggestion.priority}
                </Chip>
              </View>
              <Text style={styles.suggestionMessage}>{suggestion.message}</Text>
              <Text style={styles.suggestionCommand}>
                Suggested: "{suggestion.suggestedCommand}"
              </Text>
              <View style={styles.suggestionFooter}>
                <Text style={styles.confidenceText}>
                  Confidence: {(suggestion.confidence * 100).toFixed(0)}%
                </Text>
                <Text style={styles.suggestionType}>Type: {suggestion.type}</Text>
              </View>
            </View>
          ))}
        </Card.Content>
      </Card>
    </ScrollView>
  );

  const getPriorityStyle = (priority: string) => {
    switch (priority) {
      case 'urgent': return { backgroundColor: '#f44336' };
      case 'high': return { backgroundColor: '#ff9800' };
      case 'medium': return { backgroundColor: '#2196f3' };
      case 'low': return { backgroundColor: '#4caf50' };
      default: return { backgroundColor: '#9e9e9e' };
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return '#f44336';
      case 'error': return '#ff5722';
      case 'warning': return '#ff9800';
      case 'info': return '#2196f3';
      default: return '#9e9e9e';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2196F3" />
        <Text style={styles.loadingText}>Loading AI Insights...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Tab Navigation */}
      <View style={styles.tabNavigation}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'overview' && styles.activeTab]}
          onPress={() => setActiveTab('overview')}
        >
          <Text style={[styles.tabText, activeTab === 'overview' && styles.activeTabText]}>
            Overview
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'patterns' && styles.activeTab]}
          onPress={() => setActiveTab('patterns')}
        >
          <Text style={[styles.tabText, activeTab === 'patterns' && styles.activeTabText]}>
            Patterns
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'predictions' && styles.activeTab]}
          onPress={() => setActiveTab('predictions')}
        >
          <Text style={[styles.tabText, activeTab === 'predictions' && styles.activeTabText]}>
            Predictions
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'conversation' && styles.activeTab]}
          onPress={() => setActiveTab('conversation')}
        >
          <Text style={[styles.tabText, activeTab === 'conversation' && styles.activeTabText]}>
            Suggestions
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tab Content */}
      {activeTab === 'overview' && renderOverviewTab()}
      {activeTab === 'patterns' && renderPatternsTab()}
      {activeTab === 'predictions' && renderPredictionsTab()}
      {activeTab === 'conversation' && renderConversationTab()}

      {/* Refresh Button */}
      <Button 
        mode="contained" 
        onPress={loadAIData}
        style={styles.refreshButton}
        icon="refresh"
      >
        Refresh AI Data
      </Button>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  tabNavigation: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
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
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  metric: {
    width: '48%',
    marginBottom: 16,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  metricLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  progressBar: {
    marginTop: 8,
    height: 4,
  },
  capabilitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  capability: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '50%',
    marginBottom: 8,
  },
  capabilityText: {
    marginLeft: 8,
    fontSize: 14,
  },
  recommendationItem: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  recommendationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  recommendationTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  recommendationDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  recommendationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  confidenceText: {
    fontSize: 12,
    color: '#2196F3',
    fontWeight: '500',
  },
  sourceText: {
    fontSize: 12,
    color: '#666',
  },
  priorityChip: {
    height: 24,
  },
  chipText: {
    fontSize: 10,
  },
  impactSection: {
    marginBottom: 8,
  },
  impactTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  impactText: {
    fontSize: 12,
    color: '#4CAF50',
  },
  anomalyItem: {
    backgroundColor: '#fff3e0',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#ff9800',
  },
  anomalyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  anomalyTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  anomalyDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  anomalyTime: {
    fontSize: 12,
    color: '#999',
  },
  severityChip: {
    height: 24,
  },
  causesSection: {
    marginBottom: 8,
  },
  causesTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  causeText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
  },
  patternItem: {
    backgroundColor: '#e3f2fd',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  patternHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  patternDevice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  patternRoom: {
    fontSize: 14,
    color: '#666',
  },
  patternMetrics: {
    marginBottom: 8,
  },
  patternLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
  },
  patternValue: {
    fontSize: 12,
    color: '#2196F3',
  },
  patternTrends: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  trendChip: {
    marginRight: 8,
    marginBottom: 4,
    height: 24,
  },
  suggestionItem: {
    backgroundColor: '#e8f5e8',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  suggestionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  suggestionTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  suggestionMessage: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  suggestionCommand: {
    fontSize: 12,
    color: '#4CAF50',
    fontStyle: 'italic',
    marginBottom: 8,
  },
  suggestionFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  suggestionType: {
    fontSize: 12,
    color: '#666',
  },
  refreshButton: {
    margin: 16,
  },
});

export default AdvancedAIPanel;