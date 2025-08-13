//! Main Protocol Bridge Implementation

use crate::ai::translator::AIProtocolTranslator;
use crate::automation::{Automation, AutomationEngine};
use crate::device::{Device, DeviceCommand, CommandResult, Protocol};
use crate::error::{BridgeError, Result};
use crate::protocols::{ProtocolController, ProtocolControllerFactory, ControllerStatus};
use dashmap::DashMap;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;
use uuid::Uuid;

/// Configuration for the Protocol Bridge
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BridgeConfig {
    /// Protocol-specific configurations
    pub protocols: HashMap<String, serde_json::Value>,
    
    /// AI translator configuration
    pub ai_translator: crate::ai::translator::TranslatorConfig,
    
    /// Automation engine configuration
    pub automation: crate::automation::AutomationConfig,
    
    /// Global bridge settings
    pub max_concurrent_commands: usize,
    pub command_timeout_ms: u64,
    pub device_cache_ttl_seconds: u64,
    pub enable_cross_protocol_automation: bool,
    pub enable_ai_translation: bool,
    pub enable_device_learning: bool,
    pub metrics_collection_interval_ms: u64,
}

impl Default for BridgeConfig {
    fn default() -> Self {
        Self {
            protocols: HashMap::new(),
            ai_translator: crate::ai::translator::TranslatorConfig::default(),
            automation: crate::automation::AutomationConfig::default(),
            max_concurrent_commands: 1000,
            command_timeout_ms: 30000,
            device_cache_ttl_seconds: 300,
            enable_cross_protocol_automation: true,
            enable_ai_translation: true,
            enable_device_learning: true,
            metrics_collection_interval_ms: 60000,
        }
    }
}

/// Main Protocol Bridge - orchestrates all protocol controllers and AI translation
#[derive(Debug)]
pub struct ProtocolBridge {
    /// Configuration
    config: BridgeConfig,
    
    /// Protocol controllers
    controllers: Arc<RwLock<HashMap<Protocol, Arc<dyn ProtocolController>>>>,
    
    /// AI-powered protocol translator
    protocol_translator: Arc<AIProtocolTranslator>,
    
    /// Cross-protocol automation engine
    automation_engine: Arc<AutomationEngine>,
    
    /// Device registry (unified view across all protocols)
    devices: Arc<DashMap<Uuid, Device>>,
    
    /// Device lookup by protocol
    devices_by_protocol: Arc<DashMap<Protocol, Vec<Uuid>>>,
    
    /// Command execution tracking
    active_commands: Arc<DashMap<Uuid, CommandExecution>>,
    
    /// Bridge statistics
    stats: Arc<RwLock<BridgeStats>>,
    
    /// Initialization state
    initialized: Arc<RwLock<bool>>,
}

#[derive(Debug, Clone)]
struct CommandExecution {
    command: DeviceCommand,
    device: Device,
    started_at: chrono::DateTime<chrono::Utc>,
    timeout_at: chrono::DateTime<chrono::Utc>,
    retry_count: u8,
    protocol_used: Protocol,
}

#[derive(Debug, Clone, Default)]
struct BridgeStats {
    total_devices: usize,
    total_commands: u64,
    successful_commands: u64,
    failed_commands: u64,
    cross_protocol_translations: u64,
    automations_executed: u64,
    average_command_time_ms: f64,
    protocol_stats: HashMap<Protocol, ProtocolStats>,
}

#[derive(Debug, Clone, Default)]
struct ProtocolStats {
    device_count: usize,
    command_count: u64,
    error_count: u64,
    average_response_time_ms: f64,
    last_discovery: Option<chrono::DateTime<chrono::Utc>>,
}

impl ProtocolBridge {
    /// Create a new Protocol Bridge
    pub async fn new() -> Result<Self> {
        Self::with_config(BridgeConfig::default()).await
    }

    /// Create a new Protocol Bridge with custom configuration
    pub async fn with_config(config: BridgeConfig) -> Result<Self> {
        tracing::info!("Creating Protocol Bridge with config: {:?}", config);

        let protocol_translator = if config.enable_ai_translation {
            Arc::new(AIProtocolTranslator::new(config.ai_translator.clone()))
        } else {
            Arc::new(AIProtocolTranslator::new(crate::ai::translator::TranslatorConfig::default()))
        };

        let automation_engine = Arc::new(AutomationEngine::new(config.automation.clone()));

        Ok(Self {
            config,
            controllers: Arc::new(RwLock::new(HashMap::new())),
            protocol_translator,
            automation_engine,
            devices: Arc::new(DashMap::new()),
            devices_by_protocol: Arc::new(DashMap::new()),
            active_commands: Arc::new(DashMap::new()),
            stats: Arc::new(RwLock::new(BridgeStats::default())),
            initialized: Arc::new(RwLock::new(false)),
        })
    }

    /// Initialize the Protocol Bridge
    pub async fn initialize(&self) -> Result<()> {
        tracing::info!("Initializing Protocol Bridge");

        // Initialize AI translator
        if self.config.enable_ai_translation {
            self.protocol_translator.initialize().await?;
        }

        // Initialize automation engine
        if self.config.enable_cross_protocol_automation {
            self.automation_engine.initialize().await?;
        }

        // Initialize protocol controllers
        self.initialize_controllers().await?;

        // Start background tasks
        self.start_background_tasks().await;

        // Mark as initialized
        {
            let mut initialized = self.initialized.write().await;
            *initialized = true;
        }

        tracing::info!("Protocol Bridge initialized successfully");
        Ok(())
    }

    /// Check if the bridge is initialized
    pub fn is_initialized(&self) -> bool {
        // Use try_read to avoid blocking
        self.initialized.try_read().map(|guard| *guard).unwrap_or(false)
    }

    /// Add a protocol controller to the bridge
    pub async fn add_protocol(&self, protocol: Protocol, config: serde_json::Value) -> Result<()> {
        tracing::info!("Adding protocol controller: {:?}", protocol);

        let controller = ProtocolControllerFactory::create_controller(protocol.clone(), config)?;
        
        // Initialize the controller
        {
            let mut controller_mut = controller.clone();
            // Note: This is a workaround since we can't mutate through Arc<dyn Trait>
            // In a real implementation, you might need a different approach
        }

        // Add to controllers map
        {
            let mut controllers = self.controllers.write().await;
            controllers.insert(protocol.clone(), controller);
        }

        // Initialize device tracking for this protocol
        self.devices_by_protocol.insert(protocol, Vec::new());

        tracing::info!("Protocol controller added successfully: {:?}", protocol);
        Ok(())
    }

    /// Discover devices across all protocols
    pub async fn discover_all_devices(&self) -> Result<Vec<Device>> {
        tracing::info!("Starting device discovery across all protocols");

        let controllers = self.controllers.read().await;
        let mut all_devices = Vec::new();

        // Discover devices from each protocol in parallel
        let discovery_futures: Vec<_> = controllers
            .iter()
            .map(|(protocol, controller)| {
                let protocol = protocol.clone();
                let controller = controller.clone();
                async move {
                    tracing::debug!("Discovering devices for protocol: {:?}", protocol);
                    match controller.discover_devices().await {
                        Ok(devices) => {
                            tracing::info!("Found {} devices for protocol {:?}", devices.len(), protocol);
                            (protocol, Ok(devices))
                        }
                        Err(e) => {
                            tracing::error!("Discovery failed for protocol {:?}: {}", protocol, e);
                            (protocol, Err(e))
                        }
                    }
                }
            })
            .collect();

        let discovery_results = futures::future::join_all(discovery_futures).await;

        // Process discovery results
        for (protocol, result) in discovery_results {
            match result {
                Ok(devices) => {
                    let device_ids: Vec<Uuid> = devices.iter().map(|d| d.id).collect();
                    
                    // Register devices
                    for device in devices {
                        self.register_device(device).await;
                        all_devices.push(self.devices.get(&device_ids[all_devices.len()]).unwrap().clone());
                    }
                    
                    // Update protocol device list
                    self.devices_by_protocol.insert(protocol, device_ids);
                }
                Err(e) => {
                    tracing::warn!("Skipping failed discovery for protocol {:?}: {}", protocol, e);
                }
            }
        }

        // Update statistics
        {
            let mut stats = self.stats.write().await;
            stats.total_devices = all_devices.len();
        }

        tracing::info!("Device discovery completed. Total devices: {}", all_devices.len());
        Ok(all_devices)
    }

    /// Execute a command on a device
    pub async fn execute_command(&self, device_id: Uuid, command: DeviceCommand) -> Result<CommandResult> {
        // Validate command
        command.validate()?;

        // Get device
        let device = self.devices.get(&device_id)
            .ok_or_else(|| BridgeError::DeviceNotFound { 
                device_id: device_id.to_string() 
            })?
            .clone();

        // Create command execution tracking
        let execution = CommandExecution {
            command: command.clone(),
            device: device.clone(),
            started_at: chrono::Utc::now(),
            timeout_at: chrono::Utc::now() + chrono::Duration::milliseconds(
                command.timeout_ms.unwrap_or(self.config.command_timeout_ms) as i64
            ),
            retry_count: 0,
            protocol_used: device.protocol.clone(),
        };

        self.active_commands.insert(command.id, execution);

        // Execute command
        let result = self.execute_device_command(&device, &command).await;

        // Remove from active commands
        self.active_commands.remove(&command.id);

        // Update statistics
        self.update_command_stats(&result).await;

        result
    }

    /// Execute cross-protocol automation
    pub async fn execute_cross_protocol_automation(&self, automation: &Automation) -> Result<()> {
        if !self.config.enable_cross_protocol_automation {
            return Err(BridgeError::Configuration(
                "Cross-protocol automation is disabled".to_string()
            ));
        }

        tracing::info!("Executing cross-protocol automation: {}", automation.name);

        let results = self.automation_engine.execute_automation(automation, self).await?;

        // Update automation statistics
        {
            let mut stats = self.stats.write().await;
            stats.automations_executed += 1;
        }

        tracing::info!(
            "Cross-protocol automation completed: {} ({} actions)",
            automation.name,
            results.len()
        );

        Ok(())
    }

    /// Translate a command between protocols using AI
    pub async fn translate_command(
        &self,
        source_device: &Device,
        target_device: &Device,
        command: &DeviceCommand,
    ) -> Result<DeviceCommand> {
        if !self.config.enable_ai_translation {
            return Err(BridgeError::Configuration(
                "AI translation is disabled".to_string()
            ));
        }

        tracing::debug!(
            "Translating command from {:?} to {:?}",
            source_device.protocol,
            target_device.protocol
        );

        let translated = self.protocol_translator
            .translate(source_device, target_device, command)
            .await?;

        // Update translation statistics
        {
            let mut stats = self.stats.write().await;
            stats.cross_protocol_translations += 1;
        }

        Ok(translated)
    }

    /// Get all devices
    pub fn get_devices(&self) -> Vec<Device> {
        self.devices.iter().map(|entry| entry.value().clone()).collect()
    }

    /// Get devices by protocol
    pub fn get_devices_by_protocol(&self, protocol: &Protocol) -> Vec<Device> {
        if let Some(device_ids) = self.devices_by_protocol.get(protocol) {
            device_ids
                .iter()
                .filter_map(|id| self.devices.get(id).map(|d| d.clone()))
                .collect()
        } else {
            Vec::new()
        }
    }

    /// Get device by ID
    pub fn get_device(&self, device_id: &Uuid) -> Option<Device> {
        self.devices.get(device_id).map(|d| d.clone())
    }

    /// Get bridge statistics
    pub async fn get_statistics(&self) -> BridgeStats {
        self.stats.read().await.clone()
    }

    /// Get status of all protocol controllers
    pub async fn get_controller_statuses(&self) -> Result<HashMap<Protocol, ControllerStatus>> {
        let controllers = self.controllers.read().await;
        let mut statuses = HashMap::new();

        for (protocol, controller) in controllers.iter() {
            match controller.get_status().await {
                Ok(status) => {
                    statuses.insert(protocol.clone(), status);
                }
                Err(e) => {
                    tracing::error!("Failed to get status for protocol {:?}: {}", protocol, e);
                }
            }
        }

        Ok(statuses)
    }

    /// Shutdown the bridge gracefully
    pub async fn shutdown(&self) -> Result<()> {
        tracing::info!("Shutting down Protocol Bridge");

        // Stop background tasks
        // (In a real implementation, you'd have handles to cancel background tasks)

        // Shutdown automation engine
        if self.config.enable_cross_protocol_automation {
            self.automation_engine.shutdown().await?;
        }

        // Shutdown protocol controllers
        let mut controllers = self.controllers.write().await;
        for (protocol, controller) in controllers.iter_mut() {
            tracing::debug!("Shutting down protocol controller: {:?}", protocol);
            // Note: Similar issue with mutable access through Arc<dyn Trait>
        }
        controllers.clear();

        // Clear device registry
        self.devices.clear();
        self.devices_by_protocol.clear();

        // Mark as not initialized
        {
            let mut initialized = self.initialized.write().await;
            *initialized = false;
        }

        tracing::info!("Protocol Bridge shut down successfully");
        Ok(())
    }

    // Private implementation methods

    async fn initialize_controllers(&self) -> Result<()> {
        tracing::debug!("Initializing protocol controllers");

        for (protocol_name, config) in &self.config.protocols {
            let protocol = match protocol_name.as_str() {
                "zigbee" => Protocol::Zigbee,
                "zwave" => Protocol::ZWave,
                "matter" => Protocol::Matter,
                "thread" => Protocol::Thread,
                "wifi" => Protocol::WiFi,
                vendor => Protocol::Proprietary(vendor.to_string()),
            };

            if let Err(e) = self.add_protocol(protocol.clone(), config.clone()).await {
                tracing::error!("Failed to initialize protocol {:?}: {}", protocol, e);
                // Continue with other protocols
            }
        }

        Ok(())
    }

    async fn register_device(&self, mut device: Device) {
        // Set last seen timestamp
        device.last_seen = chrono::Utc::now();
        
        // Store in device registry
        self.devices.insert(device.id, device);
    }

    async fn execute_device_command(&self, device: &Device, command: &DeviceCommand) -> Result<CommandResult> {
        let controllers = self.controllers.read().await;
        
        let controller = controllers.get(&device.protocol)
            .ok_or_else(|| BridgeError::UnsupportedProtocol { 
                protocol: device.protocol.as_str().to_string() 
            })?;

        let start_time = std::time::Instant::now();
        let result = controller.execute_command(device, command).await;
        let execution_time = start_time.elapsed();

        // Update device state if command was successful
        if let Ok(ref command_result) = result {
            if command_result.success {
                if let Some(ref new_state) = command_result.new_state {
                    if let Some(mut device_entry) = self.devices.get_mut(&device.id) {
                        device_entry.state = new_state.clone();
                        device_entry.last_seen = chrono::Utc::now();
                    }
                }
            }
        }

        // Log execution details
        match &result {
            Ok(cmd_result) => {
                tracing::debug!(
                    "Command executed successfully: device={}, command={:?}, time={}ms",
                    device.id,
                    command.command_type,
                    execution_time.as_millis()
                );
            }
            Err(e) => {
                tracing::error!(
                    "Command execution failed: device={}, command={:?}, error={}, time={}ms",
                    device.id,
                    command.command_type,
                    e,
                    execution_time.as_millis()
                );
            }
        }

        result
    }

    async fn update_command_stats(&self, result: &Result<CommandResult>) {
        let mut stats = self.stats.write().await;
        
        stats.total_commands += 1;
        
        match result {
            Ok(cmd_result) => {
                stats.successful_commands += 1;
                
                // Update average command time
                let total_time = stats.average_command_time_ms * (stats.total_commands - 1) as f64 + cmd_result.execution_time_ms as f64;
                stats.average_command_time_ms = total_time / stats.total_commands as f64;
            }
            Err(_) => {
                stats.failed_commands += 1;
            }
        }
    }

    async fn start_background_tasks(&self) {
        // Start metrics collection task
        let stats = self.stats.clone();
        let controllers = self.controllers.clone();
        let interval_ms = self.config.metrics_collection_interval_ms;

        tokio::spawn(async move {
            let mut interval = tokio::time::interval(
                tokio::time::Duration::from_millis(interval_ms)
            );

            loop {
                interval.tick().await;
                
                // Collect metrics from protocol controllers
                let controllers_guard = controllers.read().await;
                let mut protocol_stats = HashMap::new();
                
                for (protocol, controller) in controllers_guard.iter() {
                    if let Ok(status) = controller.get_status().await {
                        protocol_stats.insert(protocol.clone(), ProtocolStats {
                            device_count: status.device_count,
                            command_count: status.command_count,
                            error_count: status.error_count,
                            average_response_time_ms: status.average_response_time_ms,
                            last_discovery: status.last_discovery,
                        });
                    }
                }
                
                // Update bridge stats
                {
                    let mut stats_guard = stats.write().await;
                    stats_guard.protocol_stats = protocol_stats;
                }
            }
        });

        // Start command timeout monitoring task
        let active_commands = self.active_commands.clone();
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(
                tokio::time::Duration::from_secs(1)
            );

            loop {
                interval.tick().await;
                let now = chrono::Utc::now();
                
                // Check for timed-out commands
                let timed_out_commands: Vec<Uuid> = active_commands
                    .iter()
                    .filter_map(|entry| {
                        if entry.value().timeout_at < now {
                            Some(*entry.key())
                        } else {
                            None
                        }
                    })
                    .collect();

                // Remove timed-out commands
                for command_id in timed_out_commands {
                    if let Some((_, execution)) = active_commands.remove(&command_id) {
                        tracing::warn!(
                            "Command timed out: device={}, command={:?}, elapsed={}ms",
                            execution.device.id,
                            execution.command.command_type,
                            (now - execution.started_at).num_milliseconds()
                        );
                    }
                }
            }
        });
    }
}

// Implement the automation executor interface
impl crate::automation::AutomationExecutor for ProtocolBridge {
    async fn execute_device_command(&self, device_id: Uuid, command: DeviceCommand) -> Result<CommandResult> {
        self.execute_command(device_id, command).await
    }

    async fn get_device_state(&self, device_id: Uuid) -> Result<crate::device::DeviceState> {
        let device = self.get_device(&device_id)
            .ok_or_else(|| BridgeError::DeviceNotFound { 
                device_id: device_id.to_string() 
            })?;

        Ok(device.state)
    }

    async fn get_devices_by_criteria(&self, criteria: HashMap<String, serde_json::Value>) -> Result<Vec<Device>> {
        let all_devices = self.get_devices();
        
        // Filter devices based on criteria
        let filtered_devices = all_devices
            .into_iter()
            .filter(|device| {
                for (key, value) in &criteria {
                    match key.as_str() {
                        "protocol" => {
                            if let Ok(protocol_str) = serde_json::from_value::<String>(value.clone()) {
                                if device.protocol.as_str() != protocol_str {
                                    return false;
                                }
                            }
                        }
                        "device_type" => {
                            if let Ok(device_type) = serde_json::from_value::<String>(value.clone()) {
                                if device.device_type != device_type {
                                    return false;
                                }
                            }
                        }
                        "room" => {
                            if let Ok(room) = serde_json::from_value::<String>(value.clone()) {
                                if device.metadata.room != Some(room) {
                                    return false;
                                }
                            }
                        }
                        _ => {} // Unknown criteria, skip
                    }
                }
                true
            })
            .collect();

        Ok(filtered_devices)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::device::{CommandType, CommandPriority};

    #[tokio::test]
    async fn test_bridge_creation_and_initialization() {
        let bridge = ProtocolBridge::new().await.unwrap();
        assert!(!bridge.is_initialized());

        let result = bridge.initialize().await;
        assert!(result.is_ok());
        assert!(bridge.is_initialized());
    }

    #[tokio::test]
    async fn test_protocol_addition() {
        let bridge = ProtocolBridge::new().await.unwrap();
        bridge.initialize().await.unwrap();

        let zigbee_config = serde_json::json!({
            "channel": 11,
            "pan_id": 0x1234
        });

        let result = bridge.add_protocol(Protocol::Zigbee, zigbee_config).await;
        assert!(result.is_ok());
    }

    #[tokio::test]
    async fn test_device_discovery() {
        let bridge = ProtocolBridge::new().await.unwrap();
        bridge.initialize().await.unwrap();

        // Add Zigbee protocol
        let zigbee_config = serde_json::json!({
            "channel": 11,
            "pan_id": 0x1234
        });
        bridge.add_protocol(Protocol::Zigbee, zigbee_config).await.unwrap();

        let devices = bridge.discover_all_devices().await.unwrap();
        // Note: This will be empty in tests since we're using mock controllers
        // In integration tests with real controllers, this would return actual devices
    }
}