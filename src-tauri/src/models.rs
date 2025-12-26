//! Data models for Silmaril Vision Studio

use serde::{Deserialize, Serialize};

// ============================================================================
// Image Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize)]
pub struct ImageGenerationResult {
    pub success: bool,
    pub url: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LayerImage {
    pub url: String,
    pub label: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LayerDetectionResult {
    pub success: bool,
    pub layers: Vec<LayerImage>,
    pub error: Option<String>,
}

// ============================================================================
// Depth & 3D Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize)]
pub struct DepthEstimationResult {
    pub success: bool,
    pub depth_map_url: Option<String>,
    pub depth_map_base64: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SplatGenerationResult {
    pub success: bool,
    pub ply_url: Option<String>,
    pub ply_base64: Option<String>,
    pub file_size_mb: Option<f64>,
    pub error: Option<String>,
}

// ============================================================================
// Video Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize)]
pub struct VideoGenerationResult {
    pub success: bool,
    pub video_url: Option<String>,
    pub video_base64: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ControlExtractionResult {
    pub success: bool,
    pub control_url: Option<String>,
    pub control_base64: Option<String>,
    pub error: Option<String>,
}

// ============================================================================
// Audio Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize)]
pub struct MusicGenerationResult {
    pub success: bool,
    pub audio_url: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct WordTimestamp {
    pub word: String,
    pub start: f64,
    pub end: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TranscriptionResult {
    pub success: bool,
    pub text: String,
    pub words: Vec<WordTimestamp>,
    pub error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AudioAnalysisResult {
    pub success: bool,
    pub beat_timestamps: Vec<f64>,
    pub amplitude_profile: Vec<f64>,
    pub bpm: Option<f64>,
    pub error: Option<String>,
}

/// Advanced audio analysis result with HPSS, chromagram, and band energy
#[derive(Debug, Serialize, Deserialize)]
pub struct AdvancedAudioAnalysisResult {
    pub success: bool,
    pub beats: Vec<f64>,
    pub bpm: Option<f64>,
    pub harmonic_amplitude: Vec<f64>,
    pub percussive_amplitude: Vec<f64>,
    pub chromagram: Vec<Vec<f64>>,
    pub key_signature: Option<String>,
    pub band_energy: Option<serde_json::Value>,
    pub error: Option<String>,
}

/// Envelope analysis result - total audio intensity over time
#[derive(Debug, Serialize, Deserialize)]
pub struct EnvelopeAnalysisResult {
    pub success: bool,
    pub waveform: Vec<f64>,
    pub rms_envelope: Vec<f64>,
    pub peak_envelope: Vec<f64>,
    pub harmonic_envelope: Vec<f64>,
    pub percussive_envelope: Vec<f64>,
    pub beats: Vec<f64>,
    pub onsets: Vec<f64>,
    pub bpm: Option<f64>,
    pub duration: Option<f64>,
    pub sample_rate: Option<u32>,
    pub error: Option<String>,
}

// ============================================================================
// System Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize)]
pub struct SystemInfo {
    pub os: String,
    pub arch: String,
    pub has_mps: bool,
    pub ram_gb: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ModelInfo {
    pub name: String,
    pub path: String,
    pub model_type: String,
}
