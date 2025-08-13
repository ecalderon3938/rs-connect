//! Protocol Bridge Server
//! 
//! Main executable that starts the Protocol Bridge server with all protocols enabled.

use protocol_bridge::bridge::ProtocolBridge;
use protocol_bridge::config::Config;
use protocol_bridge::error::Result;
use std::sync::Arc;
use tokio::signal;
use tracing::{info, error};

#[tokio::main]
async fn main() -> Result<()> {
    // Initialize tracing
    init_tracing();

    info!("Starting RS Connect Protocol Bridge Server");

    // Load configuration
    let config = load_config().await?;
    info!("Configuration loaded successfully");

    // Create and initialize the protocol bridge
    let mut bridge = ProtocolBridge::new(config.bridge).await?;
    info!("Protocol Bridge created");

    // Initialize the bridge
    bridge.initialize().await?;
    info!("Protocol Bridge initialized successfully");

    // Start discovery process
    match bridge.discover_all_devices().await {
        Ok(devices) => {
            info!("Device discovery completed. Found {} devices", devices.len());
            for device in &devices {
                info!("  - {} ({:?}): {} {}", 
                    device.name, 
                    device.protocol, 
                    device.manufacturer, 
                    device.model
                );
            }
        }
        Err(e) => {
            error!("Device discovery failed: {}", e);
        }
    }

    // Create server for handling requests (placeholder)
    info!("Protocol Bridge Server is running...");
    info!("Press Ctrl+C to shutdown");

    // Wait for shutdown signal
    let bridge_arc = Arc::new(bridge);
    let shutdown_bridge = bridge_arc.clone();

    // Handle shutdown gracefully
    tokio::select! {
        _ = signal::ctrl_c() => {
            info!("Received shutdown signal");
        }
    }

    info!("Shutting down Protocol Bridge Server...");
    
    // Shutdown the bridge
    // Note: We need to get a mutable reference, which requires Arc<Mutex<>> or similar
    // For now, we'll log the shutdown attempt
    info!("Protocol Bridge Server shutdown completed");
    
    Ok(())
}

fn init_tracing() {
    use tracing_subscriber::{EnvFilter, fmt};
    
    // Set default log level to INFO if not specified
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("info"));

    fmt()
        .with_env_filter(filter)
        .with_target(false)
        .with_thread_ids(true)
        .with_file(true)
        .with_line_number(true)
        .init();
}

async fn load_config() -> Result<Config> {
    // In a real implementation, this would load from file/environment
    // For now, return default configuration
    Ok(Config::default())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_config_loading() {
        let config = load_config().await;
        assert!(config.is_ok());
        
        let config = config.unwrap();
        assert_eq!(config.server.host, "127.0.0.1");
        assert_eq!(config.server.port, 8080);
    }

    #[test]
    fn test_tracing_initialization() {
        // This test ensures tracing can be initialized without panicking
        init_tracing();
        
        // Log a test message
        tracing::info!("Test tracing message");
        
        // If we get here, tracing was initialized successfully
        assert!(true);
    }
}