/**
 * Multi-Site Management Dashboard
 * Centralized control for multiple properties and buildings
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  FlatList,
} from 'react-native';
import {
  Card,
  Button,
  Chip,
  IconButton,
  SearchBar,
  List,
  Avatar,
  Badge,
  Divider,
  ProgressBar,
  FAB,
  Menu,
} from 'react-native-paper';
import { multiSiteService, Property, CentralAlert, ServiceTicket, DashboardOverview, Template } from '../../services/professional/multiSiteService';

interface MultiSiteDashboardProps {
  onPropertySelect?: (property: Property) => void;
  onCreateProperty?: () => void;
}

const MultiSiteDashboard: React.FC<MultiSiteDashboardProps> = ({
  onPropertySelect,
  onCreateProperty,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'properties' | 'alerts' | 'tickets' | 'templates'>('overview');
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMenuVisible, setFilterMenuVisible] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [propertyModalVisible, setPropertyModalVisible] = useState(false);

  // Data states
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [alerts, setAlerts] = useState<CentralAlert[]>([]);
  const [tickets, setTickets] = useState<ServiceTicket[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);

  // Filters
  const [propertyFilters, setPropertyFilters] = useState({
    type: undefined as Property['type'] | undefined,
    status: undefined as Property['status'] | undefined,
    tags: [] as string[],
  });

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [dashboardOverview, propertiesList, centralAlerts, serviceTickets, templatesList] = await Promise.all([
        multiSiteService.getDashboardOverview(),
        multiSiteService.getProperties(),
        multiSiteService.getCentralAlerts(),
        multiSiteService.getServiceTickets(),
        multiSiteService.getTemplates(),
      ]);

      setOverview(dashboardOverview);
      setProperties(propertiesList);
      setAlerts(centralAlerts);
      setTickets(serviceTickets);
      setTemplates(templatesList);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const acknowledgeAlert = async (alertId: string) => {
    try {
      await multiSiteService.acknowledgeAlert(alertId);
      setAlerts(prev => prev.map(alert => 
        alert.id === alertId 
          ? { ...alert, acknowledged: true, acknowledgedAt: new Date() }
          : alert
      ));
    } catch (error) {
      Alert.alert('Error', 'Failed to acknowledge alert');
    }
  };

  const createServiceTicket = async (propertyId: string, issue: string) => {
    try {
      const ticket = await multiSiteService.createServiceTicket({
        propertyId,
        propertyName: properties.find(p => p.id === propertyId)?.name || 'Unknown',
        type: 'support',
        priority: 'medium',
        status: 'open',
        title: 'New Support Request',
        description: issue,
        createdBy: 'current-user',
        estimatedDuration: 60,
        client: {
          name: 'Client Name',
          email: 'client@example.com',
          phone: '+1234567890',
          preferredContact: 'email',
        },
        devices: [],
      });
      
      setTickets(prev => [ticket, ...prev]);
      Alert.alert('Success', 'Service ticket created successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to create service ticket');
    }
  };

  const filterProperties = () => {
    return properties.filter(property => {
      const matchesSearch = !searchQuery || 
        property.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        property.address.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
        property.client.name.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesType = !propertyFilters.type || property.type === propertyFilters.type;
      const matchesStatus = !propertyFilters.status || property.status === propertyFilters.status;
      const matchesTags = propertyFilters.tags.length === 0 || 
        propertyFilters.tags.some(tag => property.tags.includes(tag));

      return matchesSearch && matchesType && matchesStatus && matchesTags;
    });
  };

  const renderOverviewTab = () => (
    <ScrollView style={styles.tabContent}>
      {overview && (
        <>
          {/* Summary Cards */}
          <View style={styles.summaryGrid}>
            <Card style={styles.summaryCard}>
              <Card.Content style={styles.summaryContent}>
                <Text style={styles.summaryValue}>{overview.summary.totalProperties}</Text>
                <Text style={styles.summaryLabel}>Total Properties</Text>
                <Text style={styles.summarySubtext}>
                  {overview.summary.activeProperties} active
                </Text>
              </Card.Content>
            </Card>

            <Card style={styles.summaryCard}>
              <Card.Content style={styles.summaryContent}>
                <Text style={styles.summaryValue}>{overview.summary.totalDevices}</Text>
                <Text style={styles.summaryLabel}>Total Devices</Text>
                <Text style={styles.summarySubtext}>
                  {overview.summary.onlineDevices} online
                </Text>
              </Card.Content>
            </Card>

            <Card style={styles.summaryCard}>
              <Card.Content style={styles.summaryContent}>
                <Text style={[styles.summaryValue, { color: '#F44336' }]}>
                  {overview.summary.criticalAlerts}
                </Text>
                <Text style={styles.summaryLabel}>Critical Alerts</Text>
                <Text style={styles.summarySubtext}>Needs attention</Text>
              </Card.Content>
            </Card>

            <Card style={styles.summaryCard}>
              <Card.Content style={styles.summaryContent}>
                <Text style={styles.summaryValue}>{overview.summary.openTickets}</Text>
                <Text style={styles.summaryLabel}>Open Tickets</Text>
                <Text style={styles.summarySubtext}>Service requests</Text>
              </Card.Content>
            </Card>
          </View>

          {/* System Health Overview */}
          <Card style={styles.card}>
            <Card.Title title="System Health Distribution" />
            <Card.Content>
              <View style={styles.healthDistribution}>
                {overview.health.distribution.map((item, index) => (
                  <View key={index} style={styles.healthItem}>
                    <Text style={styles.healthRange}>{item.range}</Text>
                    <ProgressBar
                      progress={item.percentage / 100}
                      color={getHealthColor(item.range)}
                      style={styles.healthBar}
                    />
                    <Text style={styles.healthCount}>{item.count} properties</Text>
                  </View>
                ))}
              </View>
            </Card.Content>
          </Card>

          {/* Recent Alerts */}
          <Card style={styles.card}>
            <Card.Title 
              title="Recent Critical Alerts" 
              subtitle={`${overview.alerts.recent.length} alerts`}
            />
            <Card.Content>
              {overview.alerts.recent.slice(0, 5).map((alert) => (
                <View key={alert.id} style={styles.alertItem}>
                  <View style={styles.alertHeader}>
                    <View style={[
                      styles.alertSeverity,
                      { backgroundColor: getSeverityColor(alert.severity) }
                    ]} />
                    <View style={styles.alertContent}>
                      <Text style={styles.alertTitle}>{alert.title}</Text>
                      <Text style={styles.alertProperty}>{alert.propertyName}</Text>
                    </View>
                    <Text style={styles.alertTime}>
                      {new Date(alert.timestamp).toLocaleTimeString()}
                    </Text>
                  </View>
                  {!alert.acknowledged && (
                    <Button
                      mode="outlined"
                      onPress={() => acknowledgeAlert(alert.id)}
                      style={styles.acknowledgeButton}
                    >
                      Acknowledge
                    </Button>
                  )}
                </View>
              ))}
            </Card.Content>
          </Card>

          {/* Performance Metrics */}
          <Card style={styles.card}>
            <Card.Title title="Performance Metrics" />
            <Card.Content>
              <View style={styles.performanceGrid}>
                <View style={styles.performanceItem}>
                  <Text style={styles.performanceValue}>
                    {overview.performance.systemUptime.toFixed(1)}%
                  </Text>
                  <Text style={styles.performanceLabel}>System Uptime</Text>
                </View>
                <View style={styles.performanceItem}>
                  <Text style={styles.performanceValue}>
                    {overview.performance.averageResponseTime.toFixed(0)}ms
                  </Text>
                  <Text style={styles.performanceLabel}>Avg Response</Text>
                </View>
                <View style={styles.performanceItem}>
                  <Text style={styles.performanceValue}>
                    {overview.performance.energyEfficiency.toFixed(0)}%
                  </Text>
                  <Text style={styles.performanceLabel}>Energy Efficiency</Text>
                </View>
                <View style={styles.performanceItem}>
                  <Text style={styles.performanceValue}>
                    {overview.performance.customerSatisfaction.toFixed(1)}
                  </Text>
                  <Text style={styles.performanceLabel}>Customer Rating</Text>
                </View>
              </View>
            </Card.Content>
          </Card>
        </>
      )}
    </ScrollView>
  );

  const renderPropertiesTab = () => {
    const filteredProperties = filterProperties();

    return (
      <View style={styles.tabContainer}>
        {/* Search and Filters */}
        <View style={styles.searchContainer}>
          <SearchBar
            placeholder="Search properties..."
            onChangeText={setSearchQuery}
            value={searchQuery}
            style={styles.searchBar}
          />
          <Menu
            visible={filterMenuVisible}
            onDismiss={() => setFilterMenuVisible(false)}
            anchor={
              <IconButton
                icon="filter-variant"
                onPress={() => setFilterMenuVisible(true)}
              />
            }
          >
            <Menu.Item title="All Types" onPress={() => {
              setPropertyFilters(prev => ({ ...prev, type: undefined }));
              setFilterMenuVisible(false);
            }} />
            <Menu.Item title="Residential" onPress={() => {
              setPropertyFilters(prev => ({ ...prev, type: 'residential' }));
              setFilterMenuVisible(false);
            }} />
            <Menu.Item title="Commercial" onPress={() => {
              setPropertyFilters(prev => ({ ...prev, type: 'commercial' }));
              setFilterMenuVisible(false);
            }} />
            <Menu.Item title="Industrial" onPress={() => {
              setPropertyFilters(prev => ({ ...prev, type: 'industrial' }));
              setFilterMenuVisible(false);
            }} />
          </Menu>
        </View>

        {/* Properties List */}
        <FlatList
          data={filteredProperties}
          keyExtractor={(item) => item.id}
          style={styles.propertiesList}
          renderItem={({ item: property }) => (
            <Card style={styles.propertyCard}>
              <TouchableOpacity
                onPress={() => {
                  setSelectedProperty(property);
                  setPropertyModalVisible(true);
                }}
              >
                <Card.Content>
                  <View style={styles.propertyHeader}>
                    <View style={styles.propertyInfo}>
                      <Text style={styles.propertyName}>{property.name}</Text>
                      <Text style={styles.propertyAddress}>
                        {property.address.city}, {property.address.state}
                      </Text>
                      <Text style={styles.propertyClient}>
                        Client: {property.client.name}
                      </Text>
                    </View>
                    <View style={styles.propertyBadges}>
                      <Chip mode="outlined" style={styles.propertyType}>
                        {property.type}
                      </Chip>
                      <Chip 
                        mode="outlined" 
                        style={[styles.propertyStatus, getStatusStyle(property.status)]}
                      >
                        {property.status}
                      </Chip>
                    </View>
                  </View>

                  <Divider style={styles.propertyDivider} />

                  <View style={styles.propertyMetrics}>
                    <View style={styles.propertyMetric}>
                      <Text style={styles.metricValue}>{property.system.deviceCount}</Text>
                      <Text style={styles.metricLabel}>Devices</Text>
                    </View>
                    <View style={styles.propertyMetric}>
                      <Text style={styles.metricValue}>
                        {property.health.overall.toFixed(0)}%
                      </Text>
                      <Text style={styles.metricLabel}>Health</Text>
                    </View>
                    <View style={styles.propertyMetric}>
                      <Text style={[
                        styles.metricValue,
                        { color: property.alerts.critical > 0 ? '#F44336' : '#4CAF50' }
                      ]}>
                        {property.alerts.critical + property.alerts.warning}
                      </Text>
                      <Text style={styles.metricLabel}>Alerts</Text>
                    </View>
                  </View>

                  {property.alerts.critical > 0 && (
                    <Badge
                      style={styles.criticalBadge}
                      size={20}
                    >
                      {property.alerts.critical}
                    </Badge>
                  )}
                </Card.Content>
              </TouchableOpacity>
            </Card>
          )}
        />

        {/* Add Property FAB */}
        <FAB
          style={styles.fab}
          icon="plus"
          onPress={onCreateProperty}
        />
      </View>
    );
  };

  const renderAlertsTab = () => (
    <ScrollView style={styles.tabContent}>
      {alerts.map((alert) => (
        <Card key={alert.id} style={styles.alertCard}>
          <Card.Content>
            <View style={styles.alertItemHeader}>
              <View style={[
                styles.alertSeverityLarge,
                { backgroundColor: getSeverityColor(alert.severity) }
              ]} />
              <View style={styles.alertItemContent}>
                <Text style={styles.alertItemTitle}>{alert.title}</Text>
                <Text style={styles.alertItemProperty}>{alert.propertyName}</Text>
                <Text style={styles.alertItemDescription}>{alert.description}</Text>
                <Text style={styles.alertItemTime}>
                  {new Date(alert.timestamp).toLocaleString()}
                </Text>
              </View>
            </View>

            {alert.impact && (
              <View style={styles.alertImpact}>
                <Text style={styles.impactLabel}>Impact:</Text>
                <Text style={styles.impactText}>
                  {alert.impact.affectedDevices} devices, {alert.impact.affectedUsers} users
                </Text>
                {alert.impact.estimatedDowntime && (
                  <Text style={styles.impactText}>
                    Est. downtime: {alert.impact.estimatedDowntime} minutes
                  </Text>
                )}
              </View>
            )}

            <View style={styles.alertActions}>
              {!alert.acknowledged && (
                <Button
                  mode="contained"
                  onPress={() => acknowledgeAlert(alert.id)}
                  style={styles.alertActionButton}
                >
                  Acknowledge
                </Button>
              )}
              <Button
                mode="outlined"
                onPress={() => createServiceTicket(alert.propertyId, alert.description)}
                style={styles.alertActionButton}
              >
                Create Ticket
              </Button>
            </View>
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );

  const renderTicketsTab = () => (
    <ScrollView style={styles.tabContent}>
      {tickets.map((ticket) => (
        <Card key={ticket.id} style={styles.ticketCard}>
          <Card.Content>
            <View style={styles.ticketHeader}>
              <View style={styles.ticketInfo}>
                <Text style={styles.ticketTitle}>{ticket.title}</Text>
                <Text style={styles.ticketProperty}>{ticket.propertyName}</Text>
                <Text style={styles.ticketDescription}>{ticket.description}</Text>
              </View>
              <View style={styles.ticketBadges}>
                <Chip 
                  mode="outlined" 
                  style={[styles.ticketPriority, getPriorityStyle(ticket.priority)]}
                >
                  {ticket.priority}
                </Chip>
                <Chip 
                  mode="outlined" 
                  style={[styles.ticketStatus, getTicketStatusStyle(ticket.status)]}
                >
                  {ticket.status}
                </Chip>
              </View>
            </View>

            <Divider style={styles.ticketDivider} />

            <View style={styles.ticketMetrics}>
              <Text style={styles.ticketMetric}>
                Created: {new Date(ticket.createdAt).toLocaleDateString()}
              </Text>
              {ticket.scheduledDate && (
                <Text style={styles.ticketMetric}>
                  Scheduled: {new Date(ticket.scheduledDate).toLocaleDateString()}
                </Text>
              )}
              {ticket.assignedTo && (
                <Text style={styles.ticketMetric}>
                  Assigned: {ticket.assignedTo.name}
                </Text>
              )}
              <Text style={styles.ticketMetric}>
                Est. Duration: {ticket.estimatedDuration} minutes
              </Text>
            </View>
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );

  const renderTemplatesTab = () => (
    <ScrollView style={styles.tabContent}>
      {templates.map((template) => (
        <Card key={template.id} style={styles.templateCard}>
          <Card.Content>
            <View style={styles.templateHeader}>
              <Text style={styles.templateName}>{template.name}</Text>
              <Chip mode="outlined" style={styles.templateCategory}>
                {template.category}
              </Chip>
            </View>
            <Text style={styles.templateDescription}>{template.description}</Text>
            
            <View style={styles.templateMetrics}>
              <Text style={styles.templateMetric}>
                Devices: {template.configuration.devices.length}
              </Text>
              <Text style={styles.templateMetric}>
                Scenes: {template.configuration.scenes.length}
              </Text>
              <Text style={styles.templateMetric}>
                Deployments: {template.usage.deployments}
              </Text>
              <Text style={styles.templateMetric}>
                Success Rate: {template.usage.successRate.toFixed(0)}%
              </Text>
            </View>

            <Button
              mode="contained"
              onPress={() => {
                // Show deployment modal
                Alert.alert(
                  'Deploy Template',
                  `Deploy "${template.name}" to selected properties?`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Deploy', onPress: () => console.log('Deploy template') },
                  ]
                );
              }}
              style={styles.deployButton}
            >
              Deploy Template
            </Button>
          </Card.Content>
        </Card>
      ))}
    </ScrollView>
  );

  const getHealthColor = (range: string) => {
    if (range.includes('90-100')) return '#4CAF50';
    if (range.includes('70-89')) return '#8BC34A';
    if (range.includes('50-69')) return '#FF9800';
    return '#F44336';
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return '#D32F2F';
      case 'error': return '#F44336';
      case 'warning': return '#FF9800';
      case 'info': return '#2196F3';
      default: return '#666';
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'active': return { backgroundColor: '#E8F5E8', borderColor: '#4CAF50' };
      case 'inactive': return { backgroundColor: '#FFF3E0', borderColor: '#FF9800' };
      case 'maintenance': return { backgroundColor: '#E3F2FD', borderColor: '#2196F3' };
      case 'offline': return { backgroundColor: '#FFEBEE', borderColor: '#F44336' };
      default: return {};
    }
  };

  const getPriorityStyle = (priority: string) => {
    switch (priority) {
      case 'urgent': return { backgroundColor: '#FFEBEE', borderColor: '#F44336' };
      case 'high': return { backgroundColor: '#FFF3E0', borderColor: '#FF9800' };
      case 'medium': return { backgroundColor: '#E3F2FD', borderColor: '#2196F3' };
      case 'low': return { backgroundColor: '#E8F5E8', borderColor: '#4CAF50' };
      default: return {};
    }
  };

  const getTicketStatusStyle = (status: string) => {
    switch (status) {
      case 'open': return { backgroundColor: '#E3F2FD', borderColor: '#2196F3' };
      case 'assigned': return { backgroundColor: '#FFF3E0', borderColor: '#FF9800' };
      case 'in_progress': return { backgroundColor: '#F3E5F5', borderColor: '#9C27B0' };
      case 'completed': return { backgroundColor: '#E8F5E8', borderColor: '#4CAF50' };
      case 'cancelled': return { backgroundColor: '#FFEBEE', borderColor: '#F44336' };
      default: return {};
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Multi-Site Dashboard</Text>
        <IconButton icon="refresh" onPress={loadDashboardData} />
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabNavigation}>
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'properties', label: 'Properties' },
          { key: 'alerts', label: 'Alerts' },
          { key: 'tickets', label: 'Tickets' },
          { key: 'templates', label: 'Templates' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.activeTab]}
            onPress={() => setActiveTab(tab.key as any)}
          >
            <Text style={[styles.tabText, activeTab === tab.key && styles.activeTabText]}>
              {tab.label}
            </Text>
            {tab.key === 'alerts' && alerts.filter(a => !a.acknowledged).length > 0 && (
              <Badge style={styles.tabBadge}>
                {alerts.filter(a => !a.acknowledged).length}
              </Badge>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* Tab Content */}
      {activeTab === 'overview' && renderOverviewTab()}
      {activeTab === 'properties' && renderPropertiesTab()}
      {activeTab === 'alerts' && renderAlertsTab()}
      {activeTab === 'tickets' && renderTicketsTab()}
      {activeTab === 'templates' && renderTemplatesTab()}

      {/* Property Detail Modal */}
      <Modal
        visible={propertyModalVisible}
        animationType="slide"
        onRequestClose={() => setPropertyModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {selectedProperty?.name || 'Property Details'}
            </Text>
            <IconButton
              icon="close"
              onPress={() => setPropertyModalVisible(false)}
            />
          </View>
          {selectedProperty && (
            <ScrollView style={styles.modalContent}>
              <Card style={styles.modalCard}>
                <Card.Title title="Property Information" />
                <Card.Content>
                  <Text>Address: {selectedProperty.address.street}</Text>
                  <Text>City: {selectedProperty.address.city}</Text>
                  <Text>Client: {selectedProperty.client.name}</Text>
                  <Text>Type: {selectedProperty.type}</Text>
                  <Text>Status: {selectedProperty.status}</Text>
                  <Text>Health: {selectedProperty.health.overall.toFixed(0)}%</Text>
                  <Text>Devices: {selectedProperty.system.deviceCount}</Text>
                </Card.Content>
              </Card>
            </ScrollView>
          )}
        </View>
      </Modal>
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
  tabNavigation: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    elevation: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    position: 'relative',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#2196F3',
  },
  tabText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#2196F3',
    fontWeight: '600',
  },
  tabBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#F44336',
  },
  tabContainer: {
    flex: 1,
  },
  tabContent: {
    flex: 1,
    padding: 16,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  summaryCard: {
    width: '48%',
    marginBottom: 8,
    elevation: 2,
  },
  summaryContent: {
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 4,
  },
  summarySubtext: {
    fontSize: 10,
    color: '#999',
    textAlign: 'center',
    marginTop: 2,
  },
  card: {
    marginBottom: 16,
    elevation: 2,
  },
  healthDistribution: {
    gap: 12,
  },
  healthItem: {
    marginBottom: 12,
  },
  healthRange: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  healthBar: {
    height: 8,
    borderRadius: 4,
    marginBottom: 4,
  },
  healthCount: {
    fontSize: 12,
    color: '#666',
  },
  alertItem: {
    marginBottom: 12,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  alertSeverity: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 12,
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  alertProperty: {
    fontSize: 12,
    color: '#666',
  },
  alertTime: {
    fontSize: 10,
    color: '#999',
  },
  acknowledgeButton: {
    alignSelf: 'flex-start',
  },
  performanceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  performanceItem: {
    width: '48%',
    alignItems: 'center',
    marginBottom: 16,
  },
  performanceValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  performanceLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
  },
  searchBar: {
    flex: 1,
  },
  propertiesList: {
    flex: 1,
    padding: 16,
  },
  propertyCard: {
    marginBottom: 12,
    elevation: 2,
  },
  propertyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  propertyInfo: {
    flex: 1,
  },
  propertyName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  propertyAddress: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  propertyClient: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  propertyBadges: {
    alignItems: 'flex-end',
  },
  propertyType: {
    marginBottom: 4,
  },
  propertyStatus: {},
  propertyDivider: {
    marginVertical: 12,
  },
  propertyMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  propertyMetric: {
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  metricLabel: {
    fontSize: 10,
    color: '#666',
    marginTop: 2,
  },
  criticalBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#F44336',
  },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
    backgroundColor: '#2196F3',
  },
  alertCard: {
    marginBottom: 12,
    elevation: 2,
  },
  alertItemHeader: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  alertSeverityLarge: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
    marginTop: 2,
  },
  alertItemContent: {
    flex: 1,
  },
  alertItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  alertItemProperty: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  alertItemDescription: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  alertItemTime: {
    fontSize: 10,
    color: '#999',
    marginTop: 4,
  },
  alertImpact: {
    backgroundColor: '#fff3e0',
    padding: 8,
    borderRadius: 4,
    marginBottom: 12,
  },
  impactLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
  },
  impactText: {
    fontSize: 11,
    color: '#666',
  },
  alertActions: {
    flexDirection: 'row',
    gap: 8,
  },
  alertActionButton: {
    flex: 1,
  },
  ticketCard: {
    marginBottom: 12,
    elevation: 2,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  ticketInfo: {
    flex: 1,
  },
  ticketTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  ticketProperty: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  ticketDescription: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  ticketBadges: {
    alignItems: 'flex-end',
  },
  ticketPriority: {
    marginBottom: 4,
  },
  ticketStatus: {},
  ticketDivider: {
    marginVertical: 12,
  },
  ticketMetrics: {
    gap: 4,
  },
  ticketMetric: {
    fontSize: 12,
    color: '#666',
  },
  templateCard: {
    marginBottom: 12,
    elevation: 2,
  },
  templateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  templateName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  templateCategory: {},
  templateDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  templateMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  templateMetric: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  deployButton: {
    marginTop: 8,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  modalContent: {
    flex: 1,
    padding: 16,
  },
  modalCard: {
    elevation: 2,
  },
});

export default MultiSiteDashboard;