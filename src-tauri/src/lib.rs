//! Silmaril Vision Studio - Rust Backend
//!
//! This module provides all the backend functionality for the Tauri desktop app,
//! including image generation, depth estimation, Gaussian splatting, video generation,
//! and audio processing.

use std::path::PathBuf;
use std::fs;
use std::env;

mod commands;
mod error;
mod models;

pub use commands::*;
pub use error::*;
pub use models::*;

// ============================================================================
// Application State
// ============================================================================

pub struct AppState {
    pub data_dir: PathBuf,
    pub models_dir: PathBuf,
    pub output_dir: PathBuf,
    pub temp_dir: PathBuf,
    // Tool paths (configurable via environment variables)
    pub scripts_dir: PathBuf,
    pub da3_dir: PathBuf,
    pub wan_models_dir: PathBuf,
}

impl AppState {
    pub fn new() -> Result<Self, Box<dyn std::error::Error>> {
        let home = dirs::home_dir()
            .ok_or("Failed to get home directory - HOME environment variable not set")?;
        
        // Use XDG-style data directory or fallback
        let data_dir = env::var("SILMARIL_DATA_DIR")
            .map(PathBuf::from)
            .unwrap_or_else(|_| home.join(".silmaril"));

        // Create directories if they don't exist
        let models_dir = data_dir.join("models");
        let output_dir = data_dir.join("output");
        let temp_dir = data_dir.join("temp");

        if let Err(e) = fs::create_dir_all(&models_dir) {
            tracing::warn!("Failed to create models directory: {}", e);
        }
        if let Err(e) = fs::create_dir_all(&output_dir) {
            tracing::warn!("Failed to create output directory: {}", e);
        }
        if let Err(e) = fs::create_dir_all(&temp_dir) {
            tracing::warn!("Failed to create temp directory: {}", e);
        }

        // Tool paths from environment variables with sensible defaults
        let scripts_dir = env::var("SILMARIL_SCRIPTS_DIR")
            .map(PathBuf::from)
            .unwrap_or_else(|_| home.join("Development/mvagent/scripts"));
        
        let da3_dir = env::var("SILMARIL_DA3_DIR")
            .map(PathBuf::from)
            .unwrap_or_else(|_| home.join("Development/DA3coreml/coreml"));
        
        let wan_models_dir = env::var("SILMARIL_WAN_MODELS_DIR")
            .map(PathBuf::from)
            .unwrap_or_else(|_| home.join("Development/wan22-mac/models"));

        Ok(Self {
            data_dir,
            models_dir,
            output_dir,
            temp_dir,
            scripts_dir,
            da3_dir,
            wan_models_dir,
        })
    }
}

// ============================================================================
// Tauri Plugin Registration
// ============================================================================

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tracing_subscriber::fmt::init();

    let app_state = match AppState::new() {
        Ok(state) => state,
        Err(e) => {
            eprintln!("Fatal: Failed to initialize application state: {}", e);
            std::process::exit(1);
        }
    };

    if let Err(e) = tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![
            // Image Generation
            commands::generate_image,
            commands::edit_image,
            commands::stylize_image,
            commands::detect_layers,

            // Depth & 3D
            commands::estimate_depth,
            commands::generate_splat,

            // Video Generation
            commands::generate_video,
            commands::extract_control,

            // Audio
            commands::generate_music,
            commands::generate_local_music,
            commands::transcribe_audio,
            commands::analyze_audio,
            commands::analyze_audio_advanced,
            commands::analyze_envelope,
            commands::separate_audio_sources,
            commands::analyze_audio_dynamics,

            // Kandinsky 5
            commands::generate_kandinsky_image,
            commands::generate_kandinsky_video,
            
            // Utilities
            commands::upload_file,
            commands::get_system_info,
            commands::list_models,
            commands::cleanup_temp_files,
            commands::read_ply_file,
        ])
        .run(tauri::generate_context!())
    {
        eprintln!("Fatal: Tauri application error: {}", e);
        std::process::exit(1);
    }
}
