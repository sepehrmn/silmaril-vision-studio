//! Tauri Commands for Silmaril Vision Studio
//!
//! All backend commands that can be invoked from the frontend.

use crate::{AppState, models::*};
use base64::{Engine as _, engine::general_purpose::STANDARD as BASE64};
use std::fs;
use std::path::{Path, PathBuf};
use tokio::process::Command;
use tauri::State;
use uuid::Uuid;

/// Helper to convert Path to string with proper error handling
fn path_to_str(path: &Path) -> Result<&str, String> {
    path.to_str()
        .ok_or_else(|| format!("Invalid UTF-8 in path: {}", path.display()))
}

/// Helper to truncate stderr to avoid huge error messages (max 8KB)
fn truncate_stderr(stderr: &[u8]) -> String {
    const MAX_LEN: usize = 8192;
    let s = String::from_utf8_lossy(stderr);
    if s.len() <= MAX_LEN {
        s.into_owned()
    } else {
        format!("{}...[truncated, {} total bytes]", &s[..MAX_LEN], s.len())
    }
}

// ============================================================================
// Image Generation Commands
// ============================================================================

/// Generate an image using FAL.ai GPT Image 1.5
#[tauri::command]
pub async fn generate_image(
    _state: State<'_, AppState>,
    prompt: String,
    image_size: String,
    quality: String,
) -> Result<ImageGenerationResult, String> {
    tracing::info!("Generating image: {}", prompt);

    // FAL.ai returns URLs directly, no local output needed
    // Use JSON serialization via env var to prevent command injection
    let params = serde_json::json!({
        "prompt": prompt,
        "image_size": image_size,
        "quality": quality
    });

    let result = Command::new("python3")
        .args([
            "-c",
            r#"
import fal_client
import os
import json

params = json.loads(os.environ.get('SILMARIL_PARAMS', '{}'))

result = fal_client.subscribe(
    "fal-ai/gpt-image-1",
    arguments={
        "prompt": params.get('prompt', ''),
        "image_size": params.get('image_size', '1024x1024'),
        "quality": params.get('quality', 'standard')
    }
)

if result.get('images'):
    img = result['images'][0]
    print(img.get('url', ''))
"#,
        ])
        .env("SILMARIL_PARAMS", params.to_string())
        .output()
        .await
        .map_err(|e| format!("Failed to run Python: {}", e))?;

    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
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
    _state: State<'_, AppState>,
    prompt: String,
    image_url: String,
    quality: String,
) -> Result<ImageGenerationResult, String> {
    tracing::info!("Editing image: {}", prompt);

    // Use JSON serialization via env var to prevent command injection
    let params = serde_json::json!({
        "prompt": prompt,
        "image_url": image_url,
        "quality": quality
    });

    let result = Command::new("python3")
        .args([
            "-c",
            r#"
import fal_client
import os
import json

params = json.loads(os.environ.get('SILMARIL_PARAMS', '{}'))

result = fal_client.subscribe(
    "fal-ai/gpt-image-1/edit",
    arguments={
        "prompt": params.get('prompt', ''),
        "image_url": params.get('image_url', ''),
        "quality": params.get('quality', 'standard')
    }
)

if result.get('images'):
    img = result['images'][0]
    print(img.get('url', ''))
"#,
        ])
        .env("SILMARIL_PARAMS", params.to_string())
        .output()
        .await
        .map_err(|e| format!("Failed to run Python: {}", e))?;

    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
        return Err(format!("Edit failed: {}", stderr));
    }

    let url = String::from_utf8_lossy(&result.stdout).trim().to_string();

    Ok(ImageGenerationResult {
        success: true,
        url: Some(url),
        error: None,
    })
}

/// Stylize an image using FAL.ai Flux image-to-image
#[tauri::command]
pub async fn stylize_image(
    _state: State<'_, AppState>,
    prompt: String,
    image_base64: String,
    strength: f32,
) -> Result<ImageGenerationResult, String> {
    tracing::info!("Stylizing image with prompt: {}", prompt);

    // Clamp strength to valid range
    let strength = strength.clamp(0.1, 1.0);

    let params = serde_json::json!({
        "prompt": prompt,
        "image_base64": image_base64,
        "strength": strength
    });

    let result = Command::new("python3")
        .args([
            "-c",
            r#"
import fal_client
import os
import json
import base64
import tempfile

params = json.loads(os.environ.get('SILMARIL_PARAMS', '{}'))
image_b64 = params.get('image_base64', '')
prompt = params.get('prompt', '')
strength = params.get('strength', 0.75)

# Handle data URL format
if ',' in image_b64:
    image_b64 = image_b64.split(',')[1]

# Save to temp file for upload
with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as f:
    f.write(base64.b64decode(image_b64))
    temp_path = f.name

# Upload to FAL
image_url = fal_client.upload_file(temp_path)
os.unlink(temp_path)

# Use Flux dev image-to-image for stylization
result = fal_client.subscribe(
    "fal-ai/flux/dev/image-to-image",
    arguments={
        "prompt": prompt,
        "image_url": image_url,
        "strength": strength,
        "num_inference_steps": 28,
        "guidance_scale": 3.5
    }
)

if result.get('images'):
    img = result['images'][0]
    print(img.get('url', ''))
else:
    print('')
"#,
        ])
        .env("SILMARIL_PARAMS", params.to_string())
        .output()
        .await
        .map_err(|e| format!("Failed to run Python: {}", e))?;

    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
        return Err(format!("Stylization failed: {}", stderr));
    }

    let url = String::from_utf8_lossy(&result.stdout).trim().to_string();
    if url.is_empty() {
        return Err("Stylization returned no image".to_string());
    }

    Ok(ImageGenerationResult {
        success: true,
        url: Some(url),
        error: None,
    })
}

/// Detect layers in an image
#[tauri::command]
pub async fn detect_layers(
    _state: State<'_, AppState>,
    image_url: String,
    num_layers: u32,
) -> Result<LayerDetectionResult, String> {
    tracing::info!("Detecting {} layers", num_layers);

    // Use JSON serialization via env var to prevent command injection
    let params = serde_json::json!({
        "image_url": image_url,
        "num_layers": num_layers
    });

    let result = Command::new("python3")
        .args([
            "-c",
            r#"
import fal_client
import os
import json

params = json.loads(os.environ.get('SILMARIL_PARAMS', '{}'))

result = fal_client.subscribe(
    "fal-ai/qwen-image-layered",
    arguments={
        "image_url": params.get('image_url', ''),
        "num_layers": params.get('num_layers', 4)
    }
)

print(json.dumps(result))
"#,
        ])
        .env("SILMARIL_PARAMS", params.to_string())
        .output()
        .await
        .map_err(|e| format!("Failed to run Python: {}", e))?;

    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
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

/// Estimate depth using local DA3CoreML (Depth Anything 3 for Apple Silicon)
#[tauri::command]
pub async fn estimate_depth(
    state: State<'_, AppState>,
    image_path: String,
) -> Result<DepthEstimationResult, String> {
    tracing::info!("Estimating depth for: {}", image_path);

    let output_dir = state.output_dir.join(format!("depth_{}", Uuid::new_v4()));
    fs::create_dir_all(&output_dir)
        .map_err(|e| format!("Failed to create output dir: {}", e))?;

    // DA3CoreML paths from AppState (configurable via SILMARIL_DA3_DIR env var)
    let da3_dir = &state.da3_dir;
    let da3_cli = da3_dir.join(".build/release/da3-coreml");
    let backbone = da3_dir.join("Models/compiled/da3_backbone_giant_official.mlmodelc");
    let head = da3_dir.join("Models/compiled/dualdpt_giant_da3.mlmodelc");

    // Verify CLI exists
    if !da3_cli.exists() {
        return Err(format!("DA3CoreML CLI not found at: {}. Please build DA3CoreML first or set SILMARIL_DA3_DIR.", da3_cli.display()));
    }

    // Verify models exist
    if !backbone.exists() {
        return Err(format!("DA3 backbone model not found at: {}. Please ensure models are compiled.", backbone.display()));
    }
    if !head.exists() {
        return Err(format!("DA3 head model not found at: {}. Please ensure models are compiled.", head.display()));
    }

    // Verify input image exists
    if !std::path::Path::new(&image_path).exists() {
        return Err(format!("Input image not found at: {}", image_path));
    }

    tracing::info!("Running DA3CoreML with backbone: {}, head: {}", backbone.display(), head.display());

    // Run DA3CoreML inference
    let result = Command::new(&da3_cli)
        .args([
            "infer",
            "--backbone", path_to_str(&backbone)?,
            "--head", path_to_str(&head)?,
            "--model-size", "giant",
            "--output", path_to_str(&output_dir)?,
            &image_path,
        ])
        .output()
        .await
        .map_err(|e| format!("Failed to run DA3CoreML: {}", e))?;

    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
        return Err(format!("Depth estimation failed: {}", stderr));
    }

    // Find the output depth PNG (DA3CoreML outputs {basename}_depth.png)
    let depth_files: Vec<_> = fs::read_dir(&output_dir)
        .map_err(|e| format!("Failed to read output dir: {}", e))?
        .filter_map(|e| e.ok())
        .filter(|e| {
            e.path()
                .file_name()
                .and_then(|n| n.to_str())
                .map(|n| n.ends_with("_depth.png"))
                .unwrap_or(false)
        })
        .collect();

    if depth_files.is_empty() {
        // List what files were actually created for debugging
        let files_in_dir: Vec<_> = fs::read_dir(&output_dir)
            .ok()
            .map(|entries| {
                entries
                    .filter_map(|e| e.ok())
                    .filter_map(|e| e.file_name().to_str().map(|s| s.to_string()))
                    .collect()
            })
            .unwrap_or_default();
        return Err(format!(
            "DA3CoreML did not produce a depth output. Files in output dir: {:?}",
            files_in_dir
        ));
    }

    let depth_file = &depth_files[0];

    // Read depth image and convert to base64
    let depth_bytes = fs::read(depth_file.path())
        .map_err(|e| format!("Failed to read depth map: {}", e))?;
    let depth_base64 = format!("data:image/png;base64,{}", BASE64.encode(&depth_bytes));

    Ok(DepthEstimationResult {
        success: true,
        depth_map_url: Some(depth_file.path().to_string_lossy().to_string()),
        depth_map_base64: Some(depth_base64),
        error: None,
    })
}

/// Generate Gaussian splat using ML-SHARP (Apple's single-image to 3DGS)
#[tauri::command]
pub async fn generate_splat(
    state: State<'_, AppState>,
    image_path: String,
) -> Result<SplatGenerationResult, String> {
    tracing::info!("Generating splat for: {}", image_path);

    // Verify input image exists
    if !std::path::Path::new(&image_path).exists() {
        return Err(format!("Input image not found at: {}", image_path));
    }

    // Check if sharp CLI is available
    let sharp_check = Command::new("which")
        .arg("sharp")
        .output()
        .await;

    if sharp_check.is_err() || !sharp_check.unwrap().status.success() {
        return Err("ML-SHARP CLI 'sharp' not found. Install with: pip install -e /path/to/ml-sharp".to_string());
    }

    // Create temp directories for input and output
    let job_id = Uuid::new_v4();
    let input_dir = state.temp_dir.join(format!("splat_in_{}", job_id));
    let output_dir = state.temp_dir.join(format!("splat_out_{}", job_id));

    fs::create_dir_all(&input_dir)
        .map_err(|e| format!("Failed to create input dir: {}", e))?;
    fs::create_dir_all(&output_dir)
        .map_err(|e| format!("Failed to create output dir: {}", e))?;

    // Copy input image to input directory (sharp expects a directory)
    let input_filename = PathBuf::from(&image_path)
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "input.jpg".to_string());
    let input_copy = input_dir.join(&input_filename);
    fs::copy(&image_path, &input_copy)
        .map_err(|e| format!("Failed to copy input image: {}", e))?;

    tracing::info!("Running ML-SHARP predict on: {}", input_dir.display());
    tracing::info!("Output directory: {}", output_dir.display());

    // Run ML-SHARP prediction
    // Uses MPS on Apple Silicon, model auto-downloads on first run
    let result = Command::new("sharp")
        .args([
            "predict",
            "-i", path_to_str(&input_dir)?,
            "-o", path_to_str(&output_dir)?,
        ])
        .env("PYTORCH_ENABLE_MPS_FALLBACK", "1")
        .output()
        .await
        .map_err(|e| format!("Failed to run ML-SHARP: {}", e))?;

    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
        let stdout = String::from_utf8_lossy(&result.stdout);
        tracing::error!("ML-SHARP failed with status: {:?}", result.status);
        tracing::error!("stderr: {}", stderr);
        tracing::error!("stdout: {}", stdout);
        return Err(format!("Splat generation failed: {} {}", stderr, stdout));
    }

    tracing::info!("ML-SHARP completed successfully");

    // Find the output .ply file
    let ply_files: Vec<_> = fs::read_dir(&output_dir)
        .map_err(|e| format!("Failed to read output dir: {}", e))?
        .filter_map(|e| e.ok())
        .filter(|e| {
            e.path()
                .extension()
                .map(|ext| ext == "ply")
                .unwrap_or(false)
        })
        .collect();

    let ply_file = ply_files
        .first()
        .ok_or("ML-SHARP did not produce a .ply output")?;

    tracing::info!("Found PLY output: {}", ply_file.path().display());

    // Get file size
    let ply_bytes = fs::read(ply_file.path())
        .map_err(|e| format!("Failed to read PLY: {}", e))?;
    let file_size_mb = ply_bytes.len() as f64 / (1024.0 * 1024.0);
    tracing::info!("PLY file size: {:.2} MB", file_size_mb);
    
    // Only include base64 for files under 10MB to avoid IPC size limits
    // For larger files, frontend should use ply_url with Tauri's filesystem API
    let ply_base64 = if file_size_mb < 10.0 {
        Some(format!("data:application/octet-stream;base64,{}", BASE64.encode(&ply_bytes)))
    } else {
        tracing::info!("File too large for base64 IPC, using file path only");
        None
    };

    // Cleanup temp directories
    let _ = fs::remove_dir_all(&input_dir);
    // Keep output dir for now in case user wants to access the file directly

    Ok(SplatGenerationResult {
        success: true,
        ply_url: Some(ply_file.path().to_string_lossy().to_string()),
        ply_base64,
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
    // Input validation
    if prompt.trim().is_empty() {
        return Err("Prompt cannot be empty".to_string());
    }
    if frame_count == 0 || frame_count > 300 {
        return Err("Frame count must be between 1 and 300".to_string());
    }
    if steps == 0 || steps > 100 {
        return Err("Steps must be between 1 and 100".to_string());
    }
    if guidance_scale < 0.0 || guidance_scale > 30.0 {
        return Err("Guidance scale must be between 0 and 30".to_string());
    }
    let valid_resolutions = ["480p", "720p", "1080p", "480x480", "720x720", "1280x720"];
    if !valid_resolutions.contains(&resolution.as_str()) {
        return Err(format!("Invalid resolution '{}'. Valid options: {:?}", resolution, valid_resolutions));
    }

    tracing::info!("Generating video with {}: {}", model, prompt);

    let output_path = state.output_dir.join(format!("video_{}.mp4", Uuid::new_v4()));

    // Build command arguments - use scripts_dir from AppState
    let script_path = state.scripts_dir.join("generate_unified.py");
    let mut args = vec![
        "run".to_string(),
        "-n".to_string(),
        "wan".to_string(),
        "python".to_string(),
        path_to_str(&script_path)?.to_string(),
        "--model".to_string(),
        model.clone(),
        "--prompt".to_string(),
        prompt.clone(),
        "--output".to_string(),
        path_to_str(&output_path)?.to_string(),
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
        .await
        .map_err(|e| format!("Failed to run video generation: {}", e))?;

    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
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

    let script_path = state.scripts_dir.join(script);
    let result = Command::new("python3")
        .args([
            path_to_str(&script_path)?,
            "--input",
            &image_path,
            "--output",
            path_to_str(&output_path)?,
        ])
        .output()
        .await
        .map_err(|e| format!("Failed to extract control: {}", e))?;

    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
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

    // Use JSON serialization via env var to prevent command injection
    let params = serde_json::json!({
        "prompt": prompt,
        "duration": duration,
        "lyrics": lyrics
    });

    let result = Command::new("python3")
        .args([
            "-c",
            r#"
import os
import requests
import json
import base64

params = json.loads(os.environ.get('SILMARIL_PARAMS', '{}'))
api_key = os.getenv('ELEVENLABS_API_KEY', '')
url = 'https://api.elevenlabs.io/v1/music/generate'

payload = {
    'prompt': params.get('prompt', ''),
    'duration_seconds': params.get('duration', 30),
}

if params.get('lyrics'):
    payload['lyrics'] = params['lyrics']

headers = {'xi-api-key': api_key}
response = requests.post(url, json=payload, headers=headers)

if response.status_code == 200:
    audio_b64 = base64.b64encode(response.content).decode()
    print(f'data:audio/mpeg;base64,{audio_b64}')
else:
    print(f'ERROR: {response.text}')
"#,
        ])
        .env("SILMARIL_PARAMS", params.to_string())
        .output()
        .await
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

/// Generate local music using Tencent SongGeneration (MLX/CoreML)
#[tauri::command]
pub async fn generate_local_music(
    state: State<'_, AppState>,
    prompt: String,
    duration: u32,
    telemetry: Option<Vec<TelemetryPoint>>,
) -> Result<LocalMusicGenerationResult, String> {
    // 1. Strict Input Validation
    if prompt.trim().is_empty() {
        return Err("Prompt cannot be empty".to_string());
    }
    // Duration limit (e.g., 10s to 5 mins)
    if duration < 5 || duration > 300 {
        return Err("Duration must be between 5 and 300 seconds".to_string());
    }
    // Telemetry validation (check ranges)
    if let Some(points) = &telemetry {
        if points.len() > 10_000 {
             return Err("Telemetry data too large (>10k points)".to_string());
        }
        for p in points {
            if !p.x.is_finite() || !p.y.is_finite() || !p.t.is_finite() {
                return Err("Telemetry data contains invalid values (NaN/Inf)".to_string());
            }
        }
    }

    tracing::info!("Generating local music: '{}' ({}s)", prompt, duration);

    // 2. Prepare Resources
    let output_path = state.output_dir.join(format!("local_music_{}.wav", Uuid::new_v4()));
    
    // Save telemetry to temp file if present
    let telemetry_path = if let Some(points) = telemetry {
        let path = state.temp_dir.join(format!("telemetry_{}.json", Uuid::new_v4()));
        let json = serde_json::to_string(&points)
            .map_err(|e| format!("Failed to serialize telemetry: {}", e))?;
        // Use standard fs write
        fs::write(&path, json)
            .map_err(|e| format!("Failed to write telemetry file: {}", e))?;
        Some(path)
    } else {
        None
    };

    // 3. Locate Script (Prioritize configured dir, then bundled resource)
    let script_path = state.scripts_dir.join("local_music_gen.py");
    if !script_path.exists() {
         return Err(format!("Generator script not found at: {}", script_path.display()));
    }

    // 4. Execution
    let params = serde_json::json!({
        "prompt": prompt,
        "duration": duration,
        "telemetry_path": telemetry_path.as_ref().map(|p| p.to_string_lossy()),
        "output_path": output_path.to_string_lossy()
    });

    let result = Command::new("python3")
        .arg(path_to_str(&script_path)?)
        .env("SILMARIL_PARAMS", params.to_string())
        .output()
        .await
        .map_err(|e| format!("Failed to execute python process: {}", e))?;

    // 5. Cleanup
    if let Some(path) = telemetry_path {
        let _ = fs::remove_file(path);
    }

    // 6. Output Handling
    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
        tracing::error!("Music generation failed. Stderr: {}", stderr);
        return Err(format!("Generation process failed: {}", stderr));
    }

    if !output_path.exists() {
        return Err("Output audio file was not created by the generator script.".to_string());
    }

    // For files >1MB, use file path directly (frontend will use convertFileSrc)
    // This avoids 33% IPC bloat from base64 and reduces memory pressure
    let file_size = fs::metadata(&output_path)
        .map(|m| m.len())
        .unwrap_or(0);

    let audio_url = if file_size > 1_000_000 {
        // Large file: return file path for asset protocol
        format!("file://{}", output_path.display())
    } else {
        // Small file: base64 is fine
        let audio_bytes = fs::read(&output_path)
            .map_err(|e| format!("Failed to read generated audio: {}", e))?;
        format!("data:audio/wav;base64,{}", BASE64.encode(&audio_bytes))
    };

    Ok(LocalMusicGenerationResult {
        success: true,
        audio_url: Some(audio_url),
        error: None,
    })
}

/// Transcribe audio using ElevenLabs Speech-to-Text
#[tauri::command]
pub async fn transcribe_audio(audio_base64: String) -> Result<TranscriptionResult, String> {
    tracing::info!("Transcribing audio");

    // Use environment variable to pass base64 data safely (avoids shell injection)
    let result = Command::new("python3")
        .args([
            "-c",
            r#"
import os
import requests
import json
import base64
import tempfile

api_key = os.getenv('ELEVENLABS_API_KEY', '')
audio_data = os.environ.get('SILMARIL_AUDIO_DATA', '')

# Decode base64 audio
if ',' in audio_data:
    audio_data = audio_data.split(',')[1]
audio_bytes = base64.b64decode(audio_data)

# Save to temp file
with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
    f.write(audio_bytes)
    temp_path = f.name

# Transcribe
url = 'https://api.elevenlabs.io/v1/speech-to-text'
headers = {'xi-api-key': api_key}
files = {'audio': open(temp_path, 'rb')}
data = {'timestamps_granularity': 'word'}

response = requests.post(url, headers=headers, files=files, data=data)
os.unlink(temp_path)

if response.status_code == 200:
    print(json.dumps(response.json()))
else:
    print(json.dumps({"error": response.text}))
"#,
        ])
        .env("SILMARIL_AUDIO_DATA", &audio_base64)
        .output()
        .await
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

    let script_path = state.scripts_dir.join("analyze_audio.py");
    let result = Command::new("python3")
        .args([
            path_to_str(&script_path)?,
            "--input",
            &audio_path,
            "--fps",
            "16",
        ])
        .output()
        .await
        .map_err(|e| format!("Failed to analyze audio: {}", e))?;

    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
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

/// Advanced audio analysis with HPSS and Chromagram
/// Uses librosa for HPSS (Harmonic-Percussive Source Separation) and chromagram analysis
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

    // Use JSON params via env var to avoid path injection
    let params = serde_json::json!({
        "audio_path": path_to_str(&temp_path)?,
        "use_hpss": use_hpss,
        "use_chromagram": use_chromagram
    });

    // Run advanced analysis Python script
    let result = Command::new("python3")
        .args([
            "-c",
            r#"
import json
import numpy as np
import librosa
import os

params = json.loads(os.environ.get('SILMARIL_PARAMS', '{}'))
audio_path = params.get('audio_path', '')
use_hpss = params.get('use_hpss', False)
use_chromagram = params.get('use_chromagram', False)

# Load audio
y, sr = librosa.load(audio_path, sr=22050)

result = {}

# Beat tracking
tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr)
beat_times = librosa.frames_to_time(beat_frames, sr=sr)
result['beats'] = [float(t * 1000) for t in beat_times]  # Convert to ms
result['bpm'] = float(tempo) if isinstance(tempo, (int, float)) else float(tempo[0]) if hasattr(tempo, '__len__') else None

# HPSS (Harmonic-Percussive Source Separation)
if use_hpss:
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
if use_chromagram:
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

result['band_energy'] = {
    'subBass': get_band_energy(stft, freqs, 20, 60),
    'bass': get_band_energy(stft, freqs, 60, 250),
    'lowMid': get_band_energy(stft, freqs, 250, 500),
    'mid': get_band_energy(stft, freqs, 500, 2000),
    'highMid': get_band_energy(stft, freqs, 2000, 4000),
    'presence': get_band_energy(stft, freqs, 4000, 6000),
    'brilliance': get_band_energy(stft, freqs, 6000, 20000),
}

print(json.dumps(result))
"#,
        ])
        .env("SILMARIL_PARAMS", params.to_string())
        .output()
        .await
        .map_err(|e| format!("Failed to run audio analysis: {}", e))?;

    // Clean up temp file
    let _ = fs::remove_file(&temp_path);

    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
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

    // Use JSON params via env var to avoid path injection
    let params = serde_json::json!({
        "audio_path": path_to_str(&temp_path)?,
        "target_fps": target_fps
    });

    // Run envelope analysis Python script
    let result = Command::new("python3")
        .args([
            "-c",
            r#"
import json
import warnings
import numpy as np
import librosa
import os

# Suppress librosa warnings about audio file format
warnings.filterwarnings('ignore')

params = json.loads(os.environ.get('SILMARIL_PARAMS', '{}'))
audio_path = params.get('audio_path', '')
target_fps = params.get('target_fps', 30)

# Load audio
y, sr = librosa.load(audio_path, sr=22050)
duration = librosa.get_duration(y=y, sr=sr)

num_frames = max(1, int(duration * target_fps))

# Helper function to resample any envelope to target frame count
def resample_to_frames(envelope, target_len):
    if len(envelope) == target_len:
        return envelope
    if len(envelope) == 0:
        return np.zeros(target_len)
    # Use linear interpolation to resample
    x_old = np.linspace(0, 1, len(envelope))
    x_new = np.linspace(0, 1, target_len)
    return np.interp(x_new, x_old, envelope)

# RMS envelope (total energy) - use standard hop for quality, then resample
hop_length = 512
rms = librosa.feature.rms(y=y, hop_length=hop_length)[0]
rms_resampled = resample_to_frames(rms, num_frames)
rms_norm = (rms_resampled / (rms_resampled.max() + 1e-8)).tolist()

# Peak envelope - compute per-frame max amplitude
peak_frames = np.array_split(np.abs(y), num_frames)
peak_envelope = np.array([np.max(chunk) if len(chunk) > 0 else 0.0 for chunk in peak_frames])
peak_norm = (peak_envelope / (peak_envelope.max() + 1e-8)).tolist()

# HPSS for harmonic/percussive separation
y_harmonic, y_percussive = librosa.effects.hpss(y)

harmonic_rms = librosa.feature.rms(y=y_harmonic, hop_length=hop_length)[0]
percussive_rms = librosa.feature.rms(y=y_percussive, hop_length=hop_length)[0]

harmonic_resampled = resample_to_frames(harmonic_rms, num_frames)
percussive_resampled = resample_to_frames(percussive_rms, num_frames)

harmonic_norm = (harmonic_resampled / (harmonic_resampled.max() + 1e-8)).tolist()
percussive_norm = (percussive_resampled / (percussive_resampled.max() + 1e-8)).tolist()

# Beat tracking
tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr)
beat_times = librosa.frames_to_time(beat_frames, sr=sr).tolist()
# Handle tempo - can be scalar or array in different librosa versions
if hasattr(tempo, '__len__') and len(tempo) > 0:
    bpm = float(tempo[0])
elif isinstance(tempo, (int, float, np.floating)):
    bpm = float(tempo)
else:
    bpm = None

# Onset detection (transients)
onset_frames = librosa.onset.onset_detect(y=y, sr=sr)
onset_times = librosa.frames_to_time(onset_frames, sr=sr).tolist()

# Downsample waveform for display (max 2000 points)
waveform_len = min(2000, len(y))
waveform_display = resample_to_frames(y, waveform_len).tolist()

result = {
    'waveform': waveform_display,
    'rms_envelope': rms_norm,
    'peak_envelope': peak_norm,
    'harmonic_envelope': harmonic_norm,
    'percussive_envelope': percussive_norm,
    'beats': beat_times,
    'onsets': onset_times,
    'bpm': bpm,
    'duration': float(duration),
    'sample_rate': int(sr),
    'num_frames': num_frames
}

print(json.dumps(result))
"#,
        ])
        .env("SILMARIL_PARAMS", params.to_string())
        .output()
        .await
        .map_err(|e| format!("Failed to run envelope analysis: {}", e))?;

    // Clean up temp file
    let _ = fs::remove_file(&temp_path);

    let stdout = String::from_utf8_lossy(&result.stdout);
    let stderr = truncate_stderr(&result.stderr);

    tracing::info!("Python stdout: {}", stdout);
    if !stderr.is_empty() {
        tracing::warn!("Python stderr: {}", stderr);
    }

    if !result.status.success() {
        return Err(format!("Envelope analysis failed: {}", stderr));
    }

    let output = stdout.trim().to_string();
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

/// Separate audio into stems using Demucs (with HPSS fallback)
/// Returns playable isolated audio for each stem plus envelope data
#[tauri::command]
pub async fn separate_audio_sources(
    state: State<'_, AppState>,
    audio_base64: String,
    target_fps: u32,
) -> Result<SourceSeparationResult, String> {
    tracing::info!("Separating audio sources with Demucs at {} fps", target_fps);

    // Create unique ID for this separation
    let sep_id = Uuid::new_v4();
    let temp_path = state.temp_dir.join(format!("sep_{}.wav", sep_id));
    let output_dir = state.temp_dir.join(format!("sep_{}_out", sep_id));

    let audio_data = if audio_base64.contains(',') {
        audio_base64.split(',').nth(1).unwrap_or(&audio_base64)
    } else {
        &audio_base64
    };

    let bytes = BASE64.decode(audio_data)
        .map_err(|e| format!("Failed to decode audio: {}", e))?;
    fs::write(&temp_path, &bytes)
        .map_err(|e| format!("Failed to write audio: {}", e))?;

    // Create output directory with proper error handling
    fs::create_dir_all(&output_dir)
        .map_err(|e| format!("Failed to create output directory: {}", e))?;

    // Use JSON params via env var to avoid path injection
    let params = serde_json::json!({
        "audio_path": path_to_str(&temp_path)?,
        "output_dir": path_to_str(&output_dir)?,
        "target_fps": target_fps
    });

    // Run Demucs source separation (falls back to HPSS if not installed)
    let result = Command::new("python3")
        .args([
            "-c",
            r##"
import json
import warnings
import sys
import os
import base64
import tempfile

warnings.filterwarnings('ignore')

params = json.loads(os.environ.get('SILMARIL_PARAMS', '{}'))
audio_path = params.get('audio_path', '')
output_dir = params.get('output_dir', '')
target_fps = params.get('target_fps', 30)

def audio_to_base64(audio_array, sr):
    """Convert numpy audio array to base64-encoded WAV"""
    import io
    import soundfile as sf
    buffer = io.BytesIO()
    sf.write(buffer, audio_array, sr, format='WAV')
    buffer.seek(0)
    return base64.b64encode(buffer.read()).decode('utf-8')

def compute_envelope(y_track, sr, num_frames):
    """Compute normalized RMS envelope"""
    import numpy as np
    import librosa
    if len(y_track) == 0:
        return [0.0] * num_frames
    hop_length = 512
    rms = librosa.feature.rms(y=y_track, hop_length=hop_length)[0]
    # Resample to target frames
    if len(rms) != num_frames:
        x_old = np.linspace(0, 1, len(rms))
        x_new = np.linspace(0, 1, num_frames)
        rms = np.interp(x_new, x_old, rms)
    max_val = rms.max()
    if max_val < 1e-8:
        return [0.0] * num_frames
    return (rms / max_val).tolist()

try:
    import numpy as np
    import librosa
    import soundfile as sf
except ImportError as e:
    print(json.dumps({"error": f"Missing dependency: {e}"}))
    sys.exit(1)

# Load audio
y, sr = librosa.load(audio_path, sr=44100, mono=False)
if y.ndim == 1:
    y = np.stack([y, y])  # Convert mono to stereo
duration = librosa.get_duration(y=y[0], sr=sr)
num_frames = max(1, int(duration * target_fps))

tracks = []
use_demucs = False

# Try Demucs first
try:
    import torch
    import torchaudio
    from demucs.pretrained import get_model
    from demucs.apply import apply_model

    # Load Demucs model (htdemucs is the default 4-stem model)
    model = get_model('htdemucs')
    model.eval()

    # Use MPS if available (Apple Silicon)
    if torch.backends.mps.is_available():
        device = torch.device('mps')
    elif torch.cuda.is_available():
        device = torch.device('cuda')
    else:
        device = torch.device('cpu')

    model.to(device)

    # Prepare audio tensor
    audio_tensor = torch.tensor(y, dtype=torch.float32).unsqueeze(0)  # [1, 2, samples]
    audio_tensor = audio_tensor.to(device)

    # Apply separation
    with torch.no_grad():
        sources = apply_model(model, audio_tensor, device=device, progress=False)

    # sources shape: [1, 4, 2, samples] - 4 stems: drums, bass, other, vocals
    sources = sources.cpu().numpy()[0]  # [4, 2, samples]

    stem_names = ['drums', 'bass', 'other', 'vocals']
    stem_colors = ['#f97316', '#3b82f6', '#8b5cf6', '#22c55e']
    stem_labels = ['Drums', 'Bass', 'Other', 'Vocals']

    for i, (name, color, label) in enumerate(zip(stem_names, stem_colors, stem_labels)):
        stem_audio = sources[i]  # [2, samples]
        # Mix to mono for envelope
        mono = np.mean(stem_audio, axis=0)
        envelope = compute_envelope(mono, sr, num_frames)
        # Encode stereo audio as base64 WAV
        audio_b64 = audio_to_base64(stem_audio.T, sr)  # sf.write expects [samples, channels]
        tracks.append({
            "label": label,
            "envelope": envelope,
            "color": color,
            "audio_base64": f"data:audio/wav;base64,{audio_b64}"
        })

    use_demucs = True

except Exception as demucs_error:
    # Fall back to HPSS if Demucs fails
    pass

if not use_demucs:
    # Fallback: Use librosa HPSS (harmonic/percussive separation)
    y_mono = np.mean(y, axis=0) if y.ndim > 1 else y

    # HPSS separation
    y_harmonic, y_percussive = librosa.effects.hpss(y_mono)

    # Frequency-based bass extraction
    S = np.abs(librosa.stft(y_mono))
    freqs = librosa.fft_frequencies(sr=sr)

    # Bass: frequencies below 250Hz
    bass_mask = freqs < 250
    bass_spec = np.zeros_like(S)
    bass_spec[bass_mask, :] = S[bass_mask, :]
    y_bass = librosa.istft(bass_spec)

    # High frequencies for "other/vocals" estimation
    high_mask = freqs > 2000
    high_spec = np.zeros_like(S)
    high_spec[high_mask, :] = S[high_mask, :]
    y_high = librosa.istft(high_spec)

    stems = [
        ('Percussion', y_percussive, '#f97316'),
        ('Bass (est.)', y_bass, '#3b82f6'),
        ('Music (est.)', y_harmonic, '#8b5cf6'),
        ('Vocals (est.)', y_high, '#22c55e'),
    ]

    for label, audio, color in stems:
        envelope = compute_envelope(audio, sr, num_frames)
        # Pad/trim to match original length
        if len(audio) < len(y_mono):
            audio = np.pad(audio, (0, len(y_mono) - len(audio)))
        else:
            audio = audio[:len(y_mono)]
        audio_b64 = audio_to_base64(audio, sr)
        tracks.append({
            "label": label,
            "envelope": envelope,
            "color": color,
            "audio_base64": f"data:audio/wav;base64,{audio_b64}"
        })

# Get vocals and music envelopes for legacy compatibility
vocals_envelope = next((t['envelope'] for t in tracks if 'Vocal' in t['label']), [])
music_envelope = next((t['envelope'] for t in tracks if 'Music' in t['label'] or 'Other' in t['label']), [])

result = {
    "vocals_envelope": vocals_envelope,
    "music_envelope": music_envelope,
    "tracks": tracks,
    "used_demucs": use_demucs
}

print(json.dumps(result))
"##,
        ])
        .env("SILMARIL_PARAMS", params.to_string())
        .env("PYTORCH_ENABLE_MPS_FALLBACK", "1")
        .output()
        .await
        .map_err(|e| format!("Failed to run source separation (is python3 installed with librosa?): {}", e))?;

    // Clean up temp files
    let _ = fs::remove_file(&temp_path);
    let _ = fs::remove_dir_all(&output_dir);

    let stdout = String::from_utf8_lossy(&result.stdout);
    let stderr = truncate_stderr(&result.stderr);

    tracing::info!("Source separation completed");
    if !stderr.is_empty() && !result.status.success() {
        tracing::warn!("stderr: {}", stderr);
    }

    if !result.status.success() {
        let error_msg = if stderr.contains("librosa") || stderr.contains("soundfile") {
            format!("Missing library. Install with: pip3 install librosa soundfile. Details: {}", stderr)
        } else if stderr.contains("ModuleNotFoundError") || stderr.contains("ImportError") {
            format!("Missing Python dependency: {}", stderr)
        } else {
            format!("Source separation failed: {}", stderr)
        };
        return Err(error_msg);
    }

    let output = stdout.trim().to_string();
    if output.is_empty() {
        return Err("Source separation returned empty output".to_string());
    }

    let data: serde_json::Value = serde_json::from_str(&output)
        .map_err(|e| format!("Failed to parse separation result: {} (output: {})", e, &output[..output.len().min(500)]))?;

    // Check for error in JSON response
    if let Some(error) = data.get("error").and_then(|e| e.as_str()) {
        return Err(format!("Source separation error: {}", error));
    }

    let used_demucs = data.get("used_demucs").and_then(|v| v.as_bool()).unwrap_or(false);
    tracing::info!("Used Demucs: {}", used_demucs);

    let tracks: Vec<SeparatedTrack> = data.get("tracks")
        .and_then(|t| t.as_array())
        .map(|arr| arr.iter()
            .filter_map(|t| {
                Some(SeparatedTrack {
                    label: t.get("label")?.as_str()?.to_string(),
                    envelope: t.get("envelope")?
                        .as_array()?
                        .iter()
                        .filter_map(|v| v.as_f64())
                        .collect(),
                    color: t.get("color")?.as_str()?.to_string(),
                    audio_base64: t.get("audio_base64").and_then(|a| a.as_str()).map(|s| s.to_string()),
                })
            })
            .collect())
        .unwrap_or_default();

    Ok(SourceSeparationResult {
        success: true,
        vocals_envelope: data.get("vocals_envelope")
            .and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        music_envelope: data.get("music_envelope")
            .and_then(|m| m.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default(),
        tracks,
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
    // Input validation
    if prompt.trim().is_empty() {
        return Err("Prompt cannot be empty".to_string());
    }
    if width < 64 || width > 2048 {
        return Err("Width must be between 64 and 2048".to_string());
    }
    if height < 64 || height > 2048 {
        return Err("Height must be between 64 and 2048".to_string());
    }
    if steps == 0 || steps > 150 {
        return Err("Steps must be between 1 and 150".to_string());
    }

    tracing::info!("Generating Kandinsky 5 image: {}", prompt);

    let output_path = state
        .output_dir
        .join(format!("kandinsky_{}.png", Uuid::new_v4()));

    // Use JSON serialization via env var to prevent command injection
    let params = serde_json::json!({
        "prompt": prompt,
        "negative_prompt": negative_prompt.unwrap_or_default(),
        "width": width,
        "height": height,
        "steps": steps,
        "output_path": output_path.to_string_lossy()
    });

    let args = vec![
        "run".to_string(),
        "-n".to_string(),
        "kandinsky".to_string(),
        "python".to_string(),
        "-c".to_string(),
        r#"
import os
import json
import torch
from diffusers import KandinskyV22Pipeline, KandinskyV22PriorPipeline

params = json.loads(os.environ.get('SILMARIL_PARAMS', '{}'))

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
image_embeds, negative_image_embeds = prior(
    prompt=params.get('prompt', ''),
    negative_prompt=params.get('negative_prompt', ''),
    num_inference_steps=25,
).to_tuple()

image = decoder(
    image_embeds=image_embeds,
    negative_image_embeds=negative_image_embeds,
    height=params.get('height', 512),
    width=params.get('width', 512),
    num_inference_steps=params.get('steps', 50),
).images[0]

image.save(params.get('output_path', 'output.png'))
print("OK")
"#.to_string(),
    ];

    let result = Command::new("conda")
        .args(&args)
        .env("SILMARIL_PARAMS", params.to_string())
        .env("PYTORCH_ENABLE_MPS_FALLBACK", "1")
        .output()
        .await
        .map_err(|e| format!("Failed to run Kandinsky: {}", e))?;

    if !result.status.success() {
        let stderr = truncate_stderr(&result.stderr);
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
    _state: State<'_, AppState>,
    prompt: String,
    _negative_prompt: Option<String>,
    _width: u32,
    _height: u32,
    _frames: u32,
    _steps: u32,
) -> Result<VideoGenerationResult, String> {
    tracing::info!("Kandinsky 5 video requested: {}", prompt);

    Err("Kandinsky 5 Video requires specific MPS-compatible setup which is not yet available on Apple Silicon. Use Wan 2.1/2.2 for local video generation instead.".to_string())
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
        .await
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
    let models_dir = &state.wan_models_dir;

    let mut models = Vec::new();

    if let Ok(entries) = fs::read_dir(models_dir) {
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

// ============================================================================
// Comprehensive Audio Dynamics for Wan Audio-Reactive
// ============================================================================

/// Comprehensive audio dynamics analysis for Wan audio-reactive video generation
/// Returns all spectral features, frequency bands, and reactive parameters
#[tauri::command]
pub async fn analyze_audio_dynamics(
    state: State<'_, AppState>,
    audio_base64: String,
    target_fps: u32,
) -> Result<AudioDynamicsResult, String> {
    tracing::info!("Analyzing audio dynamics for reactive generation at {} fps", target_fps);

    // Save audio to temp file
    let temp_path = state.temp_dir.join(format!("dynamics_{}.mp3", Uuid::new_v4()));

    let audio_data = if audio_base64.contains(',') {
        audio_base64.split(',').nth(1).unwrap_or(&audio_base64)
    } else {
        &audio_base64
    };

    let bytes = BASE64.decode(audio_data)
        .map_err(|e| format!("Failed to decode audio: {}", e))?;
    fs::write(&temp_path, bytes)
        .map_err(|e| format!("Failed to write audio: {}", e))?;

    // Use JSON params via env var to avoid path injection
    let params = serde_json::json!({
        "audio_path": path_to_str(&temp_path)?,
        "target_fps": target_fps
    });

    // Run comprehensive audio dynamics analysis
    let result = Command::new("python3")
        .args([
            "-c",
            r##"
import json
import warnings
import sys
import numpy as np
import os

warnings.filterwarnings('ignore')

try:
    import librosa
except ImportError as e:
    print(json.dumps({"error": f"Missing librosa: {e}"}))
    sys.exit(1)

params = json.loads(os.environ.get('SILMARIL_PARAMS', '{}'))
audio_path = params.get('audio_path', '')
target_fps = params.get('target_fps', 30)

try:
    # Load audio
    y, sr = librosa.load(audio_path, sr=22050)
    duration = librosa.get_duration(y=y, sr=sr)
    num_frames = max(1, int(duration * target_fps))
    hop_length = 512

    def resample_to_frames(data, target_len):
        if len(data) == target_len:
            return data
        if len(data) == 0:
            return np.zeros(target_len)
        x_old = np.linspace(0, 1, len(data))
        x_new = np.linspace(0, 1, target_len)
        return np.interp(x_new, x_old, data)

    def normalize(data):
        max_val = np.max(np.abs(data))
        return (data / (max_val + 1e-8)).tolist() if max_val > 1e-8 else [0.0] * len(data)

    # Core analysis: RMS and Peak
    rms = librosa.feature.rms(y=y, hop_length=hop_length)[0]
    rms_resampled = resample_to_frames(rms, num_frames)
    rms_envelope = normalize(rms_resampled)

    # Peak envelope
    peak_env = np.abs(librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop_length))
    peak_resampled = resample_to_frames(peak_env, num_frames)
    peak_envelope = normalize(peak_resampled)

    # HPSS: Harmonic-Percussive Source Separation
    y_harmonic, y_percussive = librosa.effects.hpss(y)
    harmonic_rms = librosa.feature.rms(y=y_harmonic, hop_length=hop_length)[0]
    percussive_rms = librosa.feature.rms(y=y_percussive, hop_length=hop_length)[0]
    harmonic_envelope = normalize(resample_to_frames(harmonic_rms, num_frames))
    percussive_envelope = normalize(resample_to_frames(percussive_rms, num_frames))

    # Spectral Centroid (brightness/timbre)
    cent = librosa.feature.spectral_centroid(y=y, sr=sr, hop_length=hop_length)[0]
    spectral_centroid = normalize(resample_to_frames(cent, num_frames))

    # Spectral Flux (rate of change)
    S = np.abs(librosa.stft(y, hop_length=hop_length))
    flux = np.sqrt(np.sum(np.diff(S, axis=1)**2, axis=0))
    flux = np.concatenate([[0], flux])  # Pad to match length
    spectral_flux = normalize(resample_to_frames(flux, num_frames))

    # Spectral Rolloff (frequency below which 85% energy lies)
    rolloff = librosa.feature.spectral_rolloff(y=y, sr=sr, hop_length=hop_length)[0]
    spectral_rolloff = normalize(resample_to_frames(rolloff, num_frames))

    # Zero Crossing Rate (roughness/noisiness)
    zcr = librosa.feature.zero_crossing_rate(y, hop_length=hop_length)[0]
    zero_crossing_rate = normalize(resample_to_frames(zcr, num_frames))

    # Onset Strength (transient detection)
    onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop_length)
    onset_strength = normalize(resample_to_frames(onset_env, num_frames))

    # Frequency Band Energy
    freqs = librosa.fft_frequencies(sr=sr)

    def get_band_energy(S, freqs, low, high, num_frames):
        mask = (freqs >= low) & (freqs < high)
        band_energy = np.sum(S[mask, :], axis=0)
        return normalize(resample_to_frames(band_energy, num_frames))

    frequency_bands = {
        "sub_bass": get_band_energy(S, freqs, 20, 60, num_frames),
        "bass": get_band_energy(S, freqs, 60, 250, num_frames),
        "low_mid": get_band_energy(S, freqs, 250, 500, num_frames),
        "mid": get_band_energy(S, freqs, 500, 2000, num_frames),
        "high_mid": get_band_energy(S, freqs, 2000, 4000, num_frames),
        "presence": get_band_energy(S, freqs, 4000, 6000, num_frames),
        "brilliance": get_band_energy(S, freqs, 6000, 20000, num_frames),
    }

    # Chromagram (12 pitch classes)
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop_length)
    chroma_resampled = []
    for i in range(12):
        chroma_resampled.append(normalize(resample_to_frames(chroma[i], num_frames)))
    chromagram = list(zip(*chroma_resampled))  # Transpose to [time][12]

    # Beat tracking
    tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr, hop_length=hop_length)
    beat_times = librosa.frames_to_time(beat_frames, sr=sr, hop_length=hop_length)
    beats = [float(t * 1000) for t in beat_times]  # Convert to ms

    bpm = float(tempo) if isinstance(tempo, (int, float)) else float(tempo[0]) if hasattr(tempo, '__len__') else None

    # Downbeat estimation (first beat of each measure, assuming 4/4)
    downbeats = beats[::4] if len(beats) >= 4 else beats

    result = {
        "rms_envelope": rms_envelope,
        "peak_envelope": peak_envelope,
        "harmonic_envelope": harmonic_envelope,
        "percussive_envelope": percussive_envelope,
        "spectral_centroid": spectral_centroid,
        "spectral_flux": spectral_flux,
        "spectral_rolloff": spectral_rolloff,
        "zero_crossing_rate": zero_crossing_rate,
        "onset_strength": onset_strength,
        "frequency_bands": frequency_bands,
        "chromagram": [list(c) for c in chromagram],
        "beats": beats,
        "bpm": bpm,
        "downbeats": downbeats,
        "duration": duration,
        "sample_rate": int(sr),
        "num_frames": num_frames,
    }

    print(json.dumps(result))

except Exception as e:
    import traceback
    print(json.dumps({"error": str(e), "traceback": traceback.format_exc()}))
    sys.exit(1)
"##,
        ])
        .env("SILMARIL_PARAMS", params.to_string())
        .output()
        .await
        .map_err(|e| format!("Failed to run dynamics analysis (is python3 installed with librosa?): {}", e))?;

    // Clean up temp file
    let _ = fs::remove_file(&temp_path);

    let stdout = String::from_utf8_lossy(&result.stdout);
    let stderr = truncate_stderr(&result.stderr);

    tracing::info!("Audio dynamics analysis completed");
    if !stderr.is_empty() {
        tracing::debug!("stderr: {}", stderr);
    }

    if !result.status.success() {
        let error_msg = if stderr.contains("librosa") {
            format!("Missing librosa library. Install with: pip3 install librosa. Details: {}", stderr)
        } else if stderr.contains("ModuleNotFoundError") || stderr.contains("ImportError") {
            format!("Missing Python dependency: {}", stderr)
        } else {
            format!("Audio dynamics analysis failed: {}", stderr)
        };
        return Err(error_msg);
    }

    let output = stdout.trim().to_string();
    if output.is_empty() {
        return Err("Audio dynamics analysis returned empty output".to_string());
    }

    let data: serde_json::Value = serde_json::from_str(&output)
        .map_err(|e| format!("Failed to parse dynamics result: {} (output: {})", e, &output[..output.len().min(500)]))?;

    // Check for error in JSON response
    if let Some(error) = data.get("error").and_then(|e| e.as_str()) {
        return Err(format!("Audio dynamics error: {}", error));
    }

    // Parse frequency bands
    let bands = data.get("frequency_bands");
    let frequency_bands = FrequencyBandEnergy {
        sub_bass: bands.and_then(|b| b.get("sub_bass")).and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect()).unwrap_or_default(),
        bass: bands.and_then(|b| b.get("bass")).and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect()).unwrap_or_default(),
        low_mid: bands.and_then(|b| b.get("low_mid")).and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect()).unwrap_or_default(),
        mid: bands.and_then(|b| b.get("mid")).and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect()).unwrap_or_default(),
        high_mid: bands.and_then(|b| b.get("high_mid")).and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect()).unwrap_or_default(),
        presence: bands.and_then(|b| b.get("presence")).and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect()).unwrap_or_default(),
        brilliance: bands.and_then(|b| b.get("brilliance")).and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect()).unwrap_or_default(),
    };

    // Parse chromagram
    let chromagram: Vec<Vec<f64>> = data.get("chromagram")
        .and_then(|c| c.as_array())
        .map(|arr| arr.iter()
            .filter_map(|row| row.as_array()
                .map(|r| r.iter().filter_map(|v| v.as_f64()).collect()))
            .collect())
        .unwrap_or_default();

    fn extract_vec(data: &serde_json::Value, key: &str) -> Vec<f64> {
        data.get(key)
            .and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|v| v.as_f64()).collect())
            .unwrap_or_default()
    }

    Ok(AudioDynamicsResult {
        success: true,
        rms_envelope: extract_vec(&data, "rms_envelope"),
        peak_envelope: extract_vec(&data, "peak_envelope"),
        harmonic_envelope: extract_vec(&data, "harmonic_envelope"),
        percussive_envelope: extract_vec(&data, "percussive_envelope"),
        spectral_centroid: extract_vec(&data, "spectral_centroid"),
        spectral_flux: extract_vec(&data, "spectral_flux"),
        spectral_rolloff: extract_vec(&data, "spectral_rolloff"),
        zero_crossing_rate: extract_vec(&data, "zero_crossing_rate"),
        onset_strength: extract_vec(&data, "onset_strength"),
        frequency_bands,
        chromagram,
        beats: extract_vec(&data, "beats"),
        bpm: data.get("bpm").and_then(|v| v.as_f64()),
        downbeats: extract_vec(&data, "downbeats"),
        duration: data.get("duration").and_then(|v| v.as_f64()),
        sample_rate: data.get("sample_rate").and_then(|v| v.as_u64()).map(|v| v as u32),
        num_frames: data.get("num_frames").and_then(|v| v.as_u64()).unwrap_or(0) as usize,
        error: None,
    })
}

// ============================================================================
// Maintenance Commands
// ============================================================================

/// Read PLY file from absolute path and return as base64 data URL
/// This works around Tauri fs plugin's path restrictions
#[tauri::command]
pub async fn read_ply_file(
    file_path: String,
) -> Result<PlyFileResult, String> {
    tracing::info!("Reading PLY from absolute path: {}", file_path);

    // Check if file exists
    let path = std::path::Path::new(&file_path);
    if !path.exists() {
        return Err(format!("File not found: {}", file_path));
    }

    // Read the file
    let ply_bytes = fs::read(&path)
        .map_err(|e| format!("Failed to read PLY: {}", e))?;
    
    let file_size_mb = ply_bytes.len() as f64 / (1024.0 * 1024.0);
    tracing::info!("PLY file size: {:.2} MB", file_size_mb);

    let ply_base64 = format!("data:application/octet-stream;base64,{}", BASE64.encode(&ply_bytes));

    Ok(PlyFileResult {
        success: true,
        ply_base64,
        file_size_mb: Some(file_size_mb),
        error: None,
    })
}

/// Clean up old temp files (files older than max_age_hours)
#[tauri::command]
pub async fn cleanup_temp_files(
    state: State<'_, AppState>,
    max_age_hours: Option<u64>,
) -> Result<CleanupResult, String> {
    let max_age = std::time::Duration::from_secs(max_age_hours.unwrap_or(24) * 3600);
    let now = std::time::SystemTime::now();
    
    let mut deleted_count = 0;
    let mut freed_bytes: u64 = 0;
    let mut errors = Vec::new();
    
    let entries = fs::read_dir(&state.temp_dir)
        .map_err(|e| format!("Failed to read temp directory: {}", e))?;
    
    for entry in entries.filter_map(|e| e.ok()) {
        let path = entry.path();
        
        // Get file metadata
        let metadata = match fs::metadata(&path) {
            Ok(m) => m,
            Err(e) => {
                errors.push(format!("{}: {}", path.display(), e));
                continue;
            }
        };
        
        // Check file age
        let modified = match metadata.modified() {
            Ok(t) => t,
            Err(_) => continue,
        };
        
        let age = match now.duration_since(modified) {
            Ok(d) => d,
            Err(_) => continue,
        };
        
        if age > max_age {
            let size = metadata.len();
            
            let result = if metadata.is_dir() {
                fs::remove_dir_all(&path)
            } else {
                fs::remove_file(&path)
            };
            
            match result {
                Ok(_) => {
                    deleted_count += 1;
                    freed_bytes += size;
                    tracing::info!("Cleaned up: {}", path.display());
                }
                Err(e) => {
                    errors.push(format!("{}: {}", path.display(), e));
                }
            }
        }
    }
    
    tracing::info!(
        "Temp cleanup: deleted {} items, freed {} bytes",
        deleted_count,
        freed_bytes
    );
    
    Ok(CleanupResult {
        deleted_count,
        freed_bytes,
        errors: if errors.is_empty() { None } else { Some(errors) },
    })
}
