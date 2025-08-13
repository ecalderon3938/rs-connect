//! AI Model inference engine

use super::{InferenceResult, ModelType};
use crate::ai::models::NeuralNetwork;
use crate::error::{BridgeError, Result};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;
use uuid::Uuid;

#[derive(Debug)]
pub struct InferenceEngine {
    models: Arc<RwLock<HashMap<ModelType, LoadedModel>>>,
    cache: Arc<RwLock<HashMap<String, CachedInference>>>,
    stats: Arc<RwLock<InferenceStats>>,
    config: InferenceConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InferenceConfig {
    pub enable_caching: bool,
    pub cache_ttl_seconds: u64,
    pub max_cache_size: usize,
    pub batch_inference: bool,
    pub max_batch_size: usize,
    pub inference_timeout_ms: u64,
}

impl Default for InferenceConfig {
    fn default() -> Self {
        Self {
            enable_caching: true,
            cache_ttl_seconds: 300, // 5 minutes
            max_cache_size: 10000,
            batch_inference: true,
            max_batch_size: 32,
            inference_timeout_ms: 5000,
        }
    }
}

#[derive(Debug, Clone)]
struct LoadedModel {
    model: Arc<NeuralNetwork>,
    model_path: String,
    loaded_at: chrono::DateTime<chrono::Utc>,
    inference_count: u64,
    average_inference_time_ms: f64,
}

#[derive(Debug, Clone)]
struct CachedInference {
    result: InferenceResult,
    created_at: chrono::DateTime<chrono::Utc>,
    hit_count: u32,
}

#[derive(Debug, Clone, Default)]
struct InferenceStats {
    total_inferences: u64,
    cache_hits: u64,
    cache_misses: u64,
    batch_inferences: u64,
    failed_inferences: u64,
    average_inference_time_ms: f64,
    model_stats: HashMap<ModelType, ModelInferenceStats>,
}

#[derive(Debug, Clone, Default)]
struct ModelInferenceStats {
    inference_count: u64,
    success_count: u64,
    average_time_ms: f64,
    last_inference: Option<chrono::DateTime<chrono::Utc>>,
}

impl InferenceEngine {
    pub fn new(config: InferenceConfig) -> Self {
        Self {
            models: Arc::new(RwLock::new(HashMap::new())),
            cache: Arc::new(RwLock::new(HashMap::new())),
            stats: Arc::new(RwLock::new(InferenceStats::default())),
            config,
        }
    }

    pub async fn load_model(&self, model_type: ModelType, model_path: String) -> Result<()> {
        tracing::info!("Loading model: {:?} from {}", model_type, model_path);

        // Create a mock model configuration for loading
        let model_config = self.create_model_config(&model_type);
        let neural_network = NeuralNetwork::new(model_config)
            .map_err(|e| BridgeError::AIModel(format!("Failed to load model: {}", e)))?;

        let loaded_model = LoadedModel {
            model: Arc::new(neural_network),
            model_path: model_path.clone(),
            loaded_at: chrono::Utc::now(),
            inference_count: 0,
            average_inference_time_ms: 0.0,
        };

        let mut models = self.models.write().await;
        models.insert(model_type.clone(), loaded_model);

        tracing::info!("Model loaded successfully: {:?}", model_type);
        Ok(())
    }

    pub async fn unload_model(&self, model_type: &ModelType) -> Result<()> {
        tracing::info!("Unloading model: {:?}", model_type);

        let mut models = self.models.write().await;
        if models.remove(model_type).is_some() {
            tracing::info!("Model unloaded successfully: {:?}", model_type);
            Ok(())
        } else {
            Err(BridgeError::AIModel(format!("Model not found: {:?}", model_type)))
        }
    }

    pub async fn infer(
        &self,
        model_type: ModelType,
        input: Vec<f32>,
        metadata: Option<HashMap<String, serde_json::Value>>,
    ) -> Result<InferenceResult> {
        let start_time = std::time::Instant::now();

        // Check cache first if enabled
        if self.config.enable_caching {
            let cache_key = self.generate_cache_key(&model_type, &input);
            if let Some(cached) = self.get_cached_inference(&cache_key).await {
                self.update_cache_hit_stats().await;
                return Ok(cached.result);
            }
            self.update_cache_miss_stats().await;
        }

        // Get model
        let models = self.models.read().await;
        let loaded_model = models.get(&model_type)
            .ok_or_else(|| BridgeError::AIModel(format!("Model not loaded: {:?}", model_type)))?;

        // Perform inference
        let output = loaded_model.model.predict(input.clone())
            .map_err(|e| BridgeError::AIModel(format!("Inference failed: {}", e)))?;

        let confidence = self.calculate_confidence(&output);
        let inference_time = start_time.elapsed();

        let result = InferenceResult {
            model_type: model_type.clone(),
            input,
            output,
            confidence,
            inference_time_ms: inference_time.as_millis() as u64,
            metadata: metadata.unwrap_or_default(),
        };

        // Cache result if enabled and confidence is high
        if self.config.enable_caching && confidence > 0.8 {
            let cache_key = self.generate_cache_key(&model_type, &result.input);
            self.cache_inference(cache_key, result.clone()).await;
        }

        // Update statistics
        self.update_inference_stats(&model_type, inference_time, true).await;

        Ok(result)
    }

    pub async fn batch_infer(
        &self,
        model_type: ModelType,
        inputs: Vec<Vec<f32>>,
        metadata: Option<Vec<HashMap<String, serde_json::Value>>>,
    ) -> Result<Vec<InferenceResult>> {
        if !self.config.batch_inference {
            // Fall back to individual inferences
            let mut results = Vec::new();
            for (i, input) in inputs.into_iter().enumerate() {
                let meta = metadata.as_ref().and_then(|m| m.get(i).cloned());
                let result = self.infer(model_type.clone(), input, meta).await?;
                results.push(result);
            }
            return Ok(results);
        }

        let start_time = std::time::Instant::now();
        let mut results = Vec::new();

        // Process in batches
        for chunk in inputs.chunks(self.config.max_batch_size) {
            let batch_results = self.process_batch(&model_type, chunk).await?;
            results.extend(batch_results);
        }

        // Update batch statistics
        let inference_time = start_time.elapsed();
        self.update_batch_inference_stats(results.len(), inference_time).await;

        Ok(results)
    }

    pub async fn get_model_info(&self, model_type: &ModelType) -> Option<ModelInfo> {
        let models = self.models.read().await;
        models.get(model_type).map(|loaded| ModelInfo {
            model_type: model_type.clone(),
            model_path: loaded.model_path.clone(),
            loaded_at: loaded.loaded_at,
            inference_count: loaded.inference_count,
            average_inference_time_ms: loaded.average_inference_time_ms,
        })
    }

    pub async fn get_statistics(&self) -> InferenceStats {
        self.stats.read().await.clone()
    }

    pub async fn clear_cache(&self) {
        let mut cache = self.cache.write().await;
        cache.clear();
        tracing::info!("Inference cache cleared");
    }

    // Private implementation methods

    async fn process_batch(&self, model_type: &ModelType, inputs: &[Vec<f32>]) -> Result<Vec<InferenceResult>> {
        let models = self.models.read().await;
        let loaded_model = models.get(model_type)
            .ok_or_else(|| BridgeError::AIModel(format!("Model not loaded: {:?}", model_type)))?;

        let mut results = Vec::new();
        
        for input in inputs {
            let start_time = std::time::Instant::now();
            
            let output = loaded_model.model.predict(input.clone())
                .map_err(|e| BridgeError::AIModel(format!("Batch inference failed: {}", e)))?;

            let confidence = self.calculate_confidence(&output);
            let inference_time = start_time.elapsed();

            let result = InferenceResult {
                model_type: model_type.clone(),
                input: input.clone(),
                output,
                confidence,
                inference_time_ms: inference_time.as_millis() as u64,
                metadata: HashMap::new(),
            };

            results.push(result);
        }

        Ok(results)
    }

    fn calculate_confidence(&self, output: &[f32]) -> f32 {
        if output.is_empty() {
            return 0.0;
        }

        // For classification: confidence is the max probability
        // For regression: confidence based on output variance
        if output.len() > 1 {
            // Classification - return max probability
            output.iter().fold(0.0f32, |max, &val| max.max(val.abs()))
        } else {
            // Regression - return fixed confidence (simplified)
            0.85
        }
    }

    fn generate_cache_key(&self, model_type: &ModelType, input: &[f32]) -> String {
        use std::collections::hash_map::DefaultHasher;
        use std::hash::{Hash, Hasher};

        let mut hasher = DefaultHasher::new();
        model_type.to_string().hash(&mut hasher);
        
        // Hash input values (rounded to avoid floating point precision issues)
        for &val in input {
            let rounded = (val * 1000.0).round() as i32;
            rounded.hash(&mut hasher);
        }

        format!("{:x}", hasher.finish())
    }

    async fn get_cached_inference(&self, cache_key: &str) -> Option<CachedInference> {
        let cache = self.cache.read().await;
        
        if let Some(mut cached) = cache.get(cache_key).cloned() {
            // Check if cache entry is still valid
            let age = chrono::Utc::now() - cached.created_at;
            if age.num_seconds() < self.config.cache_ttl_seconds as i64 {
                cached.hit_count += 1;
                return Some(cached);
            }
        }

        None
    }

    async fn cache_inference(&self, cache_key: String, result: InferenceResult) {
        let cached = CachedInference {
            result,
            created_at: chrono::Utc::now(),
            hit_count: 0,
        };

        let mut cache = self.cache.write().await;
        
        // Check cache size and evict oldest entries if needed
        if cache.len() >= self.config.max_cache_size {
            self.evict_oldest_cache_entries(&mut cache).await;
        }

        cache.insert(cache_key, cached);
    }

    async fn evict_oldest_cache_entries(&self, cache: &mut HashMap<String, CachedInference>) {
        let evict_count = cache.len() / 4; // Evict 25% of entries
        
        let mut entries: Vec<_> = cache.iter().collect();
        entries.sort_by_key(|(_, v)| v.created_at);
        
        for (key, _) in entries.iter().take(evict_count) {
            cache.remove(*key);
        }
    }

    async fn update_inference_stats(&self, model_type: &ModelType, inference_time: std::time::Duration, success: bool) {
        let mut stats = self.stats.write().await;
        
        stats.total_inferences += 1;
        if !success {
            stats.failed_inferences += 1;
        }

        let inference_time_ms = inference_time.as_millis() as f64;
        stats.average_inference_time_ms = 
            (stats.average_inference_time_ms * (stats.total_inferences - 1) as f64 + inference_time_ms) / stats.total_inferences as f64;

        // Update model-specific stats
        let model_stats = stats.model_stats.entry(model_type.clone()).or_default();
        model_stats.inference_count += 1;
        if success {
            model_stats.success_count += 1;
        }
        model_stats.average_time_ms = 
            (model_stats.average_time_ms * (model_stats.inference_count - 1) as f64 + inference_time_ms) / model_stats.inference_count as f64;
        model_stats.last_inference = Some(chrono::Utc::now());
    }

    async fn update_cache_hit_stats(&self) {
        let mut stats = self.stats.write().await;
        stats.cache_hits += 1;
    }

    async fn update_cache_miss_stats(&self) {
        let mut stats = self.stats.write().await;
        stats.cache_misses += 1;
    }

    async fn update_batch_inference_stats(&self, batch_size: usize, _inference_time: std::time::Duration) {
        let mut stats = self.stats.write().await;
        stats.batch_inferences += batch_size as u64;
    }

    fn create_model_config(&self, model_type: &ModelType) -> super::ModelConfig {
        match model_type {
            ModelType::CommandTranslation => super::ModelConfig {
                model_type: model_type.clone(),
                input_size: 50,  // Device + command features
                hidden_layers: vec![100, 50, 25],
                output_size: 20, // Protocol-specific command parameters
                learning_rate: 0.001,
                dropout_rate: 0.2,
                regularization: 0.01,
                batch_size: 32,
                epochs: 100,
            },
            ModelType::DevicePrediction => super::ModelConfig {
                model_type: model_type.clone(),
                input_size: 30,  // Device state features
                hidden_layers: vec![64, 32],
                output_size: 10, // Predicted future states
                learning_rate: 0.001,
                dropout_rate: 0.1,
                regularization: 0.005,
                batch_size: 64,
                epochs: 150,
            },
            ModelType::AutomationOptimization => super::ModelConfig {
                model_type: model_type.clone(),
                input_size: 40,  // Automation context features
                hidden_layers: vec![80, 40, 20],
                output_size: 5,  // Optimization parameters
                learning_rate: 0.0005,
                dropout_rate: 0.15,
                regularization: 0.01,
                batch_size: 16,
                epochs: 200,
            },
            ModelType::AnomalyDetection => super::ModelConfig {
                model_type: model_type.clone(),
                input_size: 25,  // Device behavior features
                hidden_layers: vec![50, 25, 10],
                output_size: 1,  // Anomaly score
                learning_rate: 0.001,
                dropout_rate: 0.1,
                regularization: 0.005,
                batch_size: 128,
                epochs: 100,
            },
            ModelType::EnergyOptimization => super::ModelConfig {
                model_type: model_type.clone(),
                input_size: 35,  // Energy consumption features
                hidden_layers: vec![70, 35, 15],
                output_size: 8,  // Energy saving recommendations
                learning_rate: 0.0008,
                dropout_rate: 0.2,
                regularization: 0.008,
                batch_size: 32,
                epochs: 120,
            },
        }
    }
}

impl ModelType {
    fn to_string(&self) -> &'static str {
        match self {
            ModelType::CommandTranslation => "CommandTranslation",
            ModelType::DevicePrediction => "DevicePrediction", 
            ModelType::AutomationOptimization => "AutomationOptimization",
            ModelType::AnomalyDetection => "AnomalyDetection",
            ModelType::EnergyOptimization => "EnergyOptimization",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelInfo {
    pub model_type: ModelType,
    pub model_path: String,
    pub loaded_at: chrono::DateTime<chrono::Utc>,
    pub inference_count: u64,
    pub average_inference_time_ms: f64,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_inference_engine_creation() {
        let engine = InferenceEngine::new(InferenceConfig::default());
        let stats = engine.get_statistics().await;
        assert_eq!(stats.total_inferences, 0);
    }

    #[tokio::test]
    async fn test_model_loading() {
        let engine = InferenceEngine::new(InferenceConfig::default());
        
        let result = engine.load_model(
            ModelType::CommandTranslation,
            "test_model.bin".to_string(),
        ).await;
        
        assert!(result.is_ok());
        
        let model_info = engine.get_model_info(&ModelType::CommandTranslation).await;
        assert!(model_info.is_some());
        assert_eq!(model_info.unwrap().model_path, "test_model.bin");
    }

    #[tokio::test]
    async fn test_inference() {
        let engine = InferenceEngine::new(InferenceConfig::default());
        
        engine.load_model(
            ModelType::CommandTranslation,
            "test_model.bin".to_string(),
        ).await.unwrap();

        let input = vec![1.0, 0.5, -0.5, 0.0, 1.0, 0.8, 0.3, -0.2, 0.7, 0.1];
        let result = engine.infer(ModelType::CommandTranslation, input, None).await;
        
        assert!(result.is_ok());
        let inference_result = result.unwrap();
        assert!(!inference_result.output.is_empty());
        assert!(inference_result.confidence >= 0.0 && inference_result.confidence <= 1.0);
    }

    #[tokio::test]
    async fn test_batch_inference() {
        let engine = InferenceEngine::new(InferenceConfig::default());
        
        engine.load_model(
            ModelType::DevicePrediction,
            "test_model.bin".to_string(),
        ).await.unwrap();

        let inputs = vec![
            vec![1.0, 0.5, -0.5, 0.0, 1.0],
            vec![-1.0, 0.8, 0.3, -0.2, 0.7],
            vec![0.2, -0.1, 0.9, -0.8, 0.4],
        ];
        
        let results = engine.batch_infer(ModelType::DevicePrediction, inputs.clone(), None).await;
        
        assert!(results.is_ok());
        let inference_results = results.unwrap();
        assert_eq!(inference_results.len(), inputs.len());
        
        for result in &inference_results {
            assert!(!result.output.is_empty());
            assert!(result.confidence >= 0.0 && result.confidence <= 1.0);
        }
    }

    #[tokio::test]
    async fn test_caching() {
        let mut config = InferenceConfig::default();
        config.enable_caching = true;
        config.cache_ttl_seconds = 60;
        
        let engine = InferenceEngine::new(config);
        
        engine.load_model(
            ModelType::CommandTranslation,
            "test_model.bin".to_string(),
        ).await.unwrap();

        let input = vec![1.0, 0.5, -0.5, 0.0, 1.0];
        
        // First inference - cache miss
        let result1 = engine.infer(ModelType::CommandTranslation, input.clone(), None).await.unwrap();
        
        // Second inference with same input - cache hit
        let result2 = engine.infer(ModelType::CommandTranslation, input, None).await.unwrap();
        
        // Results should be identical due to caching
        assert_eq!(result1.output, result2.output);
        assert_eq!(result1.confidence, result2.confidence);
        
        let stats = engine.get_statistics().await;
        assert!(stats.cache_hits > 0);
    }
}