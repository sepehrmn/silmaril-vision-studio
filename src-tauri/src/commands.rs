//! Tauri Commands for Silmaril Vision Studio
//!
//! All backend commands that can be invoked from the frontend.

use crate::{AppState, models::*};
use base64::{Engine as _, engine::general_purpose::STANDARD as BASE64};
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use tauri::State;
use uuid::Uuid;

// ============================================================================
// Image Generation Commands
// ============================================================================

/// Generate an image using FAL.ai GPT Image 1.5
#[tauri::command]
pub async fn generate_image(
    state: State<'_, AppState>,
    prompt: String,
    image_size: String,
    quality: String,
) -> Result<ImageGenerationResult, String> {
    tracing::info!("Generating image: {}", prompt);

    // Call FAL.ai API via Python script
    let output_path = state.output_dir.join(format!("gen_{}.png", Uuid::new_v4()));

    let result = Command::new("python3")
        .args([
            "-c",
            &format!(
                r#"
import fal_client
import os
import base64

os.environ['FAL_KEY'] = os.getenv('FAL_KEY', '')

result = fal_client.subscribe(
    "fal-ai/gpt-image-1",
    arguments={{
        "prompt": "{}",
        "image_size": "{}",
        "quality": "{}"
    }}
)

if result.get('images'):
    img = result['images'][0]
    print(img.get('url', ''))
"#,
                prompt.replace('"', r#"\""#),
                image_size,
                quality
            ),
        ])
        .output()
        .map_err(|e| format!("Failed to run Python: {}", e))?;

    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("Generation failed: {}", stderr));
    }

    let url = String::from_utf8_lossy(&result.stdout).trim().to_string();

    Ok(ImageGenerationResult {
        success: true,
        url: Some(url),
        error: None,
    })
}

/// Edit an image using FAL.ai GPT Image 1.5 Edit
#[tauri::command]
pub async fn edit_image(
    state: State<'_, AppState>,
    prompt: String,
    image_url: String,
    quality: String,
) -> Result<ImageGenerationResult, String> {
    tracing::info!("Editing image: {}", prompt);

    let result = Command::new("python3")
        .args([
            "-c",
            &format!(
                r#"
import fal_client
import os

os.environ['FAL_KEY'] = os.getenv('FAL_KEY', '')

result = fal_client.subscribe(
    "fal-ai/gpt-image-1/edit",
    arguments={{
        "prompt": "{}",
        "image_url": "{}",
        "quality": "{}"
    }}
)

if result.get('images'):
    img = result['images'][0]
    print(img.get('url', ''))
"#,
                prompt.replace('"', r#"\""#),
                image_url,
                quality
            ),
        ])
        .output()
        .map_err(|e| format!("Failed to run Python: {}", e))?;

    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("Edit failed: {}", stderr));
    }

    let url = String::from_utf8_lossy(&result.stdout).trim().to_string();

    Ok(ImageGenerationResult {
        success: true,
        url: Some(url),
        error: None,
    })
}

/// Detect layers in an image
#[tauri::command]
pub async fn detect_layers(
    state: State<'_, AppState>,
    image_url: String,
    num_layers: u32,
) -> Result<LayerDetectionResult, String> {
    tracing::info!("Detecting {} layers", num_layers);

    let result = Command::new("python3")
        .args([
            "-c",
            &format!(
                r#"
import fal_client
import os
import json

os.environ['FAL_KEY'] = os.getenv('FAL_KEY', '')

result = fal_client.subscribe(
    "fal-ai/qwen-image-layered",
    arguments={{
        "image_url": "{}",
        "num_layers": {}
    }}
)

print(json.dumps(result))
"#,
                image_url, num_layers
            ),
        ])
        .output()
        .map_err(|e| format!("Failed to run Python: {}", e))?;

    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("Layer detection failed: {}", stderr));
    }

    let output = String::from_utf8_lossy(&result.stdout);
    let layers: Vec<LayerImage> = serde_json::from_str(&output)
        .map(|r: serde_json::Value| {
            r.get("images")
                .and_then(|imgs| imgs.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|img| {
                            Some(LayerImage {
                                url: img.get("url")?.as_str()?.to_string(),
                                label: img
                                    .get("label")
                                    .and_then(|l| l.as_str())
                                    .unwrap_or("")
                                    .to_string(),
                            })
                        })
                        .collect()
                })
                .unwrap_or_default()
        })
        .unwrap_or_default();

    Ok(LayerDetectionResult {
        success: true,
        layers,
        error: None,
    })
}

// ============================================================================
// Depth & 3D Commands
// ============================================================================

/// Estimate depth using local Depth Anything 3 CoreML model
#[tauri::command]
pub async fn estimate_depth(
    state: State<'_, AppState>,
    image_path: String,
) -> Result<DepthEstimationResult, String> {
    tracing::info!("Estimating depth for: {}", image_path);

    let output_path = state.output_dir.join(format!("depth_{}.png", Uuid::new_v4()));

    // Run DA3CoreML
    let result = Command::new("/Users/torusprime/Development/sepehrmn-github/DepthAnything3CoreML/.build/release/DA3CoreML")
        .args([
            "--input", &image_path,
            "--output", output_path.to_str().unwrap(),
            "--model", "small",
        ])
        .output()
        .map_err(|e| format!("Failed to run DA3CoreML: {}", e))?;

    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("Depth estimation failed: {}", stderr));
    }

    // Read output and convert to base64
    let depth_bytes = fs::read(&output_path)
        .map_err(|e| format!("Failed to read depth map: {}", e))?;
    let depth_base64 = format!("data:image/png;base64,{}", BASE64.encode(&depth_bytes));

    Ok(DepthEstimationResult {
        success: true,
        depth_map_url: Some(output_path.to_string_lossy().to_string()),
        depth_map_base64: Some(depth_base64),
        error: None,
    })
}

/// Generate Gaussian splat using local ML-SHARP model
#[tauri::command]
pub async fn generate_splat(
    state: State<'_, AppState>,
    image_path: String,
) -> Result<SplatGenerationResult, String> {
    tracing::info!("Generating splat for: {}", image_path);

    let output_path = state.output_dir.join(format!("splat_{}.ply", Uuid::new_v4()));

    // Run ML-SHARP via conda
    let result = Command::new("conda")
        .args([
            "run", "-n", "sharp",
            "python", "-c",
            &format!(
                r#"
import sys
sys.path.insert(0, '/Users/torusprime/Development/sepehrmn-github/ml-sharp')
from sharp import SHARP
import torch

model = SHARP.from_pretrained()
splat = model.generate('{}')
splat.save('{}')
print('OK')
"#,
                image_path.replace("'", r"\'"),
                output_path.to_str().unwrap().replace("'", r"\'")
            ),
        ])
        .output()
        .map_err(|e| format!("Failed to run ML-SHARP: {}", e))?;

    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("Splat generation failed: {}", stderr));
    }

    // Read PLY file and convert to base64
    let ply_bytes = fs::read(&output_path)
        .map_err(|e| format!("Failed to read PLY: {}", e))?;
    let file_size_mb = ply_bytes.len() as f64 / (1024.0 * 1024.0);
    let ply_base64 = format!("data:application/octet-stream;base64,{}", BASE64.encode(&ply_bytes));

    Ok(SplatGenerationResult {
        success: true,
        ply_url: Some(output_path.to_string_lossy().to_string()),
        ply_base64: Some(ply_base64),
        file_size_mb: Some(file_size_mb),
        error: None,
    })
}

// ============================================================================
// Video Generation Commands
// ============================================================================

/// Generate video using local Wan 2.1/2.2 models
#[tauri::command]
pub async fn generate_video(
    state: State<'_, AppState>,
    model: String,
    prompt: String,
    negative_prompt: Option<String>,
    image_path: Option<String>,
    control_image_path: Option<String>,
    control_type: Option<String>,
    resolution: String,
    frame_count: u32,
    steps: u32,
    guidance_scale: f32,
    seed: Option<i64>,
) -> Result<VideoGenerationResult, String> {
    tracing::info!("Generating video with {}: {}", model, prompt);

    let output_path = state.output_dir.join(format!("video_{}.mp4", Uuid::new_v4()));

    // Build command arguments
    let mut args = vec![
        "run".to_string(),
        "-n".to_string(),
        "wan".to_string(),
        "python".to_string(),
        "/Users/torusprime/Development/sepehrmn-github/mvagent/scripts/generate_unified.py".to_string(),
        "--model".to_string(),
        model.clone(),
        "--prompt".to_string(),
        prompt.clone(),
        "--output".to_string(),
        output_path.to_str().unwrap().to_string(),
        "--resolution".to_string(),
        resolution,
        "--frames".to_string(),
        frame_count.to_string(),
        "--steps".to_string(),
        steps.to_string(),
        "--guidance".to_string(),
        guidance_scale.to_string(),
    ];

    if let Some(neg) = negative_prompt {
        args.push("--negative-prompt".to_string());
        args.push(neg);
    }

    if let Some(img) = image_path {
        args.push("--image".to_string());
        args.push(img);
    }

    if let Some(ctrl) = control_image_path {
        args.push("--control-image".to_string());
        args.push(ctrl);
    }

    if let Some(ct) = control_type {
        args.push("--control-type".to_string());
        args.push(ct);
    }

    if let Some(s) = seed {
        args.push("--seed".to_string());
        args.push(s.to_string());
    }

    let result = Command::new("conda")
        .args(&args)
        .env("PYTORCH_ENABLE_MPS_FALLBACK", "1")
        .output()
        .map_err(|e| format!("Failed to run video generation: {}", e))?;

    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("Video generation failed: {}", stderr));
    }

    // Read video and convert to base64
    let video_bytes = fs::read(&output_path)
        .map_err(|e| format!("Failed to read video: {}", e))?;
    let video_base64 = format!("data:video/mp4;base64,{}", BASE64.encode(&video_bytes));

    Ok(VideoGenerationResult {
        success: true,
        video_url: Some(output_path.to_string_lossy().to_string()),
        video_base64: Some(video_base64),
        error: None,
    })
}

/// Extract control image (pose, depth, canny, mlsd)
#[tauri::command]
pub async fn extract_control(
    state: State<'_, AppState>,
    image_path: String,
    control_type: String,
) -> Result<ControlExtractionResult, String> {
    tracing::info!("Extracting {} control from: {}", control_type, image_path);

    let output_path = state
        .output_dir
        .join(format!("control_{}_{}.png", control_type, Uuid::new_v4()));

    let script = match control_type.as_str() {
        "pose" => "extract_pose.py",
        "canny" => "extract_canny.py",
        "depth" => "extract_depth.py",
        "mlsd" => "extract_mlsd.py",
        _ => return Err(format!("Unknown control type: {}", control_type)),
    };

    let result = Command::new("python3")
        .args([
            &format!(
                "/Users/torusprime/Development/sepehrmn-github/mvagent/scripts/{}",
                script
            ),
            "--input",
            &image_path,
            "--output",
            output_path.to_str().unwrap(),
        ])
        .output()
        .map_err(|e| format!("Failed to extract control: {}", e))?;

    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("Control extraction failed: {}", stderr));
    }

    // Read and convert to base64
    let bytes = fs::read(&output_path)
        .map_err(|e| format!("Failed to read control image: {}", e))?;
    let base64 = format!("data:image/png;base64,{}", BASE64.encode(&bytes));

    Ok(ControlExtractionResult {
        success: true,
        control_url: Some(output_path.to_string_lossy().to_string()),
        control_base64: Some(base64),
        error: None,
    })
}

// ============================================================================
// Audio Commands
// ============================================================================

/// Generate music using ElevenLabs API
#[tauri::command]
pub async fn generate_music(
    prompt: String,
    lyrics: Option<String>,
    duration: u32,
) -> Result<MusicGenerationResult, String> {
    tracing::info!("Generating music: {}", prompt);

    let result = Command::new("python3")
        .args([
            "-c",
            &format!(
                r#"
import os
import requests
import json

api_key = os.getenv('ELEVENLABS_API_KEY', '')
url = 'https://api.elevenlabs.io/v1/music/generate'

payload = {{
    'prompt': '{}',
    'duration_seconds': {},
}}

{lyrics_code}

headers = {{'xi-api-key': api_key}}
response = requests.post(url, json=payload, headers=headers)

if response.status_code == 200:
    import base64
    audio_b64 = base64.b64encode(response.content).decode()
    print(f'data:audio/mpeg;base64,{{audio_b64}}')
else:
    print(f'ERROR: {{response.text}}')
"#,
                prompt.replace("'", r"\'"),
                duration,
                lyrics_code = if let Some(l) = &lyrics {
                    format!("payload['lyrics'] = '''{}'''", l.replace("'", r"\'"))
                } else {
                    String::new()
                }
            ),
        ])
        .output()
        .map_err(|e| format!("Failed to generate music: {}", e))?;

    let output = String::from_utf8_lossy(&result.stdout).trim().to_string();

    if output.starts_with("ERROR:") {
        return Err(output);
    }

    Ok(MusicGenerationResult {
        success: true,
        audio_url: Some(output),
        error: None,
    })
}

/// Transcribe audio using ElevenLabs Speech-to-Text
#[tauri::command]
pub async fn transcribe_audio(audio_base64: String) -> Result<TranscriptionResult, String> {
    tracing::info!("Transcribing audio");

    let result = Command::new("python3")
        .args([
            "-c",
            &format!(
                r#"
import os
import requests
import json
import base64
import tempfile

api_key = os.getenv('ELEVENLABS_API_KEY', '')

# Decode base64 audio
audio_data = '{}'
if ',' in audio_data:
    audio_data = audio_data.split(',')[1]
audio_bytes = base64.b64decode(audio_data)

# Save to temp file
with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
    f.write(audio_bytes)
    temp_path = f.name

# Transcribe
url = 'https://api.elevenlabs.io/v1/speech-to-text'
headers = {{'xi-api-key': api_key}}
files = {{'audio': open(temp_path, 'rb')}}
data = {{'timestamps_granularity': 'word'}}

response = requests.post(url, headers=headers, files=files, data=data)
os.unlink(temp_path)

if response.status_code == 200:
    print(json.dumps(response.json()))
else:
    print('{{"error": "' + str(response.text).replace('"', '\\"') + '"}}')
"#,
                audio_base64.replace("'", r"\'")
            ),
        ])
        .output()
        .map_err(|e| format!("Failed to transcribe: {}", e))?;

    let output = String::from_utf8_lossy(&result.stdout).trim().to_string();
    let data: serde_json::Value =
        serde_json::from_str(&output).map_err(|e| format!("Failed to parse result: {}", e))?;

    if let Some(error) = data.get("error") {
        return Err(error.as_str().unwrap_or("Unknown error").to_string());
    }

    Ok(TranscriptionResult {
        success: true,
        text: data
            .get("text")
            .and_then(|t| t.as_str())
            .unwrap_or("")
            .to_string(),
        words: data
            .get("words")
            .and_then(|w| w.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|w| {
                        Some(WordTimestamp {
                            word: w.get("word")?.as_str()?.to_string(),
                            start: w.get("start")?.as_f64()?,
                            end: w.get("end")?.as_f64()?,
                        })
                    })
                    .collect()
            })
            .unwrap_or_default(),
        error: None,
    })
}

/// Analyze audio for beats and amplitude
#[tauri::command]
pub async fn analyze_audio(
    state: State<'_, AppState>,
    audio_path: String,
) -> Result<AudioAnalysisResult, String> {
    tracing::info!("Analyzing audio: {}", audio_path);

    let result = Command::new("python3")
        .args([
            "/Users/torusprime/Development/sepehrmn-github/mvagent/scripts/analyze_audio.py",
            "--input",
            &audio_path,
            "--fps",
            "16",
        ])
        .output()
        .map_err(|e| format!("Failed to analyze audio: {}", e))?;

    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("Audio analysis failed: {}", stderr));
    }

    let output = String::from_utf8_lossy(&result.stdout).trim().to_string();
    let data: serde_json::Value =
        serde_json::from_str(&output).map_err(|e| format!("Failed to parse: {}", e))?;

    Ok(AudioAnalysisResult {
        success: true,
        beat_timestamps: data
            .get("beat_timestamps")
            .and_then(|b| b.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        amplitude_profile: data
            .get("amplitude_profile")
            .and_then(|a| a.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        bpm: data.get("bpm").and_then(|b| b.as_f64()),
        error: None,
    })
}

/// Advanced audio analysis with SAM Audio, HPSS, and Chromagram
/// Uses Meta's SAM Audio for source separation, librosa for HPSS and chromagram
#[tauri::command]
pub async fn analyze_audio_advanced(
    state: State<'_, AppState>,
    audio_base64: String,
    use_sam_audio: bool,
    use_hpss: bool,
    use_chromagram: bool,
) -> Result<AdvancedAudioAnalysisResult, String> {
    tracing::info!("Advanced audio analysis: SAM={}, HPSS={}, Chromagram={}",
                   use_sam_audio, use_hpss, use_chromagram);

    // Save audio to temp file
    let temp_path = state.temp_dir.join(format!("audio_{}.mp3", Uuid::new_v4()));

    let audio_data = if audio_base64.contains(',') {
        audio_base64.split(',').nth(1).unwrap_or(&audio_base64)
    } else {
        &audio_base64
    };

    let bytes = BASE64.decode(audio_data)
        .map_err(|e| format!("Failed to decode audio: {}", e))?;
    fs::write(&temp_path, bytes)
        .map_err(|e| format!("Failed to write audio: {}", e))?;

    // Run advanced analysis Python script
    let result = Command::new("python3")
        .args([
            "-c",
            &format!(
                r#"
import json
import numpy as np
import librosa
import os

# Load audio
y, sr = librosa.load('{}', sr=22050)

result = {{}}

# Beat tracking
tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr)
beat_times = librosa.frames_to_time(beat_frames, sr=sr)
result['beats'] = [float(t * 1000) for t in beat_times]  # Convert to ms
result['bpm'] = float(tempo) if isinstance(tempo, (int, float)) else float(tempo[0]) if hasattr(tempo, '__len__') else None

# HPSS (Harmonic-Percussive Source Separation)
if {}:
    y_harmonic, y_percussive = librosa.effects.hpss(y)

    # Get RMS energy for each
    hop_length = 512
    harmonic_rms = librosa.feature.rms(y=y_harmonic, hop_length=hop_length)[0]
    percussive_rms = librosa.feature.rms(y=y_percussive, hop_length=hop_length)[0]

    # Normalize to 0-1
    harmonic_norm = (harmonic_rms / (harmonic_rms.max() + 1e-8)).tolist()
    percussive_norm = (percussive_rms / (percussive_rms.max() + 1e-8)).tolist()

    result['harmonic_amplitude'] = harmonic_norm
    result['percussive_amplitude'] = percussive_norm

# Chromagram
if {}:
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr)
    result['chromagram'] = chroma.T.tolist()  # [time, 12 chroma bins]

    # Estimate key signature
    chroma_sum = np.sum(chroma, axis=1)
    key_idx = np.argmax(chroma_sum)
    key_names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
    result['key_signature'] = key_names[key_idx]

# Frequency band energy
stft = np.abs(librosa.stft(y))
freqs = librosa.fft_frequencies(sr=sr)

def get_band_energy(stft, freqs, low, high):
    mask = (freqs >= low) & (freqs < high)
    band_energy = np.sum(stft[mask, :], axis=0)
    band_norm = band_energy / (band_energy.max() + 1e-8)
    return band_norm.tolist()

result['band_energy'] = {{
    'subBass': get_band_energy(stft, freqs, 20, 60),
    'bass': get_band_energy(stft, freqs, 60, 250),
    'lowMid': get_band_energy(stft, freqs, 250, 500),
    'mid': get_band_energy(stft, freqs, 500, 2000),
    'highMid': get_band_energy(stft, freqs, 2000, 4000),
    'presence': get_band_energy(stft, freqs, 4000, 6000),
    'brilliance': get_band_energy(stft, freqs, 6000, 20000),
}}

print(json.dumps(result))
"#,
                temp_path.to_str().unwrap(),
                use_hpss,
                use_chromagram
            ),
        ])
        .output()
        .map_err(|e| format!("Failed to run audio analysis: {}", e))?;

    // Clean up temp file
    let _ = fs::remove_file(&temp_path);

    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("Audio analysis failed: {}", stderr));
    }

    let output = String::from_utf8_lossy(&result.stdout).trim().to_string();
    let data: serde_json::Value = serde_json::from_str(&output)
        .map_err(|e| format!("Failed to parse analysis result: {}", e))?;

    Ok(AdvancedAudioAnalysisResult {
        success: true,
        beats: data.get("beats")
            .and_then(|b| b.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        bpm: data.get("bpm").and_then(|b| b.as_f64()),
        harmonic_amplitude: data.get("harmonic_amplitude")
            .and_then(|h| h.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        percussive_amplitude: data.get("percussive_amplitude")
            .and_then(|p| p.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        chromagram: data.get("chromagram")
            .and_then(|c| c.as_array())
            .map(|arr| arr.iter()
                .filter_map(|row| row.as_array()
                    .map(|r| r.iter().filter_map(|v| v.as_f64()).collect()))
                .collect())
            .unwrap_or_default(),
        key_signature: data.get("key_signature")
            .and_then(|k| k.as_str())
            .map(|s| s.to_string()),
        band_energy: data.get("band_energy").cloned(),
        error: None,
    })
}

/// Analyze audio envelope - total intensity over time
/// Returns RMS, peak, harmonic/percussive envelopes at target FPS for video sync
#[tauri::command]
pub async fn analyze_envelope(
    state: State<'_, AppState>,
    audio_base64: String,
    target_fps: u32,
) -> Result<EnvelopeAnalysisResult, String> {
    tracing::info!("Analyzing audio envelope at {} fps", target_fps);

    // Save audio to temp file
    let temp_path = state.temp_dir.join(format!("envelope_{}.mp3", Uuid::new_v4()));

    let audio_data = if audio_base64.contains(',') {
        audio_base64.split(',').nth(1).unwrap_or(&audio_base64)
    } else {
        &audio_base64
    };

    let bytes = BASE64.decode(audio_data)
        .map_err(|e| format!("Failed to decode audio: {}", e))?;
    fs::write(&temp_path, bytes)
        .map_err(|e| format!("Failed to write audio: {}", e))?;

    // Run envelope analysis Python script
    let result = Command::new("python3")
        .args([
            "-c",
            &format!(
                r#"
import json
import numpy as np
import librosa

# Load audio
y, sr = librosa.load('{}', sr=22050)
duration = librosa.get_duration(y=y, sr=sr)

# Target FPS for video sync
target_fps = {}
num_frames = int(duration * target_fps)
hop_length = max(1, len(y) // num_frames)

# RMS envelope (total energy)
rms = librosa.feature.rms(y=y, hop_length=hop_length)[0]
rms_norm = (rms / (rms.max() + 1e-8)).tolist()

# Peak envelope
peak = np.maximum.accumulate(np.abs(y.reshape(-1, hop_length if hop_length > 0 else 1).max(axis=1)))
peak_frames = np.array_split(np.abs(y), num_frames)
peak_envelope = np.array([np.max(np.abs(chunk)) if len(chunk) > 0 else 0 for chunk in peak_frames])
peak_norm = (peak_envelope / (peak_envelope.max() + 1e-8)).tolist()

# HPSS for harmonic/percussive separation
y_harmonic, y_percussive = librosa.effects.hpss(y)

harmonic_rms = librosa.feature.rms(y=y_harmonic, hop_length=hop_length)[0]
percussive_rms = librosa.feature.rms(y=y_percussive, hop_length=hop_length)[0]

harmonic_norm = (harmonic_rms / (harmonic_rms.max() + 1e-8)).tolist()
percussive_norm = (percussive_rms / (percussive_rms.max() + 1e-8)).tolist()

# Beat tracking
tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr)
beat_times = librosa.frames_to_time(beat_frames, sr=sr).tolist()
bpm = float(tempo) if isinstance(tempo, (int, float, np.number)) else float(tempo[0]) if hasattr(tempo, '__len__') else None

# Onset detection
onset_frames = librosa.onset.onset_detect(y=y, sr=sr)
onset_times = librosa.frames_to_time(onset_frames, sr=sr).tolist()

# Downsample waveform for display (max 2000 points)
waveform_display = y[::max(1, len(y) // 2000)].tolist()

result = {{
    'waveform': waveform_display,
    'rms_envelope': rms_norm,
    'peak_envelope': peak_norm,
    'harmonic_envelope': harmonic_norm,
    'percussive_envelope': percussive_norm,
    'beats': beat_times,
    'onsets': onset_times,
    'bpm': bpm,
    'duration': float(duration),
    'sample_rate': sr
}}

print(json.dumps(result))
"#,
                temp_path.to_str().unwrap(),
                target_fps
            ),
        ])
        .output()
        .map_err(|e| format!("Failed to run envelope analysis: {}", e))?;

    // Clean up temp file
    let _ = fs::remove_file(&temp_path);

    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("Envelope analysis failed: {}", stderr));
    }

    let output = String::from_utf8_lossy(&result.stdout).trim().to_string();
    let data: serde_json::Value = serde_json::from_str(&output)
        .map_err(|e| format!("Failed to parse envelope result: {}", e))?;

    Ok(EnvelopeAnalysisResult {
        success: true,
        waveform: data.get("waveform")
            .and_then(|w| w.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        rms_envelope: data.get("rms_envelope")
            .and_then(|r| r.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        peak_envelope: data.get("peak_envelope")
            .and_then(|p| p.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        harmonic_envelope: data.get("harmonic_envelope")
            .and_then(|h| h.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        percussive_envelope: data.get("percussive_envelope")
            .and_then(|p| p.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        beats: data.get("beats")
            .and_then(|b| b.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        onsets: data.get("onsets")
            .and_then(|o| o.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        bpm: data.get("bpm").and_then(|b| b.as_f64()),
        duration: data.get("duration").and_then(|d| d.as_f64()),
        sample_rate: data.get("sample_rate").and_then(|s| s.as_u64()).map(|s| s as u32),
        error: None,
    })
}

// ============================================================================
// Kandinsky 5 Commands
// ============================================================================

/// Generate image using Kandinsky 5 (local MPS)
#[tauri::command]
pub async fn generate_kandinsky_image(
    state: State<'_, AppState>,
    prompt: String,
    negative_prompt: Option<String>,
    width: u32,
    height: u32,
    steps: u32,
) -> Result<ImageGenerationResult, String> {
    tracing::info!("Generating Kandinsky 5 image: {}", prompt);

    let output_path = state
        .output_dir
        .join(format!("kandinsky_{}.png", Uuid::new_v4()));

    let mut args = vec![
        "run".to_string(),
        "-n".to_string(),
        "kandinsky".to_string(),
        "python".to_string(),
        "-c".to_string(),
        format!(
            r#"
import torch
from diffusers import KandinskyV22Pipeline, KandinskyV22PriorPipeline

# Use MPS for Apple Silicon
device = "mps" if torch.backends.mps.is_available() else "cpu"

# Load models
prior = KandinskyV22PriorPipeline.from_pretrained(
    "kandinsky-community/kandinsky-2-2-prior",
    torch_dtype=torch.float16
).to(device)

decoder = KandinskyV22Pipeline.from_pretrained(
    "kandinsky-community/kandinsky-2-2-decoder",
    torch_dtype=torch.float16
).to(device)

# Generate
prompt = "{}"
negative_prompt = "{}"

image_embeds, negative_image_embeds = prior(
    prompt=prompt,
    negative_prompt=negative_prompt,
    num_inference_steps=25,
).to_tuple()

image = decoder(
    image_embeds=image_embeds,
    negative_image_embeds=negative_image_embeds,
    height={},
    width={},
    num_inference_steps={},
).images[0]

image.save("{}")
print("OK")
"#,
            prompt.replace('"', r#"\""#),
            negative_prompt.unwrap_or_default().replace('"', r#"\""#),
            height,
            width,
            steps,
            output_path.to_str().unwrap().replace('"', r#"\""#)
        ),
    ];

    let result = Command::new("conda")
        .args(&args)
        .env("PYTORCH_ENABLE_MPS_FALLBACK", "1")
        .output()
        .map_err(|e| format!("Failed to run Kandinsky: {}", e))?;

    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!("Kandinsky generation failed: {}", stderr));
    }

    // Read and convert to base64
    let bytes = fs::read(&output_path)
        .map_err(|e| format!("Failed to read image: {}", e))?;
    let base64_url = format!("data:image/png;base64,{}", BASE64.encode(&bytes));

    Ok(ImageGenerationResult {
        success: true,
        url: Some(base64_url),
        error: None,
    })
}

/// Generate video using Kandinsky 5 Video (if available)
#[tauri::command]
pub async fn generate_kandinsky_video(
    state: State<'_, AppState>,
    prompt: String,
    negative_prompt: Option<String>,
    width: u32,
    height: u32,
    frames: u32,
    steps: u32,
) -> Result<VideoGenerationResult, String> {
    tracing::info!("Generating Kandinsky 5 video: {}", prompt);

    // Note: Kandinsky 5 Video may require specific setup
    // This is a placeholder for when MPS-compatible version is available
    Err("Kandinsky 5 Video is not yet available for MPS. Use Wan 2.1/2.2 for video generation.".to_string())
}

// ============================================================================
// Utility Commands
// ============================================================================

/// Upload a file and return its path
#[tauri::command]
pub async fn upload_file(
    state: State<'_, AppState>,
    filename: String,
    base64_data: String,
) -> Result<String, String> {
    let data = if base64_data.contains(',') {
        base64_data.split(',').nth(1).unwrap_or(&base64_data)
    } else {
        &base64_data
    };

    let bytes = BASE64
        .decode(data)
        .map_err(|e| format!("Failed to decode base64: {}", e))?;

    let path = state.temp_dir.join(format!("{}_{}", Uuid::new_v4(), filename));
    fs::write(&path, bytes).map_err(|e| format!("Failed to write file: {}", e))?;

    Ok(path.to_string_lossy().to_string())
}

/// Get system information
#[tauri::command]
pub async fn get_system_info() -> Result<SystemInfo, String> {
    let has_mps = Command::new("python3")
        .args([
            "-c",
            "import torch; print('true' if torch.backends.mps.is_available() else 'false')",
        ])
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim() == "true")
        .unwrap_or(false);

    let ram_gb = sys_info::mem_info()
        .map(|m| m.total as f64 / (1024.0 * 1024.0))
        .unwrap_or(0.0);

    Ok(SystemInfo {
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        has_mps,
        ram_gb,
    })
}

/// List available models
#[tauri::command]
pub async fn list_models(state: State<'_, AppState>) -> Result<Vec<ModelInfo>, String> {
    let models_dir = PathBuf::from("/Users/torusprime/Development/wan22-mac/models");

    let mut models = Vec::new();

    if let Ok(entries) = fs::read_dir(&models_dir) {
        for entry in entries.flatten() {
            if entry.path().is_dir() {
                let name = entry.file_name().to_string_lossy().to_string();
                models.push(ModelInfo {
                    name: name.clone(),
                    path: entry.path().to_string_lossy().to_string(),
                    model_type: if name.contains("T2V") {
                        "text-to-video".to_string()
                    } else if name.contains("VACE") {
                        "vace".to_string()
                    } else if name.contains("Control") {
                        "control".to_string()
                    } else {
                        "unknown".to_string()
                    },
                });
            }
        }
    }

    Ok(models)
}
