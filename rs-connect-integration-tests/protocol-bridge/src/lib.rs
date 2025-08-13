//! RS Connect Protocol Bridge
//! 
//! High-performance, AI-powered protocol bridge for unified smart home device control
//! across Zigbee, Z-Wave, Matter, Thread, WiFi, and proprietary protocols.

pub mod bridge;
pub mod protocols;
pub mod translation;
pub mod automation;
pub mod device;
pub mod error;
pub mod ai;
pub mod config;

pub use bridge::ProtocolBridge;
pub use error::{BridgeError, Result};
pub use device::{Device, DeviceCommand, DeviceState, DeviceCapability};
pub use protocols::Protocol;
pub use automation::{Automation, AutomationAction, AutomationTrigger};

/// Re-export commonly used types
pub mod prelude {
    pub use crate::bridge::ProtocolBridge;
    pub use crate::error::{BridgeError, Result};
    pub use crate::device::{Device, DeviceCommand, DeviceState};
    pub use crate::protocols::Protocol;
    pub use crate::automation::{Automation, AutomationEngine};
    pub use crate::translation::AIProtocolTranslator;
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[tokio::test]
    async fn test_protocol_bridge_creation() {
        let bridge = ProtocolBridge::new().await.unwrap();
        assert!(bridge.is_initialized());
    }
}