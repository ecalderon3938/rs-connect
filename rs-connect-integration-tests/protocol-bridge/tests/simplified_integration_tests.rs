//! Simplified integration tests for Protocol Bridge
//! 
//! These tests verify basic functionality without requiring complex mock setups.

use protocol_bridge::bridge::ProtocolBridge;
use protocol_bridge::config::Config;
use protocol_bridge::device::{CommandType, Device, DeviceCommand, Protocol};
use protocol_bridge::protocols::ProtocolControllerFactory;
use std::collections::HashMap;
use uuid::Uuid;

#[tokio::test]
async fn test_bridge_creation_and_initialization() {
    let config = Config::default();
    let bridge_result = ProtocolBridge::new(config.bridge).await;
    
    assert!(bridge_result.is_ok());
    let mut bridge = bridge_result.unwrap();
    
    let init_result = bridge.initialize().await;
    assert!(init_result.is_ok());
    
    let shutdown_result = bridge.shutdown().await;
    assert!(shutdown_result.is_ok());
}

#[tokio::test]
async fn test_protocol_controller_factory() {
    let zigbee_config = serde_json::json!({
        "port": "/dev/ttyUSB0",
        "channel": 11,
        "pan_id": "0x1234"
    });
    
    let controller_result = ProtocolControllerFactory::create_controller(
        Protocol::Zigbee, 
        zigbee_config
    );
    assert!(controller_result.is_ok());
    
    let controller = controller_result.unwrap();
    assert_eq!(controller.protocol(), Protocol::Zigbee);
    assert!(!controller.is_initialized()); // Should not be initialized yet
}

#[tokio::test]
async fn test_device_creation_and_validation() {
    let device = Device::new(
        "Test Device".to_string(),
        Protocol::Zigbee,
        "light".to_string(),
        "Philips".to_string(),
        "Hue Bulb".to_string(),
    );
    
    assert_eq!(device.name, "Test Device");
    assert_eq!(device.protocol, Protocol::Zigbee);
    assert_eq!(device.device_type, "light");
    assert_eq!(device.manufacturer, "Philips");
    assert_eq!(device.model, "Hue Bulb");
    assert!(device.state.online); // Default state should be online
}

#[tokio::test]
async fn test_device_command_creation_and_validation() {
    let device_id = Uuid::new_v4();
    
    // Test OnOff command
    let on_command = DeviceCommand::new(device_id, CommandType::OnOff { value: true });
    assert!(on_command.validate().is_ok());
    assert_eq!(on_command.device_id, device_id);
    
    // Test Brightness command
    let brightness_command = DeviceCommand::new(
        device_id, 
        CommandType::Brightness { value: 75.0 }
    );
    assert!(brightness_command.validate().is_ok());
    
    // Test Temperature command
    let temp_command = DeviceCommand::new(
        device_id,
        CommandType::Temperature { celsius: 21.5 }
    );
    assert!(temp_command.validate().is_ok());
    
    // Test Color command
    let color_command = DeviceCommand::new(
        device_id,
        CommandType::Color { hue: 180, saturation: 100 }
    );
    assert!(color_command.validate().is_ok());
}

#[tokio::test]
async fn test_protocol_enumeration() {
    // Test that all protocol variants can be created
    let protocols = vec![
        Protocol::Zigbee,
        Protocol::ZWave,
        Protocol::Matter,
        Protocol::Thread,
        Protocol::WiFi,
        Protocol::Proprietary("CustomVendor".to_string()),
    ];
    
    for protocol in protocols {
        match protocol {
            Protocol::Zigbee => assert_eq!(format!("{:?}", protocol), "Zigbee"),
            Protocol::ZWave => assert_eq!(format!("{:?}", protocol), "ZWave"),
            Protocol::Matter => assert_eq!(format!("{:?}", protocol), "Matter"),
            Protocol::Thread => assert_eq!(format!("{:?}", protocol), "Thread"),
            Protocol::WiFi => assert_eq!(format!("{:?}", protocol), "WiFi"),
            Protocol::Proprietary(ref vendor) => {
                assert_eq!(vendor, "CustomVendor");
            }
        }
    }
}

#[tokio::test]
async fn test_ai_translator_configuration() {
    use protocol_bridge::ai::translator::TranslatorConfig;
    
    let config = TranslatorConfig::default();
    assert!(config.enable_translation);
    assert!(config.enable_caching);
    assert!(config.enable_learning);
    assert!(config.cache_size > 0);
    assert!(config.model_update_interval_ms > 0);
}

#[tokio::test]
async fn test_automation_configuration() {
    use protocol_bridge::automation::AutomationConfig;
    
    let config = AutomationConfig::default();
    assert!(config.enable_automations);
    assert!(config.enable_scheduling);
    assert!(config.enable_conditions);
    assert!(config.max_concurrent_automations > 0);
    assert!(config.automation_timeout_ms > 0);
}

#[tokio::test]
async fn test_error_handling() {
    use protocol_bridge::error::BridgeError;
    
    // Test error creation and formatting
    let device_not_found = BridgeError::DeviceNotFound {
        device_id: "test-device-123".to_string(),
    };
    
    let error_string = format!("{}", device_not_found);
    assert!(error_string.contains("Device not found"));
    assert!(error_string.contains("test-device-123"));
    
    // Test protocol error
    let protocol_error = BridgeError::Protocol("Test protocol error".to_string());
    let protocol_error_string = format!("{}", protocol_error);
    assert!(protocol_error_string.contains("Protocol error"));
    
    // Test translation error
    let translation_error = BridgeError::Translation {
        source: "Zigbee".to_string(),
        target: "Matter".to_string(),
        reason: "Incompatible command type".to_string(),
    };
    let translation_error_string = format!("{}", translation_error);
    assert!(translation_error_string.contains("Translation"));
    assert!(translation_error_string.contains("Zigbee"));
    assert!(translation_error_string.contains("Matter"));
}

#[tokio::test]
async fn test_configuration_loading() {
    let config = Config::default();
    
    // Test bridge configuration
    assert_eq!(config.bridge.max_concurrent_commands, 1000);
    assert_eq!(config.bridge.command_timeout_ms, 30000);
    assert!(config.bridge.enable_cross_protocol_automation);
    assert!(config.bridge.enable_ai_translation);
    assert!(config.bridge.enable_device_learning);
    
    // Test logging configuration
    assert_eq!(config.logging.level, "info");
    
    // Test server configuration
    assert_eq!(config.server.host, "127.0.0.1");
    assert_eq!(config.server.port, 8080);
    assert!(!config.server.enable_tls);
}

#[tokio::test]
async fn test_concurrent_operations() {
    // Test that multiple device commands can be created concurrently
    let device_id = Uuid::new_v4();
    
    let futures = (0..10).map(|i| {
        let device_id = device_id.clone();
        tokio::spawn(async move {
            DeviceCommand::new(
                device_id,
                CommandType::Brightness { value: (i * 10) as f32 }
            )
        })
    });
    
    let results = futures::future::try_join_all(futures).await;
    assert!(results.is_ok());
    
    let commands = results.unwrap();
    assert_eq!(commands.len(), 10);
    
    // Verify each command is unique and valid
    for (i, command) in commands.iter().enumerate() {
        assert!(command.validate().is_ok());
        if let CommandType::Brightness { value } = &command.command_type {
            assert_eq!(*value, (i * 10) as f32);
        } else {
            panic!("Expected brightness command");
        }
    }
}

#[tokio::test]
async fn test_protocol_utilities() {
    use protocol_bridge::protocols::utils;
    
    // Test percentage conversions
    assert_eq!(utils::percentage_to_range(0, 255), 0);
    assert_eq!(utils::percentage_to_range(50, 255), 128);
    assert_eq!(utils::percentage_to_range(100, 255), 255);
    
    assert_eq!(utils::range_to_percentage(0, 255), 0);
    assert_eq!(utils::range_to_percentage(128, 255), 50);
    assert_eq!(utils::range_to_percentage(255, 255), 100);
    
    // Test temperature conversions
    assert_eq!(utils::celsius_to_centidegrees(25.5), 2550);
    assert_eq!(utils::centidegrees_to_celsius(2550), 25.5);
    
    // Test color temperature conversions
    assert_eq!(utils::kelvin_to_mireds(4000), 250);
    assert_eq!(utils::mireds_to_kelvin(250), 4000);
    
    // Test degree conversions
    assert_eq!(utils::degrees_to_range(180, 360), 180);
    assert_eq!(utils::range_to_degrees(180, 360), 180);
}

#[cfg(test)]
mod performance_tests {
    use super::*;
    use std::time::Instant;
    
    #[tokio::test]
    async fn test_device_creation_performance() {
        let start = Instant::now();
        
        for i in 0..1000 {
            let _device = Device::new(
                format!("Device {}", i),
                Protocol::Zigbee,
                "sensor".to_string(),
                "TestVendor".to_string(),
                "TestModel".to_string(),
            );
        }
        
        let duration = start.elapsed();
        println!("Created 1000 devices in: {:?}", duration);
        
        // Should complete in under 100ms
        assert!(duration.as_millis() < 100);
    }
    
    #[tokio::test]
    async fn test_command_creation_performance() {
        let device_id = Uuid::new_v4();
        let start = Instant::now();
        
        for i in 0..1000 {
            let _command = DeviceCommand::new(
                device_id,
                CommandType::Brightness { value: (i % 100) as f32 }
            );
        }
        
        let duration = start.elapsed();
        println!("Created 1000 commands in: {:?}", duration);
        
        // Should complete in under 50ms
        assert!(duration.as_millis() < 50);
    }
}