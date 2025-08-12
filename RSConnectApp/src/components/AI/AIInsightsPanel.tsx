import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import {
  Card,
  Text,
  useTheme,
  Surface,
  IconButton,
  Button,
  Chip,
  ProgressBar,
  Divider,
} from 'react-native-paper';
import { aiService, AIInsight } from '../../services/aiService';
import { unifiedAI, SystemIntelligence } from '../../services/ai';

interface AIInsightsPanelProps {
  onClose?: () => void;
}

const AIInsightsPanel: React.FC<AIInsightsPanelProps> = ({ onClose }) => {
  const [insights, setInsights] = useState<AIInsight | null>(null);
  const [systemIntelligence, setSystemIntelligence] = useState<SystemIntelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const theme = useTheme();

  useEffect(() => {
    loadInsights();
  }, []);

  const loadInsights = async () => {
    try {
      setLoading(true);
      const [insightsData, intelligenceData] = await Promise.all([
        aiService.getInsights(),
        unifiedAI.getSystemIntelligence(),
      ]);
      setInsights(insightsData);
      setSystemIntelligence(intelligenceData);
    } catch (error) {
      console.error('Error loading AI insights:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadInsights();
    setRefreshing(false);
  };

  if (loading && !insights) {
    return (
      <View style={styles.loadingContainer}>
        <ProgressBar indeterminate color={theme.colors.primary} />
        <Text variant="bodyMedium" style={styles.loadingText}>
          Loading AI insights...
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
    >
      {/* Header */}
      <Surface style={styles.header}>
        <View style={styles.headerContent}>
          <View>
            <Text variant="headlineSmall">AI Insights</Text>
            <Text variant="bodySmall" style={styles.headerSubtitle}>
              Your smart home intelligence overview
            </Text>
          </View>
          {onClose && (
            <IconButton icon="close" onPress={onClose} />
          )}
        </View>
      </Surface>

      {insights && (
        <>
          {/* Usage Statistics */}
          <Card style={styles.card}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.cardTitle}>
                Usage Statistics
              </Text>
              
              <View style={styles.statsGrid}>
                <View style={styles.statItem}>
                  <Text variant="headlineMedium" style={styles.statNumber}>
                    {insights.stats.totalCommands}
                  </Text>
                  <Text variant="bodySmall" style={styles.statLabel}>
                    Total Commands
                  </Text>
                </View>
                
                <View style={styles.statItem}>
                  <Text variant="headlineMedium" style={[
                    styles.statNumber,
                    { color: insights.stats.successRate > 0.8 ? '#4CAF50' : '#FF9800' }
                  ]}>
                    {Math.round(insights.stats.successRate * 100)}%
                  </Text>
                  <Text variant="bodySmall" style={styles.statLabel}>
                    Success Rate
                  </Text>
                </View>
              </View>

              <View style={styles.progressSection}>
                <Text variant="bodyMedium" style={styles.progressLabel}>
                  AI Performance
                </Text>
                <ProgressBar
                  progress={insights.stats.successRate}
                  color={insights.stats.successRate > 0.8 ? '#4CAF50' : '#FF9800'}
                  style={styles.progressBar}
                />
              </View>
            </Card.Content>
          </Card>

          {/* Peak Usage Hours */}
          <Card style={styles.card}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.cardTitle}>
                Peak Usage Hours
              </Text>
              
              <View style={styles.peakHoursContainer}>
                {insights.stats.peakUsageHours.map((hour, index) => (
                  <Chip
                    key={hour}
                    style={[
                      styles.hourChip,
                      { backgroundColor: 
                        index === 0 ? '#4CAF50' : 
                        index === 1 ? '#2196F3' : '#FF9800'
                      }
                    ]}
                    textStyle={{ color: 'white' }}
                  >
                    {hour === 0 ? '12 AM' : 
                     hour <= 12 ? `${hour} AM` : 
                     `${hour - 12} PM`}
                  </Chip>
                ))}
              </View>
              
              <Text variant="bodySmall" style={styles.peakHoursNote}>
                Times when you use voice commands most frequently
              </Text>
            </Card.Content>
          </Card>

          {/* Most Used Intents */}
          {Object.keys(insights.stats.mostUsedIntents).length > 0 && (
            <Card style={styles.card}>
              <Card.Content>
                <Text variant="titleMedium" style={styles.cardTitle}>
                  Most Used Commands
                </Text>
                
                <View style={styles.intentsContainer}>
                  {Object.entries(insights.stats.mostUsedIntents)
                    .sort(([,a], [,b]) => b - a)
                    .slice(0, 5)
                    .map(([intent, count]) => (
                      <View key={intent} style={styles.intentRow}>
                        <View style={styles.intentInfo}>
                          <Text variant="bodyMedium" style={styles.intentName}>
                            {intent.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase())}
                          </Text>
                          <Text variant="bodySmall" style={styles.intentCount}>
                            {count} times
                          </Text>
                        </View>
                        <View style={styles.intentProgress}>
                          <ProgressBar
                            progress={count / Math.max(...Object.values(insights.stats.mostUsedIntents))}
                            color={theme.colors.primary}
                            style={styles.intentBar}
                          />
                        </View>
                      </View>
                    ))}
                </View>
              </Card.Content>
            </Card>
          )}

          {/* Recent Interactions */}
          {insights.recentInteractions.length > 0 && (
            <Card style={styles.card}>
              <Card.Content>
                <Text variant="titleMedium" style={styles.cardTitle}>
                  Recent Voice Commands
                </Text>
                
                <View style={styles.interactionsContainer}>
                  {insights.recentInteractions.slice(0, 3).map((interaction, index) => (
                    <Surface key={index} style={styles.interactionCard}>
                      <View style={styles.interactionHeader}>
                        <IconButton
                          icon={interaction.data?.success ? "check-circle" : "alert-circle"}
                          iconColor={interaction.data?.success ? '#4CAF50' : '#FF5722'}
                          size={20}
                        />
                        <View style={styles.interactionInfo}>
                          <Text variant="bodyMedium" numberOfLines={2}>
                            "{interaction.data?.input || 'Voice command'}"
                          </Text>
                          <Text variant="bodySmall" style={styles.interactionTime}>
                            {new Date(interaction.createdAt).toLocaleString()}
                          </Text>
                        </View>
                      </View>
                      
                      {interaction.data?.response && (
                        <Text variant="bodySmall" style={styles.interactionResponse}>
                          {interaction.data.response}
                        </Text>
                      )}
                    </Surface>
                  ))}
                </View>
              </Card.Content>
            </Card>
          )}

          {/* AI Learning Patterns */}
          {insights.patterns.length > 0 && (
            <Card style={styles.card}>
              <Card.Content>
                <Text variant="titleMedium" style={styles.cardTitle}>
                  Detected Patterns
                </Text>
                
                <View style={styles.patternsContainer}>
                  {insights.patterns.slice(0, 3).map((pattern, index) => (
                    <Surface key={index} style={styles.patternCard}>
                      <IconButton icon="brain" size={24} iconColor={theme.colors.primary} />
                      <View style={styles.patternContent}>
                        <Text variant="bodyMedium" style={styles.patternDescription}>
                          {pattern.data?.description || 'AI detected a new usage pattern'}
                        </Text>
                        <Text variant="bodySmall" style={styles.patternTime}>
                          Detected: {new Date(pattern.createdAt).toLocaleDateString()}
                        </Text>
                      </View>
                    </Surface>
                  ))}
                </View>
              </Card.Content>
            </Card>
          )}

          {/* AI Recommendations Summary */}
          {insights.recommendations.length > 0 && (
            <Card style={styles.card}>
              <Card.Content>
                <Text variant="titleMedium" style={styles.cardTitle}>
                  Recent AI Recommendations
                </Text>
                
                <View style={styles.recommendationsContainer}>
                  {insights.recommendations.slice(0, 2).map((rec, index) => (
                    <Surface key={index} style={styles.recommendationCard}>
                      <IconButton icon="lightbulb" size={20} iconColor="#FF9800" />
                      <View style={styles.recommendationContent}>
                        <Text variant="bodyMedium" numberOfLines={2}>
                          {rec.data?.title || 'AI Recommendation'}
                        </Text>
                        <Text variant="bodySmall" style={styles.recommendationTime}>
                          {new Date(rec.createdAt).toLocaleDateString()}
                        </Text>
                      </View>
                    </Surface>
                  ))}
                </View>
                
                <Divider style={styles.divider} />
                
                <Button
                  mode="outlined"
                  icon="lightbulb"
                  onPress={() => {
                    // Navigate to full recommendations
                    console.log('View all recommendations');
                  }}
                  style={styles.viewAllButton}
                >
                  View All Recommendations
                </Button>
              </Card.Content>
            </Card>
          )}

          {/* Quick Actions */}
          <Card style={styles.card}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.cardTitle}>
                AI Quick Actions
              </Text>
              
              <View style={styles.quickActionsContainer}>
                <Button
                  mode="outlined"
                  icon="microphone"
                  onPress={() => {
                    // Trigger voice command
                    console.log('Start voice command');
                  }}
                  style={styles.quickActionButton}
                >
                  Voice Command
                </Button>
                
                <Button
                  mode="outlined"
                  icon="auto-fix"
                  onPress={() => {
                    // Run optimization
                    console.log('Run AI optimization');
                  }}
                  style={styles.quickActionButton}
                >
                  Optimize Now
                </Button>
              </View>
            </Card.Content>
          </Card>
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    opacity: 0.7,
  },
  header: {
    padding: 20,
    marginBottom: 16,
    borderRadius: 12,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerSubtitle: {
    opacity: 0.7,
    marginTop: 4,
  },
  card: {
    marginBottom: 16,
  },
  cardTitle: {
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontWeight: 'bold',
    color: '#2196F3',
  },
  statLabel: {
    opacity: 0.7,
    marginTop: 4,
  },
  progressSection: {
    marginTop: 8,
  },
  progressLabel: {
    marginBottom: 8,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
  },
  peakHoursContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  hourChip: {
    borderRadius: 16,
  },
  peakHoursNote: {
    opacity: 0.7,
    fontStyle: 'italic',
  },
  intentsContainer: {
    gap: 12,
  },
  intentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  intentInfo: {
    flex: 1,
  },
  intentName: {
    fontWeight: '500',
  },
  intentCount: {
    opacity: 0.7,
    marginTop: 2,
  },
  intentProgress: {
    width: 80,
    marginLeft: 16,
  },
  intentBar: {
    height: 4,
  },
  interactionsContainer: {
    gap: 12,
  },
  interactionCard: {
    padding: 12,
    borderRadius: 8,
  },
  interactionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  interactionInfo: {
    flex: 1,
    marginLeft: 8,
  },
  interactionTime: {
    opacity: 0.7,
    marginTop: 4,
  },
  interactionResponse: {
    marginLeft: 36,
    marginTop: 8,
    opacity: 0.8,
    fontStyle: 'italic',
  },
  patternsContainer: {
    gap: 12,
  },
  patternCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
  },
  patternContent: {
    flex: 1,
    marginLeft: 8,
  },
  patternDescription: {
    lineHeight: 20,
  },
  patternTime: {
    opacity: 0.7,
    marginTop: 4,
  },
  recommendationsContainer: {
    gap: 12,
    marginBottom: 16,
  },
  recommendationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
  },
  recommendationContent: {
    flex: 1,
    marginLeft: 8,
  },
  recommendationTime: {
    opacity: 0.7,
    marginTop: 4,
  },
  divider: {
    marginVertical: 16,
  },
  viewAllButton: {
    alignSelf: 'center',
  },
  quickActionsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  quickActionButton: {
    flex: 1,
  },
});

export default AIInsightsPanel;