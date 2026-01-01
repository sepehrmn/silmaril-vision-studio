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
pub struct TelemetryPoint {
    pub x: f64,
    pub y: f64,
    pub t: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LocalMusicGenerationResult {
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

/// Separated audio track from SAM Audio / Demucs
#[derive(Debug, Serialize, Deserialize)]
pub struct SeparatedTrack {
    pub label: String,
    pub envelope: Vec<f64>,
    pub color: String,
    pub audio_base64: Option<String>,  // Playable isolated audio as base64
}

/// SAM Audio source separation result
#[derive(Debug, Serialize, Deserialize)]
pub struct SourceSeparationResult {
    pub success: bool,
    pub vocals_envelope: Vec<f64>,
    pub music_envelope: Vec<f64>,
    pub tracks: Vec<SeparatedTrack>,
    pub error: Option<String>,
}

/// Frequency band energy breakdown
#[derive(Debug, Serialize, Deserialize)]
pub struct FrequencyBandEnergy {
    pub sub_bass: Vec<f64>,    // 20-60 Hz
    pub bass: Vec<f64>,         // 60-250 Hz
    pub low_mid: Vec<f64>,      // 250-500 Hz
    pub mid: Vec<f64>,          // 500-2000 Hz
    pub high_mid: Vec<f64>,     // 2000-4000 Hz
    pub presence: Vec<f64>,     // 4000-6000 Hz
    pub brilliance: Vec<f64>,   // 6000-20000 Hz
}

/// Comprehensive audio dynamics result for Wan audio-reactive generation
#[derive(Debug, Serialize, Deserialize)]
pub struct AudioDynamicsResult {
    pub success: bool,
    // Core analysis
    pub rms_envelope: Vec<f64>,
    pub peak_envelope: Vec<f64>,
    pub harmonic_envelope: Vec<f64>,
    pub percussive_envelope: Vec<f64>,
    // Spectral features
    pub spectral_centroid: Vec<f64>,
    pub spectral_flux: Vec<f64>,
    pub spectral_rolloff: Vec<f64>,
    pub zero_crossing_rate: Vec<f64>,
    pub onset_strength: Vec<f64>,
    // Frequency bands
    pub frequency_bands: FrequencyBandEnergy,
    // Chromagram (12 pitch classes)
    pub chromagram: Vec<Vec<f64>>,
    // Beat/tempo
    pub beats: Vec<f64>,
    pub bpm: Option<f64>,
    pub downbeats: Vec<f64>,
    // Metadata
    pub duration: Option<f64>,
    pub sample_rate: Option<u32>,
    pub num_frames: usize,
    pub error: Option<String>,
}

/// Result of reading a PLY file from absolute path
#[derive(Debug, Serialize, Deserialize)]
pub struct PlyFileResult {
    pub success: bool,
    pub ply_base64: String,
    pub file_size_mb: Option<f64>,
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

// ============================================================================
// Maintenance Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize)]
pub struct CleanupResult {
    pub deleted_count: usize,
    pub freed_bytes: u64,
    pub errors: Option<Vec<String>>,
}
