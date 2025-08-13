//! Basic Protocol Bridge Usage Example
//! 
//! This example demonstrates how to use the Protocol Bridge to control
//! devices across different smart home protocols.

use protocol_bridge::bridge::ProtocolBridge;
use protocol_bridge::config::Config;
use protocol_bridge::device::{CommandType, Device, DeviceCommand, Protocol};
use protocol_bridge::protocols::ProtocolControllerFactory;
use std::collections::HashMap;
use tokio::time::{sleep, Duration};
use uuid::Uuid;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Initialize logging
    tracing_subscriber::fmt::init();

    println!("🌉 RS Connect Protocol Bridge - Basic Usage Example");
    println!("==================================================");

    // Step 1: Create and configure the bridge
    println!("\n1. Creating Protocol Bridge...");
    let config = Config::default();
    let mut bridge = ProtocolBridge::new(config.bridge).await?;
    
    // Step 2: Initialize the bridge
    println!("2. Initializing bridge...");
    bridge.initialize().await?;
    println!("   ✅ Bridge initialized successfully");

    // Step 3: Add protocol controllers (in a real scenario, these would be configured)
    println!("\n3. Adding protocol controllers...");
    
    // Add Zigbee controller
    let zigbee_config = serde_json::json!({
        "port": "/dev/ttyUSB0",
        "channel": 11,
        "pan_id": "0x1234"
    });
    let zigbee_controller = ProtocolControllerFactory::create_controller(
        Protocol::Zigbee, 
        zigbee_config
    )?;
    bridge.add_protocol_controller(Protocol::Zigbee, zigbee_controller).await?;
    println!("   ✅ Zigbee controller added");

    // Add Z-Wave controller  
    let zwave_config = serde_json::json!({
        "port": "/dev/ttyACM0",
        "network_key": "0x01,0x02,0x03,0x04,0x05,0x06,0x07,0x08,0x09,0x0A,0x0B,0x0C,0x0D,0x0E,0x0F,0x10"
    });
    let zwave_controller = ProtocolControllerFactory::create_controller(
        Protocol::ZWave, 
        zwave_config
    )?;
    bridge.add_protocol_controller(Protocol::ZWave, zwave_controller).await?;
    println!("   ✅ Z-Wave controller added");

    // Add Matter controller
    let matter_config = serde_json::json!({
        "commissioning_port": 5540,
        "discriminator": 3840,
        "passcode": 20202021
    });
    let matter_controller = ProtocolControllerFactory::create_controller(
        Protocol::Matter, 
        matter_config
    )?;
    bridge.add_protocol_controller(Protocol::Matter, matter_controller).await?;
    println!("   ✅ Matter controller added");

    // Step 4: Discover devices
    println!("\n4. Discovering devices across all protocols...");
    let devices = bridge.discover_all_devices().await?;
    println!("   📡 Found {} devices total", devices.len());
    
    for device in &devices {
        println!("   • {} ({:?}) - {} {}", 
            device.name, 
            device.protocol, 
            device.manufacturer, 
            device.model
        );
    }

    // Step 5: Demonstrate device control
    if !devices.is_empty() {
        println!("\n5. Demonstrating device control...");
        
        // Find a light device
        if let Some(light) = devices.iter().find(|d| d.device_type == "light") {
            println!("   💡 Controlling light: {}", light.name);
            
            // Turn on the light
            let on_command = DeviceCommand::new(light.id, CommandType::OnOff { value: true });
            match bridge.execute_command(light.id, on_command).await {
                Ok(result) => {
                    println!("   ✅ Light turned ON - took {}ms", result.execution_time_ms);
                }
                Err(e) => {
                    println!("   ❌ Failed to turn on light: {}", e);
                }
            }
            
            // Wait a moment
            sleep(Duration::from_millis(500)).await;
            
            // Set brightness
            let brightness_command = DeviceCommand::new(
                light.id, 
                CommandType::Brightness { value: 75.0 }
            );
            match bridge.execute_command(light.id, brightness_command).await {
                Ok(result) => {
                    println!("   ✅ Brightness set to 75% - took {}ms", result.execution_time_ms);
                }
                Err(e) => {
                    println!("   ❌ Failed to set brightness: {}", e);
                }
            }
            
            // Wait a moment
            sleep(Duration::from_millis(500)).await;
            
            // Set color (if supported)
            let color_command = DeviceCommand::new(
                light.id, 
                CommandType::Color { hue: 240, saturation: 100 } // Blue
            );
            match bridge.execute_command(light.id, color_command).await {
                Ok(result) => {
                    println!("   ✅ Color set to blue - took {}ms", result.execution_time_ms);
                }
                Err(e) => {
                    println!("   ℹ️  Color not supported or failed: {}", e);
                }
            }
        }
        
        // Find a switch or sensor
        if let Some(switch) = devices.iter().find(|d| d.device_type == "switch" || d.device_type == "sensor") {
            println!("\n   🔌 Controlling switch/sensor: {}", switch.name);
            
            let on_command = DeviceCommand::new(switch.id, CommandType::OnOff { value: true });
            match bridge.execute_command(switch.id, on_command).await {
                Ok(result) => {
                    println!("   ✅ Device activated - took {}ms", result.execution_time_ms);
                }
                Err(e) => {
                    println!("   ❌ Failed to activate device: {}", e);
                }
            }
        }
    }

    // Step 6: Demonstrate cross-protocol automation
    println!("\n6. Cross-protocol automation example...");
    println!("   (In a real scenario, you would create automations that trigger");
    println!("    actions across different protocols based on conditions)");

    // Example: Create an automation that turns on all lights when motion is detected
    use protocol_bridge::automation::{Automation, AutomationAction, AutomationTrigger};
    
    let mut automation = Automation::new("Motion Activated Lighting".to_string());
    automation = automation.with_trigger(AutomationTrigger::Manual);
    
    // Add actions for each light device
    for device in devices.iter().filter(|d| d.device_type == "light") {
        automation = automation.with_action(AutomationAction::DeviceCommand {
            device_id: device.id,
            command: DeviceCommand::new(device.id, CommandType::OnOff { value: true }),
            delay_ms: Some(100), // Stagger the commands
        });
    }
    
    println!("   📋 Created automation: {}", automation.name);
    println!("   📋 Automation has {} actions", automation.actions.len());

    // Step 7: Show bridge statistics
    println!("\n7. Bridge statistics:");
    if let Ok(stats) = bridge.get_statistics().await {
        println!("   📊 Total controllers: {}", stats.total_controllers);
        println!("   📊 Total devices: {}", stats.total_devices);
        println!("   📊 Commands executed: {}", stats.total_commands_executed);
        println!("   📊 Successful commands: {}", stats.successful_commands);
        println!("   📊 Failed commands: {}", stats.failed_commands);
        println!("   📊 Average command time: {:.2}ms", stats.average_command_time_ms);
    }

    // Step 8: Cleanup
    println!("\n8. Shutting down bridge...");
    bridge.shutdown().await?;
    println!("   ✅ Bridge shutdown complete");

    println!("\n🎉 Example completed successfully!");
    println!("\nThis example demonstrated:");
    println!("• Creating and initializing the Protocol Bridge");
    println!("• Adding multiple protocol controllers (Zigbee, Z-Wave, Matter)");
    println!("• Discovering devices across all protocols");
    println!("• Executing commands on different device types");
    println!("• Creating cross-protocol automations");
    println!("• Monitoring bridge statistics");
    println!("• Proper shutdown and cleanup");

    Ok(())
}