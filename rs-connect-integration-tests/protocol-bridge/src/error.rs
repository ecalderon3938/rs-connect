//! Error types for the Protocol Bridge

use thiserror::Error;

pub type Result<T> = std::result::Result<T, BridgeError>;

#[derive(Error, Debug)]
pub enum BridgeError {
    #[error("Protocol error: {0}")]
    Protocol(String),

    #[error("Device not found: {device_id}")]
    DeviceNotFound { device_id: String },

    #[error("Command validation failed: {reason}")]
    CommandValidation { reason: String },

    #[error("Translation error: {source} -> {target}: {reason}")]
    Translation {
        source: String,
        target: String,
        reason: String,
    },

    #[error("Automation error: {automation_id}: {reason}")]
    Automation {
        automation_id: String,
        reason: String,
    },

    #[error("AI model error: {0}")]
    AIModel(String),

    #[error("Network error: {0}")]
    Network(#[from] reqwest::Error),

    #[error("Serialization error: {0}")]
    Serialization(#[from] serde_json::Error),

    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),

    #[error("Configuration error: {0}")]
    Configuration(String),

    #[error("Timeout error: operation took longer than {timeout_ms}ms")]
    Timeout { timeout_ms: u64 },

    #[error("Concurrent operation limit exceeded: {limit}")]
    ConcurrencyLimit { limit: usize },

    #[error("Protocol not supported: {protocol}")]
    UnsupportedProtocol { protocol: String },

    #[error("Device capability not supported: {capability} for device {device_id}")]
    UnsupportedCapability {
        capability: String,
        device_id: String,
    },

    #[error("Security error: {0}")]
    Security(String),

    #[error("Internal error: {0}")]
    Internal(String),
}

impl BridgeError {
    pub fn is_retryable(&self) -> bool {
        matches!(
            self,
            BridgeError::Network(_)
                | BridgeError::Timeout { .. }
                | BridgeError::ConcurrencyLimit { .. }
        )
    }

    pub fn error_code(&self) -> &'static str {
        match self {
            BridgeError::Protocol(_) => "PROTOCOL_ERROR",
            BridgeError::DeviceNotFound { .. } => "DEVICE_NOT_FOUND",
            BridgeError::CommandValidation { .. } => "COMMAND_VALIDATION",
            BridgeError::Translation { .. } => "TRANSLATION_ERROR",
            BridgeError::Automation { .. } => "AUTOMATION_ERROR",
            BridgeError::AIModel(_) => "AI_MODEL_ERROR",
            BridgeError::Network(_) => "NETWORK_ERROR",
            BridgeError::Serialization(_) => "SERIALIZATION_ERROR",
            BridgeError::Io(_) => "IO_ERROR",
            BridgeError::Configuration(_) => "CONFIGURATION_ERROR",
            BridgeError::Timeout { .. } => "TIMEOUT",
            BridgeError::ConcurrencyLimit { .. } => "CONCURRENCY_LIMIT",
            BridgeError::UnsupportedProtocol { .. } => "UNSUPPORTED_PROTOCOL",
            BridgeError::UnsupportedCapability { .. } => "UNSUPPORTED_CAPABILITY",
            BridgeError::Security(_) => "SECURITY_ERROR",
            BridgeError::Internal(_) => "INTERNAL_ERROR",
        }
    }
}