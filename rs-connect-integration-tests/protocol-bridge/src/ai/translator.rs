//! AI-powered protocol translation engine

use crate::ai::{ModelType, InferenceResult, features};
use crate::device::{Protocol, Device, DeviceCommand, CommandType};
use crate::error::{BridgeError, Result};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;
use uuid::Uuid;

/// AI-powered protocol translator
#[derive(Debug)]
pub struct AIProtocolTranslator {
    /// Translation models for different protocol pairs
    models: Arc<RwLock<HashMap<ProtocolPair, TranslationModel>>>,
    
    /// Command translation cache
    cache: Arc<RwLock<HashMap<String, CachedTranslation>>>,
    
    /// Translation statistics
    stats: Arc<RwLock<TranslationStats>>,
    
    /// Configuration
    config: TranslatorConfig,
}

#[derive(Debug, Clone, Hash, PartialEq, Eq)]
struct ProtocolPair {
    source: Protocol,
    target: Protocol,
}

#[derive(Debug, Clone)]
struct TranslationModel {
    model_id: Uuid,
    accuracy: f32,
    last_updated: chrono::DateTime<chrono::Utc>,
    inference_count: u64,
    success_rate: f32,
}

#[derive(Debug, Clone)]
struct CachedTranslation {
    source_command: DeviceCommand,
    translated_command: DeviceCommand,
    confidence: f32,
    created_at: chrono::DateTime<chrono::Utc>,
    hit_count: u32,
}

#[derive(Debug, Clone)]
struct TranslationStats {
    total_translations: u64,
    cache_hits: u64,
    cache_misses: u64,
    average_confidence: f32,
    protocol_pairs: HashMap<ProtocolPair, ProtocolPairStats>,
}

#[derive(Debug, Clone)]
struct ProtocolPairStats {
    translation_count: u64,
    success_count: u64,
    average_confidence: f32,
    average_inference_time_ms: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TranslatorConfig {
    pub enable_caching: bool,
    pub cache_ttl_seconds: u64,
    pub max_cache_size: usize,
    pub min_confidence_threshold: f32,
    pub enable_learning: bool,
    pub batch_learning_size: usize,
    pub model_update_interval_hours: u64,
}

impl Default for TranslatorConfig {
    fn default() -> Self {
        Self {
            enable_caching: true,
            cache_ttl_seconds: 3600, // 1 hour
            max_cache_size: 10000,
            min_confidence_threshold: 0.8,
            enable_learning: true,
            batch_learning_size: 100,
            model_update_interval_hours: 24,
        }
    }
}

impl AIProtocolTranslator {
    /// Create a new AI protocol translator
    pub fn new(config: TranslatorConfig) -> Self {
        Self {
            models: Arc::new(RwLock::new(HashMap::new())),
            cache: Arc::new(RwLock::new(HashMap::new())),
            stats: Arc::new(RwLock::new(TranslationStats::default())),
            config,
        }
    }

    /// Initialize the translator with pre-trained models
    pub async fn initialize(&self) -> Result<()> {
        tracing::info!("Initializing AI Protocol Translator");
        
        // Load pre-trained models
        self.load_pretrained_models().await?;
        
        // Initialize translation statistics
        self.reset_statistics().await;
        
        tracing::info!("AI Protocol Translator initialized successfully");
        Ok(())
    }

    /// Translate a command from one protocol to another
    pub async fn translate(
        &self,
        source_device: &Device,
        target_device: &Device,
        command: &DeviceCommand,
    ) -> Result<DeviceCommand> {
        let start_time = std::time::Instant::now();
        
        // Check cache first if enabled
        if self.config.enable_caching {
            if let Some(cached) = self.get_cached_translation(source_device, target_device, command).await? {
                self.update_cache_hit_stats().await;
                return Ok(cached.translated_command);
            }
            self.update_cache_miss_stats().await;
        }

        // Validate command compatibility
        self.validate_translation_compatibility(source_device, target_device, command)?;

        // Extract features for AI model
        let features = self.extract_translation_features(source_device, target_device, command);

        // Get or create translation model for this protocol pair
        let protocol_pair = ProtocolPair {
            source: source_device.protocol.clone(),
            target: target_device.protocol.clone(),
        };

        let model = self.get_or_create_model(&protocol_pair).await?;

        // Perform AI inference
        let inference_result = self.perform_inference(&model, features).await?;

        // Convert inference result to device command
        let translated_command = self.inference_to_command(
            target_device,
            command,
            &inference_result,
        )?;

        // Validate translation result
        self.validate_translated_command(&translated_command)?;

        // Cache the translation if enabled and confidence is high enough
        if self.config.enable_caching && inference_result.confidence >= self.config.min_confidence_threshold {
            self.cache_translation(
                source_device,
                target_device,
                command,
                &translated_command,
                inference_result.confidence,
            ).await?;
        }

        // Update statistics
        let translation_time = start_time.elapsed();
        self.update_translation_stats(&protocol_pair, inference_result.confidence, translation_time).await;

        // Record training data if learning is enabled
        if self.config.enable_learning {
            self.record_training_data(source_device, target_device, command, &translated_command).await?;
        }

        Ok(translated_command)
    }

    /// Check if translation between protocols is supported
    pub async fn is_translation_supported(
        &self,
        source_protocol: &Protocol,
        target_protocol: &Protocol,
    ) -> bool {
        if source_protocol == target_protocol {
            return true; // Same protocol, no translation needed
        }

        let protocol_pair = ProtocolPair {
            source: source_protocol.clone(),
            target: target_protocol.clone(),
        };

        let models = self.models.read().await;
        models.contains_key(&protocol_pair) || self.can_create_model(&protocol_pair)
    }

    /// Get translation statistics
    pub async fn get_statistics(&self) -> TranslationStats {
        self.stats.read().await.clone()
    }

    /// Optimize translation models based on historical data
    pub async fn optimize_models(&self) -> Result<()> {
        tracing::info!("Starting AI model optimization");

        let models = self.models.read().await;
        
        for (protocol_pair, model) in models.iter() {
            if model.inference_count > self.config.batch_learning_size as u64 {
                self.retrain_model(protocol_pair, model).await?;
            }
        }

        tracing::info!("AI model optimization completed");
        Ok(())
    }

    // Private implementation methods

    async fn load_pretrained_models(&self) -> Result<()> {
        let mut models = self.models.write().await;
        
        // Define supported protocol pairs and their base models
        let protocol_pairs = vec![
            (Protocol::Zigbee, Protocol::ZWave),
            (Protocol::Zigbee, Protocol::Matter),
            (Protocol::Zigbee, Protocol::Thread),
            (Protocol::ZWave, Protocol::Matter),
            (Protocol::Matter, Protocol::Thread),
            (Protocol::WiFi, Protocol::Zigbee),
            (Protocol::WiFi, Protocol::ZWave),
            (Protocol::WiFi, Protocol::Matter),
        ];

        for (source, target) in protocol_pairs {
            let pair = ProtocolPair { source: source.clone(), target: target.clone() };
            let reverse_pair = ProtocolPair { source: target, target: source };

            // Create bidirectional models
            models.insert(pair, self.create_base_model().await?);
            models.insert(reverse_pair, self.create_base_model().await?);
        }

        Ok(())
    }

    async fn create_base_model(&self) -> Result<TranslationModel> {
        Ok(TranslationModel {
            model_id: Uuid::new_v4(),
            accuracy: 0.85, // Base accuracy for new models
            last_updated: chrono::Utc::now(),
            inference_count: 0,
            success_rate: 0.0,
        })
    }

    async fn get_cached_translation(
        &self,
        source_device: &Device,
        target_device: &Device,
        command: &DeviceCommand,
    ) -> Result<Option<CachedTranslation>> {
        let cache_key = self.generate_cache_key(source_device, target_device, command);
        let cache = self.cache.read().await;
        
        if let Some(cached) = cache.get(&cache_key) {
            // Check if cache entry is still valid
            let age = chrono::Utc::now() - cached.created_at;
            if age.num_seconds() < self.config.cache_ttl_seconds as i64 {
                return Ok(Some(cached.clone()));
            }
        }

        Ok(None)
    }

    fn generate_cache_key(&self, source_device: &Device, target_device: &Device, command: &DeviceCommand) -> String {
        format!(
            "{}:{}:{}:{}",
            source_device.protocol.as_str(),
            target_device.protocol.as_str(),
            source_device.device_type,
            serde_json::to_string(&command.command_type).unwrap_or_default()
        )
    }

    fn validate_translation_compatibility(
        &self,
        source_device: &Device,
        target_device: &Device,
        command: &DeviceCommand,
    ) -> Result<()> {
        // Check if target device supports the required capability
        let required_capability = match &command.command_type {
            CommandType::OnOff { .. } => crate::device::DeviceCapability::OnOff,
            CommandType::Brightness { .. } => crate::device::DeviceCapability::Brightness,
            CommandType::Color { .. } => crate::device::DeviceCapability::Color,
            CommandType::ColorTemperature { .. } => crate::device::DeviceCapability::ColorTemperature,
            CommandType::Thermostat { .. } => crate::device::DeviceCapability::Thermostat,
            CommandType::Position { .. } => crate::device::DeviceCapability::Position,
            CommandType::Lock { .. } => crate::device::DeviceCapability::Lock,
            _ => return Ok(()), // Skip validation for other command types
        };

        if !target_device.supports_capability(&required_capability) {
            return Err(BridgeError::UnsupportedCapability {
                capability: format!("{:?}", required_capability),
                device_id: target_device.id.to_string(),
            });
        }

        Ok(())
    }

    fn extract_translation_features(
        &self,
        source_device: &Device,
        target_device: &Device,
        command: &DeviceCommand,
    ) -> Vec<f32> {
        let mut features = Vec::new();

        // Source device features
        features.extend(features::extract_device_features(source_device));
        
        // Target device features
        features.extend(features::extract_device_features(target_device));
        
        // Command features
        features.extend(features::extract_command_features(command));
        
        // Protocol compatibility features
        features.extend(self.extract_protocol_compatibility_features(
            &source_device.protocol,
            &target_device.protocol,
        ));

        features
    }

    fn extract_protocol_compatibility_features(&self, source: &Protocol, target: &Protocol) -> Vec<f32> {
        // Compatibility matrix based on protocol similarities
        let compatibility = match (source, target) {
            (Protocol::Zigbee, Protocol::Matter) => 0.9,   // High compatibility
            (Protocol::Matter, Protocol::Thread) => 0.95, // Very high compatibility
            (Protocol::Zigbee, Protocol::ZWave) => 0.7,   // Medium compatibility
            (Protocol::WiFi, _) => 0.6,                   // Lower compatibility
            (Protocol::Proprietary(_), _) => 0.4,         // Low compatibility
            _ if source == target => 1.0,                 // Same protocol
            _ => 0.5,                                      // Default compatibility
        };

        vec![compatibility]
    }

    async fn get_or_create_model(&self, protocol_pair: &ProtocolPair) -> Result<TranslationModel> {
        let models = self.models.read().await;
        
        if let Some(model) = models.get(protocol_pair) {
            Ok(model.clone())
        } else {
            drop(models); // Release read lock
            
            // Create new model
            let new_model = self.create_base_model().await?;
            let mut models = self.models.write().await;
            models.insert(protocol_pair.clone(), new_model.clone());
            
            Ok(new_model)
        }
    }

    async fn perform_inference(
        &self,
        model: &TranslationModel,
        features: Vec<f32>,
    ) -> Result<InferenceResult> {
        let start_time = std::time::Instant::now();
        
        // Simulate AI model inference
        // In a real implementation, this would call the actual ML model
        let output = self.simulate_model_inference(&features);
        let confidence = self.calculate_confidence(&features, &output);
        
        let inference_time = start_time.elapsed();

        Ok(InferenceResult {
            model_type: ModelType::CommandTranslation,
            input: features,
            output,
            confidence,
            inference_time_ms: inference_time.as_millis() as u64,
            metadata: HashMap::new(),
        })
    }

    fn simulate_model_inference(&self, features: &[f32]) -> Vec<f32> {
        // Simplified neural network simulation
        // This would be replaced with actual model inference in production
        
        let mut output = Vec::new();
        let input_sum: f32 = features.iter().sum();
        
        // Command type probabilities (one-hot encoded)
        for i in 0..8 {
            let weight = (i as f32 + 1.0) / 8.0;
            output.push((input_sum * weight).tanh());
        }
        
        // Command parameters
        for feature in features.iter().take(5) {
            output.push(feature.tanh());
        }
        
        output
    }

    fn calculate_confidence(&self, _features: &[f32], output: &[f32]) -> f32 {
        // Calculate confidence based on output distribution
        let max_output = output.iter().fold(f32::NEG_INFINITY, |a, &b| a.max(b));
        let min_output = output.iter().fold(f32::INFINITY, |a, &b| a.min(b));
        let range = max_output - min_output;
        
        // Higher range indicates more confident prediction
        (range / 2.0).min(1.0).max(0.0)
    }

    fn inference_to_command(
        &self,
        target_device: &Device,
        original_command: &DeviceCommand,
        inference_result: &InferenceResult,
    ) -> Result<DeviceCommand> {
        // Convert AI model output back to device command
        let output = &inference_result.output;
        
        // Find the most likely command type
        let command_type_probs = &output[0..8];
        let max_index = command_type_probs
            .iter()
            .enumerate()
            .max_by(|(_, a), (_, b)| a.partial_cmp(b).unwrap())
            .map(|(i, _)| i)
            .unwrap_or(0);

        let translated_command_type = match max_index {
            0 => {
                let value = output.get(8).unwrap_or(&0.0) > &0.0;
                CommandType::OnOff { value }
            }
            1 => {
                let value = ((output.get(8).unwrap_or(&0.0) + 1.0) / 2.0 * 100.0) as u8;
                CommandType::Brightness { value: value.min(100) }
            }
            2 => {
                let hue = output.get(9).map(|v| ((v + 1.0) / 2.0 * 360.0) as u16);
                let saturation = output.get(10).map(|v| ((v + 1.0) / 2.0 * 100.0) as u8);
                let brightness = output.get(11).map(|v| ((v + 1.0) / 2.0 * 100.0) as u8);
                CommandType::Color { hue, saturation, brightness }
            }
            3 => {
                let value = ((output.get(8).unwrap_or(&0.0) + 1.0) / 2.0 * 4500.0 + 2000.0) as u16;
                CommandType::ColorTemperature { value: value.clamp(2000, 6500) }
            }
            4 => {
                let setpoint = output.get(8).map(|v| v * 50.0);
                CommandType::Thermostat { setpoint, mode: None }
            }
            5 => {
                let value = ((output.get(8).unwrap_or(&0.0) + 1.0) / 2.0 * 100.0) as u8;
                CommandType::Position { value: value.min(100) }
            }
            6 => {
                let locked = output.get(8).unwrap_or(&0.0) > &0.0;
                CommandType::Lock { locked }
            }
            _ => {
                // Fallback to original command type
                original_command.command_type.clone()
            }
        };

        let mut translated_command = DeviceCommand::new(target_device.id, translated_command_type);
        translated_command.priority = original_command.priority.clone();
        translated_command.timeout_ms = original_command.timeout_ms;
        translated_command.retry_count = original_command.retry_count;

        Ok(translated_command)
    }

    fn validate_translated_command(&self, command: &DeviceCommand) -> Result<()> {
        command.validate()
    }

    async fn cache_translation(
        &self,
        source_device: &Device,
        target_device: &Device,
        source_command: &DeviceCommand,
        translated_command: &DeviceCommand,
        confidence: f32,
    ) -> Result<()> {
        let cache_key = self.generate_cache_key(source_device, target_device, source_command);
        
        let cached_translation = CachedTranslation {
            source_command: source_command.clone(),
            translated_command: translated_command.clone(),
            confidence,
            created_at: chrono::Utc::now(),
            hit_count: 0,
        };

        let mut cache = self.cache.write().await;
        
        // Check cache size and evict oldest entries if needed
        if cache.len() >= self.config.max_cache_size {
            self.evict_oldest_cache_entries(&mut cache).await;
        }

        cache.insert(cache_key, cached_translation);
        Ok(())
    }

    async fn evict_oldest_cache_entries(&self, cache: &mut HashMap<String, CachedTranslation>) {
        let evict_count = cache.len() / 4; // Evict 25% of entries
        
        let mut entries: Vec<_> = cache.iter().collect();
        entries.sort_by_key(|(_, v)| v.created_at);
        
        for (key, _) in entries.iter().take(evict_count) {
            cache.remove(*key);
        }
    }

    fn can_create_model(&self, _protocol_pair: &ProtocolPair) -> bool {
        // In a real implementation, this would check if we have enough
        // training data or base models to create a new translation model
        true
    }

    async fn reset_statistics(&self) {
        let mut stats = self.stats.write().await;
        *stats = TranslationStats::default();
    }

    async fn update_cache_hit_stats(&self) {
        let mut stats = self.stats.write().await;
        stats.cache_hits += 1;
    }

    async fn update_cache_miss_stats(&self) {
        let mut stats = self.stats.write().await;
        stats.cache_misses += 1;
    }

    async fn update_translation_stats(
        &self,
        protocol_pair: &ProtocolPair,
        confidence: f32,
        _translation_time: std::time::Duration,
    ) {
        let mut stats = self.stats.write().await;
        
        stats.total_translations += 1;
        stats.average_confidence = (stats.average_confidence * (stats.total_translations - 1) as f32 + confidence) / stats.total_translations as f32;

        let pair_stats = stats.protocol_pairs.entry(protocol_pair.clone()).or_insert(ProtocolPairStats {
            translation_count: 0,
            success_count: 0,
            average_confidence: 0.0,
            average_inference_time_ms: 0.0,
        });

        pair_stats.translation_count += 1;
        if confidence >= self.config.min_confidence_threshold {
            pair_stats.success_count += 1;
        }
        pair_stats.average_confidence = (pair_stats.average_confidence * (pair_stats.translation_count - 1) as f32 + confidence) / pair_stats.translation_count as f32;
    }

    async fn record_training_data(
        &self,
        _source_device: &Device,
        _target_device: &Device,
        _source_command: &DeviceCommand,
        _translated_command: &DeviceCommand,
    ) -> Result<()> {
        // Record training data for model improvement
        // This would be implemented with a proper ML training pipeline
        Ok(())
    }

    async fn retrain_model(
        &self,
        _protocol_pair: &ProtocolPair,
        _model: &TranslationModel,
    ) -> Result<()> {
        // Retrain model with accumulated data
        // This would be implemented with actual ML training
        Ok(())
    }
}

impl Default for TranslationStats {
    fn default() -> Self {
        Self {
            total_translations: 0,
            cache_hits: 0,
            cache_misses: 0,
            average_confidence: 0.0,
            protocol_pairs: HashMap::new(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::device::{DeviceCapability, CommandType};

    #[tokio::test]
    async fn test_translator_initialization() {
        let translator = AIProtocolTranslator::new(TranslatorConfig::default());
        assert!(translator.initialize().await.is_ok());
    }

    #[tokio::test]
    async fn test_translation_support_check() {
        let translator = AIProtocolTranslator::new(TranslatorConfig::default());
        translator.initialize().await.unwrap();

        let is_supported = translator
            .is_translation_supported(&Protocol::Zigbee, &Protocol::ZWave)
            .await;
        assert!(is_supported);
    }

    #[tokio::test]
    async fn test_command_translation() {
        let translator = AIProtocolTranslator::new(TranslatorConfig::default());
        translator.initialize().await.unwrap();

        let mut source_device = crate::device::Device::new(
            "Test Light".to_string(),
            Protocol::Zigbee,
            "light".to_string(),
            "Test".to_string(),
            "Test Model".to_string(),
        );
        source_device.capabilities.push(DeviceCapability::OnOff);

        let mut target_device = crate::device::Device::new(
            "Target Light".to_string(),
            Protocol::ZWave,
            "light".to_string(),
            "Test".to_string(),
            "Test Model".to_string(),
        );
        target_device.capabilities.push(DeviceCapability::OnOff);

        let command = DeviceCommand::new(
            source_device.id,
            CommandType::OnOff { value: true },
        );

        let result = translator
            .translate(&source_device, &target_device, &command)
            .await;

        assert!(result.is_ok());
        let translated = result.unwrap();
        assert_eq!(translated.device_id, target_device.id);
    }
}