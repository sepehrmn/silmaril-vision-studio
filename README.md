# Silmaril Vision Studio

A Tauri desktop application for AI-powered creative media generation. Built with React/TypeScript frontend and Rust backend.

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

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         FRONTEND (TypeScript/React)                  │
│  src/App.tsx - All UI panels and components                         │
│  src/store.ts - Zustand state management                            │
│  src/components/common.tsx - Reusable UI components                 │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ invoke()
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                          BACKEND (Rust/Tauri)                        │
│  src-tauri/src/lib.rs - App setup, command registration             │
│  src-tauri/src/commands.rs - All backend commands                   │
│  src-tauri/src/models.rs - Data structures                          │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ subprocess
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       ML MODELS (Python/Swift)                       │
│  FAL.ai API (cloud) - Image generation/editing                      │
│  Depth Anything 3 CoreML (local Swift binary)                       │
│  ML-SHARP (local Python, conda "sharp")                             │
│  Wan 2.1/2.2 (local Python, conda "wan")                            │
│  Demucs (local Python) - Audio source separation                    │
│  librosa (local Python) - Audio analysis                            │
└─────────────────────────────────────────────────────────────────────┘
```

## Implementation Details

### Frontend (TypeScript/React)

**Location**: `src/`

| File | Purpose |
|------|---------|
| `src/App.tsx` | Main application with all panel components |
| `src/store.ts` | Zustand store with state for all panels |
| `src/components/common.tsx` | Reusable UI components (NavTab, ActionButton, etc.) |

**Panel Components** (all in `src/App.tsx`):

| Component | Lines | Description |
|-----------|-------|-------------|
| `GeneratePanel` | ~593-686 | Image generation UI |
| `EditPanel` | ~692-816 | Image editing UI |
| `LayersPanel` | ~822-954 | Layer detection UI |
| `DepthPanel` | ~960-1083 | Depth estimation UI |
| `SplatPanel` | ~1089-1261 | 3D Gaussian splatting UI |
| `MusicPanel` | ~1267-1468 | Music generation UI |
| `VideoPanel` | ~1474-1770 | Video generation UI |
| `DynamicsPanel` | ~1776-3200 | Audio analysis UI |

### Backend (Rust)

**Location**: `src-tauri/src/`

| File | Purpose |
|------|---------|
| `lib.rs` | Tauri app initialization, plugin registration, command handler setup |
| `commands.rs` | All backend command implementations |
| `models.rs` | Data structures (Result types, configs) |
| `utils.rs` | Utility functions |

**Commands** (all in `src-tauri/src/commands.rs`):

| Command | Lines | Language | ML Backend |
|---------|-------|----------|------------|
| `generate_image` | 18-74 | Rust → Python | FAL.ai GPT Image 1.5 |
| `edit_image` | 76-129 | Rust → Python | FAL.ai GPT Image 1.5 Edit |
| `detect_layers` | 132-200 | Rust → Python | FAL.ai Qwen Image Layered |
| `estimate_depth` | 207-269 | Rust → Swift | Depth Anything 3 CoreML (local) |
| `generate_splat` | 271-349 | Rust → Python | ML-SHARP (local, MPS) |
| `generate_video` | 304-392 | Rust → Python | Wan 2.1/2.2 (conda "wan") |
| `extract_control` | 396-450 | Rust → Python | OpenCV/MediaPipe |
| `generate_music` | 452-512 | Rust → Python | ElevenLabs API |
| `transcribe_audio` | 516-590 | Rust → Python | ElevenLabs API |
| `analyze_audio` | 594-640 | Rust → Python | librosa |
| `analyze_audio_advanced` | 645-787 | Rust → Python | librosa, SAM Audio |
| `analyze_envelope` | 793-965 | Rust → Python | librosa |
| `separate_audio_sources` | 971-1444 | Rust → Python | Demucs (with HPSS fallback) |
| `analyze_audio_dynamics` | 1454-1650 | Rust → Python | librosa (full spectral) |

### ML Models & External Dependencies

| Model/API | Language | Location | Used By |
|-----------|----------|----------|---------|
| FAL.ai GPT Image 1.5 | Python (API) | Cloud | `generate_image`, `edit_image` |
| FAL.ai Qwen Image Layered | Python (API) | Cloud | `detect_layers` |
| Depth Anything 3 CoreML | Swift | Local binary | `estimate_depth` |
| ML-SHARP | Python | Local (conda "sharp") | `generate_splat` |
| Wan 2.1/2.2 | Python | Local (conda "wan") | `generate_video` |
| OpenCV | Python | Local | `extract_control` (canny) |
| MediaPipe | Python | Local | `extract_control` (pose) |
| ElevenLabs API | Python (API) | Cloud | `generate_music`, `transcribe_audio` |
| librosa | Python | Local | All audio analysis commands |
| Demucs | Python | Local | `separate_audio_sources` |

### Data Models (Rust)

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
| `TranscriptionResult` | Response for audio transcription |
| `AudioAnalysisResult` | Basic audio analysis response |
| `AdvancedAudioAnalysisResult` | Advanced analysis with HPSS, chromagram |
| `EnvelopeAnalysisResult` | Envelope analysis response |
| `SeparatedTrack` | Single separated audio stem |
| `SourceSeparationResult` | Response for source separation |
| `FrequencyBandEnergy` | 7-band frequency analysis |
| `AudioDynamicsResult` | Comprehensive audio dynamics |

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

## Tech Stack Summary

| Layer | Technology |
|-------|------------|
| Desktop Framework | Tauri 2.0 |
| Frontend UI | React 18, TypeScript |
| Styling | TailwindCSS |
| State Management | Zustand |
| Backend | Rust |
| ML Runtime | Python 3.11 (Conda) |
| Local Inference | CoreML (Swift), PyTorch (MPS) |
| Cloud APIs | FAL.ai, ElevenLabs |

## Development

```bash
# Install dependencies
bun install

# Run with Tauri (development)
bun run tauri dev

# Build for production
bun run tauri build

# Type check (frontend)
npx tsc --noEmit

# Rust check (backend)
cd src-tauri && cargo check
```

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

## License

MIT
