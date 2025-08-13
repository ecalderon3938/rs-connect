//! Protocol-specific implementations

pub mod zigbee;
pub mod zwave;
pub mod matter;
pub mod thread;
pub mod wifi;
pub mod proprietary;

use async_trait::async_trait;
use uuid::Uuid;
use std::sync::Arc;

pub use crate::device::{Protocol, Device, DeviceCommand, CommandResult};
pub use crate::error::{BridgeError, Result};

/// Trait that all protocol controllers must implement
#[async_trait]
pub trait ProtocolController: Send + Sync {
    /// Initialize the protocol controller
    async fn initialize(&mut self) -> Result<()>;
    
    /// Shutdown the protocol controller gracefully
    async fn shutdown(&mut self) -> Result<()>;
    
    /// Get the protocol type this controller handles
    fn protocol(&self) -> Protocol;
    
    /// Discover devices on this protocol's network
    async fn discover_devices(&self) -> Result<Vec<Device>>;
    
    /// Execute a command on a device
    async fn execute_command(&self, device: &Device, command: &DeviceCommand) -> Result<CommandResult>;
    
    /// Read the current state of a device
    async fn read_device_state(&self, device: &Device) -> Result<crate::device::DeviceState>;
    
    /// Check if the controller is initialized and ready
    fn is_initialized(&self) -> bool;
    
    /// Get controller status and metrics
    async fn get_status(&self) -> Result<ControllerStatus>;
    
    /// Handle device state changes from the protocol network
    async fn handle_device_event(&self, event: DeviceEvent) -> Result<()>;
}

#[derive(Debug, Clone)]
pub struct ControllerStatus {
    pub protocol: Protocol,
    pub initialized: bool,
    pub connected: bool,
    pub device_count: usize,
    pub last_discovery: Option<chrono::DateTime<chrono::Utc>>,
    pub error_count: u64,
    pub command_count: u64,
    pub average_response_time_ms: f64,
    pub network_info: Option<NetworkInfo>,
}

#[derive(Debug, Clone)]
pub struct NetworkInfo {
    pub network_id: String,
    pub channel: Option<u8>,
    pub signal_strength: Option<i8>,
    pub node_count: Option<u16>,
    pub topology_info: std::collections::HashMap<String, serde_json::Value>,
}

#[derive(Debug, Clone)]
pub enum DeviceEvent {
    DeviceAdded(Device),
    DeviceRemoved(Uuid),
    DeviceStateChanged(Uuid, crate::device::DeviceState),
    DeviceOnline(Uuid),
    DeviceOffline(Uuid),
    NetworkEvent {
        event_type: String,
        data: serde_json::Value,
    },
}

/// Factory for creating protocol controllers
pub struct ProtocolControllerFactory;

impl ProtocolControllerFactory {
    pub fn create_controller(
        protocol: Protocol,
        config: serde_json::Value,
    ) -> Result<Arc<dyn ProtocolController>> {
        match protocol {
            Protocol::Zigbee => {
                let controller = zigbee::ZigbeeCoordinator::new(config)?;
                Ok(Arc::new(controller))
            }
            Protocol::ZWave => {
                let controller = zwave::ZWaveController::new(config)?;
                Ok(Arc::new(controller))
            }
            Protocol::Matter => {
                let controller = matter::MatterController::new(config)?;
                Ok(Arc::new(controller))
            }
            Protocol::Thread => {
                let controller = thread::ThreadBorderRouter::new(config)?;
                Ok(Arc::new(controller))
            }
            Protocol::WiFi => {
                let controller = wifi::WiFiManager::new(config)?;
                Ok(Arc::new(controller))
            }
            Protocol::Proprietary(vendor) => {
                let controller = proprietary::ProprietaryController::new(vendor, config)?;
                Ok(Arc::new(controller))
            }
        }
    }
}

/// Common utilities for protocol implementations
pub mod utils {
    use super::*;
    
    /// Convert a percentage (0-100) to protocol-specific value range
    pub fn percentage_to_range(percentage: u8, max_value: u16) -> u16 {
        ((percentage as f32 / 100.0) * max_value as f32).round() as u16
    }
    
    /// Convert protocol-specific value to percentage (0-100)
    pub fn range_to_percentage(value: u16, max_value: u16) -> u8 {
        ((value as f32 / max_value as f32) * 100.0).round() as u8
    }
    
    /// Convert degrees (0-360) to protocol-specific value range
    pub fn degrees_to_range(degrees: u16, max_value: u16) -> u16 {
        ((degrees as f32 / 360.0) * max_value as f32).round() as u16
    }
    
    /// Convert protocol-specific value to degrees (0-360)
    pub fn range_to_degrees(value: u16, max_value: u16) -> u16 {
        ((value as f32 / max_value as f32) * 360.0).round() as u16
    }
    
    /// Convert Celsius to centidegrees (used by many protocols)
    pub fn celsius_to_centidegrees(celsius: f32) -> i16 {
        (celsius * 100.0).round() as i16
    }
    
    /// Convert centidegrees to Celsius
    pub fn centidegrees_to_celsius(centidegrees: i16) -> f32 {
        centidegrees as f32 / 100.0
    }
    
    /// Convert Kelvin to mireds (micro reciprocal degrees)
    pub fn kelvin_to_mireds(kelvin: u16) -> u16 {
        (1_000_000 / kelvin as u32) as u16
    }
    
    /// Convert mireds to Kelvin
    pub fn mireds_to_kelvin(mireds: u16) -> u16 {
        (1_000_000 / mireds as u32) as u16
    }
}

#[cfg(test)]
mod tests {
    use super::utils::*;

    #[test]
    fn test_percentage_conversion() {
        assert_eq!(percentage_to_range(0, 255), 0);
        assert_eq!(percentage_to_range(50, 255), 128);
        assert_eq!(percentage_to_range(100, 255), 255);
        
        assert_eq!(range_to_percentage(0, 255), 0);
        assert_eq!(range_to_percentage(128, 255), 50);
        assert_eq!(range_to_percentage(255, 255), 100);
    }
    
    #[test]
    fn test_temperature_conversion() {
        assert_eq!(celsius_to_centidegrees(25.5), 2550);
        assert_eq!(centidegrees_to_celsius(2550), 25.5);
    }
    
    #[test]
    fn test_color_temperature_conversion() {
        assert_eq!(kelvin_to_mireds(4000), 250);
        assert_eq!(mireds_to_kelvin(250), 4000);
    }
}