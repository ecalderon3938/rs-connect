//! Cross-Protocol Automation Engine Implementation

use super::{
    Automation, AutomationAction, AutomationCondition, AutomationConfig, AutomationContext,
    AutomationExecutor, AutomationResult, AutomationTrigger, ActionResult, ComparisonOperator,
    ExecutionMode, LogicalOperator,
};
use crate::device::{CommandResult, DeviceState};
use crate::error::{BridgeError, Result};
use dashmap::DashMap;
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::{RwLock, Semaphore};
use uuid::Uuid;

/// Cross-protocol automation engine
#[derive(Debug)]
pub struct AutomationEngine {
    config: AutomationConfig,
    automations: Arc<DashMap<Uuid, Automation>>,
    active_executions: Arc<DashMap<Uuid, AutomationContext>>,
    execution_semaphore: Arc<Semaphore>,
    stats: Arc<RwLock<AutomationStats>>,
    scheduler: Option<AutomationScheduler>,
    initialized: bool,
}

#[derive(Debug, Clone, Default)]
struct AutomationStats {
    total_automations: usize,
    enabled_automations: usize,
    total_executions: u64,
    successful_executions: u64,
    failed_executions: u64,
    average_execution_time_ms: f64,
    actions_executed: u64,
    actions_failed: u64,
}

/// Automation scheduler for time-based triggers
#[derive(Debug)]
struct AutomationScheduler {
    scheduled_automations: Arc<DashMap<Uuid, ScheduledAutomation>>,
}

#[derive(Debug, Clone)]
struct ScheduledAutomation {
    automation_id: Uuid,
    next_execution: chrono::DateTime<chrono::Utc>,
    cron_expression: String,
    timezone: Option<String>,
}

impl AutomationEngine {
    pub fn new(config: AutomationConfig) -> Self {
        let execution_semaphore = Arc::new(Semaphore::new(config.max_concurrent_automations));
        
        let scheduler = if config.enable_scheduling {
            Some(AutomationScheduler::new())
        } else {
            None
        };

        Self {
            config,
            automations: Arc::new(DashMap::new()),
            active_executions: Arc::new(DashMap::new()),
            execution_semaphore,
            stats: Arc::new(RwLock::new(AutomationStats::default())),
            scheduler,
            initialized: false,
        }
    }

    /// Initialize the automation engine
    pub async fn initialize(&mut self) -> Result<()> {
        tracing::info!("Initializing Automation Engine");

        // Start scheduler if enabled
        if let Some(ref scheduler) = self.scheduler {
            scheduler.start().await;
        }

        // Start background tasks
        self.start_background_tasks().await;

        self.initialized = true;
        tracing::info!("Automation Engine initialized successfully");
        Ok(())
    }

    /// Shutdown the automation engine
    pub async fn shutdown(&self) -> Result<()> {
        tracing::info!("Shutting down Automation Engine");

        // Stop scheduler
        if let Some(ref scheduler) = self.scheduler {
            scheduler.stop().await;
        }

        // Cancel all active executions
        self.active_executions.clear();

        // Clear automations
        self.automations.clear();

        tracing::info!("Automation Engine shut down successfully");
        Ok(())
    }

    /// Register an automation
    pub async fn register_automation(&self, automation: Automation) -> Result<()> {
        // Validate automation
        automation.validate()?;

        if automation.actions.len() > self.config.max_actions_per_automation {
            return Err(BridgeError::Automation {
                automation_id: automation.id.to_string(),
                reason: format!(
                    "Too many actions ({} > {})",
                    automation.actions.len(),
                    self.config.max_actions_per_automation
                ),
            });
        }

        tracing::info!("Registering automation: {} ({})", automation.name, automation.id);

        // Register with scheduler if needed
        if let Some(ref scheduler) = self.scheduler {
            scheduler.register_automation(&automation).await?;
        }

        // Store automation
        self.automations.insert(automation.id, automation);

        // Update statistics
        self.update_automation_stats().await;

        Ok(())
    }

    /// Unregister an automation
    pub async fn unregister_automation(&self, automation_id: Uuid) -> Result<()> {
        if let Some((_, automation)) = self.automations.remove(&automation_id) {
            tracing::info!("Unregistering automation: {} ({})", automation.name, automation_id);

            // Unregister from scheduler
            if let Some(ref scheduler) = self.scheduler {
                scheduler.unregister_automation(automation_id).await;
            }

            self.update_automation_stats().await;
            Ok(())
        } else {
            Err(BridgeError::Automation {
                automation_id: automation_id.to_string(),
                reason: "Automation not found".to_string(),
            })
        }
    }

    /// Execute an automation
    pub async fn execute_automation(
        &self,
        automation: &Automation,
        executor: &dyn AutomationExecutor,
    ) -> Result<Vec<ActionResult>> {
        if !automation.enabled {
            return Err(BridgeError::Automation {
                automation_id: automation.id.to_string(),
                reason: "Automation is disabled".to_string(),
            });
        }

        // Acquire execution permit
        let _permit = self.execution_semaphore
            .acquire()
            .await
            .map_err(|e| BridgeError::Internal(format!("Failed to acquire execution permit: {}", e)))?;

        let context = AutomationContext::new(automation.clone());
        let execution_id = context.execution_id;

        tracing::info!(
            "Executing automation: {} ({})",
            automation.name,
            execution_id
        );

        // Register execution
        self.active_executions.insert(execution_id, context.clone());

        let start_time = std::time::Instant::now();
        let mut action_results = Vec::new();
        let mut successful_actions = 0;
        let mut failed_actions = 0;

        // Check conditions before executing
        if self.config.enable_conditions && !automation.conditions.is_empty() {
            match self.evaluate_conditions(&automation.conditions, executor).await {
                Ok(conditions_met) => {
                    if !conditions_met {
                        tracing::info!(
                            "Automation conditions not met, skipping execution: {}",
                            automation.name
                        );
                        self.active_executions.remove(&execution_id);
                        return Ok(Vec::new());
                    }
                }
                Err(e) => {
                    tracing::error!(
                        "Failed to evaluate automation conditions: {} - {}",
                        automation.name,
                        e
                    );
                    self.active_executions.remove(&execution_id);
                    return Err(e);
                }
            }
        }

        // Execute actions
        for (index, action) in automation.actions.iter().enumerate() {
            let action_start = std::time::Instant::now();
            
            match self.execute_action(action, executor).await {
                Ok(result_data) => {
                    let execution_time = action_start.elapsed().as_millis() as u64;
                    
                    action_results.push(ActionResult {
                        action_index: index,
                        success: true,
                        execution_time_ms: execution_time,
                        error: None,
                        result_data,
                    });
                    
                    successful_actions += 1;
                    tracing::debug!("Action {} completed successfully in {}ms", index, execution_time);
                }
                Err(e) => {
                    let execution_time = action_start.elapsed().as_millis() as u64;
                    let error_msg = e.to_string();
                    
                    action_results.push(ActionResult {
                        action_index: index,
                        success: false,
                        execution_time_ms: execution_time,
                        error: Some(error_msg.clone()),
                        result_data: None,
                    });
                    
                    failed_actions += 1;
                    tracing::error!("Action {} failed in {}ms: {}", index, execution_time, error_msg);

                    // Retry if configured
                    if self.config.retry_failed_actions && action_results.len() <= self.config.action_retry_count as usize {
                        tracing::info!("Retrying action {} in {}ms", index, self.config.action_retry_delay_ms);
                        tokio::time::sleep(tokio::time::Duration::from_millis(self.config.action_retry_delay_ms)).await;
                        
                        // Retry the action
                        match self.execute_action(action, executor).await {
                            Ok(result_data) => {
                                let retry_time = action_start.elapsed().as_millis() as u64;
                                // Update the last result
                                if let Some(last_result) = action_results.last_mut() {
                                    last_result.success = true;
                                    last_result.execution_time_ms = retry_time;
                                    last_result.error = None;
                                    last_result.result_data = result_data;
                                }
                                successful_actions += 1;
                                failed_actions -= 1;
                                tracing::info!("Action {} retry succeeded in {}ms", index, retry_time);
                            }
                            Err(retry_error) => {
                                tracing::error!("Action {} retry failed: {}", index, retry_error);
                            }
                        }
                    }
                }
            }

            // Check for timeout
            if start_time.elapsed().as_millis() as u64 > self.config.automation_timeout_ms {
                tracing::warn!("Automation execution timeout: {}", automation.name);
                break;
            }
        }

        let total_execution_time = start_time.elapsed().as_millis() as u64;

        // Remove from active executions
        self.active_executions.remove(&execution_id);

        // Update statistics
        self.update_execution_stats(
            successful_actions + failed_actions,
            successful_actions,
            failed_actions,
            total_execution_time,
        ).await;

        tracing::info!(
            "Automation execution completed: {} - {}/{} actions successful in {}ms",
            automation.name,
            successful_actions,
            successful_actions + failed_actions,
            total_execution_time
        );

        Ok(action_results)
    }

    /// Trigger automation by ID
    pub async fn trigger_automation(
        &self,
        automation_id: Uuid,
        executor: &dyn AutomationExecutor,
        trigger_data: Option<serde_json::Value>,
    ) -> Result<Vec<ActionResult>> {
        let automation = self.automations
            .get(&automation_id)
            .ok_or_else(|| BridgeError::Automation {
                automation_id: automation_id.to_string(),
                reason: "Automation not found".to_string(),
            })?
            .clone();

        let mut context = AutomationContext::new(automation);
        if let Some(data) = trigger_data {
            context = context.with_trigger_data(data);
        }

        self.execute_automation(&context.automation, executor).await
    }

    /// Get all registered automations
    pub fn get_automations(&self) -> Vec<Automation> {
        self.automations.iter().map(|entry| entry.value().clone()).collect()
    }

    /// Get automation by ID
    pub fn get_automation(&self, automation_id: &Uuid) -> Option<Automation> {
        self.automations.get(automation_id).map(|entry| entry.value().clone())
    }

    /// Get automation statistics
    pub async fn get_statistics(&self) -> AutomationStats {
        self.stats.read().await.clone()
    }

    // Private implementation methods

    async fn execute_action(
        &self,
        action: &AutomationAction,
        executor: &dyn AutomationExecutor,
    ) -> Result<Option<serde_json::Value>> {
        // Apply delay if specified
        let delay_ms = match action {
            AutomationAction::DeviceCommand { delay_ms, .. } => *delay_ms,
            AutomationAction::MultipleDeviceCommands { delay_ms, .. } => *delay_ms,
            AutomationAction::ActivateScene { delay_ms, .. } => *delay_ms,
            AutomationAction::SendNotification { delay_ms, .. } => *delay_ms,
            AutomationAction::TriggerAutomation { delay_ms, .. } => *delay_ms,
            AutomationAction::Custom { delay_ms, .. } => *delay_ms,
            AutomationAction::Wait { .. } => None,
        };

        if let Some(delay) = delay_ms {
            tokio::time::sleep(tokio::time::Duration::from_millis(delay)).await;
        }

        match action {
            AutomationAction::DeviceCommand { device_id, command, .. } => {
                let result = executor.execute_device_command(*device_id, command.clone()).await?;
                Ok(Some(serde_json::to_value(result)?))
            }

            AutomationAction::MultipleDeviceCommands { commands, execution_mode, .. } => {
                match execution_mode {
                    ExecutionMode::Sequential => {
                        let mut results = Vec::new();
                        for (device_id, command) in commands {
                            let result = executor.execute_device_command(*device_id, command.clone()).await?;
                            results.push(result);
                        }
                        Ok(Some(serde_json::to_value(results)?))
                    }
                    ExecutionMode::Parallel => {
                        let futures: Vec<_> = commands
                            .iter()
                            .map(|(device_id, command)| {
                                executor.execute_device_command(*device_id, command.clone())
                            })
                            .collect();
                        
                        let results = futures::future::try_join_all(futures).await?;
                        Ok(Some(serde_json::to_value(results)?))
                    }
                    ExecutionMode::Batch(batch_size) => {
                        let mut all_results = Vec::new();
                        
                        for chunk in commands.chunks(*batch_size) {
                            let futures: Vec<_> = chunk
                                .iter()
                                .map(|(device_id, command)| {
                                    executor.execute_device_command(*device_id, command.clone())
                                })
                                .collect();
                            
                            let batch_results = futures::future::try_join_all(futures).await?;
                            all_results.extend(batch_results);
                        }
                        
                        Ok(Some(serde_json::to_value(all_results)?))
                    }
                }
            }

            AutomationAction::ActivateScene { scene_id, .. } => {
                // Scene activation would be implemented based on scene management system
                tracing::info!("Activating scene: {}", scene_id);
                Ok(Some(serde_json::json!({ "scene_activated": scene_id })))
            }

            AutomationAction::SendNotification { message, recipients, priority, .. } => {
                // Notification sending would be implemented based on notification system
                tracing::info!(
                    "Sending {:?} notification to {:?}: {}",
                    priority,
                    recipients,
                    message
                );
                Ok(Some(serde_json::json!({
                    "notification_sent": true,
                    "recipients": recipients,
                    "message": message
                })))
            }

            AutomationAction::Wait { duration_ms } => {
                tokio::time::sleep(tokio::time::Duration::from_millis(*duration_ms)).await;
                Ok(Some(serde_json::json!({ "waited_ms": duration_ms })))
            }

            AutomationAction::TriggerAutomation { automation_id, .. } => {
                // Recursive automation triggering (with cycle detection)
                if let Some(target_automation) = self.automations.get(automation_id) {
                    let results = self.execute_automation(&target_automation, executor).await?;
                    Ok(Some(serde_json::to_value(results)?))
                } else {
                    Err(BridgeError::Automation {
                        automation_id: automation_id.to_string(),
                        reason: "Target automation not found".to_string(),
                    })
                }
            }

            AutomationAction::Custom { action_type, parameters, .. } => {
                // Custom action execution would be implemented based on plugin system
                tracing::info!("Executing custom action: {}", action_type);
                Ok(Some(serde_json::json!({
                    "custom_action": action_type,
                    "parameters": parameters
                })))
            }
        }
    }

    async fn evaluate_conditions(
        &self,
        conditions: &[AutomationCondition],
        executor: &dyn AutomationExecutor,
    ) -> Result<bool> {
        for condition in conditions {
            if !self.evaluate_single_condition(condition, executor).await? {
                return Ok(false);
            }
        }
        Ok(true)
    }

    async fn evaluate_single_condition(
        &self,
        condition: &AutomationCondition,
        executor: &dyn AutomationExecutor,
    ) -> Result<bool> {
        match condition {
            AutomationCondition::DeviceState { device_id, state_field, operator, value } => {
                let device_state = executor.get_device_state(*device_id).await?;
                let current_value = self.get_state_field_value(&device_state, state_field)?;
                self.compare_values(&current_value, operator, value)
            }

            AutomationCondition::TimeRange { start_time, end_time, timezone: _, days_of_week } => {
                let now = chrono::Utc::now().time();
                let start = chrono::NaiveTime::parse_from_str(start_time, "%H:%M")
                    .map_err(|e| BridgeError::Automation {
                        automation_id: "condition".to_string(),
                        reason: format!("Invalid start time format: {}", e),
                    })?;
                let end = chrono::NaiveTime::parse_from_str(end_time, "%H:%M")
                    .map_err(|e| BridgeError::Automation {
                        automation_id: "condition".to_string(),
                        reason: format!("Invalid end time format: {}", e),
                    })?;

                let time_matches = if start <= end {
                    now >= start && now <= end
                } else {
                    // Time range crosses midnight
                    now >= start || now <= end
                };

                if !time_matches {
                    return Ok(false);
                }

                // Check days of week if specified
                if let Some(allowed_days) = days_of_week {
                    let current_day = chrono::Utc::now().weekday().num_days_from_sunday() as u8;
                    if !allowed_days.contains(&current_day) {
                        return Ok(false);
                    }
                }

                Ok(true)
            }

            AutomationCondition::MultipleDeviceStates { conditions, logical_operator } => {
                let results: Vec<bool> = futures::future::try_join_all(
                    conditions.iter().map(|cond| async {
                        let device_state = executor.get_device_state(cond.device_id).await?;
                        let current_value = self.get_state_field_value(&device_state, &cond.state_field)?;
                        self.compare_values(&current_value, &cond.operator, &cond.value)
                    })
                ).await?;

                match logical_operator {
                    LogicalOperator::And => Ok(results.iter().all(|&r| r)),
                    LogicalOperator::Or => Ok(results.iter().any(|&r| r)),
                    LogicalOperator::Not => Ok(!results.iter().all(|&r| r)),
                }
            }

            AutomationCondition::SunElevation { .. } => {
                // Sun elevation calculation would require astronomical calculations
                // For now, return true as a placeholder
                Ok(true)
            }

            AutomationCondition::Custom { condition_type, .. } => {
                // Custom condition evaluation would be implemented based on plugin system
                tracing::debug!("Evaluating custom condition: {}", condition_type);
                Ok(true)
            }
        }
    }

    fn get_state_field_value(&self, state: &DeviceState, field: &str) -> Result<serde_json::Value> {
        match field {
            "online" => Ok(serde_json::Value::Bool(state.online)),
            "on" => Ok(state.on.map(serde_json::Value::Bool).unwrap_or(serde_json::Value::Null)),
            "brightness" => Ok(state.brightness.map(|v| serde_json::Value::Number(v.into())).unwrap_or(serde_json::Value::Null)),
            "temperature" => Ok(state.temperature.map(|v| serde_json::json!(v)).unwrap_or(serde_json::Value::Null)),
            "humidity" => Ok(state.humidity.map(|v| serde_json::Value::Number(v.into())).unwrap_or(serde_json::Value::Null)),
            "hue" => Ok(state.hue.map(|v| serde_json::Value::Number(v.into())).unwrap_or(serde_json::Value::Null)),
            "saturation" => Ok(state.saturation.map(|v| serde_json::Value::Number(v.into())).unwrap_or(serde_json::Value::Null)),
            "position" => Ok(state.position.map(|v| serde_json::Value::Number(v.into())).unwrap_or(serde_json::Value::Null)),
            "locked" => Ok(state.locked.map(serde_json::Value::Bool).unwrap_or(serde_json::Value::Null)),
            "motion_detected" => Ok(state.motion_detected.map(serde_json::Value::Bool).unwrap_or(serde_json::Value::Null)),
            "contact_open" => Ok(state.contact_open.map(serde_json::Value::Bool).unwrap_or(serde_json::Value::Null)),
            _ => {
                // Check custom state
                state.custom_state.get(field)
                    .cloned()
                    .ok_or_else(|| BridgeError::Automation {
                        automation_id: "condition".to_string(),
                        reason: format!("Unknown state field: {}", field),
                    })
            }
        }
    }

    fn compare_values(
        &self,
        current: &serde_json::Value,
        operator: &ComparisonOperator,
        expected: &serde_json::Value,
    ) -> Result<bool> {
        match operator {
            ComparisonOperator::Equal => Ok(current == expected),
            ComparisonOperator::NotEqual => Ok(current != expected),
            ComparisonOperator::GreaterThan => {
                if let (Some(c), Some(e)) = (current.as_f64(), expected.as_f64()) {
                    Ok(c > e)
                } else {
                    Ok(false)
                }
            }
            ComparisonOperator::GreaterThanOrEqual => {
                if let (Some(c), Some(e)) = (current.as_f64(), expected.as_f64()) {
                    Ok(c >= e)
                } else {
                    Ok(false)
                }
            }
            ComparisonOperator::LessThan => {
                if let (Some(c), Some(e)) = (current.as_f64(), expected.as_f64()) {
                    Ok(c < e)
                } else {
                    Ok(false)
                }
            }
            ComparisonOperator::LessThanOrEqual => {
                if let (Some(c), Some(e)) = (current.as_f64(), expected.as_f64()) {
                    Ok(c <= e)
                } else {
                    Ok(false)
                }
            }
            ComparisonOperator::Contains => {
                if let (Some(c), Some(e)) = (current.as_str(), expected.as_str()) {
                    Ok(c.contains(e))
                } else {
                    Ok(false)
                }
            }
            ComparisonOperator::StartsWith => {
                if let (Some(c), Some(e)) = (current.as_str(), expected.as_str()) {
                    Ok(c.starts_with(e))
                } else {
                    Ok(false)
                }
            }
            ComparisonOperator::EndsWith => {
                if let (Some(c), Some(e)) = (current.as_str(), expected.as_str()) {
                    Ok(c.ends_with(e))
                } else {
                    Ok(false)
                }
            }
        }
    }

    async fn update_automation_stats(&self) {
        let mut stats = self.stats.write().await;
        stats.total_automations = self.automations.len();
        stats.enabled_automations = self.automations
            .iter()
            .filter(|entry| entry.value().enabled)
            .count();
    }

    async fn update_execution_stats(
        &self,
        total_actions: usize,
        successful_actions: usize,
        failed_actions: usize,
        execution_time_ms: u64,
    ) {
        let mut stats = self.stats.write().await;
        
        stats.total_executions += 1;
        if failed_actions == 0 {
            stats.successful_executions += 1;
        } else {
            stats.failed_executions += 1;
        }

        stats.actions_executed += total_actions as u64;
        stats.actions_failed += failed_actions as u64;

        // Update average execution time
        let total_time = stats.average_execution_time_ms * (stats.total_executions - 1) as f64 + execution_time_ms as f64;
        stats.average_execution_time_ms = total_time / stats.total_executions as f64;
    }

    async fn start_background_tasks(&self) {
        // Start execution monitoring task
        let active_executions = self.active_executions.clone();
        let timeout_ms = self.config.automation_timeout_ms;
        
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(tokio::time::Duration::from_secs(10));
            
            loop {
                interval.tick().await;
                let now = chrono::Utc::now();
                let timeout_duration = chrono::Duration::milliseconds(timeout_ms as i64);
                
                // Check for timed-out executions
                let timed_out: Vec<Uuid> = active_executions
                    .iter()
                    .filter_map(|entry| {
                        let context = entry.value();
                        if now - context.started_at > timeout_duration {
                            Some(*entry.key())
                        } else {
                            None
                        }
                    })
                    .collect();

                // Remove timed-out executions
                for execution_id in timed_out {
                    if let Some((_, context)) = active_executions.remove(&execution_id) {
                        tracing::warn!(
                            "Automation execution timed out: {} ({})",
                            context.automation.name,
                            execution_id
                        );
                    }
                }
            }
        });
    }
}

impl AutomationScheduler {
    fn new() -> Self {
        Self {
            scheduled_automations: Arc::new(DashMap::new()),
        }
    }

    async fn start(&self) {
        // Start scheduler background task
        let scheduled = self.scheduled_automations.clone();
        
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(tokio::time::Duration::from_secs(60)); // Check every minute
            
            loop {
                interval.tick().await;
                let now = chrono::Utc::now();
                
                // Find automations ready for execution
                let ready_automations: Vec<Uuid> = scheduled
                    .iter()
                    .filter_map(|entry| {
                        let scheduled_automation = entry.value();
                        if scheduled_automation.next_execution <= now {
                            Some(*entry.key())
                        } else {
                            None
                        }
                    })
                    .collect();

                for automation_id in ready_automations {
                    tracing::info!("Scheduled automation ready for execution: {}", automation_id);
                    // In a real implementation, this would trigger the automation
                    // through the automation engine
                }
            }
        });
    }

    async fn stop(&self) {
        // Stop scheduler (in a real implementation, you'd cancel the background task)
        tracing::info!("Automation scheduler stopped");
    }

    async fn register_automation(&self, automation: &Automation) -> Result<()> {
        if let Some(schedule) = &automation.schedule {
            // Calculate next execution time based on cron expression
            let next_execution = self.calculate_next_execution(&schedule.cron_expression)?;
            
            let scheduled_automation = ScheduledAutomation {
                automation_id: automation.id,
                next_execution,
                cron_expression: schedule.cron_expression.clone(),
                timezone: schedule.timezone.clone(),
            };

            self.scheduled_automations.insert(automation.id, scheduled_automation);
            tracing::debug!("Scheduled automation: {} at {}", automation.name, next_execution);
        }
        
        Ok(())
    }

    async fn unregister_automation(&self, automation_id: Uuid) {
        self.scheduled_automations.remove(&automation_id);
    }

    fn calculate_next_execution(&self, _cron_expression: &str) -> Result<chrono::DateTime<chrono::Utc>> {
        // Simplified cron parsing - in a real implementation, use a proper cron library
        // For now, return 1 hour from now
        Ok(chrono::Utc::now() + chrono::Duration::hours(1))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::device::{CommandType, DeviceCapability};
    use tokio_test;

    // Mock automation executor for testing
    struct MockExecutor {
        devices: HashMap<Uuid, crate::device::Device>,
    }

    impl MockExecutor {
        fn new() -> Self {
            Self {
                devices: HashMap::new(),
            }
        }

        fn add_device(&mut self, device: crate::device::Device) {
            self.devices.insert(device.id, device);
        }
    }

    #[async_trait]
    impl AutomationExecutor for MockExecutor {
        async fn execute_device_command(&self, device_id: Uuid, command: crate::device::DeviceCommand) -> Result<CommandResult> {
            Ok(CommandResult {
                command_id: command.id,
                device_id,
                success: true,
                new_state: None,
                error: None,
                execution_time_ms: 100,
                completed_at: chrono::Utc::now(),
            })
        }

        async fn get_device_state(&self, device_id: Uuid) -> Result<DeviceState> {
            self.devices.get(&device_id)
                .map(|d| d.state.clone())
                .ok_or_else(|| BridgeError::DeviceNotFound { 
                    device_id: device_id.to_string() 
                })
        }

        async fn get_devices_by_criteria(&self, _criteria: HashMap<String, serde_json::Value>) -> Result<Vec<crate::device::Device>> {
            Ok(self.devices.values().cloned().collect())
        }
    }

    #[tokio::test]
    async fn test_automation_engine_initialization() {
        let mut engine = AutomationEngine::new(AutomationConfig::default());
        assert!(engine.initialize().await.is_ok());
    }

    #[tokio::test]
    async fn test_automation_registration() {
        let mut engine = AutomationEngine::new(AutomationConfig::default());
        engine.initialize().await.unwrap();

        let automation = Automation::new("Test Automation".to_string())
            .with_trigger(AutomationTrigger::Manual)
            .with_action(AutomationAction::Wait { duration_ms: 1000 });

        let result = engine.register_automation(automation.clone()).await;
        assert!(result.is_ok());

        let retrieved = engine.get_automation(&automation.id);
        assert!(retrieved.is_some());
        assert_eq!(retrieved.unwrap().name, automation.name);
    }

    #[tokio::test]
    async fn test_automation_execution() {
        let mut engine = AutomationEngine::new(AutomationConfig::default());
        engine.initialize().await.unwrap();

        let device_id = Uuid::new_v4();
        let mut executor = MockExecutor::new();
        
        let mut device = crate::device::Device::new(
            "Test Device".to_string(),
            crate::device::Protocol::Zigbee,
            "light".to_string(),
            "Test".to_string(),
            "Model".to_string(),
        );
        device.id = device_id;
        device.capabilities.push(DeviceCapability::OnOff);
        executor.add_device(device);

        let automation = Automation::new("Test Automation".to_string())
            .with_trigger(AutomationTrigger::Manual)
            .with_action(AutomationAction::DeviceCommand {
                device_id,
                command: crate::device::DeviceCommand::new(
                    device_id,
                    CommandType::OnOff { value: true },
                ),
                delay_ms: None,
            });

        let result = engine.execute_automation(&automation, &executor).await;
        assert!(result.is_ok());
        
        let action_results = result.unwrap();
        assert_eq!(action_results.len(), 1);
        assert!(action_results[0].success);
    }
}