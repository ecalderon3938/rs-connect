//! Cross-Protocol Automation Engine

pub mod engine;
pub mod actions;
pub mod triggers;
pub mod conditions;

use crate::device::{Device, DeviceCommand, CommandResult, DeviceState};
use crate::error::{BridgeError, Result};
use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use uuid::Uuid;

pub use engine::AutomationEngine;

/// Automation configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AutomationConfig {
    pub max_concurrent_automations: usize,
    pub automation_timeout_ms: u64,
    pub enable_scheduling: bool,
    pub enable_conditions: bool,
    pub enable_scene_automation: bool,
    pub max_actions_per_automation: usize,
    pub retry_failed_actions: bool,
    pub action_retry_count: u8,
    pub action_retry_delay_ms: u64,
}

impl Default for AutomationConfig {
    fn default() -> Self {
        Self {
            max_concurrent_automations: 100,
            automation_timeout_ms: 300000, // 5 minutes
            enable_scheduling: true,
            enable_conditions: true,
            enable_scene_automation: true,
            max_actions_per_automation: 50,
            retry_failed_actions: true,
            action_retry_count: 3,
            action_retry_delay_ms: 1000,
        }
    }
}

/// Represents a complete automation workflow
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Automation {
    pub id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub enabled: bool,
    pub triggers: Vec<AutomationTrigger>,
    pub conditions: Vec<AutomationCondition>,
    pub actions: Vec<AutomationAction>,
    pub schedule: Option<AutomationSchedule>,
    pub metadata: HashMap<String, serde_json::Value>,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
}

/// Trigger that starts an automation
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum AutomationTrigger {
    /// Device state changed
    DeviceStateChanged {
        device_id: Uuid,
        state_field: String,
        from_value: Option<serde_json::Value>,
        to_value: Option<serde_json::Value>,
    },
    /// Device came online/offline
    DeviceConnection {
        device_id: Uuid,
        connected: bool,
    },
    /// Time-based trigger
    Schedule {
        cron_expression: String,
        timezone: Option<String>,
    },
    /// Manual trigger
    Manual,
    /// Sensor threshold crossed
    SensorThreshold {
        device_id: Uuid,
        sensor_type: String,
        operator: ComparisonOperator,
        threshold: f64,
    },
    /// Scene activation
    SceneActivated {
        scene_id: Uuid,
    },
    /// Custom trigger
    Custom {
        trigger_type: String,
        parameters: HashMap<String, serde_json::Value>,
    },
}

/// Condition that must be met for automation to execute
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum AutomationCondition {
    /// Device state condition
    DeviceState {
        device_id: Uuid,
        state_field: String,
        operator: ComparisonOperator,
        value: serde_json::Value,
    },
    /// Time range condition
    TimeRange {
        start_time: String, // HH:MM format
        end_time: String,   // HH:MM format
        timezone: Option<String>,
        days_of_week: Option<Vec<u8>>, // 0=Sunday, 1=Monday, etc.
    },
    /// Multiple devices state
    MultipleDeviceStates {
        conditions: Vec<DeviceStateCondition>,
        logical_operator: LogicalOperator,
    },
    /// Sun elevation condition
    SunElevation {
        operator: ComparisonOperator,
        elevation_degrees: f64,
        location: Option<GeographicLocation>,
    },
    /// Custom condition
    Custom {
        condition_type: String,
        parameters: HashMap<String, serde_json::Value>,
    },
}

/// Action to execute in automation
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum AutomationAction {
    /// Execute device command
    DeviceCommand {
        device_id: Uuid,
        command: DeviceCommand,
        delay_ms: Option<u64>,
    },
    /// Control multiple devices
    MultipleDeviceCommands {
        commands: Vec<(Uuid, DeviceCommand)>,
        execution_mode: ExecutionMode,
        delay_ms: Option<u64>,
    },
    /// Activate scene
    ActivateScene {
        scene_id: Uuid,
        delay_ms: Option<u64>,
    },
    /// Send notification
    SendNotification {
        message: String,
        recipients: Vec<String>,
        priority: NotificationPriority,
        delay_ms: Option<u64>,
    },
    /// Wait/delay
    Wait {
        duration_ms: u64,
    },
    /// Trigger another automation
    TriggerAutomation {
        automation_id: Uuid,
        delay_ms: Option<u64>,
    },
    /// Custom action
    Custom {
        action_type: String,
        parameters: HashMap<String, serde_json::Value>,
        delay_ms: Option<u64>,
    },
}

/// Schedule configuration for automation
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AutomationSchedule {
    pub cron_expression: String,
    pub timezone: Option<String>,
    pub start_date: Option<chrono::DateTime<chrono::Utc>>,
    pub end_date: Option<chrono::DateTime<chrono::Utc>>,
    pub max_executions: Option<u64>,
    pub execution_count: u64,
}

/// Device state condition for complex conditions
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceStateCondition {
    pub device_id: Uuid,
    pub state_field: String,
    pub operator: ComparisonOperator,
    pub value: serde_json::Value,
}

/// Geographic location for sun-based conditions
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GeographicLocation {
    pub latitude: f64,
    pub longitude: f64,
}

/// Comparison operators for conditions
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ComparisonOperator {
    Equal,
    NotEqual,
    GreaterThan,
    GreaterThanOrEqual,
    LessThan,
    LessThanOrEqual,
    Contains,
    StartsWith,
    EndsWith,
}

/// Logical operators for combining conditions
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum LogicalOperator {
    And,
    Or,
    Not,
}

/// Execution mode for multiple actions
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ExecutionMode {
    Sequential, // Execute one after another
    Parallel,   // Execute all at once
    Batch(usize), // Execute in batches of N
}

/// Notification priority levels
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum NotificationPriority {
    Low,
    Normal,
    High,
    Critical,
}

/// Result of automation execution
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AutomationResult {
    pub automation_id: Uuid,
    pub execution_id: Uuid,
    pub success: bool,
    pub actions_executed: usize,
    pub actions_failed: usize,
    pub execution_time_ms: u64,
    pub error: Option<String>,
    pub action_results: Vec<ActionResult>,
    pub started_at: chrono::DateTime<chrono::Utc>,
    pub completed_at: chrono::DateTime<chrono::Utc>,
}

/// Result of individual action execution
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActionResult {
    pub action_index: usize,
    pub success: bool,
    pub execution_time_ms: u64,
    pub error: Option<String>,
    pub result_data: Option<serde_json::Value>,
}

/// Automation execution context
#[derive(Debug, Clone)]
pub struct AutomationContext {
    pub automation: Automation,
    pub trigger_data: Option<serde_json::Value>,
    pub execution_id: Uuid,
    pub started_at: chrono::DateTime<chrono::Utc>,
}

/// Trait for automation executors (implemented by ProtocolBridge)
#[async_trait]
pub trait AutomationExecutor: Send + Sync {
    async fn execute_device_command(&self, device_id: Uuid, command: DeviceCommand) -> Result<CommandResult>;
    async fn get_device_state(&self, device_id: Uuid) -> Result<DeviceState>;
    async fn get_devices_by_criteria(&self, criteria: HashMap<String, serde_json::Value>) -> Result<Vec<Device>>;
}

impl Automation {
    pub fn new(name: String) -> Self {
        let now = chrono::Utc::now();
        
        Self {
            id: Uuid::new_v4(),
            name,
            description: None,
            enabled: true,
            triggers: Vec::new(),
            conditions: Vec::new(),
            actions: Vec::new(),
            schedule: None,
            metadata: HashMap::new(),
            created_at: now,
            updated_at: now,
        }
    }

    pub fn with_description(mut self, description: String) -> Self {
        self.description = Some(description);
        self.updated_at = chrono::Utc::now();
        self
    }

    pub fn with_trigger(mut self, trigger: AutomationTrigger) -> Self {
        self.triggers.push(trigger);
        self.updated_at = chrono::Utc::now();
        self
    }

    pub fn with_condition(mut self, condition: AutomationCondition) -> Self {
        self.conditions.push(condition);
        self.updated_at = chrono::Utc::now();
        self
    }

    pub fn with_action(mut self, action: AutomationAction) -> Self {
        self.actions.push(action);
        self.updated_at = chrono::Utc::now();
        self
    }

    pub fn with_schedule(mut self, schedule: AutomationSchedule) -> Self {
        self.schedule = Some(schedule);
        self.updated_at = chrono::Utc::now();
        self
    }

    pub fn enabled(mut self, enabled: bool) -> Self {
        self.enabled = enabled;
        self.updated_at = chrono::Utc::now();
        self
    }

    pub fn validate(&self) -> Result<()> {
        if self.name.is_empty() {
            return Err(BridgeError::Automation {
                automation_id: self.id.to_string(),
                reason: "Automation name cannot be empty".to_string(),
            });
        }

        if self.triggers.is_empty() {
            return Err(BridgeError::Automation {
                automation_id: self.id.to_string(),
                reason: "Automation must have at least one trigger".to_string(),
            });
        }

        if self.actions.is_empty() {
            return Err(BridgeError::Automation {
                automation_id: self.id.to_string(),
                reason: "Automation must have at least one action".to_string(),
            });
        }

        Ok(())
    }
}

impl AutomationContext {
    pub fn new(automation: Automation) -> Self {
        Self {
            automation,
            trigger_data: None,
            execution_id: Uuid::new_v4(),
            started_at: chrono::Utc::now(),
        }
    }

    pub fn with_trigger_data(mut self, data: serde_json::Value) -> Self {
        self.trigger_data = Some(data);
        self
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::device::{CommandType, CommandPriority};

    #[test]
    fn test_automation_creation() {
        let automation = Automation::new("Test Automation".to_string())
            .with_description("A test automation".to_string())
            .with_trigger(AutomationTrigger::Manual)
            .with_action(AutomationAction::DeviceCommand {
                device_id: Uuid::new_v4(),
                command: crate::device::DeviceCommand::new(
                    Uuid::new_v4(),
                    CommandType::OnOff { value: true },
                ),
                delay_ms: None,
            });

        assert_eq!(automation.name, "Test Automation");
        assert!(automation.description.is_some());
        assert_eq!(automation.triggers.len(), 1);
        assert_eq!(automation.actions.len(), 1);
    }

    #[test]
    fn test_automation_validation() {
        // Valid automation
        let valid_automation = Automation::new("Valid".to_string())
            .with_trigger(AutomationTrigger::Manual)
            .with_action(AutomationAction::Wait { duration_ms: 1000 });

        assert!(valid_automation.validate().is_ok());

        // Invalid automation - no triggers
        let invalid_automation = Automation::new("Invalid".to_string())
            .with_action(AutomationAction::Wait { duration_ms: 1000 });

        assert!(invalid_automation.validate().is_err());

        // Invalid automation - no actions
        let invalid_automation2 = Automation::new("Invalid2".to_string())
            .with_trigger(AutomationTrigger::Manual);

        assert!(invalid_automation2.validate().is_err());
    }

    #[test]
    fn test_automation_context() {
        let automation = Automation::new("Test".to_string());
        let context = AutomationContext::new(automation.clone())
            .with_trigger_data(serde_json::json!({"test": "data"}));

        assert_eq!(context.automation.id, automation.id);
        assert!(context.trigger_data.is_some());
    }
}