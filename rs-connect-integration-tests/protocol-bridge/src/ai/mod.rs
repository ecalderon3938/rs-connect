//! AI-powered protocol translation and automation intelligence

pub mod translator;
pub mod models;
pub mod training;
pub mod inference;

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use uuid::Uuid;

pub use translator::AIProtocolTranslator;

/// AI model types supported by the bridge
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ModelType {
    /// Command translation between protocols
    CommandTranslation,
    /// Device behavior prediction
    DevicePrediction,
    /// Automation optimization
    AutomationOptimization,
    /// Anomaly detection
    AnomalyDetection,
    /// Energy optimization
    EnergyOptimization,
}

/// Training data for AI models
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrainingData {
    pub id: Uuid,
    pub model_type: ModelType,
    pub input_features: Vec<f32>,
    pub output_labels: Vec<f32>,
    pub metadata: HashMap<String, serde_json::Value>,
    pub created_at: chrono::DateTime<chrono::Utc>,
}

/// AI model configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelConfig {
    pub model_type: ModelType,
    pub input_size: usize,
    pub hidden_layers: Vec<usize>,
    pub output_size: usize,
    pub learning_rate: f32,
    pub dropout_rate: f32,
    pub regularization: f32,
    pub batch_size: usize,
    pub epochs: usize,
}

/// AI inference result
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InferenceResult {
    pub model_type: ModelType,
    pub input: Vec<f32>,
    pub output: Vec<f32>,
    pub confidence: f32,
    pub inference_time_ms: u64,
    pub metadata: HashMap<String, serde_json::Value>,
}

/// Feature extraction utilities
pub mod features {
    use crate::device::{Device, DeviceCommand, DeviceState};
    use crate::protocols::Protocol;
    
    /// Extract numerical features from a device
    pub fn extract_device_features(device: &Device) -> Vec<f32> {
        let mut features = Vec::new();
        
        // Protocol encoding (one-hot)
        features.extend(encode_protocol(&device.protocol));
        
        // Device type features
        features.extend(encode_device_type(&device.device_type));
        
        // Capability features
        features.extend(encode_capabilities(&device.capabilities));
        
        // State features
        features.extend(extract_state_features(&device.state));
        
        // Metadata features
        features.extend(extract_metadata_features(device));
        
        features
    }
    
    /// Extract features from a command
    pub fn extract_command_features(command: &DeviceCommand) -> Vec<f32> {
        let mut features = Vec::new();
        
        // Command type encoding
        features.extend(encode_command_type(&command.command_type));
        
        // Priority encoding
        features.push(command.priority as u8 as f32);
        
        // Timeout encoding
        features.push(command.timeout_ms.unwrap_or(0) as f32 / 1000.0);
        
        // Parameter features
        features.extend(extract_parameter_features(&command.parameters));
        
        features
    }
    
    fn encode_protocol(protocol: &Protocol) -> Vec<f32> {
        match protocol {
            Protocol::Zigbee => vec![1.0, 0.0, 0.0, 0.0, 0.0, 0.0],
            Protocol::ZWave => vec![0.0, 1.0, 0.0, 0.0, 0.0, 0.0],
            Protocol::Matter => vec![0.0, 0.0, 1.0, 0.0, 0.0, 0.0],
            Protocol::Thread => vec![0.0, 0.0, 0.0, 1.0, 0.0, 0.0],
            Protocol::WiFi => vec![0.0, 0.0, 0.0, 0.0, 1.0, 0.0],
            Protocol::Proprietary(_) => vec![0.0, 0.0, 0.0, 0.0, 0.0, 1.0],
        }
    }
    
    fn encode_device_type(device_type: &str) -> Vec<f32> {
        // Simple hash-based encoding for device types
        let hash = device_type.chars().map(|c| c as u32).sum::<u32>();
        vec![(hash % 100) as f32 / 100.0]
    }
    
    fn encode_capabilities(capabilities: &[crate::device::DeviceCapability]) -> Vec<f32> {
        let mut features = vec![0.0; 10]; // Fixed size capability vector
        
        for capability in capabilities {
            let index = match capability {
                crate::device::DeviceCapability::OnOff => 0,
                crate::device::DeviceCapability::Brightness => 1,
                crate::device::DeviceCapability::Color => 2,
                crate::device::DeviceCapability::ColorTemperature => 3,
                crate::device::DeviceCapability::Thermostat => 4,
                crate::device::DeviceCapability::Lock => 5,
                crate::device::DeviceCapability::Sensor(_) => 6,
                crate::device::DeviceCapability::Position => 7,
                crate::device::DeviceCapability::FanSpeed => 8,
                crate::device::DeviceCapability::Volume => 9,
                _ => continue,
            };
            
            if index < features.len() {
                features[index] = 1.0;
            }
        }
        
        features
    }
    
    fn extract_state_features(state: &DeviceState) -> Vec<f32> {
        vec![
            if state.online { 1.0 } else { 0.0 },
            state.on.map(|v| if v { 1.0 } else { 0.0 }).unwrap_or(0.0),
            state.brightness.map(|v| v as f32 / 100.0).unwrap_or(0.0),
            state.hue.map(|v| v as f32 / 360.0).unwrap_or(0.0),
            state.saturation.map(|v| v as f32 / 100.0).unwrap_or(0.0),
            state.color_temperature.map(|v| (v as f32 - 2000.0) / 4500.0).unwrap_or(0.0),
            state.temperature.unwrap_or(0.0) / 50.0, // Normalize to 0-1 assuming -25 to 25°C
            state.humidity.map(|v| v as f32 / 100.0).unwrap_or(0.0),
            state.position.map(|v| v as f32 / 100.0).unwrap_or(0.0),
            state.locked.map(|v| if v { 1.0 } else { 0.0 }).unwrap_or(0.0),
        ]
    }
    
    fn extract_metadata_features(device: &Device) -> Vec<f32> {
        vec![
            device.metadata.signal_strength.map(|v| (v as f32 + 100.0) / 100.0).unwrap_or(0.0),
            device.metadata.battery_level.map(|v| v as f32 / 100.0).unwrap_or(1.0),
        ]
    }
    
    fn encode_command_type(command_type: &crate::device::CommandType) -> Vec<f32> {
        match command_type {
            crate::device::CommandType::OnOff { value } => {
                vec![1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, if *value { 1.0 } else { 0.0 }]
            }
            crate::device::CommandType::Brightness { value } => {
                vec![0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, *value as f32 / 100.0]
            }
            crate::device::CommandType::Color { hue, saturation, brightness } => {
                vec![
                    0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0,
                    hue.map(|v| v as f32 / 360.0).unwrap_or(0.0),
                    saturation.map(|v| v as f32 / 100.0).unwrap_or(0.0),
                    brightness.map(|v| v as f32 / 100.0).unwrap_or(0.0),
                ]
            }
            crate::device::CommandType::ColorTemperature { value } => {
                vec![0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, (*value as f32 - 2000.0) / 4500.0]
            }
            crate::device::CommandType::Thermostat { setpoint, mode: _ } => {
                vec![
                    0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0,
                    setpoint.map(|v| v / 50.0).unwrap_or(0.0), // Normalize temperature
                ]
            }
            crate::device::CommandType::Position { value } => {
                vec![0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, *value as f32 / 100.0]
            }
            crate::device::CommandType::Lock { locked } => {
                vec![0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, if *locked { 1.0 } else { 0.0 }]
            }
            _ => vec![0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0], // Other/Custom
        }
    }
    
    fn extract_parameter_features(parameters: &std::collections::HashMap<String, serde_json::Value>) -> Vec<f32> {
        // Simple feature extraction from parameters
        let mut features = vec![0.0; 5]; // Fixed size parameter vector
        
        let mut index = 0;
        for (_, value) in parameters {
            if index >= features.len() {
                break;
            }
            
            match value {
                serde_json::Value::Number(n) => {
                    features[index] = n.as_f64().unwrap_or(0.0) as f32;
                }
                serde_json::Value::Bool(b) => {
                    features[index] = if *b { 1.0 } else { 0.0 };
                }
                _ => {} // Skip other types
            }
            
            index += 1;
        }
        
        features
    }
}