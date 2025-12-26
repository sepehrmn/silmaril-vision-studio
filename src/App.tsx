import { useState, useRef, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";
import { useAppStore, VIDEO_MODEL_INFO, type VideoModel, type AudioReactiveMapping, type ReactiveTarget } from "./store";

// ============================================================================
// Art Deco Design System - Premium Visual Language
// ============================================================================

// Geometric art deco pattern component
function DecoPattern({ className = "" }: { className?: string }) {
  return (
    <svg className={`absolute opacity-[0.03] pointer-events-none ${className}`} viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <pattern id="decoGrid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M10 0 L20 10 L10 20 L0 10 Z" fill="none" stroke="currentColor" strokeWidth="0.3" />
          <circle cx="10" cy="10" r="1" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100" height="100" fill="url(#decoGrid)" />
    </svg>
  );
}

// Premium upload button with proper error handling
async function handleFileUpload(
  filters: { name: string; extensions: string[] }[],
  onSuccess: (filePath: string, base64: string, mimeType: string) => void,
  onError?: (error: string) => void
) {
  try {
    const selected = await open({
      multiple: false,
      filters,
    });

    if (!selected) return;

    const filePath = typeof selected === "string" ? selected : String(selected);
    const fileData = await readFile(filePath);

    // Convert to base64
    const bytes = new Uint8Array(fileData);
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);

    // Determine MIME type
    const ext = filePath.split(".").pop()?.toLowerCase() || "";
    const mimeTypes: Record<string, string> = {
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
      gif: "image/gif",
      mp3: "audio/mpeg",
      wav: "audio/wav",
      m4a: "audio/mp4",
      flac: "audio/flac",
      ogg: "audio/ogg",
      mp4: "video/mp4",
      webm: "video/webm",
    };
    const mimeType = mimeTypes[ext] || "application/octet-stream";

    onSuccess(filePath, base64, mimeType);
  } catch (err) {
    console.error("Upload error:", err);
    onError?.(err instanceof Error ? err.message : "Upload failed");
  }
}

// ============================================================================
// Main App Component
// ============================================================================

export default function App() {
  const { activeTab, setActiveTab } = useAppStore();

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0a0a0c] via-[#0d0d10] to-[#0a0a0c] text-[#f0ebe0] relative overflow-hidden">
      {/* Background art deco pattern */}
      <DecoPattern className="inset-0 w-full h-full text-[#c9a227]" />

      {/* Subtle radial gradient overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(201,162,39,0.03)_0%,transparent_50%)] pointer-events-none" />

      {/* Titlebar (for Tauri window dragging) */}
      <div className="h-8 titlebar bg-transparent flex items-center px-4 relative z-10">
        <div className="flex-1" />
      </div>

      {/* Header */}
      <header className="px-8 pt-6 pb-10 relative z-10">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between">
            {/* Logo - Art Deco Geometric */}
            <div className="flex items-center gap-6">
              <div className="relative w-14 h-14">
                {/* Glow effect */}
                <div className="absolute inset-0 bg-gradient-to-br from-[#c9a227]/20 to-transparent blur-2xl rounded-full scale-150" />
                <svg viewBox="0 0 56 56" className="relative w-full h-full drop-shadow-[0_0_15px_rgba(201,162,39,0.3)]">
                  <defs>
                    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#fffef5" />
                      <stop offset="30%" stopColor="#e8d48a" />
                      <stop offset="70%" stopColor="#c9a227" />
                      <stop offset="100%" stopColor="#8a7520" />
                    </linearGradient>
                    <linearGradient id="innerGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#c9a227" stopOpacity="0.8" />
                      <stop offset="100%" stopColor="#fffef5" stopOpacity="0.4" />
                    </linearGradient>
                  </defs>
                  {/* Outer diamond */}
                  <path d="M28 4 L52 28 L28 52 L4 28 Z" fill="none" stroke="url(#goldGrad)" strokeWidth="1.5" />
                  {/* Inner diamond */}
                  <path d="M28 12 L44 28 L28 44 L12 28 Z" fill="none" stroke="url(#innerGrad)" strokeWidth="0.75" />
                  {/* Cross lines */}
                  <path d="M4 28 L52 28 M28 4 L28 52" fill="none" stroke="#c9a227" strokeWidth="0.5" opacity="0.4" />
                  {/* Diagonal accents */}
                  <path d="M12 12 L20 20 M44 12 L36 20 M12 44 L20 36 M44 44 L36 36" fill="none" stroke="#c9a227" strokeWidth="0.5" opacity="0.3" />
                  {/* Center circles */}
                  <circle cx="28" cy="28" r="6" fill="none" stroke="#c9a227" strokeWidth="0.5" opacity="0.5" />
                  <circle cx="28" cy="28" r="3" fill="none" stroke="#fffef5" strokeWidth="0.75" opacity="0.8" />
                  <circle cx="28" cy="28" r="1.5" fill="#fffef5" />
                  {/* Corner diamonds */}
                  <path d="M28 6 L30 8 L28 10 L26 8 Z" fill="#c9a227" opacity="0.6" />
                  <path d="M28 46 L30 48 L28 50 L26 48 Z" fill="#c9a227" opacity="0.4" />
                  <path d="M6 28 L8 30 L10 28 L8 26 Z" fill="#c9a227" opacity="0.5" />
                  <path d="M46 28 L48 30 L50 28 L48 26 Z" fill="#c9a227" opacity="0.3" />
                </svg>
              </div>
              <div>
                <h1 className="text-[22px] font-extralight tracking-[0.5em] uppercase text-[#f0ebe0]">
                  Silmaril
                </h1>
                <p className="text-[9px] tracking-[0.4em] uppercase text-[#4a4540] mt-1">
                  Creative Video Labs
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="px-8 mb-14">
        <div className="max-w-6xl mx-auto">
          <div className="relative">
            <div className="absolute left-0 right-0 top-1/2 h-px bg-[#18171a]" />
            <div className="relative flex items-center justify-center gap-1 flex-wrap">
              <NavTab active={activeTab === "generate"} onClick={() => setActiveTab("generate")}>
                Generate
              </NavTab>
              <div className="w-px h-4 bg-[#1a1918] mx-10" />
              <NavTab active={activeTab === "edit"} onClick={() => setActiveTab("edit")}>
                Edit
              </NavTab>
              <div className="w-px h-4 bg-[#1a1918] mx-10" />
              <NavTab active={activeTab === "layers"} onClick={() => setActiveTab("layers")}>
                Layers
              </NavTab>
              <div className="w-px h-4 bg-[#1a1918] mx-10" />
              <NavTab active={activeTab === "depth"} onClick={() => setActiveTab("depth")}>
                Depth
              </NavTab>
              <div className="w-px h-4 bg-[#1a1918] mx-10" />
              <NavTab active={activeTab === "splat"} onClick={() => setActiveTab("splat")}>
                3D
              </NavTab>
              <div className="w-px h-4 bg-[#1a1918] mx-10" />
              <NavTab active={activeTab === "music"} onClick={() => setActiveTab("music")}>
                Music
              </NavTab>
              <div className="w-px h-4 bg-[#1a1918] mx-10" />
              <NavTab active={activeTab === "video"} onClick={() => setActiveTab("video")}>
                Video
              </NavTab>
              <div className="w-px h-4 bg-[#1a1918] mx-10" />
              <NavTab active={activeTab === "spectrum"} onClick={() => setActiveTab("spectrum")}>
                Spectrum
              </NavTab>
              <div className="w-px h-4 bg-[#1a1918] mx-10" />
              <NavTab active={activeTab === "dynamics"} onClick={() => setActiveTab("dynamics")}>
                Dynamics
              </NavTab>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="px-8 pb-20">
        <div className="max-w-6xl mx-auto">
          {activeTab === "generate" && <GeneratePanel />}
          {activeTab === "edit" && <EditPanel />}
          {activeTab === "layers" && <LayersPanel />}
          {activeTab === "depth" && <DepthPanel />}
          {activeTab === "splat" && <SplatPanel />}
          {activeTab === "music" && <MusicPanel />}
          {activeTab === "video" && <VideoPanel />}
          {activeTab === "spectrum" && <SpectrumPanel />}
          {activeTab === "dynamics" && <DynamicsPanel />}
        </div>
      </main>

      {/* Footer */}
      <footer className="px-8 py-10">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between text-[9px] tracking-[0.2em] uppercase text-[#6a6560]">
            <span>Silmaril Creative Video Labs</span>
            <span>Tauri + Rust + MPS</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ============================================================================
// Navigation Tab
// ============================================================================

function NavTab({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`
        relative px-6 py-3 bg-[#0a0a0c] transition-all duration-300
        ${active
          ? "text-[#c9a227] border-[#c9a227]/30"
          : "text-[#4a4540] hover:text-[#807a70] border-transparent"
        }
        border-b-[0.5px]
        text-[10px] tracking-[0.3em] uppercase font-light
      `}
    >
      {children}
      {active && (
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1 h-1 bg-[#c9a227] rounded-full" />
      )}
    </button>
  );
}

// ============================================================================
// Shared UI Components - Art Deco Premium Design System
// ============================================================================

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-12 relative">
      <div className="flex items-center gap-6">
        {/* Left art deco ornament */}
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rotate-45 bg-gradient-to-br from-[#c9a227] to-[#8a7520]" />
          <div className="w-1 h-1 rotate-45 border border-[#c9a227]/50" />
          <div className="w-16 h-px bg-gradient-to-r from-[#c9a227]/80 to-transparent" />
        </div>
        <h2 className="text-[13px] font-light tracking-[0.5em] uppercase text-transparent bg-clip-text bg-gradient-to-r from-[#e8d48a] via-[#c9a227] to-[#e8d48a]">
          {children}
        </h2>
        {/* Right art deco ornament */}
        <div className="flex-1 flex items-center gap-3">
          <div className="flex-1 h-px bg-gradient-to-r from-transparent to-[#c9a227]/60" />
          <div className="w-1 h-1 rotate-45 border border-[#c9a227]/40" />
          <div className="w-2 h-2 rotate-45 bg-gradient-to-br from-[#8a7520] to-[#c9a227]/50" />
        </div>
      </div>
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-[10px] tracking-[0.3em] uppercase text-[#6a6560] mb-3 font-light">
      <span className="w-1 h-1 bg-[#c9a227]/50 rotate-45" />
      {children}
    </label>
  );
}

function ActionButton({
  children,
  onClick,
  disabled = false,
  loading = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      className={`
        group relative w-full py-4 text-[11px] tracking-[0.4em] uppercase font-light
        transition-all duration-500 overflow-hidden
        ${disabled || loading
          ? "border border-[#18171a] text-[#3d3a38] cursor-not-allowed bg-[#0a0a0c]"
          : "border border-[#c9a227]/40 text-[#c9a227] hover:border-[#c9a227] hover:shadow-[0_0_30px_rgba(201,162,39,0.15)] bg-gradient-to-b from-[#0c0c0e] to-[#0a0a0c]"
        }
      `}
    >
      {/* Animated shine effect */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#c9a227]/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out" />

      {/* Art deco corner ornaments */}
      <div className="absolute top-0 left-0 w-3 h-3 border-t border-l border-[#c9a227]/30 group-hover:border-[#c9a227]/60 transition-colors" />
      <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-[#c9a227]/20 group-hover:border-[#c9a227]/50 transition-colors" />
      <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-[#c9a227]/20 group-hover:border-[#c9a227]/50 transition-colors" />
      <div className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-[#c9a227]/10 group-hover:border-[#c9a227]/40 transition-colors" />

      <span className="relative">
        {loading ? (
          <span className="flex items-center justify-center gap-3">
            <span className="w-4 h-4 border border-[#c9a227]/30 border-t-[#c9a227] rounded-full animate-spin" />
            Processing
          </span>
        ) : (
          children
        )}
      </span>
    </button>
  );
}

// Premium upload button with art deco styling
function UploadButton({
  label,
  filename,
  accept,
  onUpload,
  preview,
}: {
  label: string;
  filename?: string;
  accept: "image" | "audio" | "video";
  onUpload: (filePath: string, base64: string, mimeType: string) => void;
  preview?: string | null;
}) {
  const filters = {
    image: [{ name: "Image", extensions: ["png", "jpg", "jpeg", "webp", "gif"] }],
    audio: [{ name: "Audio", extensions: ["mp3", "wav", "m4a", "flac", "ogg"] }],
    video: [{ name: "Video", extensions: ["mp4", "webm", "mov"] }],
  };

  const icons = {
    image: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="M21 15l-5-5L5 21" />
      </svg>
    ),
    audio: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    ),
    video: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="M10 9l5 3-5 3V9z" fill="currentColor" />
      </svg>
    ),
  };

  return (
    <button
      onClick={() => handleFileUpload(filters[accept], onUpload)}
      className="group relative w-full border border-dashed border-[#2a2825] hover:border-[#c9a227]/50 bg-gradient-to-b from-[#0c0c0e] to-[#08080a] transition-all duration-500 overflow-hidden"
    >
      {/* Hover gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#c9a227]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

      {/* Preview image if available */}
      {preview && accept === "image" && (
        <div className="absolute inset-0">
          <img src={preview} alt="Preview" className="w-full h-full object-cover opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/80 to-transparent" />
        </div>
      )}

      {/* Content */}
      <div className="relative py-6 flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-full border border-[#2a2825] group-hover:border-[#c9a227]/50 flex items-center justify-center transition-all duration-300 text-[#5a5550] group-hover:text-[#c9a227]">
          {icons[accept]}
        </div>
        <div className="text-center">
          <p className="text-[10px] tracking-[0.3em] uppercase text-[#5a5550] group-hover:text-[#c9a227] transition-colors duration-300">
            {filename ? filename.split("/").pop() : label}
          </p>
          {!filename && (
            <p className="text-[8px] tracking-wider text-[#3a3530] mt-1">
              Click to browse
            </p>
          )}
        </div>
      </div>

      {/* Art deco corner ornaments */}
      <div className="absolute top-2 left-2 w-3 h-3 border-t border-l border-[#2a2825] group-hover:border-[#c9a227]/40 transition-colors" />
      <div className="absolute top-2 right-2 w-3 h-3 border-t border-r border-[#2a2825] group-hover:border-[#c9a227]/30 transition-colors" />
      <div className="absolute bottom-2 left-2 w-3 h-3 border-b border-l border-[#2a2825] group-hover:border-[#c9a227]/30 transition-colors" />
      <div className="absolute bottom-2 right-2 w-3 h-3 border-b border-r border-[#2a2825] group-hover:border-[#c9a227]/20 transition-colors" />
    </button>
  );
}

function ErrorDisplay({ message }: { message: string }) {
  return (
    <div className="relative border border-red-900/40 bg-gradient-to-b from-red-950/30 to-red-950/10 p-5 overflow-hidden">
      {/* Corner ornaments */}
      <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-red-500/30" />
      <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-red-500/20" />
      <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-red-500/20" />
      <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-red-500/10" />

      <p className="text-[10px] tracking-[0.2em] uppercase text-red-400/80 flex items-center gap-2">
        <span className="w-1.5 h-1.5 bg-red-500/60 rotate-45" />
        {message}
      </p>
    </div>
  );
}

// Premium panel container with art deco frame
function PanelCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative border border-[#1a1918] bg-gradient-to-b from-[#0c0c0e] to-[#0a0a0c] overflow-hidden ${className}`}>
      {/* Subtle inner glow */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#c9a227]/[0.02] to-transparent pointer-events-none" />

      {/* Art deco corner frames */}
      <div className="absolute -top-px -left-px w-6 h-6 border-t-2 border-l-2 border-[#c9a227]/40" />
      <div className="absolute -top-px -right-px w-6 h-6 border-t-2 border-r-2 border-[#c9a227]/25" />
      <div className="absolute -bottom-px -left-px w-6 h-6 border-b-2 border-l-2 border-[#c9a227]/15" />
      <div className="absolute -bottom-px -right-px w-6 h-6 border-b-2 border-r-2 border-[#c9a227]/10" />

      {/* Inner corner accents */}
      <div className="absolute top-3 left-3 w-1 h-1 bg-[#c9a227]/30 rotate-45" />
      <div className="absolute top-3 right-3 w-1 h-1 bg-[#c9a227]/20 rotate-45" />

      {/* Content */}
      <div className="relative p-6">{children}</div>
    </div>
  );
}

// ============================================================================
// ControlNet Drawing Section - Draw pose/depth/canny or upload
// ============================================================================

// OpenPose keypoint connections for skeleton drawing
const POSE_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],      // Right arm
  [1, 5], [5, 6], [6, 7],              // Left arm
  [1, 8], [8, 9], [9, 10],             // Right leg
  [1, 11], [11, 12], [12, 13],         // Left leg
  [0, 14], [14, 16],                   // Right face
  [0, 15], [15, 17],                   // Left face
];

const POSE_KEYPOINT_NAMES = [
  "Nose", "Neck", "RShoulder", "RElbow", "RWrist",
  "LShoulder", "LElbow", "LWrist", "RHip", "RKnee",
  "RAnkle", "LHip", "LKnee", "LAnkle", "REye",
  "LEye", "REar", "LEar"
];

const POSE_COLORS: Record<string, string> = {
  face: "#ff6b6b",
  arm_right: "#4ecdc4",
  arm_left: "#45b7d1",
  leg_right: "#96ceb4",
  leg_left: "#88d8b0",
  body: "#ffeaa7",
};

interface ControlNetDrawingSectionProps {
  controlType: "depth" | "canny" | "pose" | "mlsd";
  setControlType: (type: "depth" | "canny" | "pose" | "mlsd") => void;
  controlImageUrl: string | null;
  controlPreviewUrl: string | null;
  setControlImage: (url: string | null, preview: string | null) => void;
  controlStrength: number;
  setControlStrength: (strength: number) => void;
  referenceImageUrl?: string;
}

function ControlNetDrawingSection({
  controlType,
  setControlType,
  controlPreviewUrl,
  setControlImage,
  controlStrength,
  setControlStrength,
  referenceImageUrl,
}: ControlNetDrawingSectionProps) {
  const [drawMode, setDrawMode] = useState(true); // true = draw, false = upload
  const [keypoints, setKeypoints] = useState<Array<{ x: number; y: number } | null>>(
    Array(18).fill(null)
  );
  const [selectedKeypoint, setSelectedKeypoint] = useState<number | null>(null);
  const [brushSize, setBrushSize] = useState(5);
  const [isDrawing, setIsDrawing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const canvasWidth = 512;
  const canvasHeight = 512;

  // Draw the current state to canvas
  const drawToCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear with black background (OpenPose format)
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    if (controlType === "pose") {
      // Draw skeleton connections
      ctx.lineWidth = 4;
      POSE_CONNECTIONS.forEach(([from, to]) => {
        const p1 = keypoints[from];
        const p2 = keypoints[to];
        if (p1 && p2) {
          // Determine color based on connection type
          let color = POSE_COLORS.body;
          if (from <= 4 && to <= 4) color = POSE_COLORS.arm_right;
          else if ((from >= 5 && from <= 7) || (to >= 5 && to <= 7)) color = POSE_COLORS.arm_left;
          else if ((from >= 8 && from <= 10) || (to >= 8 && to <= 10)) color = POSE_COLORS.leg_right;
          else if ((from >= 11 && from <= 13) || (to >= 11 && to <= 13)) color = POSE_COLORS.leg_left;
          else if (from >= 14 || to >= 14) color = POSE_COLORS.face;

          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      });

      // Draw keypoints
      keypoints.forEach((kp, idx) => {
        if (kp) {
          ctx.beginPath();
          ctx.arc(kp.x, kp.y, 6, 0, Math.PI * 2);
          ctx.fillStyle = idx === selectedKeypoint ? "#ffffff" : "#c9a227";
          ctx.fill();
          ctx.strokeStyle = "#000";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      });
    }
  };

  // Export canvas to base64
  const exportCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.toDataURL("image/png");
  };

  // Handle canvas click for pose mode
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (controlType !== "pose") return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvasWidth / rect.width;
    const scaleY = canvasHeight / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    if (selectedKeypoint !== null) {
      // Place the selected keypoint
      const newKeypoints = [...keypoints];
      newKeypoints[selectedKeypoint] = { x, y };
      setKeypoints(newKeypoints);
      // Auto-advance to next keypoint
      if (selectedKeypoint < 17) {
        setSelectedKeypoint(selectedKeypoint + 1);
      } else {
        setSelectedKeypoint(null);
      }
    } else {
      // Check if clicking near an existing keypoint to select it
      const clickRadius = 15;
      for (let i = 0; i < keypoints.length; i++) {
        const kp = keypoints[i];
        if (kp) {
          const dist = Math.sqrt((kp.x - x) ** 2 + (kp.y - y) ** 2);
          if (dist < clickRadius) {
            setSelectedKeypoint(i);
            return;
          }
        }
      }
    }

    drawToCanvas();
  };

  // Handle mouse move for dragging keypoints
  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || controlType !== "pose" || selectedKeypoint === null) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvasWidth / rect.width;
    const scaleY = canvasHeight / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const newKeypoints = [...keypoints];
    newKeypoints[selectedKeypoint] = { x, y };
    setKeypoints(newKeypoints);
    drawToCanvas();
  };

  // Free-draw for canny/depth/mlsd
  const handleFreeDrawStart = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (controlType === "pose") {
      setIsDrawing(true);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvasWidth / rect.width;
    const scaleY = canvasHeight / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = controlType === "depth" ? "#808080" : "#ffffff";
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  };

  const handleFreeDraw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || controlType === "pose") return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvasWidth / rect.width;
    const scaleY = canvasHeight / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleDrawEnd = () => {
    setIsDrawing(false);
    // Save to control image
    const dataUrl = exportCanvas();
    if (dataUrl) {
      setControlImage(dataUrl, dataUrl);
    }
  };

  // Clear canvas
  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    setKeypoints(Array(18).fill(null));
    setSelectedKeypoint(0);
    setControlImage(null, null);
  };

  // Initialize canvas
  useState(() => {
    setTimeout(() => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#000000";
          ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        }
      }
    }, 100);
  });

  // Redraw when keypoints change
  useEffect(() => {
    if (controlType === "pose") {
      drawToCanvas();
      const dataUrl = exportCanvas();
      if (dataUrl && keypoints.some(kp => kp !== null)) {
        setControlImage(dataUrl, dataUrl);
      }
    }
  }, [keypoints, selectedKeypoint]);

  return (
    <div className="border border-[#18171a] p-4 bg-[#0c0c0e]">
      <div className="flex items-center justify-between mb-4">
        <FieldLabel>ControlNet Input</FieldLabel>
        <label className="flex items-center gap-2 text-[10px] text-[#5a5550]">
          <input
            type="checkbox"
            checked={!drawMode}
            onChange={(e) => setDrawMode(!e.target.checked)}
            className="accent-[#c9a227]"
          />
          Upload Instead
        </label>
      </div>

      {/* Control Type Selection */}
      <div className="mb-4">
        <select
          value={controlType}
          onChange={(e) => {
            setControlType(e.target.value as "depth" | "canny" | "pose" | "mlsd");
            clearCanvas();
          }}
          className="w-full bg-[#08080a] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
        >
          <option value="pose">OpenPose (Draw Skeleton)</option>
          <option value="depth">Depth Map (Paint Gray Levels)</option>
          <option value="canny">Canny Edge (Draw Lines)</option>
          <option value="mlsd">MLSD (Draw Straight Lines)</option>
        </select>
      </div>

      {drawMode ? (
        <>
          {/* Drawing Canvas */}
          <div className="relative mb-3">
            <canvas
              ref={canvasRef}
              width={canvasWidth}
              height={canvasHeight}
              onClick={handleCanvasClick}
              onMouseDown={handleFreeDrawStart}
              onMouseMove={(e) => {
                handleCanvasMouseMove(e);
                handleFreeDraw(e);
              }}
              onMouseUp={handleDrawEnd}
              onMouseLeave={handleDrawEnd}
              className="w-full aspect-square bg-black border border-blue-500/30 cursor-crosshair"
              style={{ imageRendering: "pixelated" }}
            />

            {/* Clear button */}
            <button
              onClick={clearCanvas}
              className="absolute top-2 right-2 px-2 py-1 bg-red-500/80 text-white text-[9px] rounded hover:bg-red-600"
            >
              Clear
            </button>
          </div>

          {/* Pose keypoint selector */}
          {controlType === "pose" && (
            <div className="mb-3">
              <div className="text-[9px] text-[#5a5550] mb-2">
                Click canvas to place: <span className="text-[#c9a227]">
                  {selectedKeypoint !== null ? POSE_KEYPOINT_NAMES[selectedKeypoint] : "Click a keypoint to move it"}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {POSE_KEYPOINT_NAMES.map((name, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedKeypoint(idx)}
                    className={`px-1.5 py-0.5 text-[8px] border ${
                      selectedKeypoint === idx
                        ? "border-[#c9a227] text-[#c9a227] bg-[#c9a227]/10"
                        : keypoints[idx]
                        ? "border-green-500/50 text-green-400"
                        : "border-[#2a2825] text-[#5a5550]"
                    }`}
                  >
                    {name.slice(0, 4)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Brush size for non-pose modes */}
          {controlType !== "pose" && (
            <div className="mb-3">
              <div className="flex justify-between text-[10px] text-[#5a5550] mb-1">
                <span>Brush Size</span>
                <span>{brushSize}px</span>
              </div>
              <input
                type="range"
                min="1"
                max="30"
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}
        </>
      ) : (
        <>
          {/* Upload Mode */}
          <div className="flex gap-2 mb-3">
            <div className="flex-1">
              <UploadButton
                label="Upload Control Image"
                accept="image"
                onUpload={(filePath, base64, mimeType) => {
                  const dataUrl = `data:${mimeType};base64,${base64}`;
                  setControlImage(filePath, dataUrl);
                }}
                preview={controlPreviewUrl}
              />
            </div>
            {referenceImageUrl && (
              <button
                onClick={async () => {
                  try {
                    const response = await invoke<{ success: boolean; control_base64?: string; error?: string }>(
                      "extract_control",
                      { imagePath: referenceImageUrl, controlType }
                    );
                    if (response.success && response.control_base64) {
                      setControlImage(response.control_base64, response.control_base64);
                    }
                  } catch (err) {
                    console.error("Control extraction error:", err);
                  }
                }}
                className="px-4 py-2 border border-blue-500/30 text-[9px] tracking-[0.15em] uppercase text-blue-400 hover:bg-blue-500/10 whitespace-nowrap"
              >
                Extract
              </button>
            )}
          </div>

          {/* Clear button when control preview exists */}
          {controlPreviewUrl && (
            <button
              onClick={() => setControlImage(null, null)}
              className="w-full py-2 border border-red-500/30 text-[9px] tracking-[0.15em] uppercase text-red-400 hover:bg-red-500/10 mb-3"
            >
              Clear Control Image
            </button>
          )}
        </>
      )}

      {/* Control Strength */}
      <div className="mt-3">
        <div className="flex justify-between text-[10px] text-[#5a5550] mb-1">
          <span>Control Strength</span>
          <span>{Math.round(controlStrength * 100)}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={controlStrength}
          onChange={(e) => setControlStrength(Number(e.target.value))}
          className="w-full"
        />
      </div>
    </div>
  );
}

// ============================================================================
// Generate Panel
// ============================================================================

function GeneratePanel() {
  const { generate, setGenerate } = useAppStore();
  const { prompt, imageSize, quality, result, error } = generate;
  const [isLoading, setIsLoading] = useState(false);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setIsLoading(true);
    setGenerate({ error: null, result: null });

    try {
      const response = await invoke<{ success: boolean; url?: string; error?: string }>("generate_image", {
        prompt,
        imageSize,
        quality,
      });

      if (response.success && response.url) {
        setGenerate({ result: response.url });
      } else {
        setGenerate({ error: response.error || "Generation failed" });
      }
    } catch (err) {
      setGenerate({ error: err instanceof Error ? err.message : "An error occurred" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-[1fr,1.2fr] gap-20">
      <div className="space-y-10">
        <SectionTitle>Image Generation</SectionTitle>

        <div>
          <FieldLabel>Prompt</FieldLabel>
          <textarea
            value={prompt}
            onChange={(e) => setGenerate({ prompt: e.target.value })}
            placeholder="Describe the image you want to create..."
            className="w-full h-32 bg-[#0c0c0e] border border-[#18171a] px-4 py-3 text-[12px] leading-relaxed text-[#b0a890] placeholder-[#3d3a38] focus:outline-none focus:border-[#c9a227]/30 resize-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <FieldLabel>Size</FieldLabel>
            <select
              value={imageSize}
              onChange={(e) => setGenerate({ imageSize: e.target.value })}
              className="w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
            >
              <option value="square_hd">Square HD (1024x1024)</option>
              <option value="landscape_4_3">Landscape 4:3</option>
              <option value="landscape_16_9">Landscape 16:9</option>
              <option value="portrait_4_3">Portrait 4:3</option>
              <option value="portrait_16_9">Portrait 16:9</option>
            </select>
          </div>
          <div>
            <FieldLabel>Quality</FieldLabel>
            <select
              value={quality}
              onChange={(e) => setGenerate({ quality: e.target.value })}
              className="w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
            >
              <option value="hd">HD</option>
              <option value="standard">Standard</option>
            </select>
          </div>
        </div>

        <ActionButton onClick={handleGenerate} disabled={!prompt.trim()} loading={isLoading}>
          Generate Image
        </ActionButton>

        {error && <ErrorDisplay message={error} />}
      </div>

      <div>
        <SectionTitle>Result</SectionTitle>
        <div className="border border-[#18171a] aspect-square flex items-center justify-center bg-[#08080a]">
          {result ? (
            <img src={result} alt="Generated" className="max-w-full max-h-full object-contain" />
          ) : (
            <p className="text-[9px] tracking-[0.3em] uppercase text-[#1a1918]">
              {isLoading ? "Generating..." : "Awaiting"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Edit Panel (Placeholder)
// ============================================================================

function EditPanel() {
  return (
    <div className="text-center py-20">
      <SectionTitle>Image Editing</SectionTitle>
      <p className="text-[11px] text-[#5a5550]">Upload an image and describe the changes you want to make.</p>
    </div>
  );
}

// ============================================================================
// Layers Panel (Placeholder)
// ============================================================================

function LayersPanel() {
  return (
    <div className="text-center py-20">
      <SectionTitle>Layer Detection</SectionTitle>
      <p className="text-[11px] text-[#5a5550]">Decompose images into semantic layers using Qwen Image Layered.</p>
    </div>
  );
}

// ============================================================================
// Depth Panel (Placeholder)
// ============================================================================

function DepthPanel() {
  return (
    <div className="text-center py-20">
      <SectionTitle>Depth Estimation</SectionTitle>
      <p className="text-[11px] text-[#5a5550]">Generate depth maps using local Depth Anything 3 (CoreML).</p>
    </div>
  );
}

// ============================================================================
// Splat Panel (Placeholder)
// ============================================================================

function SplatPanel() {
  return (
    <div className="text-center py-20">
      <SectionTitle>3D Gaussian Splatting</SectionTitle>
      <p className="text-[11px] text-[#5a5550]">Convert images to 3D Gaussian Splats using ML-SHARP.</p>
    </div>
  );
}

// ============================================================================
// Music Panel (Placeholder)
// ============================================================================

function MusicPanel() {
  return (
    <div className="text-center py-20">
      <SectionTitle>Music Generation</SectionTitle>
      <p className="text-[11px] text-[#5a5550]">Generate music with ElevenLabs Music API.</p>
    </div>
  );
}

// ============================================================================
// Wan Video Panel - Full Implementation with All Models & Audio Reactivity
// ============================================================================

function VideoPanel() {
  const { video: wan, setVideo: setWan } = useAppStore();
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  const modelInfo = VIDEO_MODEL_INFO[wan.model];

  // Analyze audio with SAM Audio, HPSS, chromagram
  const handleAnalyzeAudio = async () => {
    if (!wan.audioReactivity.audioBase64) return;
    setIsAnalyzing(true);

    try {
      const response = await invoke<{
        success: boolean;
        beats?: number[];
        bpm?: number;
        harmonic_amplitude?: number[];
        percussive_amplitude?: number[];
        chromagram?: number[][];
        key_signature?: string;
        band_energy?: Record<string, number[]>;
        error?: string;
      }>("analyze_audio_advanced", {
        audioBase64: wan.audioReactivity.audioBase64,
        useSamAudio: true,
        useHpss: true,
        useChromagram: true,
      });

      if (response.success) {
        setWan({
          audioReactivity: {
            ...wan.audioReactivity,
            beatTimestamps: response.beats || [],
            bpm: response.bpm || null,
          },
          audioAnalysis: {
            beats: response.beats || [],
            bpm: response.bpm || null,
            downbeats: [],
            chromagram: response.chromagram || null,
            keySignature: response.key_signature || null,
            chordProgression: [],
            harmonicAmplitude: response.harmonic_amplitude || [],
            percussiveAmplitude: response.percussive_amplitude || [],
            separatedTracks: {
              vocals: { url: null, amplitude: [] },
              drums: { url: null, amplitude: [] },
              bass: { url: null, amplitude: [] },
              other: { url: null, amplitude: [] },
              harmonic: { url: null, amplitude: response.harmonic_amplitude || [] },
              percussive: { url: null, amplitude: response.percussive_amplitude || [] },
            },
            bandEnergy: response.band_energy as any || {
              subBass: [], bass: [], lowMid: [], mid: [], highMid: [], presence: [], brilliance: [],
            },
            onsets: [],
            rmsEnvelope: [],
          },
        });
      } else {
        setWan({ error: response.error || "Audio analysis failed" });
      }
    } catch (err) {
      setWan({ error: err instanceof Error ? err.message : "Audio analysis error" });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Update reactive mapping
  const updateMapping = (index: number, updates: Partial<AudioReactiveMapping>) => {
    const mappings = [...wan.audioReactiveMappings];
    mappings[index] = { ...mappings[index], ...updates };
    setWan({ audioReactiveMappings: mappings });
  };

  // Add new mapping
  const addMapping = () => {
    setWan({
      audioReactiveMappings: [
        ...wan.audioReactiveMappings,
        { source: "amplitude", target: "controlStrength", strength: 0.5, invert: false, smoothing: 0.3 },
      ],
    });
  };

  // Remove mapping
  const removeMapping = (index: number) => {
    const mappings = wan.audioReactiveMappings.filter((_, i) => i !== index);
    setWan({ audioReactiveMappings: mappings });
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setWan({ error: null, videoUrl: null, videoBase64: null, processingStep: "generating" });

    try {
      const response = await invoke<{ success: boolean; video_url?: string; video_base64?: string; error?: string }>(
        "generate_video",
        {
          model: wan.model,
          prompt: wan.prompt,
          negativePrompt: wan.negativePrompt || null,
          imagePath: wan.imageUrl || null,
          controlImagePath: wan.controlImageUrl || null,
          controlType: wan.controlType || null,
          resolution: wan.resolution,
          frameCount: wan.frameCount,
          steps: wan.samplingSteps,
          guidanceScale: wan.guidanceScale,
          seed: wan.seed,
          audioReactivity: wan.audioReactivity.enabled ? {
            beats: wan.audioReactivity.beatTimestamps,
            bpm: wan.audioReactivity.bpm,
            strength: wan.audioReactivity.reactivityStrength,
            mappings: wan.audioReactiveMappings,
            harmonicAmplitude: wan.audioAnalysis?.harmonicAmplitude || [],
            percussiveAmplitude: wan.audioAnalysis?.percussiveAmplitude || [],
          } : null,
        }
      );

      if (response.success) {
        setWan({
          videoUrl: response.video_url || null,
          videoBase64: response.video_base64 || null,
          processingStep: "idle",
        });
      } else {
        setWan({ error: response.error || "Generation failed", processingStep: "idle" });
      }
    } catch (err) {
      setWan({ error: err instanceof Error ? err.message : "An error occurred", processingStep: "idle" });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-[1fr,1.2fr] gap-16">
      <div className="space-y-8">
        <SectionTitle>Video Generation</SectionTitle>

        {/* Model Selection */}
        <div>
          <FieldLabel>Model</FieldLabel>
          <select
            value={wan.model}
            onChange={(e) => setWan({ model: e.target.value as VideoModel })}
            className="w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
          >
            <optgroup label="Wan Models (Local MPS)">
              <option value="wan21-t2v">Wan 2.1 T2V • Local MPS • 1.3B Text→Video</option>
              <option value="wan21-vace">Wan 2.1 VACE • Local MPS • 1.3B All-in-one</option>
              <option value="wan21-control">Wan 2.1 Control • Local MPS • 1.3B ControlNet</option>
              <option value="wan22-ti2v">Wan 2.2 TI2V • Local MPS • 5B Best Quality</option>
            </optgroup>
            <optgroup label="LTX Video (Local MPS)">
              <option value="ltx-2">LTX-2 • Local MPS • 4K@50fps + Audio</option>
              <option value="ltx-13b">LTX-Video 13B • Local MPS • Fastest HQ</option>
            </optgroup>
            <optgroup label="Kandinsky (Local MPS)">
              <option value="kandinsky-5-video">Kandinsky 5 Video • Local MPS</option>
            </optgroup>
          </select>
          <div className="mt-2 flex flex-wrap gap-2">
            {modelInfo.supportsImage && (
              <span className="px-2 py-0.5 bg-[#c9a227]/10 text-[#c9a227] text-[9px] tracking-wider uppercase">
                I2V
              </span>
            )}
            {modelInfo.supportsControl && (
              <span className="px-2 py-0.5 bg-blue-500/10 text-blue-400 text-[9px] tracking-wider uppercase">
                ControlNet
              </span>
            )}
            {modelInfo.supportsAudio && (
              <span className="px-2 py-0.5 bg-purple-500/10 text-purple-400 text-[9px] tracking-wider uppercase">
                Audio Sync
              </span>
            )}
            <span className="px-2 py-0.5 bg-[#18171a] text-[#5a5550] text-[9px] tracking-wider uppercase">
              {modelInfo.maxResolution}
            </span>
          </div>
        </div>

        {/* Prompt */}
        <div>
          <FieldLabel>Prompt</FieldLabel>
          <textarea
            value={wan.prompt}
            onChange={(e) => setWan({ prompt: e.target.value })}
            placeholder="Describe the video..."
            className="w-full h-24 bg-[#0c0c0e] border border-[#18171a] px-4 py-3 text-[12px] leading-relaxed text-[#b0a890] placeholder-[#3d3a38] focus:outline-none focus:border-[#c9a227]/30 resize-none"
          />
        </div>

        {/* Negative Prompt */}
        <div>
          <FieldLabel>Negative Prompt</FieldLabel>
          <textarea
            value={wan.negativePrompt}
            onChange={(e) => setWan({ negativePrompt: e.target.value })}
            placeholder="What to avoid..."
            className="w-full h-16 bg-[#0c0c0e] border border-[#18171a] px-4 py-3 text-[12px] leading-relaxed text-[#b0a890] placeholder-[#3d3a38] focus:outline-none focus:border-[#c9a227]/30 resize-none"
          />
        </div>

        {/* Reference Image (for I2V models) */}
        {modelInfo.supportsImage && (
          <div>
            <FieldLabel>Reference Image (Optional)</FieldLabel>
            <div className="flex gap-3">
              <div className="flex-1">
                <UploadButton
                  label="Upload Image for I2V"
                  filename={wan.imageUrl}
                  accept="image"
                  onUpload={(filePath, base64, mimeType) => {
                    setWan({ imageUrl: filePath, previewUrl: `data:${mimeType};base64,${base64}` });
                  }}
                  preview={wan.previewUrl}
                />
              </div>
              {wan.imageUrl && (
                <button
                  onClick={() => setWan({ imageUrl: "", previewUrl: null })}
                  className="px-3 border border-red-500/30 text-red-400 text-[10px] hover:bg-red-500/10"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        )}

        {/* Control Image Section (for VACE/Control models) */}
        {modelInfo.supportsControl && (
          <ControlNetDrawingSection
            controlType={wan.controlType || "pose"}
            setControlType={(type) => setWan({ controlType: type })}
            controlImageUrl={wan.controlImageUrl}
            controlPreviewUrl={wan.controlPreviewUrl}
            setControlImage={(url, preview) => setWan({ controlImageUrl: url, controlPreviewUrl: preview })}
            controlStrength={wan.controlStrength || 0.8}
            setControlStrength={(strength) => setWan({ controlStrength: strength })}
            referenceImageUrl={wan.imageUrl}
          />
        )}

        {/* Resolution & Frames */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <FieldLabel>Resolution</FieldLabel>
            <select
              value={wan.resolution}
              onChange={(e) => setWan({ resolution: e.target.value as any })}
              className="w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
            >
              <option value="480p">480p</option>
              <option value="720p">720p</option>
              {(wan.model === "ltx-2" || wan.model === "ltx-13b") && (
                <>
                  <option value="1080p">1080p</option>
                  {wan.model === "ltx-2" && <option value="4k">4K</option>}
                </>
              )}
            </select>
          </div>
          <div>
            <FieldLabel>Frames</FieldLabel>
            <select
              value={wan.frameCount}
              onChange={(e) => setWan({ frameCount: Number(e.target.value) as any })}
              className="w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
            >
              <option value={17}>17 (~1s)</option>
              <option value={33}>33 (~2s)</option>
              <option value={49}>49 (~3s)</option>
              <option value={65}>65 (~4s)</option>
              <option value={81}>81 (~5s)</option>
              <option value={129}>129 (~8s)</option>
            </select>
          </div>
        </div>

        {/* Advanced Settings */}
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="text-[10px] tracking-[0.2em] uppercase text-[#5a5550] hover:text-[#807a70] flex items-center gap-2"
        >
          {showAdvanced ? "▼" : "▶"} Advanced Settings
        </button>

        {showAdvanced && (
          <div className="space-y-4 border border-[#18171a] p-4 bg-[#0c0c0e]">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel>Steps</FieldLabel>
                <input
                  type="number"
                  value={wan.samplingSteps}
                  onChange={(e) => setWan({ samplingSteps: Number(e.target.value) })}
                  className="w-full bg-[#08080a] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
                />
              </div>
              <div>
                <FieldLabel>CFG Scale</FieldLabel>
                <input
                  type="number"
                  step="0.5"
                  value={wan.guidanceScale}
                  onChange={(e) => setWan({ guidanceScale: Number(e.target.value) })}
                  className="w-full bg-[#08080a] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
                />
              </div>
            </div>
            <div>
              <FieldLabel>Seed (blank for random)</FieldLabel>
              <input
                type="number"
                value={wan.seed || ""}
                onChange={(e) => setWan({ seed: e.target.value ? Number(e.target.value) : null })}
                placeholder="Random"
                className="w-full bg-[#08080a] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
              />
            </div>
          </div>
        )}

        {/* Audio Reactivity Section */}
        <div className="border border-[#18171a] p-4 bg-[#0c0c0e]">
          <div className="flex items-center justify-between mb-4">
            <FieldLabel>Audio Reactivity</FieldLabel>
            <button
              onClick={() => setWan({ audioReactivity: { ...wan.audioReactivity, enabled: !wan.audioReactivity.enabled } })}
              className={`w-10 h-5 rounded-full transition-colors ${
                wan.audioReactivity.enabled ? "bg-[#c9a227]" : "bg-[#2a2825]"
              }`}
            >
              <div
                className={`w-4 h-4 bg-white rounded-full transition-transform ${
                  wan.audioReactivity.enabled ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>

          {wan.audioReactivity.enabled && (
            <div className="space-y-4">
              {/* Audio Upload */}
              <UploadButton
                label="Upload Audio File"
                filename={wan.audioReactivity.audioFilename || undefined}
                accept="audio"
                onUpload={(filePath, base64, mimeType) => {
                  setWan({
                    audioReactivity: {
                      ...wan.audioReactivity,
                      enabled: true,
                      audioBase64: `data:${mimeType};base64,${base64}`,
                      audioFilename: filePath.split("/").pop() || "audio",
                    },
                  });
                }}
              />

              {wan.audioReactivity.audioBase64 && (
                <>
                  {/* Audio Preview */}
                  <audio
                    ref={audioRef}
                    src={wan.audioReactivity.audioBase64}
                    controls
                    className="w-full h-8"
                  />

                  {/* Analyze Button */}
                  <button
                    onClick={handleAnalyzeAudio}
                    disabled={isAnalyzing}
                    className="w-full py-2 border border-purple-500/30 text-[10px] tracking-[0.2em] uppercase text-purple-400 hover:bg-purple-500/10 disabled:opacity-50"
                  >
                    {isAnalyzing ? "Analyzing (SAM Audio + HPSS + Chromagram)..." : "Analyze Audio"}
                  </button>

                  {/* Analysis Results */}
                  {wan.audioAnalysis && (
                    <div className="space-y-2 text-[10px] text-[#5a5550]">
                      <div className="flex justify-between">
                        <span>BPM:</span>
                        <span className="text-[#c9a227]">{wan.audioAnalysis.bpm || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Key:</span>
                        <span className="text-[#c9a227]">{wan.audioAnalysis.keySignature || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Beats:</span>
                        <span className="text-[#c9a227]">{wan.audioAnalysis.beats.length}</span>
                      </div>
                    </div>
                  )}

                  {/* Reactivity Strength */}
                  <div>
                    <div className="flex justify-between text-[10px] text-[#5a5550] mb-1">
                      <span>Reactivity Strength</span>
                      <span>{Math.round(wan.audioReactivity.reactivityStrength * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={wan.audioReactivity.reactivityStrength}
                      onChange={(e) =>
                        setWan({
                          audioReactivity: {
                            ...wan.audioReactivity,
                            reactivityStrength: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  {/* Reactive Mappings */}
                  <div className="border-t border-[#18171a] pt-4 mt-4">
                    <div className="flex justify-between items-center mb-3">
                      <span className="text-[10px] tracking-[0.2em] uppercase text-[#5a5550]">
                        Audio → Visual Mappings
                      </span>
                      <button
                        onClick={addMapping}
                        className="text-[10px] text-[#c9a227] hover:text-[#e5c03d]"
                      >
                        + Add
                      </button>
                    </div>

                    {wan.audioReactiveMappings.map((mapping, index) => (
                      <div key={index} className="flex gap-2 mb-2 items-center">
                        <select
                          value={mapping.source}
                          onChange={(e) => updateMapping(index, { source: e.target.value as any })}
                          className="flex-1 bg-[#08080a] border border-[#18171a] px-2 py-1 text-[9px] text-[#b0a890]"
                        >
                          <option value="amplitude">Amplitude</option>
                          <option value="beats">Beats</option>
                          <option value="harmonic">Harmonic</option>
                          <option value="percussive">Percussive</option>
                          <option value="bass">Bass</option>
                          <option value="vocals">Vocals</option>
                          <option value="drums">Drums</option>
                          <option value="chromaEnergy">Chroma Energy</option>
                        </select>
                        <span className="text-[#3d3a38]">→</span>
                        <select
                          value={mapping.target}
                          onChange={(e) => updateMapping(index, { target: e.target.value as ReactiveTarget })}
                          className="flex-1 bg-[#08080a] border border-[#18171a] px-2 py-1 text-[9px] text-[#b0a890]"
                        >
                          <option value="controlStrength">Control Strength</option>
                          <option value="guidanceScale">CFG Scale</option>
                          <option value="motionIntensity">Motion</option>
                          <option value="colorShift">Color Shift</option>
                          <option value="zoomPulse">Zoom Pulse</option>
                          <option value="noiseVariation">Noise Var</option>
                        </select>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.1"
                          value={mapping.strength}
                          onChange={(e) => updateMapping(index, { strength: Number(e.target.value) })}
                          className="w-16"
                        />
                        <button
                          onClick={() => removeMapping(index)}
                          className="text-red-400/50 hover:text-red-400 text-[12px]"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <ActionButton onClick={handleGenerate} disabled={!wan.prompt.trim()} loading={isGenerating}>
          Generate Video
        </ActionButton>

        {wan.error && <ErrorDisplay message={wan.error} />}
      </div>

      {/* Right Column: Preview */}
      <div className="space-y-8">
        <SectionTitle>Result</SectionTitle>
        <div className="border border-[#18171a] aspect-video flex items-center justify-center bg-[#08080a]">
          {wan.videoBase64 || wan.videoUrl ? (
            <video
              src={wan.videoBase64 || wan.videoUrl || undefined}
              controls
              autoPlay
              loop
              className="max-w-full max-h-full"
            />
          ) : (
            <div className="text-center">
              <p className="text-[9px] tracking-[0.3em] uppercase text-[#1a1918]">
                {wan.processingStep !== "idle" ? wan.processingStep.toUpperCase() : "Awaiting"}
              </p>
              {wan.progress > 0 && (
                <div className="mt-4 w-48 h-1 bg-[#18171a] mx-auto">
                  <div
                    className="h-full bg-[#c9a227] transition-all"
                    style={{ width: `${wan.progress}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Model Info */}
        <div className="border border-[#18171a] p-4 bg-[#0c0c0e]">
          <p className="text-[10px] tracking-[0.15em] uppercase text-[#5a5550] mb-2">
            {modelInfo.name}
          </p>
          <p className="text-[11px] text-[#807a70]">{modelInfo.description}</p>
          <p className="text-[9px] text-[#3d3a38] mt-2">
            Provider: {modelInfo.provider === "local" ? "Local MPS (Apple Silicon)" : "Cloud API"}
          </p>
        </div>

        {/* Audio Waveform Visualization (if audio loaded) */}
        {wan.audioReactivity.enabled && wan.audioAnalysis && (
          <div className="border border-[#18171a] p-4 bg-[#0c0c0e]">
            <p className="text-[10px] tracking-[0.15em] uppercase text-[#5a5550] mb-3">
              Audio Analysis
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[9px] text-[#3d3a38] mb-1">Harmonic</p>
                <div className="h-12 flex items-end gap-px">
                  {wan.audioAnalysis.harmonicAmplitude.slice(0, 50).map((v, i) => (
                    <div
                      key={i}
                      className="flex-1 bg-blue-500/50"
                      style={{ height: `${v * 100}%` }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[9px] text-[#3d3a38] mb-1">Percussive</p>
                <div className="h-12 flex items-end gap-px">
                  {wan.audioAnalysis.percussiveAmplitude.slice(0, 50).map((v, i) => (
                    <div
                      key={i}
                      className="flex-1 bg-orange-500/50"
                      style={{ height: `${v * 100}%` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Spectrogram Panel (Placeholder)
// ============================================================================

function SpectrumPanel() {
  const { spectrum: spectrogram, setSpectrum: setSpectrogram } = useAppStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationRef = useRef<number | null>(null);

  // Color schemes
  const colorSchemes: Record<string, (value: number) => string> = {
    viridis: (v) => {
      const r = Math.floor(68 + v * 187);
      const g = Math.floor(1 + v * 180);
      const b = Math.floor(84 + v * (-84 + 150 * (1 - v)));
      return `rgb(${r},${g},${b})`;
    },
    magma: (v) => {
      const r = Math.floor(v * 255);
      const g = Math.floor(v * v * 150);
      const b = Math.floor(100 + v * 155);
      return `rgb(${r},${g},${b})`;
    },
    inferno: (v) => {
      const r = Math.floor(v * 255);
      const g = Math.floor(v * v * 200);
      const b = Math.floor(50 + v * 100);
      return `rgb(${r},${g},${b})`;
    },
    plasma: (v) => {
      const r = Math.floor(13 + v * 230);
      const g = Math.floor(8 + v * 92);
      const b = Math.floor(135 + v * (-35));
      return `rgb(${r},${g},${b})`;
    },
    cool: (v) => {
      const r = Math.floor(v * 100);
      const g = Math.floor(150 + v * 105);
      const b = Math.floor(200 + v * 55);
      return `rgb(${r},${g},${b})`;
    },
    warm: (v) => {
      const r = Math.floor(200 + v * 55);
      const g = Math.floor(100 + v * 55);
      const b = Math.floor(v * 50);
      return `rgb(${r},${g},${b})`;
    },
  };

  // Initialize Web Audio API
  const initAudio = async () => {
    if (!audioRef.current || audioContextRef.current) return;

    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = spectrogram.fftSize;
      analyser.smoothingTimeConstant = spectrogram.smoothing;
      analyser.minDecibels = spectrogram.minDecibels;
      analyser.maxDecibels = spectrogram.maxDecibels;

      const source = audioContext.createMediaElementSource(audioRef.current);
      source.connect(analyser);
      analyser.connect(audioContext.destination);

      audioContextRef.current = audioContext;
      analyserRef.current = analyser;

      setSpectrogram({ sampleRate: audioContext.sampleRate });
    } catch (err) {
      console.error("Audio init error:", err);
    }
  };

  // Draw spectrogram
  const drawSpectrogram = () => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width, height } = canvas;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    // Shift existing image left
    const imageData = ctx.getImageData(1, 0, width - 1, height);
    ctx.putImageData(imageData, 0, 0);

    // Draw new column
    const getColor = colorSchemes[spectrogram.colorScheme] || colorSchemes.viridis;
    const barHeight = height / bufferLength;

    for (let i = 0; i < bufferLength; i++) {
      const value = dataArray[i] / 255;
      const y = height - (i + 1) * barHeight;

      // Apply scale
      let displayY = y;
      if (spectrogram.scale === "logarithmic") {
        const logIndex = Math.log10(1 + i * 9 / bufferLength) * bufferLength;
        displayY = height - (logIndex / bufferLength) * height;
      }

      ctx.fillStyle = getColor(value);
      ctx.fillRect(width - 1, displayY, 1, barHeight);
    }

    // Draw frequency bands if enabled
    if (spectrogram.showBands && spectrogram.sampleRate) {
      const nyquist = spectrogram.sampleRate / 2;
      spectrogram.bands.forEach((band, idx) => {
        const binLow = Math.floor((band.minFreq / nyquist) * bufferLength);
        const binHigh = Math.floor((band.maxFreq / nyquist) * bufferLength);
        let sum = 0;
        for (let i = binLow; i < binHigh; i++) {
          sum += dataArray[i];
        }
        const avg = sum / (binHigh - binLow) / 255;

        // Update band amplitude in state
        const newBands = [...spectrogram.bands];
        newBands[idx] = { ...newBands[idx], amplitude: avg };
        // Don't call setSpectrogram here to avoid re-render loop
      });
    }

    animationRef.current = requestAnimationFrame(drawSpectrogram);
  };

  // Start/stop visualization
  const handlePlay = async () => {
    if (!audioRef.current) return;

    if (!audioContextRef.current) {
      await initAudio();
    }

    if (audioContextRef.current?.state === "suspended") {
      await audioContextRef.current.resume();
    }

    audioRef.current.play();
    setSpectrogram({ isPlaying: true });
    drawSpectrogram();
  };

  const handlePause = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setSpectrogram({ isPlaying: false });
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
  };

  // Cleanup
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  // Update analyser settings when they change
  useEffect(() => {
    if (analyserRef.current) {
      analyserRef.current.fftSize = spectrogram.fftSize;
      analyserRef.current.smoothingTimeConstant = spectrogram.smoothing;
      analyserRef.current.minDecibels = spectrogram.minDecibels;
      analyserRef.current.maxDecibels = spectrogram.maxDecibels;
    }
  }, [spectrogram.fftSize, spectrogram.smoothing, spectrogram.minDecibels, spectrogram.maxDecibels]);

  // Clear canvas when no audio
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (!spectrogram.audioBase64) {
      ctx.fillStyle = "#08080a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#1a1918";
      ctx.font = "12px monospace";
      ctx.textAlign = "center";
      ctx.fillText("Load audio to see spectrogram", canvas.width / 2, canvas.height / 2);
    }
  }, [spectrogram.audioBase64]);

  return (
    <div className="space-y-8">
      <SectionTitle>Audio Spectrogram</SectionTitle>

      <div className="border border-[#18171a] p-4 bg-[#0c0c0e]">
        <p className="text-[10px] tracking-[0.15em] uppercase text-[#5a5550] mb-2">
          About Spectrograms
        </p>
        <p className="text-[11px] text-[#807a70]">
          A spectrogram shows <span className="text-[#c9a227]">frequency content over time</span>.
          Low frequencies (bass) at the bottom, high frequencies (treble) at the top.
          Brightness indicates energy. Perfect for visualizing the <span className="text-[#c9a227]">texture</span> of sound.
        </p>
      </div>

      <div className="grid lg:grid-cols-[1fr,2fr] gap-8">
        {/* Controls */}
        <div className="space-y-6">
          <div>
            <FieldLabel>Audio File</FieldLabel>
            <UploadButton
              label="Upload Audio File"
              filename={spectrogram.audioFilename || undefined}
              accept="audio"
              onUpload={(filePath, base64, mimeType) => {
                const dataUrl = `data:${mimeType};base64,${base64}`;
                setSpectrogram({
                  audioBase64: dataUrl,
                  audioFilename: filePath.split("/").pop() || "audio",
                  audioUrl: dataUrl,
                });
              }}
            />
          </div>

          {spectrogram.audioBase64 && (
            <>
              <audio
                ref={audioRef}
                src={spectrogram.audioBase64}
                onTimeUpdate={(e) => setSpectrogram({ currentTime: e.currentTarget.currentTime })}
                onLoadedMetadata={(e) => setSpectrogram({ duration: e.currentTarget.duration })}
                onEnded={handlePause}
                style={{ display: "none" }}
              />

              <div className="flex gap-2">
                <button
                  onClick={spectrogram.isPlaying ? handlePause : handlePlay}
                  className="flex-1 py-2 border border-[#c9a227]/50 text-[10px] tracking-[0.2em] uppercase text-[#c9a227] hover:bg-[#c9a227]/10"
                >
                  {spectrogram.isPlaying ? "Pause" : "Play"}
                </button>
              </div>

              <div>
                <FieldLabel>Color Scheme</FieldLabel>
                <select
                  value={spectrogram.colorScheme}
                  onChange={(e) => setSpectrogram({ colorScheme: e.target.value as any })}
                  className="w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
                >
                  <option value="viridis">Viridis (Default)</option>
                  <option value="magma">Magma (Purple-Orange)</option>
                  <option value="inferno">Inferno (Black-Yellow)</option>
                  <option value="plasma">Plasma (Purple-Yellow)</option>
                  <option value="cool">Cool (Blue-Cyan)</option>
                  <option value="warm">Warm (Red-Yellow)</option>
                </select>
              </div>

              <div>
                <FieldLabel>Frequency Scale</FieldLabel>
                <select
                  value={spectrogram.scale}
                  onChange={(e) => setSpectrogram({ scale: e.target.value as any })}
                  className="w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
                >
                  <option value="linear">Linear</option>
                  <option value="logarithmic">Logarithmic (Perceptual)</option>
                </select>
              </div>

              <div>
                <FieldLabel>FFT Size: {spectrogram.fftSize}</FieldLabel>
                <select
                  value={spectrogram.fftSize}
                  onChange={(e) => setSpectrogram({ fftSize: Number(e.target.value) })}
                  className="w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
                >
                  <option value={512}>512 (Fast, Low Res)</option>
                  <option value={1024}>1024</option>
                  <option value={2048}>2048 (Default)</option>
                  <option value={4096}>4096 (Detailed)</option>
                  <option value={8192}>8192 (High Res, Slow)</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-[10px] text-[#5a5550] mb-1">
                  <span>Smoothing</span>
                  <span>{spectrogram.smoothing.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.99"
                  step="0.01"
                  value={spectrogram.smoothing}
                  onChange={(e) => setSpectrogram({ smoothing: Number(e.target.value) })}
                  className="w-full"
                />
              </div>

              <label className="flex items-center gap-2 text-[11px] text-[#807a70]">
                <input
                  type="checkbox"
                  checked={spectrogram.showBands}
                  onChange={(e) => setSpectrogram({ showBands: e.target.checked })}
                  className="accent-[#c9a227]"
                />
                Show Frequency Bands
              </label>
            </>
          )}
        </div>

        {/* Visualization */}
        <div className="space-y-4">
          <div className="border border-[#18171a] bg-[#08080a] p-4">
            <canvas
              ref={canvasRef}
              width={800}
              height={400}
              className="w-full"
              style={{ imageRendering: "pixelated" }}
            />
          </div>

          {/* Frequency Bands Display */}
          {spectrogram.showBands && spectrogram.audioBase64 && (
            <div className="grid grid-cols-7 gap-2">
              {spectrogram.bands.map((band) => (
                <div key={band.name} className="text-center">
                  <div
                    className="h-16 rounded-sm transition-all duration-75"
                    style={{
                      backgroundColor: band.color,
                      opacity: 0.3 + band.amplitude * 0.7,
                      transform: `scaleY(${0.3 + band.amplitude * 0.7})`,
                      transformOrigin: "bottom",
                    }}
                  />
                  <p className="text-[8px] text-[#5a5550] mt-1">{band.name.split(" ")[0]}</p>
                  <p className="text-[7px] text-[#3a3530]">{band.minFreq}-{band.maxFreq}Hz</p>
                </div>
              ))}
            </div>
          )}

          {/* Time display */}
          {spectrogram.duration && (
            <div className="flex justify-between text-[10px] text-[#5a5550]">
              <span>{spectrogram.currentTime.toFixed(1)}s</span>
              <span>{spectrogram.duration.toFixed(1)}s</span>
            </div>
          )}
        </div>
      </div>

      {spectrogram.error && <ErrorDisplay message={spectrogram.error} />}
    </div>
  );
}

// ============================================================================
// Envelope Panel - Total Audio Intensity Visualization
// This is the key view for audio-reactive content creation
// ============================================================================

function DynamicsPanel() {
  const { dynamics: envelope, setDynamics: setEnvelope } = useAppStore();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Analyze audio to extract envelope data
  const handleAnalyze = async () => {
    if (!envelope.audioBase64) return;
    setIsAnalyzing(true);

    try {
      const response = await invoke<{
        success: boolean;
        waveform?: number[];
        rms_envelope?: number[];
        peak_envelope?: number[];
        harmonic_envelope?: number[];
        percussive_envelope?: number[];
        beats?: number[];
        onsets?: number[];
        bpm?: number;
        duration?: number;
        sample_rate?: number;
        error?: string;
      }>("analyze_envelope", {
        audioBase64: envelope.audioBase64,
        targetFps: envelope.targetFps,
      });

      if (response.success) {
        setEnvelope({
          waveformData: response.waveform || [],
          energyCurve: response.rms_envelope || [],
          peakCurve: response.peak_envelope || [],
          harmonicCurve: response.harmonic_envelope || [],
          percussiveCurve: response.percussive_envelope || [],
          beats: response.beats || [],
          transients: response.onsets || [],
          bpm: response.bpm || null,
          duration: response.duration || null,
          sampleRate: response.sample_rate || null,
          frameEnergies: response.rms_envelope || [],
        });
      } else {
        setEnvelope({ error: response.error || "Analysis failed" });
      }
    } catch (err) {
      setEnvelope({ error: err instanceof Error ? err.message : "Analysis error" });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Draw envelope visualization
  const drawEnvelope = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width, height } = canvas;
    ctx.fillStyle = "#08080a";
    ctx.fillRect(0, 0, width, height);

    const { energyCurve, peakCurve, harmonicCurve, percussiveCurve, beats, duration, currentTime } = envelope;

    if (energyCurve.length === 0) {
      ctx.fillStyle = "#1a1918";
      ctx.font = "12px monospace";
      ctx.textAlign = "center";
      ctx.fillText("Load and analyze audio to see envelope", width / 2, height / 2);
      return;
    }

    const dataLength = energyCurve.length;
    const xScale = width / dataLength;

    // Draw harmonic envelope (blue, background)
    if (envelope.showEnergy && harmonicCurve.length > 0) {
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let i = 0; i < harmonicCurve.length; i++) {
        const x = i * xScale;
        const y = height - harmonicCurve[i] * height * 0.9;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = "rgba(59, 130, 246, 0.2)";
      ctx.fill();
    }

    // Draw percussive envelope (orange, background)
    if (envelope.showEnergy && percussiveCurve.length > 0) {
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let i = 0; i < percussiveCurve.length; i++) {
        const x = i * xScale;
        const y = height - percussiveCurve[i] * height * 0.9;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = "rgba(249, 115, 22, 0.2)";
      ctx.fill();
    }

    // Draw RMS envelope (main gold curve)
    if (envelope.showEnergy) {
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let i = 0; i < energyCurve.length; i++) {
        const x = i * xScale;
        const y = height - energyCurve[i] * height * 0.9;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = "rgba(201, 162, 39, 0.4)";
      ctx.fill();

      // Draw RMS line
      ctx.beginPath();
      for (let i = 0; i < energyCurve.length; i++) {
        const x = i * xScale;
        const y = height - energyCurve[i] * height * 0.9;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "#c9a227";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Draw peak envelope
    if (envelope.showPeak && peakCurve.length > 0) {
      ctx.beginPath();
      for (let i = 0; i < peakCurve.length; i++) {
        const x = i * xScale;
        const y = height - peakCurve[i] * height * 0.9;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Draw beat markers
    if (envelope.showBeats && beats.length > 0 && duration) {
      ctx.strokeStyle = "rgba(239, 68, 68, 0.6)";
      ctx.lineWidth = 1;
      beats.forEach((beatTime) => {
        const x = (beatTime / duration) * width;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      });
    }

    // Draw playhead
    if (duration && currentTime > 0) {
      const x = (currentTime / duration) * width;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Draw grid
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const y = (i / 10) * height;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  };

  // Redraw when data changes
  useEffect(() => {
    drawEnvelope();
  }, [envelope.energyCurve, envelope.peakCurve, envelope.harmonicCurve,
      envelope.percussiveCurve, envelope.beats, envelope.currentTime,
      envelope.showEnergy, envelope.showPeak, envelope.showBeats]);

  // Export per-frame energies for video sync
  const handleExport = () => {
    if (envelope.frameEnergies.length === 0) return;

    const data = {
      fps: envelope.targetFps,
      duration: envelope.duration,
      bpm: envelope.bpm,
      frameEnergies: envelope.frameEnergies,
      harmonicEnergies: envelope.harmonicCurve,
      percussiveEnergies: envelope.percussiveCurve,
      beats: envelope.beats,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${envelope.audioFilename.replace(/\.[^/.]+$/, "")}_envelope.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <SectionTitle>Audio Envelope</SectionTitle>

      <div className="border border-[#18171a] p-4 bg-[#0c0c0e]">
        <p className="text-[10px] tracking-[0.15em] uppercase text-[#5a5550] mb-2">
          About Envelope Analysis
        </p>
        <p className="text-[11px] text-[#807a70]">
          The envelope shows <span className="text-[#c9a227]">total audio intensity</span> over time —
          when sounds attack and decay. Unlike spectrogram (frequency breakdown), this is perfect for
          driving <span className="text-[#c9a227]">motion intensity</span>, fluid simulations, frame speed,
          and visual effects that react to the overall energy of music.
        </p>
      </div>

      <div className="grid lg:grid-cols-[1fr,2fr] gap-8">
        {/* Left Column: Controls */}
        <div className="space-y-6">
          {/* Audio Upload */}
          <div>
            <FieldLabel>Audio File</FieldLabel>
            <UploadButton
              label="Upload Audio File"
              filename={envelope.audioFilename || undefined}
              accept="audio"
              onUpload={(filePath, base64, mimeType) => {
                setEnvelope({
                  audioBase64: `data:${mimeType};base64,${base64}`,
                  audioFilename: filePath.split("/").pop() || "audio",
                });
              }}
            />
          </div>

          {envelope.audioBase64 && (
            <>
              {/* Audio Preview */}
              <audio
                ref={audioRef}
                src={envelope.audioBase64}
                controls
                className="w-full h-8"
                onTimeUpdate={(e) => setEnvelope({ currentTime: e.currentTarget.currentTime })}
                onPlay={() => setEnvelope({ isPlaying: true })}
                onPause={() => setEnvelope({ isPlaying: false })}
              />

              {/* Analyze Button */}
              <ActionButton onClick={handleAnalyze} loading={isAnalyzing}>
                Analyze Envelope (RMS + HPSS + Beats)
              </ActionButton>

              {/* Display Options */}
              <div className="space-y-3">
                <FieldLabel>Display Options</FieldLabel>
                <label className="flex items-center gap-2 text-[11px] text-[#807a70]">
                  <input
                    type="checkbox"
                    checked={envelope.showEnergy}
                    onChange={(e) => setEnvelope({ showEnergy: e.target.checked })}
                    className="accent-[#c9a227]"
                  />
                  RMS Envelope (Total Energy)
                </label>
                <label className="flex items-center gap-2 text-[11px] text-[#807a70]">
                  <input
                    type="checkbox"
                    checked={envelope.showPeak}
                    onChange={(e) => setEnvelope({ showPeak: e.target.checked })}
                    className="accent-[#c9a227]"
                  />
                  Peak Envelope
                </label>
                <label className="flex items-center gap-2 text-[11px] text-[#807a70]">
                  <input
                    type="checkbox"
                    checked={envelope.showBeats}
                    onChange={(e) => setEnvelope({ showBeats: e.target.checked })}
                    className="accent-[#c9a227]"
                  />
                  Beat Markers
                </label>
              </div>

              {/* Analysis Results */}
              {envelope.energyCurve.length > 0 && (
                <div className="border border-[#18171a] p-4 bg-[#08080a] space-y-2">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-[#5a5550]">Duration:</span>
                    <span className="text-[#c9a227]">{envelope.duration?.toFixed(2)}s</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-[#5a5550]">BPM:</span>
                    <span className="text-[#c9a227]">{envelope.bpm?.toFixed(1) || "—"}</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-[#5a5550]">Beats:</span>
                    <span className="text-[#c9a227]">{envelope.beats.length}</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-[#5a5550]">Frame Energies:</span>
                    <span className="text-[#c9a227]">{envelope.frameEnergies.length} @ {envelope.targetFps}fps</span>
                  </div>
                </div>
              )}

              {/* Export Settings */}
              <div>
                <FieldLabel>Export FPS</FieldLabel>
                <select
                  value={envelope.targetFps}
                  onChange={(e) => setEnvelope({ targetFps: Number(e.target.value) })}
                  className="w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
                >
                  <option value={16}>16 fps (Wan default)</option>
                  <option value={24}>24 fps (Film)</option>
                  <option value={30}>30 fps</option>
                  <option value={50}>50 fps (LTX-2)</option>
                  <option value={60}>60 fps</option>
                </select>
              </div>

              {/* Export Button */}
              {envelope.frameEnergies.length > 0 && (
                <button
                  onClick={handleExport}
                  className="w-full py-2 border border-green-500/30 text-[10px] tracking-[0.2em] uppercase text-green-400 hover:bg-green-500/10"
                >
                  Export Envelope JSON for Video
                </button>
              )}
            </>
          )}
        </div>

        {/* Right Column: Visualization */}
        <div className="space-y-4">
          <div className="border border-[#18171a] bg-[#08080a] p-4">
            <canvas
              ref={canvasRef}
              width={800}
              height={300}
              className="w-full"
              style={{ imageRendering: "pixelated" }}
            />
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-4 text-[9px] tracking-wider uppercase">
            <div className="flex items-center gap-2">
              <div className="w-4 h-2 bg-[#c9a227]" />
              <span className="text-[#5a5550]">RMS Energy</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-2 bg-blue-500/50" />
              <span className="text-[#5a5550]">Harmonic</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-2 bg-orange-500/50" />
              <span className="text-[#5a5550]">Percussive</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-0.5 bg-red-500" />
              <span className="text-[#5a5550]">Beats</span>
            </div>
          </div>

          {/* Use Cases */}
          <div className="border border-[#18171a] p-4 bg-[#0c0c0e]">
            <p className="text-[10px] tracking-[0.15em] uppercase text-[#5a5550] mb-3">
              Audio-Reactive Use Cases
            </p>
            <ul className="text-[10px] text-[#807a70] space-y-2">
              <li>• <span className="text-[#c9a227]">RMS → Motion intensity</span>: Higher energy = more movement</li>
              <li>• <span className="text-blue-400">Harmonic → Smooth transitions</span>: Vocals/melody drive gradual changes</li>
              <li>• <span className="text-orange-400">Percussive → Sharp effects</span>: Drums trigger pulses, ripples</li>
              <li>• <span className="text-red-400">Beats → Keyframes</span>: Sync major visual changes to rhythm</li>
              <li>• <span className="text-purple-400">Frame speed</span>: Slower on quiet, faster on loud</li>
            </ul>
          </div>
        </div>
      </div>

      {envelope.error && <ErrorDisplay message={envelope.error} />}
    </div>
  );
}

