//! Integration tests for Protocol Bridge
//! 
//! These tests verify the complete functionality of the Protocol Bridge system,
//! including cross-protocol communication, AI translation, and automation execution.

use protocol_bridge::ai::translator::{AIProtocolTranslator, TranslatorConfig};
use protocol_bridge::automation::engine::AutomationEngine;
use protocol_bridge::automation::{
    Automation, AutomationAction, AutomationConfig, AutomationExecutor, AutomationTrigger,
};
use protocol_bridge::bridge::ProtocolBridge;
use protocol_bridge::config::Config;
use protocol_bridge::device::{
    CommandResult, CommandType, Device, DeviceCommand, DeviceState, Protocol,
};
use protocol_bridge::error::Result;
use protocol_bridge::protocols::ProtocolController;
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;
use uuid::Uuid;

/// Mock protocol controller for testing
#[derive(Debug)]
struct MockProtocolController {
    protocol: Protocol,
    devices: Arc<RwLock<HashMap<Uuid, Device>>>,
    command_results: Arc<RwLock<Vec<CommandResult>>>,
}

impl MockProtocolController {
    fn new(protocol: Protocol) -> Self {
        Self {
            protocol,
            devices: Arc::new(RwLock::new(HashMap::new())),
            command_results: Arc::new(RwLock::new(Vec::new())),
        }
    }

    async fn add_mock_device(&self, device: Device) {
        self.devices.write().await.insert(device.id, device);
    }

    async fn get_command_history(&self) -> Vec<CommandResult> {
        self.command_results.read().await.clone()
    }
}

#[async_trait::async_trait]
impl ProtocolController for MockProtocolController {
    async fn initialize(&mut self) -> Result<()> {
        Ok(())
    }

    async fn shutdown(&mut self) -> Result<()> {
        Ok(())
    }

    fn protocol(&self) -> Protocol {
        self.protocol.clone()
    }

    async fn discover_devices(&self) -> Result<Vec<Device>> {
        Ok(self.devices.read().await.values().cloned().collect())
    }

    async fn execute_command(&self, device: &Device, command: &DeviceCommand) -> Result<CommandResult> {
        let mut new_state = device.state.clone();

        // Simulate command execution effects on device state
        match &command.command_type {
            CommandType::OnOff { value } => {
                new_state.on = Some(*value);
            }
            CommandType::Brightness { value } => {
                new_state.brightness = Some(*value);
            }
            CommandType::Temperature { celsius } => {
                new_state.temperature = Some(*celsius);
            }
            CommandType::Color { hue, saturation } => {
                new_state.hue = Some(*hue);
                new_state.saturation = Some(*saturation);
            }
            CommandType::Position { value } => {
                new_state.position = Some(*value);
            }
            CommandType::Lock { locked } => {
                new_state.locked = Some(*locked);
            }
            CommandType::Custom { .. } => {
                // Custom commands don't modify standard state fields
            }
        }

        let result = CommandResult {
            command_id: command.id,
            device_id: device.id,
            success: true,
            new_state: Some(new_state.clone()),
            error: None,
            execution_time_ms: 50, // Mock execution time
            completed_at: chrono::Utc::now(),
        };

        // Update device state
        if let Some(mut stored_device) = self.devices.write().await.get_mut(&device.id) {
            stored_device.state = new_state;
        }

        // Record command execution
        self.command_results.write().await.push(result.clone());

        Ok(result)
    }

    async fn read_device_state(&self, device: &Device) -> Result<protocol_bridge::device::DeviceState> {
        self.devices
            .read()
            .await
            .get(&device.id)
            .map(|d| d.state.clone())
            .ok_or_else(|| protocol_bridge::error::BridgeError::DeviceNotFound {
                device_id: device.id.to_string(),
            })
    }

    fn is_initialized(&self) -> bool {
        true
    }

    async fn get_status(&self) -> Result<protocol_bridge::protocols::ControllerStatus> {
        let device_count = self.devices.read().await.len();
        Ok(protocol_bridge::protocols::ControllerStatus {
            protocol: self.protocol.clone(),
            initialized: true,
            connected: true,
            device_count,
            last_discovery: Some(chrono::Utc::now()),
            error_count: 0,
            command_count: self.command_results.read().await.len() as u64,
            average_response_time_ms: 50.0,
            network_info: None,
        })
    }

    async fn handle_device_event(&self, _event: protocol_bridge::protocols::DeviceEvent) -> Result<()> {
        Ok(())
    }
}

/// Mock automation executor for testing
struct MockAutomationExecutor {
    bridge: Arc<ProtocolBridge>,
}

impl MockAutomationExecutor {
    fn new(bridge: Arc<ProtocolBridge>) -> Self {
        Self { bridge }
    }
}

#[async_trait::async_trait]
impl AutomationExecutor for MockAutomationExecutor {
    async fn execute_device_command(&self, device_id: Uuid, command: DeviceCommand) -> Result<CommandResult> {
        self.bridge.execute_device_command(device_id, command).await
    }

    async fn get_device_state(&self, device_id: Uuid) -> Result<DeviceState> {
        self.bridge.get_device_state(device_id).await
    }

    async fn get_devices_by_criteria(&self, criteria: HashMap<String, serde_json::Value>) -> Result<Vec<Device>> {
        // Simple implementation for testing - return all devices
        Ok(self.bridge.get_all_devices().await.unwrap_or_default())
    }
}

async fn create_test_bridge() -> Arc<ProtocolBridge> {
    let config = Config::default();
    let mut bridge = ProtocolBridge::new(config.clone()).await.unwrap();

    // Add mock protocol controllers
    let zigbee_controller = Arc::new(MockProtocolController::new(Protocol::Zigbee)) as Arc<dyn ProtocolController>;
    let zwave_controller = Arc::new(MockProtocolController::new(Protocol::ZWave)) as Arc<dyn ProtocolController>;
    let matter_controller = Arc::new(MockProtocolController::new(Protocol::Matter)) as Arc<dyn ProtocolController>;

    bridge.add_protocol_controller(Protocol::Zigbee, zigbee_controller).await.unwrap();
    bridge.add_protocol_controller(Protocol::ZWave, zwave_controller).await.unwrap();
    bridge.add_protocol_controller(Protocol::Matter, matter_controller).await.unwrap();

    bridge.initialize().await.unwrap();

    Arc::new(bridge)
}

async fn create_test_devices(bridge: &ProtocolBridge) -> (Uuid, Uuid, Uuid) {
    // Create test devices for different protocols
    let zigbee_light = Device::new(
        "Zigbee Light".to_string(),
        Protocol::Zigbee,
        "light".to_string(),
        "Philips".to_string(),
        "Hue Bulb".to_string(),
    );
    let zigbee_light_id = zigbee_light.id;

    let zwave_switch = Device::new(
        "Z-Wave Switch".to_string(),
        Protocol::ZWave,
        "switch".to_string(),
        "GE".to_string(),
        "Smart Switch".to_string(),
    );
    let zwave_switch_id = zwave_switch.id;

    let matter_sensor = Device::new(
        "Matter Sensor".to_string(),
        Protocol::Matter,
        "sensor".to_string(),
        "Eve".to_string(),
        "Motion Sensor".to_string(),
    );
    let matter_sensor_id = matter_sensor.id;

    // Add devices to their respective controllers
    if let Some(zigbee_controller) = bridge.get_protocol_controller(&Protocol::Zigbee).await {
        if let Some(mock_controller) = zigbee_controller.as_any().downcast_ref::<MockProtocolController>() {
            mock_controller.add_mock_device(zigbee_light).await;
        }
    }

    if let Some(zwave_controller) = bridge.get_protocol_controller(&Protocol::ZWave).await {
        if let Some(mock_controller) = zwave_controller.as_any().downcast_ref::<MockProtocolController>() {
            mock_controller.add_mock_device(zwave_switch).await;
        }
    }

    if let Some(matter_controller) = bridge.get_protocol_controller(&Protocol::Matter).await {
        if let Some(mock_controller) = matter_controller.as_any().downcast_ref::<MockProtocolController>() {
            mock_controller.add_mock_device(matter_sensor).await;
        }
    }

    (zigbee_light_id, zwave_switch_id, matter_sensor_id)
}

#[tokio::test]
async fn test_protocol_bridge_initialization() {
    let bridge = create_test_bridge().await;
    
    // Verify bridge is properly initialized
    let stats = bridge.get_statistics().await.unwrap();
    assert_eq!(stats.total_controllers, 3);
    assert_eq!(stats.active_protocols.len(), 3);
    assert!(stats.active_protocols.contains(&Protocol::Zigbee));
    assert!(stats.active_protocols.contains(&Protocol::ZWave));
    assert!(stats.active_protocols.contains(&Protocol::Matter));
}

#[tokio::test]
async fn test_device_discovery_across_protocols() {
    let bridge = create_test_bridge().await;
    let (_zigbee_light_id, _zwave_switch_id, _matter_sensor_id) = create_test_devices(&bridge).await;

    // Test device discovery
    let all_devices = bridge.discover_all_devices().await.unwrap();
    assert_eq!(all_devices.len(), 3);

    // Verify devices from different protocols are discovered
    let protocols: Vec<Protocol> = all_devices.iter().map(|d| d.protocol.clone()).collect();
    assert!(protocols.contains(&Protocol::Zigbee));
    assert!(protocols.contains(&Protocol::ZWave));
    assert!(protocols.contains(&Protocol::Matter));
}

#[tokio::test]
async fn test_cross_protocol_command_execution() {
    let bridge = create_test_bridge().await;
    let (zigbee_light_id, zwave_switch_id, _matter_sensor_id) = create_test_devices(&bridge).await;

    // Test Zigbee light control
    let zigbee_command = DeviceCommand::new(
        zigbee_light_id,
        CommandType::OnOff { value: true },
    );
    let zigbee_result = bridge.execute_device_command(zigbee_light_id, zigbee_command).await;
    assert!(zigbee_result.is_ok());
    let result = zigbee_result.unwrap();
    assert!(result.success);
    assert!(result.new_state.is_some());
    assert_eq!(result.new_state.unwrap().on, Some(true));

    // Test Z-Wave switch control
    let zwave_command = DeviceCommand::new(
        zwave_switch_id,
        CommandType::OnOff { value: false },
    );
    let zwave_result = bridge.execute_device_command(zwave_switch_id, zwave_command).await;
    assert!(zwave_result.is_ok());
    let result = zwave_result.unwrap();
    assert!(result.success);
    assert!(result.new_state.is_some());
    assert_eq!(result.new_state.unwrap().on, Some(false));
}

#[tokio::test]
async fn test_ai_protocol_translation() {
    let bridge = create_test_bridge().await;
    let (zigbee_light_id, _zwave_switch_id, _matter_sensor_id) = create_test_devices(&bridge).await;

    // Test AI-powered command translation
    let source_command = DeviceCommand::new(
        zigbee_light_id,
        CommandType::Brightness { value: 80 },
    );

    let translation_result = bridge.translate_command(
        Protocol::Zigbee,
        Protocol::Matter,
        &source_command,
    ).await;

    assert!(translation_result.is_ok());
    let translated_command = translation_result.unwrap();
    
    // Verify the translated command maintains the essence of the original
    match translated_command.command_type {
        CommandType::Brightness { value } => {
            assert!((value - 80.0).abs() < 5.0); // Allow for small translation variations
        }
        _ => panic!("Expected brightness command after translation"),
    }
}

#[tokio::test]
async fn test_cross_protocol_automation() {
    let bridge = create_test_bridge().await;
    let (zigbee_light_id, zwave_switch_id, _matter_sensor_id) = create_test_devices(&bridge).await;

    let executor = Arc::new(MockAutomationExecutor::new(bridge.clone()));

    // Create a cross-protocol automation
    let automation = Automation::new("Cross-Protocol Test".to_string())
        .with_trigger(AutomationTrigger::Manual)
        .with_action(AutomationAction::DeviceCommand {
            device_id: zigbee_light_id,
            command: DeviceCommand::new(
                zigbee_light_id,
                CommandType::OnOff { value: true },
            ),
            delay_ms: None,
        })
        .with_action(AutomationAction::DeviceCommand {
            device_id: zwave_switch_id,
            command: DeviceCommand::new(
                zwave_switch_id,
                CommandType::OnOff { value: true },
            ),
            delay_ms: Some(100), // Small delay between commands
        });

    // Execute the automation
    let automation_result = bridge.execute_automation(&automation, executor.as_ref()).await;
    assert!(automation_result.is_ok());

    let action_results = automation_result.unwrap();
    assert_eq!(action_results.len(), 2);
    assert!(action_results[0].success);
    assert!(action_results[1].success);

    // Verify device states were updated
    let zigbee_state = bridge.get_device_state(zigbee_light_id).await.unwrap();
    assert_eq!(zigbee_state.on, Some(true));

    let zwave_state = bridge.get_device_state(zwave_switch_id).await.unwrap();
    assert_eq!(zwave_state.on, Some(true));
}

#[tokio::test]
async fn test_automation_engine_integration() {
    let config = AutomationConfig::default();
    let mut engine = AutomationEngine::new(config);
    engine.initialize().await.unwrap();

    let bridge = create_test_bridge().await;
    let (zigbee_light_id, _zwave_switch_id, _matter_sensor_id) = create_test_devices(&bridge).await;
    let executor = Arc::new(MockAutomationExecutor::new(bridge.clone()));

    // Register an automation with the engine
    let automation = Automation::new("Engine Test".to_string())
        .with_trigger(AutomationTrigger::Manual)
        .with_action(AutomationAction::DeviceCommand {
            device_id: zigbee_light_id,
            command: DeviceCommand::new(
                zigbee_light_id,
                CommandType::Brightness { value: 50.0 },
            ),
            delay_ms: None,
        });

    let automation_id = automation.id;
    engine.register_automation(automation).await.unwrap();

    // Trigger the automation
    let result = engine.trigger_automation(automation_id, executor.as_ref(), None).await;
    assert!(result.is_ok());

    let action_results = result.unwrap();
    assert_eq!(action_results.len(), 1);
    assert!(action_results[0].success);

    // Verify device state was updated
    let device_state = bridge.get_device_state(zigbee_light_id).await.unwrap();
    assert_eq!(device_state.brightness, Some(50.0));

    // Get and verify engine statistics
    let stats = engine.get_statistics().await;
    assert_eq!(stats.total_automations, 1);
    assert_eq!(stats.enabled_automations, 1);
    assert!(stats.total_executions > 0);
    assert!(stats.successful_executions > 0);
}

#[tokio::test]
async fn test_concurrent_command_execution() {
    let bridge = create_test_bridge().await;
    let (zigbee_light_id, zwave_switch_id, _matter_sensor_id) = create_test_devices(&bridge).await;

    // Execute multiple commands concurrently
    let futures = vec![
        bridge.execute_device_command(
            zigbee_light_id,
            DeviceCommand::new(zigbee_light_id, CommandType::OnOff { value: true }),
        ),
        bridge.execute_device_command(
            zigbee_light_id,
            DeviceCommand::new(zigbee_light_id, CommandType::Brightness { value: 75.0 }),
        ),
        bridge.execute_device_command(
            zwave_switch_id,
            DeviceCommand::new(zwave_switch_id, CommandType::OnOff { value: true }),
        ),
    ];

    let results = futures::future::try_join_all(futures).await;
    assert!(results.is_ok());

    let command_results = results.unwrap();
    assert_eq!(command_results.len(), 3);
    assert!(command_results.iter().all(|r| r.success));
}

#[tokio::test]
async fn test_error_handling_and_recovery() {
    let bridge = create_test_bridge().await;
    let non_existent_device_id = Uuid::new_v4();

    // Test command execution on non-existent device
    let command = DeviceCommand::new(
        non_existent_device_id,
        CommandType::OnOff { value: true },
    );
    let result = bridge.execute_device_command(non_existent_device_id, command).await;
    assert!(result.is_err());

    // Test state retrieval for non-existent device
    let state_result = bridge.get_device_state(non_existent_device_id).await;
    assert!(state_result.is_err());

    // Verify bridge is still functional after errors
    let (_zigbee_light_id, zwave_switch_id, _matter_sensor_id) = create_test_devices(&bridge).await;
    let valid_command = DeviceCommand::new(
        zwave_switch_id,
        CommandType::OnOff { value: true },
    );
    let recovery_result = bridge.execute_device_command(zwave_switch_id, valid_command).await;
    assert!(recovery_result.is_ok());
}

#[tokio::test]
async fn test_bridge_statistics_and_monitoring() {
    let bridge = create_test_bridge().await;
    let (zigbee_light_id, zwave_switch_id, _matter_sensor_id) = create_test_devices(&bridge).await;

    // Execute some commands to generate statistics
    let command1 = DeviceCommand::new(zigbee_light_id, CommandType::OnOff { value: true });
    let command2 = DeviceCommand::new(zwave_switch_id, CommandType::OnOff { value: false });

    let _result1 = bridge.execute_device_command(zigbee_light_id, command1).await;
    let _result2 = bridge.execute_device_command(zwave_switch_id, command2).await;

    // Get statistics
    let stats = bridge.get_statistics().await.unwrap();
    
    assert_eq!(stats.total_controllers, 3);
    assert!(stats.total_commands_executed >= 2);
    assert!(stats.successful_commands >= 2);
    assert_eq!(stats.failed_commands, 0);
    assert!(stats.average_command_time_ms > 0.0);
    assert!(!stats.active_protocols.is_empty());
}

#[tokio::test]
async fn test_bridge_shutdown_and_cleanup() {
    let bridge = create_test_bridge().await;
    let (_zigbee_light_id, _zwave_switch_id, _matter_sensor_id) = create_test_devices(&bridge).await;

    // Verify bridge is operational
    let initial_stats = bridge.get_statistics().await.unwrap();
    assert!(initial_stats.total_controllers > 0);

    // Shutdown the bridge
    let shutdown_result = bridge.shutdown().await;
    assert!(shutdown_result.is_ok());

    // Verify controllers are properly shutdown
    // (In a real implementation, you might check that background tasks are stopped,
    // resources are cleaned up, etc.)
    println!("Bridge shutdown completed successfully");
}