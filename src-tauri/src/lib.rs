//! Silmaril Vision Studio - Rust Backend
//!
//! This module provides all the backend functionality for the Tauri desktop app,
//! including image generation, depth estimation, Gaussian splatting, video generation,
//! and audio processing.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::process::Command;
use std::fs;
use tauri::Manager;
use base64::{Engine as _, engine::general_purpose::STANDARD as BASE64};
use uuid::Uuid;

mod commands;
mod models;
mod utils;

pub use commands::*;
pub use models::*;

// ============================================================================
// Application State
// ============================================================================

pub struct AppState {
    pub data_dir: PathBuf,
    pub models_dir: PathBuf,
    pub output_dir: PathBuf,
    pub temp_dir: PathBuf,
}

impl AppState {
    pub fn new() -> Self {
        let home = dirs::home_dir().expect("Failed to get home directory");
        let data_dir = home.join("Development").join("silmaril-data");

        // Create directories if they don't exist
        let models_dir = data_dir.join("models");
        let output_dir = data_dir.join("output");
        let temp_dir = data_dir.join("temp");

        fs::create_dir_all(&models_dir).ok();
        fs::create_dir_all(&output_dir).ok();
        fs::create_dir_all(&temp_dir).ok();

        Self {
            data_dir,
            models_dir,
            output_dir,
            temp_dir,
        }
    }
}

// ============================================================================
// Tauri Plugin Registration
// ============================================================================

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tracing_subscriber::fmt::init();

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::new())
        .invoke_handler(tauri::generate_handler![
            // Image Generation
            commands::generate_image,
            commands::edit_image,
            commands::detect_layers,

            // Depth & 3D
            commands::estimate_depth,
            commands::generate_splat,

            // Video Generation
            commands::generate_video,
            commands::extract_control,

            // Audio
            commands::generate_music,
            commands::transcribe_audio,
            commands::analyze_audio,
            commands::analyze_audio_advanced,
            commands::analyze_envelope,

            // Kandinsky 5
            commands::generate_kandinsky_image,
            commands::generate_kandinsky_video,

            // Utilities
            commands::upload_file,
            commands::get_system_info,
            commands::list_models,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
