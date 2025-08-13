//! Device modeling and command structures

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use uuid::Uuid;
use chrono::{DateTime, Utc};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum Protocol {
    Zigbee,
    ZWave,
    Matter,
    Thread,
    WiFi,
    Proprietary(String), // e.g., Proprietary("Tuya")
}

impl Protocol {
    pub fn as_str(&self) -> &str {
        match self {
            Protocol::Zigbee => "zigbee",
            Protocol::ZWave => "zwave",
            Protocol::Matter => "matter",
            Protocol::Thread => "thread",
            Protocol::WiFi => "wifi",
            Protocol::Proprietary(vendor) => vendor,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum DeviceCapability {
    OnOff,
    Brightness,
    Color,
    ColorTemperature,
    Thermostat,
    Lock,
    Sensor(SensorType),
    Position, // For blinds, curtains
    FanSpeed,
    Volume,
    Scene,
    Identify,
    Custom(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum SensorType {
    Temperature,
    Humidity,
    Motion,
    Contact,
    Light,
    Pressure,
    Vibration,
    Air,
    Water,
    Smoke,
    Custom(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Device {
    pub id: Uuid,
    pub name: String,
    pub protocol: Protocol,
    pub device_type: String,
    pub manufacturer: String,
    pub model: String,
    pub capabilities: Vec<DeviceCapability>,
    pub state: DeviceState,
    pub metadata: DeviceMetadata,
    pub created_at: DateTime<Utc>,
    pub last_seen: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceMetadata {
    pub firmware_version: Option<String>,
    pub hardware_version: Option<String>,
    pub network_address: Option<String>,
    pub signal_strength: Option<i8>, // RSSI
    pub battery_level: Option<u8>,   // 0-100%
    pub protocol_data: HashMap<String, serde_json::Value>,
    pub room: Option<String>,
    pub zone: Option<String>,
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct DeviceState {
    pub online: bool,
    pub on: Option<bool>,
    pub brightness: Option<u8>,      // 0-100%
    pub hue: Option<u16>,           // 0-360°
    pub saturation: Option<u8>,     // 0-100%
    pub color_temperature: Option<u16>, // Kelvin
    pub temperature: Option<f32>,   // Celsius
    pub humidity: Option<u8>,       // 0-100%
    pub position: Option<u8>,       // 0-100%
    pub locked: Option<bool>,
    pub motion_detected: Option<bool>,
    pub contact_open: Option<bool>,
    pub custom_state: HashMap<String, serde_json::Value>,
    pub last_updated: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceCommand {
    pub id: Uuid,
    pub device_id: Uuid,
    pub command_type: CommandType,
    pub parameters: HashMap<String, serde_json::Value>,
    pub priority: CommandPriority,
    pub timeout_ms: Option<u64>,
    pub retry_count: Option<u8>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum CommandType {
    OnOff { value: bool },
    Brightness { value: u8 }, // 0-100%
    Color {
        hue: Option<u16>,        // 0-360°
        saturation: Option<u8>,  // 0-100%
        brightness: Option<u8>,  // 0-100%
    },
    ColorTemperature { value: u16 }, // Kelvin
    Thermostat {
        setpoint: Option<f32>,
        mode: Option<ThermostatMode>,
    },
    Position { value: u8 }, // 0-100%
    Lock { locked: bool },
    Scene {
        action: SceneAction,
        scene_id: u16,
        group_id: Option<u16>,
    },
    Identify { duration: u8 }, // seconds
    ReadState,
    Custom {
        command: String,
        payload: serde_json::Value,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ThermostatMode {
    Off,
    Heat,
    Cool,
    Auto,
    EmergencyHeat,
    FanOnly,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum SceneAction {
    Recall,
    Store,
    Remove,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord)]
pub enum CommandPriority {
    Low = 1,
    Normal = 2,
    High = 3,
    Critical = 4,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommandResult {
    pub command_id: Uuid,
    pub device_id: Uuid,
    pub success: bool,
    pub new_state: Option<DeviceState>,
    pub error: Option<String>,
    pub execution_time_ms: u64,
    pub completed_at: DateTime<Utc>,
}

impl Device {
    pub fn new(
        name: String,
        protocol: Protocol,
        device_type: String,
        manufacturer: String,
        model: String,
    ) -> Self {
        let now = Utc::now();
        
        Self {
            id: Uuid::new_v4(),
            name,
            protocol,
            device_type,
            manufacturer,
            model,
            capabilities: Vec::new(),
            state: DeviceState::default(),
            metadata: DeviceMetadata {
                firmware_version: None,
                hardware_version: None,
                network_address: None,
                signal_strength: None,
                battery_level: None,
                protocol_data: HashMap::new(),
                room: None,
                zone: None,
                tags: Vec::new(),
            },
            created_at: now,
            last_seen: now,
        }
    }

    pub fn supports_capability(&self, capability: &DeviceCapability) -> bool {
        self.capabilities.iter().any(|cap| {
            match (cap, capability) {
                (DeviceCapability::Sensor(t1), DeviceCapability::Sensor(t2)) => t1 == t2,
                _ => cap == capability,
            }
        })
    }

    pub fn update_state(&mut self, new_state: DeviceState) {
        self.state = new_state;
        self.last_seen = Utc::now();
    }

    pub fn is_online(&self) -> bool {
        self.state.online && 
        (Utc::now() - self.last_seen).num_seconds() < 300 // 5 minutes
    }

    pub fn get_protocol_data<T>(&self, key: &str) -> Option<T>
    where
        T: serde::de::DeserializeOwned,
    {
        self.metadata
            .protocol_data
            .get(key)
            .and_then(|v| serde_json::from_value(v.clone()).ok())
    }

    pub fn set_protocol_data<T>(&mut self, key: String, value: T)
    where
        T: Serialize,
    {
        if let Ok(json_value) = serde_json::to_value(value) {
            self.metadata.protocol_data.insert(key, json_value);
        }
    }
}

impl DeviceCommand {
    pub fn new(device_id: Uuid, command_type: CommandType) -> Self {
        Self {
            id: Uuid::new_v4(),
            device_id,
            command_type,
            parameters: HashMap::new(),
            priority: CommandPriority::Normal,
            timeout_ms: Some(10000), // 10 seconds
            retry_count: Some(3),
            created_at: Utc::now(),
        }
    }

    pub fn with_priority(mut self, priority: CommandPriority) -> Self {
        self.priority = priority;
        self
    }

    pub fn with_timeout(mut self, timeout_ms: u64) -> Self {
        self.timeout_ms = Some(timeout_ms);
        self
    }

    pub fn with_retry_count(mut self, count: u8) -> Self {
        self.retry_count = Some(count);
        self
    }

    pub fn with_parameter<T>(mut self, key: String, value: T) -> Self
    where
        T: Serialize,
    {
        if let Ok(json_value) = serde_json::to_value(value) {
            self.parameters.insert(key, json_value);
        }
        self
    }

    pub fn validate(&self) -> Result<(), crate::error::BridgeError> {
        use crate::error::BridgeError;

        match &self.command_type {
            CommandType::Brightness { value } => {
                if *value > 100 {
                    return Err(BridgeError::CommandValidation {
                        reason: "Brightness value must be 0-100".to_string(),
                    });
                }
            }
            CommandType::Color { hue, saturation, brightness } => {
                if let Some(h) = hue {
                    if *h > 360 {
                        return Err(BridgeError::CommandValidation {
                            reason: "Hue value must be 0-360".to_string(),
                        });
                    }
                }
                if let Some(s) = saturation {
                    if *s > 100 {
                        return Err(BridgeError::CommandValidation {
                            reason: "Saturation value must be 0-100".to_string(),
                        });
                    }
                }
                if let Some(b) = brightness {
                    if *b > 100 {
                        return Err(BridgeError::CommandValidation {
                            reason: "Brightness value must be 0-100".to_string(),
                        });
                    }
                }
            }
            CommandType::ColorTemperature { value } => {
                if *value < 2000 || *value > 6500 {
                    return Err(BridgeError::CommandValidation {
                        reason: "Color temperature must be 2000-6500K".to_string(),
                    });
                }
            }
            CommandType::Position { value } => {
                if *value > 100 {
                    return Err(BridgeError::CommandValidation {
                        reason: "Position value must be 0-100".to_string(),
                    });
                }
            }
            CommandType::Identify { duration } => {
                if *duration == 0 {
                    return Err(BridgeError::CommandValidation {
                        reason: "Identify duration must be greater than 0".to_string(),
                    });
                }
            }
            _ => {} // Other commands don't need validation
        }

        Ok(())
    }
}

impl Default for DeviceState {
    fn default() -> Self {
        Self {
            online: false,
            on: None,
            brightness: None,
            hue: None,
            saturation: None,
            color_temperature: None,
            temperature: None,
            humidity: None,
            position: None,
            locked: None,
            motion_detected: None,
            contact_open: None,
            custom_state: HashMap::new(),
            last_updated: Utc::now(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_device_creation() {
        let device = Device::new(
            "Test Light".to_string(),
            Protocol::Zigbee,
            "light".to_string(),
            "Philips".to_string(),
            "Hue Bulb".to_string(),
        );

        assert_eq!(device.name, "Test Light");
        assert_eq!(device.protocol, Protocol::Zigbee);
        assert_eq!(device.manufacturer, "Philips");
    }

    #[test]
    fn test_command_validation() {
        let device_id = Uuid::new_v4();
        
        // Valid command
        let cmd = DeviceCommand::new(
            device_id,
            CommandType::Brightness { value: 75 }
        );
        assert!(cmd.validate().is_ok());

        // Invalid command
        let cmd = DeviceCommand::new(
            device_id,
            CommandType::Brightness { value: 150 }
        );
        assert!(cmd.validate().is_err());
    }

    #[test]
    fn test_device_capabilities() {
        let mut device = Device::new(
            "Test Sensor".to_string(),
            Protocol::Zigbee,
            "sensor".to_string(),
            "Test".to_string(),
            "Temp Sensor".to_string(),
        );

        device.capabilities.push(DeviceCapability::Sensor(SensorType::Temperature));
        
        assert!(device.supports_capability(&DeviceCapability::Sensor(SensorType::Temperature)));
        assert!(!device.supports_capability(&DeviceCapability::OnOff));
    }
}