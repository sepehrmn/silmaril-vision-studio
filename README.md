# Silmaril Vision Studio

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Rust](https://img.shields.io/badge/Rust-1.75+-orange.svg)](https://www.rust-lang.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org)
[![Tauri](https://img.shields.io/badge/Tauri-2.0-green.svg)](https://tauri.app)
[![React](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev)

A Tauri 2.0 desktop application for AI-powered creative media generation and manipulation on macOS (Apple Silicon). Combines cloud AI APIs (FAL.ai, ElevenLabs) with local ML models (Depth Anything 3, ML-SHARP, Wan 2.2) for image generation, 3D Gaussian splatting, video generation, music synthesis, and audio-reactive video.

> **Note:** This project is designed for and tested on macOS with Apple Silicon (M-series). Local ML inference requires Metal Performance Shaders (MPS).

## Prerequisites

### Required
- **Node.js 20+** or **Bun 1.1+**
- **Rust 1.75+** with `cargo`
- **Python 3.11+** with `pip`

### For Local ML Models (Apple Silicon)
- **Xcode Command Line Tools** (for CoreML)
- **Conda/Miniconda** (for Python environments)

### API Keys
```bash
export FAL_KEY="your-fal-ai-key"
export ELEVENLABS_API_KEY="your-elevenlabs-key"
```

## Quick Start

```bash
# 1. Install frontend dependencies
bun install

# 2. Install Python dependencies
pip install fal-client librosa soundfile demucs

# 3. Run in development mode
bun run tauri dev
```

## Local ML Model Setup

### Depth Estimation (DA3CoreML)

Uses [Depth Anything 3](https://github.com/ByteDance-Seed/Depth-Anything-3) converted to CoreML for Apple Silicon.

```bash
# Clone and build DA3CoreML
git clone https://github.com/user/DA3coreml.git ~/Development/DA3coreml
cd ~/Development/DA3coreml/coreml
swift build -c release

# Verify installation
.build/release/da3-coreml --help
```

**Required model files** (in `Models/compiled/`):
- `da3_backbone_giant_official.mlmodelc`
- `dualdpt_giant_da3.mlmodelc`

### 3D Gaussian Splatting (ML-SHARP)

Uses [Apple's SHARP](https://github.com/apple/ml-sharp) for single-image to 3DGS conversion.

```bash
# Clone and install ML-SHARP
git clone https://github.com/apple/ml-sharp.git ~/Development/ml-sharp
cd ~/Development/ml-sharp
pip install -e .

# Verify installation (model downloads on first run ~500MB)
sharp --help
```

## Project Structure

```
silmaril-vision-studio/
├── src/                          # Frontend (TypeScript/React)
│   ├── App.tsx                   # Main app with all panel components
│   ├── store.ts                  # Zustand state management
│   ├── main.tsx                  # React entry point
│   ├── styles.css                # Tailwind + custom styles
│   └── components/
│       ├── common.tsx            # Reusable UI components
│       ├── panels/
│       │   └── LocalMusicPanel.tsx
│       └── splat/
│           └── SplatViewport.tsx # 3D Gaussian splat viewer
├── src-tauri/                    # Backend (Rust)
│   ├── src/
│   │   ├── main.rs               # Entry point
│   │   ├── lib.rs                # App setup, command registration
│   │   ├── commands.rs           # All backend commands (20+)
│   │   ├── models.rs             # Data structures
│   │   └── error.rs              # Error types
│   ├── scripts/
│   │   └── local_music_gen.py    # FM synthesis audio engine
│   ├── icons/                    # App icons
│   └── Cargo.toml               # Rust dependencies
├── public/
│   └── silmaril-icon.svg         # App icon source
├── scripts/
│   └── generate-icons.sh         # Icon generation script
├── package.json                  # Node.js dependencies
├── vite.config.ts                # Vite bundler config
├── tsconfig.json                 # TypeScript config
└── postcss.config.js             # PostCSS/Tailwind config
```

## Architecture

```
┌─────────────────────────┐    invoke()    ┌──────────────────────┐    subprocess    ┌─────────────────────┐
│  React/TypeScript UI    │ ──────────────▶│  Rust/Tauri Backend │ ────────────────▶│  ML Models          │
│  (src/)                 │                │  (src-tauri/src/)   │                   │  (Python/Swift)     │
│  - Image/Video/Audio    │ ◀──────────────│  - 20+ commands     │ ◀────────────────│  - FAL.ai (cloud)   │
│    generation panels    │    Result      │  - State management │     Output        │  - DA3CoreML (local)│
│  - 3D splat viewport    │                │  - Error handling   │                   │  - ML-SHARP (local) │
│  - Audio visualization  │                │  - File management  │                   │  - Wan 2.2 (local)  │
└─────────────────────────┘                └──────────────────────┘                   │  - Demucs/librosa   │
                                                                                      └─────────────────────┘
```

## Features

| Feature | Panel | Backend | ML Backend |
|---------|-------|---------|------------|
| Image Generation | `GeneratePanel` | `generate_image` | FAL.ai GPT Image 1.5 |
| Image Editing | `EditPanel` | `edit_image` | FAL.ai GPT Image 1.5 Edit |
| Image Stylization | `EditPanel` | `stylize_image` | FAL.ai Flux |
| Layer Detection | `LayersPanel` | `detect_layers` | FAL.ai Qwen |
| Depth Estimation | `DepthPanel` | `estimate_depth` | DA3CoreML (local) |
| 3D Gaussian Splatting | `SplatPanel` | `generate_splat` | ML-SHARP (local) |
| Video Generation | `VideoPanel` | `generate_video` | Wan 2.1/2.2 (local) |
| Control Extraction | `VideoPanel` | `extract_control` | OpenCV/MediaPipe |
| Music Generation | `MusicPanel` | `generate_music` | ElevenLabs API |
| Local Music Synthesis | `LocalMusicPanel` | `generate_local_music` | FM Synthesis (MLX/NumPy) |
| Audio Transcription | `MusicPanel` | `transcribe_audio` | ElevenLabs API |
| Audio Analysis | `DynamicsPanel` | `analyze_audio*` | librosa |
| Source Separation | `DynamicsPanel` | `separate_audio_sources` | Demucs / HPSS |
| Audio-Reactive Video | `VideoPanel` | `analyze_audio_dynamics` | librosa |

## Data Models (Rust)

**Location**: `src-tauri/src/models.rs`

| Struct | Purpose |
|--------|---------|
| `ImageGenerationResult` | Response for image generation/editing |
| `LayerImage` | Single detected layer |
| `LayerDetectionResult` | Response for layer detection |
| `DepthEstimationResult` | Response for depth estimation |
| `SplatGenerationResult` | Response for PLY generation |
| `VideoGenerationResult` | Response for video generation |
| `ControlExtractionResult` | Response for control extraction |
| `MusicGenerationResult` | Response for music generation |
| `LocalMusicGenerationResult` | Response for local music generation |
| `TranscriptionResult` | Response for audio transcription |
| `AudioAnalysisResult` | Basic audio analysis response |
| `AdvancedAudioAnalysisResult` | Advanced analysis with HPSS, chromagram |
| `EnvelopeAnalysisResult` | Envelope analysis response |
| `SeparatedTrack` | Single separated audio stem |
| `SourceSeparationResult` | Response for source separation |
| `FrequencyBandEnergy` | 7-band frequency analysis |
| `AudioDynamicsResult` | Comprehensive audio dynamics |
| `PlyFileResult` | PLY file reading result |
| `SystemInfo` | OS/architecture/MPS info |
| `ModelInfo` | Available model metadata |
| `CleanupResult` | Temp file cleanup result |

## Tech Stack

| Layer | Technology |
|-------|------------|
| Desktop Framework | [Tauri 2.0](https://tauri.app) |
| Frontend | [React 19](https://react.dev), [TypeScript 5.9](https://www.typescriptlang.org) |
| Styling | [TailwindCSS v4](https://tailwindcss.com) |
| State Management | [Zustand](https://github.com/pmndrs/zustand) |
| 3D Rendering | [Three.js](https://threejs.org), [SparkJS](https://github.com/orgs/spark-js) |
| Backend | Rust with tokio, serde, reqwest |
| ML Runtime | Python 3.11+ (Conda environments) |
| Local Inference | CoreML (Swift), PyTorch MPS (Apple Silicon) |
| Cloud APIs | [FAL.ai](https://fal.ai), [ElevenLabs](https://elevenlabs.io) |

### External ML Dependencies

| Model/API | Hosting | Used By |
|-----------|---------|---------|
| FAL.ai GPT Image 1.5 | Cloud API | `generate_image`, `edit_image` |
| FAL.ai Qwen Image Layered | Cloud API | `detect_layers` |
| FAL.ai Flux Dev | Cloud API | `stylize_image` |
| Depth Anything 3 CoreML | Local Swift binary | `estimate_depth` |
| ML-SHARP | Local (conda "sharp") | `generate_splat` |
| Wan 2.1/2.2 | Local (conda "wan") | `generate_video` |
| OpenCV / MediaPipe | Local Python | `extract_control` |
| ElevenLabs API | Cloud API | `generate_music`, `transcribe_audio` |
| librosa | Local Python | All audio analysis commands |
| Demucs | Local Python | `separate_audio_sources` |
| Kandinsky 2.2 | Local (conda "kandinsky") | `generate_kandinsky_image` |

### State Management (TypeScript)

**Location**: `src/store.ts`

| State Interface | Purpose |
|-----------------|---------|
| `GeneratePanelState` | Image generation state |
| `EditPanelState` | Image editing state |
| `LayersPanelState` | Layer detection state |
| `DepthPanelState` | Depth estimation state |
| `SplatPanelState` | 3D splatting state |
| `MusicPanelState` | Music generation state |
| `VideoPanelState` | Video generation state |
| `DynamicsPanelState` | Audio analysis state |

## File Paths & Dependencies

### Local ML Model Paths (macOS)

| Tool | Path | Purpose |
|------|------|---------|
| DA3CoreML | `~/Development/sep-gitjo/melkor/DA3coreml/coreml/.build/release/da3-coreml` | Depth estimation |
| DA3 Backbone | `~/Development/sep-gitjo/melkor/DA3coreml/coreml/Models/compiled/da3_backbone_giant_official.mlmodelc` | DINOv2 encoder |
| DA3 Head | `~/Development/sep-gitjo/melkor/DA3coreml/coreml/Models/compiled/dualdpt_giant_da3.mlmodelc` | Depth decoder |
| ML-SHARP | `~/Development/sepehrmn-github/ml-sharp/` | 3D Gaussian splatting |
| Wan Scripts | `~/Development/sepehrmn-github/mvagent/scripts/` | Video generation |
| Output Dir | `~/Library/Application Support/com.silmaril.studio/` | App data directory |

### Python Dependencies

```bash
# Core dependencies (required)
pip install fal-client librosa soundfile numpy

# For audio source separation
pip install demucs torch torchaudio

# For ML-SHARP (installed via pip install -e)
pip install gsplat timm plyfile pillow-heif
```

### Conda Environments (Optional)

```bash
conda activate wan    # Wan 2.1/2.2 video generation (if using local Wan)
```

### Environment Variables

```bash
export FAL_KEY="..."           # FAL.ai API key
export ELEVENLABS_API_KEY="..."  # ElevenLabs API key
```

## Development

```bash
# Install frontend dependencies
bun install

# Run in development mode (Vite + Tauri window)
bun run tauri dev

# Build for production
bun run tauri build

# Type check frontend
npx tsc --noEmit

# Check Rust backend
cd src-tauri && cargo check
```

### Environment Variables

| Variable | Required | Purpose |
|----------|----------|---------|
| `FAL_KEY` | Yes (for cloud features) | FAL.ai API key |
| `ELEVENLABS_API_KEY` | Yes (for cloud features) | ElevenLabs API key |
| `SILMARIL_DATA_DIR` | No | Data directory (default: `~/.silmaril`) |
| `SILMARIL_SCRIPTS_DIR` | No | Python scripts directory |
| `SILMARIL_DA3_DIR` | No | DA3CoreML directory |
| `SILMARIL_WAN_MODELS_DIR` | No | Wan model directory |

## HTTP API Endpoints

The app currently uses Tauri's IPC (`invoke()`) for frontend-backend communication. To expose HTTP endpoints for external clients or cloud deployment, add Axum.

### Adding Axum HTTP Server

**1. Add dependencies to `src-tauri/Cargo.toml`:**

```toml
[dependencies]
axum = "0.7"
tokio = { version = "1", features = ["full"] }
tower-http = { version = "0.5", features = ["cors"] }
```

**2. Create `src-tauri/src/api.rs`:**

```rust
use axum::{
    routing::{get, post},
    Router, Json,
    extract::State,
    http::Method,
};
use tower_http::cors::{CorsLayer, Any};
use std::sync::Arc;
use crate::models::*;

pub struct AppState {
    // Shared state if needed
}

pub fn create_router() -> Router {
    let cors = CorsLayer::new()
        .allow_methods([Method::GET, Method::POST])
        .allow_origin(Any)
        .allow_headers(Any);

    Router::new()
        .route("/health", get(health_check))
        .route("/api/generate-image", post(generate_image_handler))
        .route("/api/edit-image", post(edit_image_handler))
        .route("/api/detect-layers", post(detect_layers_handler))
        .route("/api/estimate-depth", post(estimate_depth_handler))
        .route("/api/generate-splat", post(generate_splat_handler))
        .route("/api/generate-video", post(generate_video_handler))
        .route("/api/generate-music", post(generate_music_handler))
        .route("/api/analyze-audio", post(analyze_audio_handler))
        .route("/api/separate-audio", post(separate_audio_handler))
        .layer(cors)
}

async fn health_check() -> &'static str {
    "OK"
}

// Example handler - mirrors Tauri command
async fn generate_image_handler(
    Json(payload): Json<GenerateImageRequest>,
) -> Json<ImageGenerationResult> {
    // Reuse logic from commands.rs
    let result = crate::commands::generate_image(
        payload.prompt,
        payload.image_size,
    ).await;

    match result {
        Ok(r) => Json(r),
        Err(e) => Json(ImageGenerationResult {
            success: false,
            url: None,
            error: Some(e),
        }),
    }
}

// Add other handlers following same pattern...
```

**3. Start server in `src-tauri/src/lib.rs`:**

```rust
mod api;

#[tauri::command]
async fn start_api_server(port: u16) -> Result<String, String> {
    let app = api::create_router();
    let addr = format!("0.0.0.0:{}", port);

    tokio::spawn(async move {
        let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
        axum::serve(listener, app).await.unwrap();
    });

    Ok(format!("API server running on http://0.0.0.0:{}", port))
}
```

**4. Call from frontend:**

```typescript
// Start API server for external access
await invoke("start_api_server", { port: 3001 });
```

### API Endpoints Reference

Once Axum is added, these endpoints will be available:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/api/generate-image` | POST | Generate image from prompt |
| `/api/edit-image` | POST | Edit image with prompt |
| `/api/detect-layers` | POST | Detect layers in image |
| `/api/estimate-depth` | POST | Estimate depth map |
| `/api/generate-splat` | POST | Generate 3D Gaussian splat |
| `/api/generate-video` | POST | Generate video with Wan 2.2 |
| `/api/generate-music` | POST | Generate music |
| `/api/analyze-audio` | POST | Analyze audio dynamics |
| `/api/separate-audio` | POST | Separate audio sources |

### Example API Call

```bash
curl -X POST http://localhost:3001/api/generate-image \
  -H "Content-Type: application/json" \
  -d '{"prompt": "a sunset over mountains", "image_size": "1024x1024"}'
```

## Deployment Options

### Local Network Access

Run the embedded Axum server to expose endpoints on your local network:

```typescript
// Bind to 0.0.0.0 to allow LAN access
await invoke("start_api_server", { port: 3001 });
// Access from other machines: http://<your-ip>:3001/api/...
```

### Standalone Rust API Server (No Tauri)

For cloud deployment without the desktop UI, extract the backend to a standalone Axum server:

```
silmaril-api/
├── Cargo.toml
├── src/
│   ├── main.rs        # Axum server entry point
│   ├── api.rs         # Route handlers
│   ├── commands.rs    # Copied from src-tauri (ML logic)
│   └── models.rs      # Copied from src-tauri
└── Dockerfile
```

**`src/main.rs`:**

```rust
use axum::Router;
use tokio::net::TcpListener;

mod api;
mod commands;
mod models;

#[tokio::main]
async fn main() {
    let app = api::create_router();
    let port = std::env::var("PORT").unwrap_or_else(|_| "8080".to_string());
    let addr = format!("0.0.0.0:{}", port);

    println!("Starting server on {}", addr);
    let listener = TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
```

### Docker Deployment

**`Dockerfile`:**

```dockerfile
FROM rust:1.75 as builder
WORKDIR /app
COPY . .
RUN cargo build --release

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y \
    python3 python3-pip ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip3 install -r requirements.txt

COPY --from=builder /app/target/release/silmaril-api /usr/local/bin/
EXPOSE 8080
CMD ["silmaril-api"]
```

### Cloud Deployment (AWS/GCP)

| Platform | Recommended Service | Notes |
|----------|---------------------|-------|
| AWS | EC2 (GPU) | For local ML inference |
| AWS | ECS/Fargate | Container deployment |
| AWS | Lambda + API Gateway | Serverless (cloud ML APIs only) |
| GCP | Compute Engine (GPU) | For local ML inference |
| GCP | Cloud Run | Container deployment |
| GCP | Cloud Functions | Serverless (cloud ML APIs only) |

**GPU Requirements for Local ML:**

| Model | Min GPU VRAM | Recommended Instance |
|-------|--------------|---------------------|
| Wan 2.2 14B | 24GB | AWS p4d.xlarge, GCP a2-highgpu-1g |
| Demucs | 4GB | AWS g4dn.xlarge, GCP n1-standard-4 + T4 |
| Depth Anything | 2GB | Any GPU instance |

**Cloud-Only Mode (No GPU):**

For deployment without GPU, use only cloud APIs:

```rust
// In commands.rs, check environment
fn use_cloud_apis() -> bool {
    std::env::var("CLOUD_ONLY").is_ok()
}

// Route to FAL.ai instead of local models
if use_cloud_apis() {
    // Use FAL.ai API for video generation instead of local Wan
}
```

### Architecture: Desktop vs Cloud

```
┌─────────────────────────────────────────────────────────────────────┐
│  DESKTOP MODE (Current)                                             │
│                                                                     │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────────┐ │
│  │ React UI     │───▶│ Tauri/Rust   │───▶│ Local ML Models      │ │
│  │ (WebView)    │    │ (IPC)        │    │ (Python subprocess)  │ │
│  └──────────────┘    └──────────────┘    └──────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  SERVER MODE (With Axum)                                            │
│                                                                     │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────────┐ │
│  │ Any Client   │───▶│ Axum/Rust    │───▶│ Local ML Models      │ │
│  │ (HTTP)       │    │ (REST API)   │    │ (Python subprocess)  │ │
│  └──────────────┘    └──────────────┘    └──────────────────────┘ │
│        │                                                            │
│        ├── React Web App                                            │
│        ├── Mobile App                                               │
│        ├── CLI Tool                                                 │
│        └── Other Services                                           │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  CLOUD MODE (AWS/GCP)                                               │
│                                                                     │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────────┐ │
│  │ Any Client   │───▶│ Axum/Rust    │───▶│ Cloud ML APIs        │ │
│  │ (HTTPS)      │    │ (Container)  │    │ (FAL.ai, Replicate)  │ │
│  └──────────────┘    └──────────────┘    └──────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

Distributed under the MIT License. See [`LICENSE`](LICENSE) for more information.
