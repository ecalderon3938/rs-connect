//! Configuration management for Protocol Bridge

use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Config {
    pub bridge: BridgeConfig,
    pub logging: LoggingConfig,
    pub server: ServerConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BridgeConfig {
    pub protocols: HashMap<String, serde_json::Value>,
    pub ai_translator: crate::ai::translator::TranslatorConfig,
    pub automation: crate::automation::AutomationConfig,
    pub max_concurrent_commands: usize,
    pub command_timeout_ms: u64,
    pub device_cache_ttl_seconds: u64,
    pub enable_cross_protocol_automation: bool,
    pub enable_ai_translation: bool,
    pub enable_device_learning: bool,
    pub metrics_collection_interval_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoggingConfig {
    pub level: String,
    pub format: LogFormat,
    pub output: LogOutput,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum LogFormat {
    Json,
    Pretty,
    Compact,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum LogOutput {
    Stdout,
    File { path: String },
    Both { path: String },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerConfig {
    pub host: String,
    pub port: u16,
    pub enable_tls: bool,
    pub cert_path: Option<String>,
    pub key_path: Option<String>,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            bridge: BridgeConfig {
                protocols: HashMap::new(),
                ai_translator: Default::default(),
                automation: Default::default(),
                max_concurrent_commands: 1000,
                command_timeout_ms: 30000,
                device_cache_ttl_seconds: 300,
                enable_cross_protocol_automation: true,
                enable_ai_translation: true,
                enable_device_learning: true,
                metrics_collection_interval_ms: 60000,
            },
            logging: LoggingConfig {
                level: "info".to_string(),
                format: LogFormat::Pretty,
                output: LogOutput::Stdout,
            },
            server: ServerConfig {
                host: "127.0.0.1".to_string(),
                port: 8080,
                enable_tls: false,
                cert_path: None,
                key_path: None,
            },
        }
    }
}