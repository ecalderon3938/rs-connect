//! AI Model training utilities

use super::{TrainingData, ModelConfig, ModelType};
use crate::error::{BridgeError, Result};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrainingSession {
    pub id: Uuid,
    pub model_type: ModelType,
    pub config: ModelConfig,
    pub status: TrainingStatus,
    pub progress: TrainingProgress,
    pub started_at: chrono::DateTime<chrono::Utc>,
    pub completed_at: Option<chrono::DateTime<chrono::Utc>>,
    pub results: Option<TrainingResults>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum TrainingStatus {
    Pending,
    Running,
    Completed,
    Failed(String),
    Cancelled,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrainingProgress {
    pub current_epoch: usize,
    pub total_epochs: usize,
    pub current_batch: usize,
    pub total_batches: usize,
    pub training_loss: f32,
    pub validation_loss: Option<f32>,
    pub accuracy: Option<f32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrainingResults {
    pub final_training_loss: f32,
    pub final_validation_loss: f32,
    pub final_accuracy: f32,
    pub convergence_epoch: Option<usize>,
    pub model_path: String,
    pub metrics: HashMap<String, f32>,
}

pub struct ModelTrainer {
    training_data: Vec<TrainingData>,
    validation_data: Vec<TrainingData>,
    config: ModelConfig,
}

impl ModelTrainer {
    pub fn new(config: ModelConfig) -> Self {
        Self {
            training_data: Vec::new(),
            validation_data: Vec::new(),
            config,
        }
    }

    pub fn add_training_data(&mut self, data: TrainingData) {
        self.training_data.push(data);
    }

    pub fn add_validation_data(&mut self, data: TrainingData) {
        self.validation_data.push(data);
    }

    pub fn split_data(&mut self, validation_split: f32) -> Result<()> {
        if validation_split <= 0.0 || validation_split >= 1.0 {
            return Err(BridgeError::Configuration(
                "Validation split must be between 0 and 1".to_string()
            ));
        }

        let total_data = std::mem::take(&mut self.training_data);
        let validation_size = (total_data.len() as f32 * validation_split) as usize;
        
        self.validation_data = total_data.iter().take(validation_size).cloned().collect();
        self.training_data = total_data.iter().skip(validation_size).cloned().collect();

        Ok(())
    }

    pub async fn train_model(&self) -> Result<TrainingSession> {
        let session_id = Uuid::new_v4();
        
        let mut session = TrainingSession {
            id: session_id,
            model_type: self.config.model_type.clone(),
            config: self.config.clone(),
            status: TrainingStatus::Running,
            progress: TrainingProgress {
                current_epoch: 0,
                total_epochs: self.config.epochs,
                current_batch: 0,
                total_batches: self.calculate_total_batches(),
                training_loss: 0.0,
                validation_loss: None,
                accuracy: None,
            },
            started_at: chrono::Utc::now(),
            completed_at: None,
            results: None,
        };

        tracing::info!("Starting training session: {}", session_id);

        // Simulate training process
        match self.simulate_training(&mut session).await {
            Ok(results) => {
                session.status = TrainingStatus::Completed;
                session.results = Some(results);
                session.completed_at = Some(chrono::Utc::now());
                
                tracing::info!("Training completed successfully: {}", session_id);
            }
            Err(e) => {
                session.status = TrainingStatus::Failed(e.to_string());
                session.completed_at = Some(chrono::Utc::now());
                
                tracing::error!("Training failed: {} - {}", session_id, e);
            }
        }

        Ok(session)
    }

    async fn simulate_training(&self, session: &mut TrainingSession) -> Result<TrainingResults> {
        let mut training_loss = 1.0;
        let mut validation_loss = 1.0;
        let mut accuracy = 0.5;
        
        let total_batches = self.calculate_total_batches();

        for epoch in 0..self.config.epochs {
            session.progress.current_epoch = epoch;
            
            for batch in 0..total_batches {
                session.progress.current_batch = batch;
                
                // Simulate training step
                tokio::time::sleep(tokio::time::Duration::from_millis(10)).await;
                
                // Simulate loss decrease and accuracy increase
                let progress_ratio = (epoch * total_batches + batch) as f32 / (self.config.epochs * total_batches) as f32;
                training_loss = 1.0 * (1.0 - progress_ratio * 0.9);
                validation_loss = 1.0 * (1.0 - progress_ratio * 0.8);
                accuracy = 0.5 + 0.4 * progress_ratio;
                
                session.progress.training_loss = training_loss;
                session.progress.validation_loss = Some(validation_loss);
                session.progress.accuracy = Some(accuracy);
            }
            
            // Check for early stopping
            if training_loss < 0.01 {
                tracing::info!("Early stopping at epoch {} due to low loss", epoch);
                break;
            }
        }

        let mut metrics = HashMap::new();
        metrics.insert("precision".to_string(), accuracy + 0.05);
        metrics.insert("recall".to_string(), accuracy - 0.05);
        metrics.insert("f1_score".to_string(), accuracy);

        Ok(TrainingResults {
            final_training_loss: training_loss,
            final_validation_loss: validation_loss,
            final_accuracy: accuracy,
            convergence_epoch: if training_loss < 0.01 { Some(session.progress.current_epoch) } else { None },
            model_path: format!("models/{}_model_{}.bin", 
                session.model_type.to_string().to_lowercase(),
                session.id
            ),
            metrics,
        })
    }

    fn calculate_total_batches(&self) -> usize {
        if self.training_data.is_empty() {
            return 1;
        }
        
        (self.training_data.len() + self.config.batch_size - 1) / self.config.batch_size
    }

    pub fn prepare_batch(&self, batch_index: usize) -> Result<(Vec<Vec<f32>>, Vec<Vec<f32>>)> {
        let start_idx = batch_index * self.config.batch_size;
        let end_idx = std::cmp::min(start_idx + self.config.batch_size, self.training_data.len());
        
        if start_idx >= self.training_data.len() {
            return Err(BridgeError::Internal("Batch index out of range".to_string()));
        }

        let batch_data = &self.training_data[start_idx..end_idx];
        
        let inputs: Vec<Vec<f32>> = batch_data.iter()
            .map(|data| data.input_features.clone())
            .collect();
        
        let outputs: Vec<Vec<f32>> = batch_data.iter()
            .map(|data| data.output_labels.clone())
            .collect();

        Ok((inputs, outputs))
    }

    pub fn evaluate_model(&self, test_data: &[TrainingData]) -> Result<EvaluationMetrics> {
        if test_data.is_empty() {
            return Err(BridgeError::Internal("No test data provided".to_string()));
        }

        // Simulate model evaluation
        let accuracy = 0.85 + (rand::random::<f32>() * 0.1);
        let precision = accuracy + (rand::random::<f32>() * 0.05 - 0.025);
        let recall = accuracy + (rand::random::<f32>() * 0.05 - 0.025);
        let f1_score = 2.0 * (precision * recall) / (precision + recall);

        Ok(EvaluationMetrics {
            accuracy,
            precision,
            recall,
            f1_score,
            loss: 0.15 * (1.0 - accuracy),
            sample_count: test_data.len(),
        })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EvaluationMetrics {
    pub accuracy: f32,
    pub precision: f32,
    pub recall: f32,
    pub f1_score: f32,
    pub loss: f32,
    pub sample_count: usize,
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

/// Online learning utilities for continuous model improvement
pub struct OnlineLearner {
    buffer: Vec<TrainingData>,
    buffer_size: usize,
    learning_rate: f32,
    update_frequency: usize,
    samples_seen: usize,
}

impl OnlineLearner {
    pub fn new(buffer_size: usize, learning_rate: f32, update_frequency: usize) -> Self {
        Self {
            buffer: Vec::with_capacity(buffer_size),
            buffer_size,
            learning_rate,
            update_frequency,
            samples_seen: 0,
        }
    }

    pub fn add_sample(&mut self, sample: TrainingData) -> bool {
        self.samples_seen += 1;
        
        if self.buffer.len() < self.buffer_size {
            self.buffer.push(sample);
        } else {
            // Replace random sample (reservoir sampling)
            let replace_idx = rand::random::<usize>() % self.buffer_size;
            self.buffer[replace_idx] = sample;
        }

        // Check if model should be updated
        self.samples_seen % self.update_frequency == 0
    }

    pub fn get_training_batch(&self) -> Vec<TrainingData> {
        self.buffer.clone()
    }

    pub fn should_update_model(&self) -> bool {
        self.samples_seen >= self.update_frequency && !self.buffer.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use uuid::Uuid;

    #[test]
    fn test_model_trainer_creation() {
        let config = ModelConfig {
            model_type: ModelType::CommandTranslation,
            input_size: 10,
            hidden_layers: vec![20, 10],
            output_size: 5,
            learning_rate: 0.01,
            dropout_rate: 0.1,
            regularization: 0.001,
            batch_size: 32,
            epochs: 100,
        };

        let trainer = ModelTrainer::new(config);
        assert_eq!(trainer.training_data.len(), 0);
        assert_eq!(trainer.validation_data.len(), 0);
    }

    #[test]
    fn test_data_splitting() {
        let config = ModelConfig {
            model_type: ModelType::CommandTranslation,
            input_size: 10,
            hidden_layers: vec![20],
            output_size: 5,
            learning_rate: 0.01,
            dropout_rate: 0.0,
            regularization: 0.0,
            batch_size: 10,
            epochs: 1,
        };

        let mut trainer = ModelTrainer::new(config);
        
        // Add 100 training samples
        for _ in 0..100 {
            let sample = TrainingData {
                id: Uuid::new_v4(),
                model_type: ModelType::CommandTranslation,
                input_features: vec![1.0; 10],
                output_labels: vec![0.5; 5],
                metadata: std::collections::HashMap::new(),
                created_at: chrono::Utc::now(),
            };
            trainer.add_training_data(sample);
        }

        // Split with 20% validation
        trainer.split_data(0.2).unwrap();
        
        assert_eq!(trainer.validation_data.len(), 20);
        assert_eq!(trainer.training_data.len(), 80);
    }

    #[tokio::test]
    async fn test_training_session() {
        let config = ModelConfig {
            model_type: ModelType::CommandTranslation,
            input_size: 5,
            hidden_layers: vec![10],
            output_size: 3,
            learning_rate: 0.01,
            dropout_rate: 0.0,
            regularization: 0.0,
            batch_size: 2,
            epochs: 2,
        };

        let mut trainer = ModelTrainer::new(config);
        
        // Add minimal training data
        for _ in 0..4 {
            let sample = TrainingData {
                id: Uuid::new_v4(),
                model_type: ModelType::CommandTranslation,
                input_features: vec![1.0; 5],
                output_labels: vec![0.5; 3],
                metadata: std::collections::HashMap::new(),
                created_at: chrono::Utc::now(),
            };
            trainer.add_training_data(sample);
        }

        let session = trainer.train_model().await.unwrap();
        assert!(matches!(session.status, TrainingStatus::Completed));
        assert!(session.results.is_some());
    }

    #[test]
    fn test_online_learner() {
        let mut learner = OnlineLearner::new(10, 0.01, 5);
        
        assert!(!learner.should_update_model());
        
        // Add samples
        for i in 0..7 {
            let sample = TrainingData {
                id: Uuid::new_v4(),
                model_type: ModelType::DevicePrediction,
                input_features: vec![i as f32; 5],
                output_labels: vec![0.5; 3],
                metadata: std::collections::HashMap::new(),
                created_at: chrono::Utc::now(),
            };
            
            let should_update = learner.add_sample(sample);
            if i == 4 { // 5th sample (0-indexed)
                assert!(should_update);
            }
        }
        
        assert!(learner.should_update_model());
        assert_eq!(learner.get_training_batch().len(), 7);
    }
}