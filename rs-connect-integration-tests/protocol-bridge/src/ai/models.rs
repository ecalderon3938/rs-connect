//! AI Model definitions and utilities

use super::{ModelType, ModelConfig};
use candle_core::{Device, Tensor};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone)]
pub struct NeuralNetwork {
    pub layers: Vec<Layer>,
    pub config: ModelConfig,
    device: Device,
}

#[derive(Debug, Clone)]
pub struct Layer {
    pub weights: Tensor,
    pub bias: Option<Tensor>,
    pub activation: ActivationType,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ActivationType {
    ReLU,
    Sigmoid,
    Tanh,
    Linear,
    Softmax,
}

impl NeuralNetwork {
    pub fn new(config: ModelConfig) -> Result<Self, Box<dyn std::error::Error>> {
        let device = Device::Cpu; // Use CPU for now, could be GPU in production
        let layers = Self::create_layers(&config, &device)?;
        
        Ok(Self {
            layers,
            config,
            device,
        })
    }

    pub fn forward(&self, input: &Tensor) -> Result<Tensor, Box<dyn std::error::Error>> {
        let mut x = input.clone();
        
        for layer in &self.layers {
            // Linear transformation: x * W + b
            x = x.matmul(&layer.weights)?;
            
            if let Some(ref bias) = layer.bias {
                x = x.broadcast_add(bias)?;
            }
            
            // Apply activation function
            x = match layer.activation {
                ActivationType::ReLU => x.relu()?,
                ActivationType::Sigmoid => x.sigmoid()?,
                ActivationType::Tanh => x.tanh()?,
                ActivationType::Linear => x,
                ActivationType::Softmax => {
                    let exp_x = x.exp()?;
                    let sum_exp = exp_x.sum_keepdim(1)?;
                    exp_x.div(&sum_exp)?
                }
            };
        }
        
        Ok(x)
    }

    fn create_layers(config: &ModelConfig, device: &Device) -> Result<Vec<Layer>, Box<dyn std::error::Error>> {
        let mut layers = Vec::new();
        let mut input_size = config.input_size;
        
        // Hidden layers
        for &hidden_size in &config.hidden_layers {
            let weights = Tensor::randn(0f32, 1f32, (input_size, hidden_size), device)?;
            let bias = Some(Tensor::zeros((hidden_size,), candle_core::DType::F32, device)?);
            
            layers.push(Layer {
                weights,
                bias,
                activation: ActivationType::ReLU,
            });
            
            input_size = hidden_size;
        }
        
        // Output layer
        let weights = Tensor::randn(0f32, 1f32, (input_size, config.output_size), device)?;
        let bias = Some(Tensor::zeros((config.output_size,), candle_core::DType::F32, device)?);
        
        layers.push(Layer {
            weights,
            bias,
            activation: if config.output_size > 1 { ActivationType::Softmax } else { ActivationType::Linear },
        });
        
        Ok(layers)
    }
    
    pub fn predict(&self, input: Vec<f32>) -> Result<Vec<f32>, Box<dyn std::error::Error>> {
        let input_tensor = Tensor::from_vec(input, (1, self.config.input_size), &self.device)?;
        let output = self.forward(&input_tensor)?;
        
        // Convert tensor back to Vec<f32>
        let shape = output.shape();
        let flat: Vec<f32> = output.flatten_all()?.to_vec1()?;
        
        // Return only the output size elements
        Ok(flat.into_iter().take(self.config.output_size).collect())
    }
}

/// Simple clustering model for device behavior analysis
#[derive(Debug, Clone)]
pub struct DeviceClusteringModel {
    pub centroids: Vec<Vec<f32>>,
    pub cluster_count: usize,
}

impl DeviceClusteringModel {
    pub fn new(cluster_count: usize, feature_size: usize) -> Self {
        // Initialize random centroids
        let mut centroids = Vec::new();
        for _ in 0..cluster_count {
            let centroid: Vec<f32> = (0..feature_size)
                .map(|_| rand::random::<f32>() * 2.0 - 1.0)
                .collect();
            centroids.push(centroid);
        }
        
        Self {
            centroids,
            cluster_count,
        }
    }
    
    pub fn predict_cluster(&self, features: &[f32]) -> usize {
        let mut min_distance = f32::INFINITY;
        let mut best_cluster = 0;
        
        for (i, centroid) in self.centroids.iter().enumerate() {
            let distance = self.euclidean_distance(features, centroid);
            if distance < min_distance {
                min_distance = distance;
                best_cluster = i;
            }
        }
        
        best_cluster
    }
    
    pub fn update_centroids(&mut self, data_points: &[Vec<f32>], assignments: &[usize]) {
        for (cluster_id, centroid) in self.centroids.iter_mut().enumerate() {
            let cluster_points: Vec<&Vec<f32>> = data_points
                .iter()
                .zip(assignments.iter())
                .filter(|(_, &assignment)| assignment == cluster_id)
                .map(|(point, _)| point)
                .collect();
            
            if !cluster_points.is_empty() {
                // Update centroid to mean of assigned points
                for (i, value) in centroid.iter_mut().enumerate() {
                    *value = cluster_points.iter()
                        .map(|point| point[i])
                        .sum::<f32>() / cluster_points.len() as f32;
                }
            }
        }
    }
    
    fn euclidean_distance(&self, a: &[f32], b: &[f32]) -> f32 {
        a.iter()
            .zip(b.iter())
            .map(|(x, y)| (x - y).powi(2))
            .sum::<f32>()
            .sqrt()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_neural_network_creation() {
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
        
        let network = NeuralNetwork::new(config);
        assert!(network.is_ok());
        
        let network = network.unwrap();
        assert_eq!(network.layers.len(), 3); // 2 hidden + 1 output
    }

    #[test]
    fn test_neural_network_prediction() {
        let config = ModelConfig {
            model_type: ModelType::CommandTranslation,
            input_size: 5,
            hidden_layers: vec![10],
            output_size: 3,
            learning_rate: 0.01,
            dropout_rate: 0.0,
            regularization: 0.0,
            batch_size: 1,
            epochs: 1,
        };
        
        let network = NeuralNetwork::new(config).unwrap();
        let input = vec![1.0, 0.5, -0.5, 0.0, 1.0];
        
        let output = network.predict(input);
        assert!(output.is_ok());
        
        let output = output.unwrap();
        assert_eq!(output.len(), 3);
    }

    #[test]
    fn test_clustering_model() {
        let mut model = DeviceClusteringModel::new(3, 4);
        
        let test_features = vec![1.0, 2.0, 3.0, 4.0];
        let cluster = model.predict_cluster(&test_features);
        assert!(cluster < 3);
        
        // Test centroid update
        let data_points = vec![
            vec![1.0, 1.0, 1.0, 1.0],
            vec![2.0, 2.0, 2.0, 2.0],
            vec![0.0, 0.0, 0.0, 0.0],
        ];
        let assignments = vec![0, 0, 1];
        
        model.update_centroids(&data_points, &assignments);
        
        // Centroid 0 should be mean of points 0 and 1
        assert!((model.centroids[0][0] - 1.5).abs() < 0.001);
        assert!((model.centroids[0][1] - 1.5).abs() < 0.001);
    }
}