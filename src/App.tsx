import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { invoke } from "@tauri-apps/api/core";
import { readFile } from "@tauri-apps/plugin-fs";
import { useAppStore, VIDEO_MODEL_INFO, type VideoModel, type AudioReactiveMapping, type ReactiveTarget, type WanResolution, type WanFrameCount, type AudioAnalysis, type TextPlacement } from "./store";
import {
  NavTab,
  SectionTitle,
  FieldLabel,
  ActionButton,
  UploadButton,
  handleFileUpload,
  ErrorDisplay,
  getErrorMessage,
} from "./components/common";
import { SplatViewport, type SplatViewportHandle, type SplatViewportMode, type SplatViewportSceneStats } from "./components/splat/SplatViewport";
import { LocalMusicPanel } from "./components/panels/LocalMusicPanel";

// ============================================================================
// Custom Hooks
// ============================================================================

/**
 * Reusable hook for image upload handling across panels
 */
function useImageUpload<T extends { imageUrl: string; previewUrl: string | null; error: string | null }>(
  setter: (state: Partial<T>) => void,
  additionalResets?: Partial<T>
) {
  return useCallback((filePath: string, base64: string, mimeType: string) => {
    const dataUrl = `data:${mimeType};base64,${base64}`;
    setter({
      imageUrl: filePath,
      previewUrl: dataUrl,
      error: null,
      ...additionalResets,
    } as Partial<T>);
  }, [setter, additionalResets]);
}

/**
 * Helper to clear and get canvas context
 */
function clearCanvas(canvas: HTMLCanvasElement | null, bgColor = "#08080a"): CanvasRenderingContext2D | null {
  if (!canvas) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return ctx;
}

function base64ToUtf8(base64: string): string {
  const raw = base64.includes(",") ? base64.split(",")[1] : base64;
  const binary = atob(raw);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// ============================================================================
// Main App Component
// ============================================================================

export default function App() {
  const { activeTab, setActiveTab } = useAppStore();

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-[#f0ebe0]">
      {/* Titlebar (for Tauri window dragging) */}
      <div className="h-8 titlebar bg-transparent flex items-center px-4">
        <div className="flex-1" />
      </div>

      {/* Header */}
      <header className="px-8 pt-6 pb-10">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center gap-6">
              <div className="relative w-12 h-12">
                <div className="absolute inset-0 bg-[#c9a227]/15 blur-xl rounded-full scale-125" />
                <svg viewBox="0 0 48 48" className="relative w-full h-full">
                  <defs>
                    <linearGradient id="wireGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#fffef5" stopOpacity="0.9" />
                      <stop offset="50%" stopColor="#c9a227" stopOpacity="0.7" />
                      <stop offset="100%" stopColor="#8a7520" stopOpacity="0.4" />
                    </linearGradient>
                  </defs>
                  <path d="M24 4 L44 24 L24 44 L4 24 Z" fill="none" stroke="url(#wireGrad)" strokeWidth="0.75" />
                  <path d="M24 12 L36 24 L24 36 L12 24 Z" fill="none" stroke="#c9a227" strokeWidth="0.5" opacity="0.5" />
                  <path d="M4 24 L44 24" fill="none" stroke="#c9a227" strokeWidth="0.4" opacity="0.5" />
                  <path d="M24 4 L24 44" fill="none" stroke="#c9a227" strokeWidth="0.4" opacity="0.4" />
                  <path d="M4 24 L24 4" fill="none" stroke="#fffef5" strokeWidth="0.5" opacity="0.7" />
                  <path d="M24 4 L44 24" fill="none" stroke="#fffef5" strokeWidth="0.5" opacity="0.5" />
                  <path d="M4 24 L24 44" fill="none" stroke="#c9a227" strokeWidth="0.4" opacity="0.4" />
                  <path d="M44 24 L24 44" fill="none" stroke="#8a7520" strokeWidth="0.4" opacity="0.35" />
                  <circle cx="24" cy="24" r="3" fill="none" stroke="#c9a227" strokeWidth="0.5" opacity="0.6" />
                  <circle cx="24" cy="24" r="1.5" fill="none" stroke="#fffef5" strokeWidth="0.4" opacity="0.7" />
                  <circle cx="24" cy="24" r="0.75" fill="#fffef5" opacity="0.9" />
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
              <NavTab active={activeTab === "local_music"} onClick={() => setActiveTab("local_music")}>
                Local Music
              </NavTab>
              <div className="w-px h-4 bg-[#1a1918] mx-10" />
              <NavTab active={activeTab === "video"} onClick={() => setActiveTab("video")}>
                Video
              </NavTab>
              <div className="w-px h-4 bg-[#1a1918] mx-10" />
              <NavTab active={activeTab === "dynamics"} onClick={() => setActiveTab("dynamics")}>
                Audio Analysis
              </NavTab>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content - Lazy mount panels (state preserved in Zustand) */}
      <main className="px-8 pb-20">
        <div className="max-w-6xl mx-auto">
          {activeTab === "generate" && <GeneratePanel />}
          {activeTab === "edit" && <EditPanel />}
          {activeTab === "layers" && <LayersPanel />}
          {activeTab === "depth" && <DepthPanel />}
          {activeTab === "splat" && <SplatPanel />}
          {activeTab === "music" && <MusicPanel />}
          {activeTab === "local_music" && <LocalMusicPanel />}
          {activeTab === "video" && <VideoPanel />}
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

  // Initialize canvas on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      }
    }
  }, []);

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
              />
            </div>
            {referenceImageUrl && (
              <button
                onClick={async () => {
                  try {
                    const response = await invoke<{ success: boolean; control_base64?: string; error?: string }>(
                      "extract_control",
                      { imagePath: referenceImageUrl, controlType: controlType }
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

          {/* Control Preview */}
          {controlPreviewUrl && (
            <div className="relative mb-3">
              <img src={controlPreviewUrl} alt="Control" className="w-full aspect-square object-cover border border-[#18171a]" />
              <button
                onClick={() => setControlImage(null, null)}
                className="absolute top-2 right-2 w-6 h-6 bg-red-500/80 text-white text-[12px] rounded flex items-center justify-center"
              >
                ✕
              </button>
            </div>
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
  // Selective store subscriptions to prevent re-renders from other panels
  const generate = useAppStore(state => state.generate);
  const setGenerate = useAppStore(state => state.setGenerate);
  const { prompt, imageSize, quality, result, error, isLoading } = generate;

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setGenerate({ isLoading: true, error: null, result: null });

    try {
      const response = await invoke<{ success: boolean; url?: string; error?: string }>("generate_image", {
        prompt,
        image_size: imageSize,
        quality,
      });

      if (response.success && response.url) {
        setGenerate({ result: response.url, isLoading: false });
      } else {
        setGenerate({ error: response.error || "Generation failed", isLoading: false });
      }
    } catch (err) {
      setGenerate({ error: getErrorMessage(err), isLoading: false });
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
// Edit Panel - FAL.ai GPT Image 1.5 Edit
// ============================================================================

function EditPanel() {
  // Selective store subscriptions to prevent re-renders from other panels
  const edit = useAppStore(state => state.edit);
  const setEdit = useAppStore(state => state.setEdit);
  const { prompt, imageUrl, previewUrl, quality, result, error, isLoading } = edit;

  const handleUpload = useImageUpload(setEdit, { result: null });

  const handleEdit = async () => {
    if (!prompt.trim() || !imageUrl) return;
    setEdit({ isLoading: true, error: null, result: null });

    try {
      const response = await invoke<{ success: boolean; url?: string; error?: string }>("edit_image", {
        prompt,
        imageUrl: previewUrl || imageUrl,
        quality,
      });

      if (response.success && response.url) {
        setEdit({ result: response.url, isLoading: false });
      } else {
        setEdit({ error: response.error || "Edit failed", isLoading: false });
      }
    } catch (err) {
      setEdit({ error: getErrorMessage(err), isLoading: false });
    }
  };

  return (
    <div className="grid lg:grid-cols-[1fr,1.2fr] gap-20">
      <div className="space-y-10">
        <SectionTitle>Image Editing</SectionTitle>

        {/* Image Upload */}
        <div>
          <FieldLabel>Source Image</FieldLabel>
          <UploadButton
            label={previewUrl ? "Change Image" : "Upload Image"}
            accept="image"
            onUpload={handleUpload}
          />
          {previewUrl && (
            <div className="mt-4 relative">
              <img
                src={previewUrl}
                alt="Source"
                className="w-full aspect-square object-cover border border-[#18171a]"
              />
              <button
                onClick={() => setEdit({ imageUrl: "", previewUrl: null, result: null })}
                className="absolute top-2 right-2 w-6 h-6 bg-red-500/80 text-white text-[12px] rounded flex items-center justify-center"
              >
                ✕
              </button>
            </div>
          )}
        </div>

        {/* Prompt */}
        <div>
          <FieldLabel>Edit Instructions</FieldLabel>
          <textarea
            value={prompt}
            onChange={(e) => setEdit({ prompt: e.target.value })}
            placeholder="Describe the changes you want to make..."
            className="w-full h-32 bg-[#0c0c0e] border border-[#18171a] px-4 py-3 text-[12px] leading-relaxed text-[#b0a890] placeholder-[#3d3a38] focus:outline-none focus:border-[#c9a227]/30 resize-none"
          />
        </div>

        {/* Quality */}
        <div>
          <FieldLabel>Quality</FieldLabel>
          <select
            value={quality}
            onChange={(e) => setEdit({ quality: e.target.value })}
            className="w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890]"
          >
            <option value="hd">HD</option>
            <option value="standard">Standard</option>
          </select>
        </div>

        <ActionButton onClick={handleEdit} disabled={!prompt.trim() || !imageUrl} loading={isLoading}>
          Edit Image
        </ActionButton>

        {error && <ErrorDisplay message={error} />}
      </div>

      <div>
        <SectionTitle>Result</SectionTitle>
        {result ? (
          <div className="relative">
            <img
              src={result}
              alt="Edited"
              className="w-full aspect-square object-cover border border-[#18171a]"
            />
            <a
              href={result}
              download="edited_image.png"
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-4 right-4 px-4 py-2 bg-[#c9a227]/90 text-[#0a0a0c] text-[10px] tracking-[0.2em] uppercase"
            >
              Download
            </a>
          </div>
        ) : (
          <div className="aspect-square border border-dashed border-[#18171a] flex items-center justify-center">
            <p className="text-[11px] text-[#3d3a38] tracking-wider">
              {isLoading ? "Editing..." : previewUrl ? "Ready to edit" : "Upload an image to begin"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Layers Panel - Qwen Image Layered via FAL.ai
// ============================================================================

function LayersPanel() {
  // Selective store subscriptions to prevent re-renders from other panels
  const layers = useAppStore(state => state.layers);
  const setLayers = useAppStore(state => state.setLayers);
  const { imageUrl, previewUrl, numLayers, result, error, isLoading } = layers;

  const handleUpload = useImageUpload(setLayers, { result: null });

  const handleDetect = async () => {
    if (!imageUrl) return;
    setLayers({ isLoading: true, error: null, result: null });

    try {
      const response = await invoke<{
        success: boolean;
        layers?: Array<{ url: string; label: string }>;
        error?: string;
      }>("detect_layers", {
        imageUrl: previewUrl || imageUrl,
        numLayers: numLayers,
      });

      if (response.success && response.layers) {
        setLayers({ result: response.layers, isLoading: false });
      } else {
        setLayers({ error: response.error || "Layer detection failed", isLoading: false });
      }
    } catch (err) {
      setLayers({ error: getErrorMessage(err), isLoading: false });
    }
  };

  return (
    <div className="space-y-10">
      <div className="grid lg:grid-cols-[1fr,2fr] gap-20">
        <div className="space-y-10">
          <SectionTitle>Layer Detection</SectionTitle>

          {/* Image Upload */}
          <div>
            <FieldLabel>Source Image</FieldLabel>
            <UploadButton
              label={previewUrl ? "Change Image" : "Upload Image"}
              accept="image"
              onUpload={handleUpload}
            />
            {previewUrl && (
              <div className="mt-4 relative">
                <img
                  src={previewUrl}
                  alt="Source"
                  className="w-full aspect-square object-cover border border-[#18171a]"
                />
                <button
                  onClick={() => setLayers({ imageUrl: "", previewUrl: null, result: null })}
                  className="absolute top-2 right-2 w-6 h-6 bg-red-500/80 text-white text-[12px] rounded flex items-center justify-center"
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          {/* Number of Layers */}
          <div>
            <div className="flex justify-between text-[10px] text-[#5a5550] mb-2">
              <FieldLabel>Number of Layers</FieldLabel>
              <span className="text-[#c9a227]">{numLayers}</span>
            </div>
            <input
              type="range"
              min="2"
              max="8"
              step="1"
              value={numLayers}
              onChange={(e) => setLayers({ numLayers: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <ActionButton onClick={handleDetect} disabled={!imageUrl} loading={isLoading}>
            Detect Layers
          </ActionButton>

          {error && <ErrorDisplay message={error} />}
        </div>

        {/* Results Grid */}
        <div>
          <SectionTitle>Detected Layers</SectionTitle>
          {result && result.length > 0 ? (
            <div className="grid grid-cols-2 gap-4">
              {result.map((layer, index) => (
                <div key={index} className="relative group">
                  <img
                    src={layer.url}
                    alt={layer.label}
                    className="w-full aspect-square object-cover border border-[#18171a]"
                  />
                  <div className="absolute bottom-0 left-0 right-0 bg-[#0a0a0c]/90 px-3 py-2">
                    <p className="text-[10px] text-[#c9a227] tracking-wider uppercase truncate">
                      {layer.label}
                    </p>
                  </div>
                  <a
                    href={layer.url}
                    download={`layer_${index + 1}_${layer.label}.png`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute top-2 right-2 w-8 h-8 bg-[#c9a227]/90 text-[#0a0a0c] text-[12px] rounded flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    ↓
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <div className="aspect-video border border-dashed border-[#18171a] flex items-center justify-center">
              <p className="text-[11px] text-[#3d3a38] tracking-wider">
                {isLoading ? "Detecting layers..." : previewUrl ? "Click detect to decompose" : "Upload an image to begin"}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Depth Panel - Depth Anything 3 CoreML
// ============================================================================

function DepthPanel() {
  // Selective store subscriptions to prevent re-renders from other panels
  const depth = useAppStore(state => state.depth);
  const setDepth = useAppStore(state => state.setDepth);
  const { imageUrl, previewUrl, result, error, isLoading } = depth;

  const handleUpload = useImageUpload(setDepth, { result: null });

  const handleEstimate = async () => {
    if (!imageUrl) return;
    setDepth({ isLoading: true, error: null, result: null });

    try {
      const response = await invoke<{
        success: boolean;
        depth_map_url?: string;
        depth_map_base64?: string;
        error?: string;
      }>("estimate_depth", {
        imagePath: imageUrl, // Pass file path for local CoreML binary
      });

      if (response.success && response.depth_map_base64) {
        setDepth({ result: response.depth_map_base64, isLoading: false });
      } else {
        setDepth({ error: response.error || "Depth estimation failed - no error details provided", isLoading: false });
      }
    } catch (err) {
      const errorMsg = getErrorMessage(err);
      console.error("Depth estimation error:", err);
      setDepth({ error: `Depth estimation failed: ${errorMsg}`, isLoading: false });
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-20">
      {/* Input Side */}
      <div className="space-y-10">
        <SectionTitle>Depth Estimation</SectionTitle>
        <p className="text-[11px] text-[#5a5550] -mt-6">
          Local Depth Anything 3 (CoreML) — runs entirely on your Mac
        </p>

        {/* Image Upload */}
        <div>
          <FieldLabel>Source Image</FieldLabel>
          <UploadButton
            label={previewUrl ? "Change Image" : "Upload Image"}
            accept="image"
            onUpload={handleUpload}
          />
          {previewUrl && (
            <div className="mt-4 relative">
              <img
                src={previewUrl}
                alt="Source"
                className="w-full aspect-square object-cover border border-[#18171a]"
              />
              <button
                onClick={() => setDepth({ imageUrl: "", previewUrl: null, result: null })}
                className="absolute top-2 right-2 w-6 h-6 bg-red-500/80 text-white text-[12px] rounded flex items-center justify-center"
              >
                ✕
              </button>
            </div>
          )}
        </div>

        <ActionButton onClick={handleEstimate} disabled={!imageUrl} loading={isLoading}>
          Estimate Depth
        </ActionButton>

        {error && <ErrorDisplay message={error} />}
      </div>

      {/* Output Side */}
      <div className="space-y-6">
        <SectionTitle>Depth Map</SectionTitle>
        {result ? (
          <div className="relative">
            <img
              src={result}
              alt="Depth Map"
              className="w-full aspect-square object-cover border border-[#18171a]"
            />
            <a
              href={result}
              download="depth_map.png"
              className="absolute bottom-4 right-4 px-4 py-2 bg-[#c9a227]/90 text-[#0a0a0c] text-[10px] tracking-[0.2em] uppercase"
            >
              Download
            </a>
          </div>
        ) : (
          <div className="aspect-square border border-dashed border-[#18171a] flex items-center justify-center">
            <p className="text-[11px] text-[#3d3a38] tracking-wider">
              {isLoading ? "Estimating depth..." : previewUrl ? "Ready to estimate depth" : "Upload an image to begin"}
            </p>
          </div>
        )}

        {/* Side by Side Comparison */}
        {previewUrl && result && (
          <div className="mt-6">
            <FieldLabel>Comparison</FieldLabel>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <div>
                <img src={previewUrl} alt="Original" className="w-full aspect-square object-cover border border-[#18171a]" />
                <p className="text-[9px] text-[#5a5550] text-center mt-1 uppercase tracking-wider">Original</p>
              </div>
              <div>
                <img src={result} alt="Depth" className="w-full aspect-square object-cover border border-[#18171a]" />
                <p className="text-[9px] text-[#5a5550] text-center mt-1 uppercase tracking-wider">Depth</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
	// Splat Panel - ML-SHARP 3D Gaussian Splatting
	// ============================================================================

	function SplatPanel() {
	  // Selective store subscriptions to prevent re-renders from other panels
	  const activeTab = useAppStore((state) => state.activeTab);
	  const splat = useAppStore((state) => state.splat);
	  const setSplat = useAppStore((state) => state.setSplat);
	  const addSplatText = useAppStore((state) => state.addSplatText);
	  const updateSplatText = useAppStore((state) => state.updateSplatText);
	  const removeSplatText = useAppStore((state) => state.removeSplatText);
	  const clearSplatText = useAppStore((state) => state.clearSplatText);

	  const { imageUrl, previewUrl, plyBase64, plyUrl, fileSizeMB, textPlacements, error, successMessage, isLoading } = splat;

	  const viewportRef = useRef<SplatViewportHandle | null>(null);
	  const isMountedRef = useRef(true);
	  const [viewportMode, setViewportMode] = useState<SplatViewportMode>("select");
	  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);

	  const [pointSize, setPointSize] = useState(1.2);
	  const [showGrid, setShowGrid] = useState(false);
	  const [showAxes, setShowAxes] = useState(false);
	  const [sceneStats, setSceneStats] = useState<SplatViewportSceneStats | null>(null);
	  const didAutoSize = useRef(false);
	  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	  // Cleanup on unmount
	  useEffect(() => {
	    isMountedRef.current = true;
	    return () => {
	      isMountedRef.current = false;
	      if (successTimeoutRef.current) {
	        clearTimeout(successTimeoutRef.current);
	      }
	    };
	  }, []);

	  const [draftText, setDraftText] = useState("SILMARIL");
	  const [draftColor, setDraftColor] = useState("#c9a227");
	  const [draftSize, setDraftSize] = useState(0.12);
	  const [draftWeight, setDraftWeight] = useState(700);
	  const [draftOpacity, setDraftOpacity] = useState(1);
	  const [draftBillboard, setDraftBillboard] = useState(true);
	  const [draftAlwaysOnTop, setDraftAlwaysOnTop] = useState(true);

	  // Stylization state
	  const [stylizePrompt, setStylizePrompt] = useState("golden metallic text with dramatic lighting");
	  const [stylizeStrength, setStylizeStrength] = useState(0.65);
	  const [stylizedResult, setStylizedResult] = useState<string | null>(null);
	  const [isStylizing, setIsStylizing] = useState(false);

	  useEffect(() => {
	    if (!sceneStats || didAutoSize.current) return;
	    const suggested = Math.max(sceneStats.radius * 0.06, 0.06);
	    setDraftSize(Number(suggested.toFixed(3)));
	    didAutoSize.current = true;
	  }, [sceneStats]);

	  useEffect(() => {
	    if (selectedTextId && !textPlacements.some((t) => t.id === selectedTextId)) {
	      setSelectedTextId(null);
	    }
	  }, [selectedTextId, textPlacements]);

	  const selectedPlacement = useMemo(() => {
	    if (!selectedTextId) return null;
	    return textPlacements.find((t) => t.id === selectedTextId) ?? null;
	  }, [selectedTextId, textPlacements]);

	  const inputClass =
	    "w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[11px] text-[#b0a890] focus:outline-none focus:border-[#c9a227]/30";

	  const softButtonClass =
	    "px-3 py-2 border border-[#18171a] text-[10px] tracking-[0.2em] uppercase text-[#807a70] hover:text-[#c9a227] hover:border-[#c9a227]/30 transition-colors";

	  const textSwatches = ["#c9a227", "#fffef5", "#d6d1c8", "#4ecdc4", "#ff6b6b"] as const;

	  const handleUpload = useImageUpload(setSplat, { plyBase64: null, plyUrl: null, fileSizeMB: null, textPlacements: [] });

	  const handleGenerate = async () => {
	    if (!imageUrl) return;
	    setViewportMode("select");
	    setSelectedTextId(null);
	    didAutoSize.current = false;
	    setSceneStats(null);
	    setSplat({ isLoading: true, error: null, plyBase64: null, plyUrl: null, fileSizeMB: null, textPlacements: [] });

	    try {
	      const response = await invoke<{
	        success: boolean;
	        ply_url?: string;
	        ply_base64?: string;
	        file_size_mb?: number;
	        error?: string;
	      }>("generate_splat", {
	        imagePath: imageUrl, // Pass file path for local ML-SHARP
	      });

	      if (response.success && (response.ply_base64 || response.ply_url)) {
	        setSplat({
	          plyBase64: response.ply_base64 || null,
	          plyUrl: response.ply_url || null,
	          fileSizeMB: response.file_size_mb || null,
	          isLoading: false,
	        });
	      } else {
	        setSplat({
	          error: response.error || "Splat generation failed - no error details provided",
	          isLoading: false,
	        });
	      }
	    } catch (err) {
	      const errorMsg = getErrorMessage(err);
	      console.error("Splat generation error:", err);
	      setSplat({ error: `Splat generation failed: ${errorMsg}`, isLoading: false });
	    }
	  };

	  const handleClearAll = () => {
	    setViewportMode("select");
	    setSelectedTextId(null);
	    didAutoSize.current = false;
	    setSceneStats(null);
	    setSplat({
	      imageUrl: "",
	      previewUrl: null,
	      plyBase64: null,
	      plyUrl: null,
	      fileSizeMB: null,
	      textPlacements: [],
	      error: null,
	      isLoading: false,
	    });
	  };

	  const handleDownloadPly = async () => {
	    // Prefer reading from file path (plyUrl) for large files
	    // Fall back to base64 if file path not available
	    if (!plyUrl && !plyBase64) return;
	    try {
	      let blob: Blob;
	      
	      if (plyUrl) {
	        // Read directly from file system - handles large files better
	        const fileData = await readFile(plyUrl);
	        blob = new Blob([fileData], { type: "application/octet-stream" });
	      } else if (plyBase64) {
	        // Fallback: decode base64 directly
	        const base64Match = plyBase64.match(/^data:[^;]+;base64,(.+)$/);
	        if (!base64Match) {
	          throw new Error("Invalid base64 data URL format");
	        }
	        const base64Data = base64Match[1];
	        const binaryString = atob(base64Data);
	        const bytes = new Uint8Array(binaryString.length);
	        for (let i = 0; i < binaryString.length; i++) {
	          bytes[i] = binaryString.charCodeAt(i);
	        }
	        blob = new Blob([bytes], { type: "application/octet-stream" });
	      } else {
	        return;
	      }
	      
	      const url = URL.createObjectURL(blob);
	      const a = document.createElement("a");
	      a.href = url;
	      a.download = "gaussian_splat.ply";
	      a.click();
	      URL.revokeObjectURL(url);
	      
	      // Show success message and auto-clear after 3 seconds
	      setSplat({ successMessage: "PLY downloaded successfully", error: null });
	      if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
	      successTimeoutRef.current = setTimeout(() => {
	        if (isMountedRef.current) setSplat({ successMessage: null });
	      }, 3000);
	    } catch (err) {
	      setSplat({ error: `Download failed: ${getErrorMessage(err)}`, successMessage: null });
	    }
	  };

	  const handleDownloadSnapshot = () => {
	    const dataUrl = viewportRef.current?.takeSnapshotPngDataUrl();
	    if (!dataUrl) return;
	    const a = document.createElement("a");
	    a.href = dataUrl;
	    a.download = "splat_scene.png";
	    a.click();
	    
	    // Show success message and auto-clear after 3 seconds
	    setSplat({ successMessage: "Snapshot saved", error: null });
	    if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
	    successTimeoutRef.current = setTimeout(() => {
	      if (isMountedRef.current) setSplat({ successMessage: null });
	    }, 3000);
	  };

	  const normalizeTextPlacement = (raw: unknown): TextPlacement | null => {
	    if (!raw || typeof raw !== "object") return null;
	    const obj = raw as Record<string, unknown>;

	    const id =
	      typeof obj.id === "string"
	        ? obj.id
	        : typeof crypto !== "undefined" && "randomUUID" in crypto
	          ? crypto.randomUUID()
	          : `text_${Date.now()}_${Math.random().toString(16).slice(2)}`;

	    const text = typeof obj.text === "string" ? obj.text : "Text";

	    const positionObj = (obj.position && typeof obj.position === "object" ? (obj.position as Record<string, unknown>) : {}) as Record<string, unknown>;
	    const x = typeof positionObj.x === "number" ? positionObj.x : 0;
	    const y = typeof positionObj.y === "number" ? positionObj.y : 0;
	    const z = typeof positionObj.z === "number" ? positionObj.z : 0;

	    const styleObj = (obj.style && typeof obj.style === "object" ? (obj.style as Record<string, unknown>) : {}) as Record<string, unknown>;
	    const fontSize = typeof styleObj.fontSize === "number" ? styleObj.fontSize : draftSize;
	    const color = typeof styleObj.color === "string" ? styleObj.color : "#c9a227";
	    const fontWeight = typeof styleObj.fontWeight === "number" ? styleObj.fontWeight : 700;
	    const opacity = typeof styleObj.opacity === "number" ? styleObj.opacity : 1;

	    const billboard = typeof obj.billboard === "boolean" ? obj.billboard : true;
	    const alwaysOnTop = typeof obj.alwaysOnTop === "boolean" ? obj.alwaysOnTop : true;
	    const visible = typeof obj.visible === "boolean" ? obj.visible : true;
	    const startTime = typeof obj.startTime === "number" ? obj.startTime : 0;
	    const endTime = typeof obj.endTime === "number" ? obj.endTime : 9999;

	    return {
	      id,
	      text,
	      position: { x, y, z },
	      style: { fontSize, color, fontWeight, opacity },
	      billboard,
	      alwaysOnTop,
	      visible,
	      startTime,
	      endTime,
	    };
	  };

	  const handleExportAnnotations = () => {
	    const payload = {
	      version: 1,
	      createdAt: new Date().toISOString(),
	      plyUrl,
	      annotations: textPlacements,
	    };
	    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
	    const url = URL.createObjectURL(blob);
	    const a = document.createElement("a");
	    a.href = url;
	    a.download = "splat_annotations.json";
	    a.click();
	    URL.revokeObjectURL(url);
	  };

	  const handleImportAnnotations = async () => {
	    await handleFileUpload(
	      [{ name: "Annotations", extensions: ["json"] }],
	      (_filePath, base64) => {
	        try {
	          const jsonText = base64ToUtf8(base64);
	          const parsed = JSON.parse(jsonText) as unknown;
	          const rawArray = Array.isArray(parsed)
	            ? parsed
	            : parsed && typeof parsed === "object" && "annotations" in (parsed as Record<string, unknown>)
	              ? (parsed as Record<string, unknown>).annotations
	              : null;

	          const annotations = Array.isArray(rawArray) ? rawArray.map(normalizeTextPlacement).filter(Boolean) : [];
	          setSplat({ textPlacements: annotations as TextPlacement[], error: null });
	        } catch (err) {
	          setSplat({ error: `Failed to import annotations: ${getErrorMessage(err)}` });
	        }
	      },
	      (err) => setSplat({ error: err })
	    );
	  };

	  const createTextPlacement = (position: { x: number; y: number; z: number }) => {
	    const id =
	      typeof crypto !== "undefined" && "randomUUID" in crypto
	        ? crypto.randomUUID()
	        : `text_${Date.now()}_${Math.random().toString(16).slice(2)}`;

	    const placement: TextPlacement = {
	      id,
	      text: draftText.trim() || "Text",
	      position,
	      style: {
	        fontSize: draftSize,
	        color: draftColor,
	        fontWeight: draftWeight,
	        opacity: draftOpacity,
	      },
	      billboard: draftBillboard,
	      alwaysOnTop: draftAlwaysOnTop,
	      visible: true,
	      startTime: 0,
	      endTime: 9999,
	    };

	    addSplatText(placement);
	    setSelectedTextId(id);
	    return id;
	  };

	  const handleAddAtCenter = () => {
	    if (!sceneStats) return;
	    createTextPlacement(sceneStats.center);
	  };

	  const handleStartPlaceMode = () => {
	    if (!plyBase64) return;
	    setViewportMode("place");
	  };

	  const handleViewportPlace = (position: { x: number; y: number; z: number }) => {
	    createTextPlacement(position);
	    setViewportMode("select");
	  };

	  const handleViewportMove = (id: string, position: { x: number; y: number; z: number }) => {
	    updateSplatText(id, { position });
	  };

	  const handleNudgeSelected = (dx: number, dy: number, dz: number) => {
	    if (!selectedPlacement) return;
	    updateSplatText(selectedPlacement.id, {
	      position: {
	        x: selectedPlacement.position.x + dx,
	        y: selectedPlacement.position.y + dy,
	        z: selectedPlacement.position.z + dz,
	      },
	    });
	  };

	  // Stylize text using FAL.ai image-to-image
	  const handleStylize = async () => {
	    if (!stylizePrompt.trim()) return;
	    const snapshot = viewportRef.current?.takeSnapshotPngDataUrl();
	    if (!snapshot) {
	      setSplat({ error: "Could not capture viewport snapshot" });
	      return;
	    }

	    setIsStylizing(true);
	    setStylizedResult(null);
	    setSplat({ error: null });

	    try {
	      const response = await invoke<{ success: boolean; url?: string; error?: string }>("stylize_image", {
	        prompt: stylizePrompt.trim(),
	        imageBase64: snapshot,
	        strength: stylizeStrength,
	      });

	      if (response.success && response.url) {
	        setStylizedResult(response.url);
	        setSplat({ successMessage: "Stylization complete" });
	        if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
	        successTimeoutRef.current = setTimeout(() => {
	          if (isMountedRef.current) setSplat({ successMessage: null });
	        }, 3000);
	      } else {
	        setSplat({ error: response.error || "Stylization failed" });
	      }
	    } catch (err) {
	      setSplat({ error: `Stylization failed: ${getErrorMessage(err)}` });
	    } finally {
	      setIsStylizing(false);
	    }
	  };

	  return (
	    <div className="grid lg:grid-cols-[420px,1fr] gap-16">
	      {/* Sidebar */}
	      <div className="space-y-10">
	        <div>
	          <SectionTitle>3D Gaussian Splats</SectionTitle>
	          <p className="text-[11px] text-[#5a5550] -mt-6">Generate a splat, then place polished 3D text directly in the scene.</p>
	        </div>

	        {/* Source */}
	        <div className="border border-[#18171a] bg-[#08080a] p-6 space-y-5">
	          <div className="flex items-center justify-between">
	            <p className="text-[10px] tracking-[0.3em] uppercase text-[#5a5550]">Source</p>
	            {(previewUrl || plyBase64) && (
	              <button onClick={handleClearAll} className="text-[10px] tracking-[0.25em] uppercase text-[#3d3a38] hover:text-red-400">
	                Clear
	              </button>
	            )}
	          </div>

	          <div>
	            <FieldLabel>Image</FieldLabel>
	            <UploadButton label={previewUrl ? "Change Image" : "Upload Image"} accept="image" onUpload={handleUpload} />
	          </div>

	          {previewUrl && (
	            <div className="relative">
	              <img src={previewUrl} alt="Source" className="w-full aspect-square object-cover border border-[#18171a]" />
	              <button
	                onClick={() => setSplat({ imageUrl: "", previewUrl: null })}
	                className="absolute top-2 right-2 w-6 h-6 bg-red-500/80 text-white text-[12px] flex items-center justify-center"
	              >
	                ✕
	              </button>
	            </div>
	          )}

	          <ActionButton onClick={handleGenerate} disabled={!imageUrl} loading={isLoading}>
	            Generate 3D Splat
	          </ActionButton>

	          {error && <ErrorDisplay message={error} />}
	          {successMessage && (
	            <div className="p-3 border border-green-800/50 bg-green-900/20 text-green-400 text-[11px]">
	              {successMessage}
	            </div>
	          )}
	        </div>

	        {/* Export */}
	        <div className="border border-[#18171a] bg-[#08080a] p-6 space-y-5">
	          <p className="text-[10px] tracking-[0.3em] uppercase text-[#5a5550]">Export</p>

	          <div className="grid grid-cols-2 gap-3">
	            <button onClick={handleDownloadPly} disabled={!plyBase64 && !plyUrl} className={`${softButtonClass} ${!plyBase64 && !plyUrl ? "opacity-40 cursor-not-allowed" : ""}`}>
	              Download PLY
	            </button>
	            <button onClick={handleExportAnnotations} disabled={!textPlacements.length} className={`${softButtonClass} ${!textPlacements.length ? "opacity-40 cursor-not-allowed" : ""}`}>
	              Annotations JSON
	            </button>
	          </div>

	          <div className="grid grid-cols-2 gap-3">
	            <button onClick={handleImportAnnotations} disabled={!plyBase64 && !plyUrl} className={`${softButtonClass} ${!plyBase64 && !plyUrl ? "opacity-40 cursor-not-allowed" : ""}`}>
	              Import JSON
	            </button>
	            <button onClick={() => clearSplatText()} disabled={!textPlacements.length} className={`${softButtonClass} ${!textPlacements.length ? "opacity-40 cursor-not-allowed" : ""}`}>
	              Clear Text
	            </button>
	          </div>

	          <div className="grid grid-cols-2 gap-4">
	            <div className="border border-[#18171a] bg-[#0a0a0c] p-3">
	              <p className="text-[9px] text-[#5a5550] uppercase tracking-wider mb-1">File Size</p>
	              <p className="text-[14px] text-[#c9a227]">{fileSizeMB ? `${fileSizeMB.toFixed(2)} MB` : "—"}</p>
	            </div>
	            <div className="border border-[#18171a] bg-[#0a0a0c] p-3">
	              <p className="text-[9px] text-[#5a5550] uppercase tracking-wider mb-1">Labels</p>
	              <p className="text-[14px] text-[#c9a227]">{textPlacements.length}</p>
	            </div>
	          </div>
	        </div>

	        {/* Stylize */}
	        <div className="border border-[#18171a] bg-[#08080a] p-6 space-y-5">
	          <p className="text-[10px] tracking-[0.3em] uppercase text-[#5a5550]">AI Stylize</p>
	          <p className="text-[11px] text-[#5a5550] -mt-3">
	            Transform the viewport using FAL.ai Flux image-to-image
	          </p>

	          <div>
	            <FieldLabel>Style Prompt</FieldLabel>
	            <input
	              value={stylizePrompt}
	              onChange={(e) => setStylizePrompt(e.target.value)}
	              className={inputClass}
	              placeholder="Describe the style you want..."
	            />
	          </div>

	          <div>
	            <div className="flex justify-between text-[10px] text-[#5a5550] mb-1">
	              <span>Strength</span>
	              <span>{Math.round(stylizeStrength * 100)}%</span>
	            </div>
	            <input
	              type="range"
	              min="0.1"
	              max="1"
	              step="0.05"
	              value={stylizeStrength}
	              onChange={(e) => setStylizeStrength(Number(e.target.value))}
	              className="w-full"
	            />
	            <p className="mt-1 text-[10px] text-[#5a5550]">
	              Low = subtle changes, High = dramatic transformation
	            </p>
	          </div>

	          <button
	            onClick={handleStylize}
	            disabled={!stylizePrompt.trim() || (!plyBase64 && !plyUrl) || isStylizing}
	            className={`w-full py-3 border text-[10px] tracking-[0.2em] uppercase transition-colors ${
	              !stylizePrompt.trim() || (!plyBase64 && !plyUrl) || isStylizing
	                ? "border-[#18171a] text-[#3d3a38] cursor-not-allowed"
	                : "border-[#c9a227]/30 text-[#c9a227] hover:bg-[#c9a227]/10"
	            }`}
	          >
	            {isStylizing ? "Stylizing..." : "Stylize Scene"}
	          </button>

	          {stylizedResult && (
	            <div className="space-y-3">
	              <img
	                src={stylizedResult}
	                alt="Stylized"
	                className="w-full border border-[#18171a]"
	              />
	              <a
	                href={stylizedResult}
	                download="stylized_scene.png"
	                target="_blank"
	                rel="noopener noreferrer"
	                className={`${softButtonClass} block text-center`}
	              >
	                Download Stylized
	              </a>
	            </div>
	          )}
	        </div>

	        {/* Text */}
	        <div className="border border-[#18171a] bg-[#08080a] p-6 space-y-6">
	          <div className="flex items-center justify-between">
	            <p className="text-[10px] tracking-[0.3em] uppercase text-[#5a5550]">3D Text</p>
	            {viewportMode === "place" && (
	              <button onClick={() => setViewportMode("select")} className="text-[10px] tracking-[0.25em] uppercase text-[#c9a227]">
	                Placing…
	              </button>
	            )}
	          </div>

	          {/* Composer */}
	          <div className="space-y-4">
	            <div>
	              <FieldLabel>Text</FieldLabel>
	              <input value={draftText} onChange={(e) => setDraftText(e.target.value)} className={inputClass} placeholder="Type something minimal and timeless…" />
	            </div>

		              <div className="grid grid-cols-[1fr,90px] gap-3">
		              <div>
		                <FieldLabel>Size</FieldLabel>
	                <input
	                  type="range"
	                  min="0.02"
	                  max="2"
	                  step="0.01"
	                  value={draftSize}
	                  onChange={(e) => setDraftSize(Number(e.target.value))}
	                  className="w-full"
	                />
	                <div className="mt-1 text-[10px] text-[#5a5550] tracking-wider">{draftSize.toFixed(3)}</div>
	              </div>
	              <div>
	                <FieldLabel>Color</FieldLabel>
	                <input
	                  type="color"
	                  value={draftColor}
	                  onChange={(e) => setDraftColor(e.target.value)}
	                  className="w-full h-[38px] bg-[#0c0c0e] border border-[#18171a]"
	                />
		              </div>
		            </div>

		            <div className="grid grid-cols-2 gap-3">
		              <div>
		                <FieldLabel>Weight</FieldLabel>
		                <div className="grid grid-cols-2 gap-2">
		                  <button
		                    onClick={() => setDraftWeight(400)}
		                    className={`px-3 py-2 border text-[10px] tracking-[0.22em] uppercase transition-colors ${
		                      draftWeight < 600
		                        ? "border-[#c9a227]/30 text-[#c9a227] bg-[#c9a227]/5"
		                        : "border-[#18171a] text-[#807a70] hover:text-[#c9a227] hover:border-[#c9a227]/30"
		                    }`}
		                  >
		                    Regular
		                  </button>
		                  <button
		                    onClick={() => setDraftWeight(700)}
		                    className={`px-3 py-2 border text-[10px] tracking-[0.22em] uppercase transition-colors ${
		                      draftWeight >= 600
		                        ? "border-[#c9a227]/30 text-[#c9a227] bg-[#c9a227]/5"
		                        : "border-[#18171a] text-[#807a70] hover:text-[#c9a227] hover:border-[#c9a227]/30"
		                    }`}
		                  >
		                    Bold
		                  </button>
		                </div>
		              </div>
		              <div>
		                <FieldLabel>Swatches</FieldLabel>
		                <div className="flex items-center gap-2">
		                  {textSwatches.map((c) => (
		                    <button
		                      key={c}
		                      onClick={() => setDraftColor(c)}
		                      className={`w-8 h-8 border transition-colors ${
		                        draftColor.toLowerCase() === c ? "border-[#c9a227]" : "border-[#18171a] hover:border-[#c9a227]/30"
		                      }`}
		                      style={{ backgroundColor: c }}
		                      aria-label={`Set color ${c}`}
		                    />
		                  ))}
		                </div>
		              </div>
		            </div>

		            <div className="grid grid-cols-2 gap-3">
		              <div className="border border-[#18171a] bg-[#0a0a0c] p-3">
		                <div className="flex items-center justify-between">
	                  <p className="text-[9px] tracking-[0.25em] uppercase text-[#5a5550]">Billboard</p>
	                  <input type="checkbox" checked={draftBillboard} onChange={(e) => setDraftBillboard(e.target.checked)} />
	                </div>
	                <p className="mt-2 text-[10px] text-[#7a7570]">Always faces the camera.</p>
	              </div>
	              <div className="border border-[#18171a] bg-[#0a0a0c] p-3">
	                <div className="flex items-center justify-between">
	                  <p className="text-[9px] tracking-[0.25em] uppercase text-[#5a5550]">On Top</p>
	                  <input type="checkbox" checked={draftAlwaysOnTop} onChange={(e) => setDraftAlwaysOnTop(e.target.checked)} />
	                </div>
	                <p className="mt-2 text-[10px] text-[#7a7570]">Renders above the splat.</p>
	              </div>
	            </div>

	            <div>
	              <div className="flex justify-between text-[10px] text-[#5a5550] mb-1">
	                <span>Opacity</span>
	                <span>{Math.round(draftOpacity * 100)}%</span>
	              </div>
	              <input type="range" min="0.1" max="1" step="0.05" value={draftOpacity} onChange={(e) => setDraftOpacity(Number(e.target.value))} className="w-full" />
	            </div>

	            <div className="grid grid-cols-2 gap-3">
	              <button onClick={handleAddAtCenter} disabled={(!plyBase64 && !plyUrl) || !sceneStats} className={`${softButtonClass} ${(!plyBase64 && !plyUrl) || !sceneStats ? "opacity-40 cursor-not-allowed" : ""}`}>
	                Add at Center
	              </button>
	              <button onClick={handleStartPlaceMode} disabled={!plyBase64 && !plyUrl} className={`${softButtonClass} ${!plyBase64 && !plyUrl ? "opacity-40 cursor-not-allowed" : ""}`}>
	                Place in Viewport
	              </button>
	            </div>
	          </div>

	          {/* List */}
	          <div className="space-y-2">
	            {textPlacements.length === 0 ? (
	              <div className="border border-dashed border-[#18171a] bg-[#0a0a0c] p-4">
	                <p className="text-[10px] tracking-[0.25em] uppercase text-[#3d3a38] mb-2">No Labels Yet</p>
	                <p className="text-[11px] text-[#7a7570] leading-relaxed">
	                  Add a label, then drag it in the viewport. Export annotations to reuse later.
	                </p>
	              </div>
	            ) : (
	              textPlacements.map((t) => {
	                const active = t.id === selectedTextId;
	                return (
	                  <div key={t.id} className={`border ${active ? "border-[#c9a227]/30 bg-[#c9a227]/5" : "border-[#18171a] bg-[#0a0a0c]"} p-3`}>
	                    <div className="flex items-start justify-between gap-3">
	                      <button
	                        onClick={() => setSelectedTextId(t.id)}
	                        className="flex-1 text-left"
	                      >
	                        <div className="flex items-center gap-2">
	                          <span className="inline-block w-2.5 h-2.5" style={{ backgroundColor: t.style.color }} />
	                          <p className="text-[12px] text-[#f0ebe0] leading-snug line-clamp-2">{t.text || "Untitled"}</p>
	                        </div>
	                        <p className="mt-1 text-[9px] tracking-[0.22em] uppercase text-[#5a5550]">
	                          {t.visible === false ? "Hidden · " : ""}
	                          {t.billboard ? "Billboard" : "3D"} · size {t.style.fontSize.toFixed(3)}
	                        </p>
	                      </button>

	                      <div className="flex items-center gap-2">
	                        <button
	                          onClick={() => updateSplatText(t.id, { visible: !(t.visible !== false) })}
	                          className="px-2 py-1 border border-[#18171a] text-[9px] tracking-[0.2em] uppercase text-[#807a70] hover:text-[#c9a227] hover:border-[#c9a227]/30"
	                        >
	                          {t.visible === false ? "Show" : "Hide"}
	                        </button>
	                        <button
	                          onClick={() => {
	                            if (selectedTextId === t.id) setSelectedTextId(null);
	                            removeSplatText(t.id);
	                          }}
	                          className="px-2 py-1 border border-[#18171a] text-[9px] tracking-[0.2em] uppercase text-[#807a70] hover:text-red-400 hover:border-red-500/30"
	                        >
	                          Delete
	                        </button>
	                      </div>
	                    </div>
	                  </div>
	                );
	              })
	            )}
	          </div>

	          {/* Selected */}
	          {selectedPlacement && (
	            <div className="border border-[#18171a] bg-[#0a0a0c] p-5 space-y-4">
	              <p className="text-[10px] tracking-[0.3em] uppercase text-[#5a5550]">Selected</p>

	              <div>
	                <FieldLabel>Text</FieldLabel>
	                <input
	                  value={selectedPlacement.text}
	                  onChange={(e) => updateSplatText(selectedPlacement.id, { text: e.target.value })}
	                  className={inputClass}
	                />
	              </div>

	              <div className="grid grid-cols-[1fr,90px] gap-3">
	                <div>
	                  <FieldLabel>Size</FieldLabel>
	                  <input
	                    type="range"
	                    min="0.02"
	                    max="2"
	                    step="0.01"
	                    value={selectedPlacement.style.fontSize}
	                    onChange={(e) => updateSplatText(selectedPlacement.id, { style: { fontSize: Number(e.target.value) } })}
	                    className="w-full"
	                  />
	                  <div className="mt-1 text-[10px] text-[#5a5550] tracking-wider">{selectedPlacement.style.fontSize.toFixed(3)}</div>
	                </div>
	                <div>
	                  <FieldLabel>Color</FieldLabel>
	                  <input
	                    type="color"
	                    value={selectedPlacement.style.color}
	                    onChange={(e) => updateSplatText(selectedPlacement.id, { style: { color: e.target.value } })}
	                    className="w-full h-[38px] bg-[#0c0c0e] border border-[#18171a]"
	                  />
	                </div>
		              </div>

		              <div className="grid grid-cols-2 gap-3">
		                <div>
		                  <FieldLabel>Weight</FieldLabel>
		                  <div className="grid grid-cols-2 gap-2">
		                    <button
		                      onClick={() => updateSplatText(selectedPlacement.id, { style: { fontWeight: 400 } })}
		                      className={`px-3 py-2 border text-[10px] tracking-[0.22em] uppercase transition-colors ${
		                        selectedPlacement.style.fontWeight < 600
		                          ? "border-[#c9a227]/30 text-[#c9a227] bg-[#c9a227]/5"
		                          : "border-[#18171a] text-[#807a70] hover:text-[#c9a227] hover:border-[#c9a227]/30"
		                      }`}
		                    >
		                      Regular
		                    </button>
		                    <button
		                      onClick={() => updateSplatText(selectedPlacement.id, { style: { fontWeight: 700 } })}
		                      className={`px-3 py-2 border text-[10px] tracking-[0.22em] uppercase transition-colors ${
		                        selectedPlacement.style.fontWeight >= 600
		                          ? "border-[#c9a227]/30 text-[#c9a227] bg-[#c9a227]/5"
		                          : "border-[#18171a] text-[#807a70] hover:text-[#c9a227] hover:border-[#c9a227]/30"
		                      }`}
		                    >
		                      Bold
		                    </button>
		                  </div>
		                </div>
		                <div>
		                  <FieldLabel>Swatches</FieldLabel>
		                  <div className="flex items-center gap-2">
		                    {textSwatches.map((c) => (
		                      <button
		                        key={c}
		                        onClick={() => updateSplatText(selectedPlacement.id, { style: { color: c } })}
		                        className={`w-8 h-8 border transition-colors ${
		                          selectedPlacement.style.color.toLowerCase() === c
		                            ? "border-[#c9a227]"
		                            : "border-[#18171a] hover:border-[#c9a227]/30"
		                        }`}
		                        style={{ backgroundColor: c }}
		                        aria-label={`Set color ${c}`}
		                      />
		                    ))}
		                  </div>
		                </div>
		              </div>

		              <div>
		                <div className="flex justify-between text-[10px] text-[#5a5550] mb-1">
		                  <span>Opacity</span>
		                  <span>{Math.round(selectedPlacement.style.opacity * 100)}%</span>
		                </div>
	                <input
	                  type="range"
	                  min="0.1"
	                  max="1"
	                  step="0.05"
	                  value={selectedPlacement.style.opacity}
	                  onChange={(e) => updateSplatText(selectedPlacement.id, { style: { opacity: Number(e.target.value) } })}
	                  className="w-full"
	                />
	              </div>

	              <div className="grid grid-cols-2 gap-3">
	                <div className="border border-[#18171a] bg-[#08080a] p-3">
	                  <div className="flex items-center justify-between">
	                    <p className="text-[9px] tracking-[0.25em] uppercase text-[#5a5550]">Billboard</p>
	                    <input
	                      type="checkbox"
	                      checked={selectedPlacement.billboard}
	                      onChange={(e) => updateSplatText(selectedPlacement.id, { billboard: e.target.checked })}
	                    />
	                  </div>
	                  <p className="mt-2 text-[10px] text-[#7a7570]">Always faces the camera.</p>
	                </div>
	                <div className="border border-[#18171a] bg-[#08080a] p-3">
	                  <div className="flex items-center justify-between">
	                    <p className="text-[9px] tracking-[0.25em] uppercase text-[#5a5550]">On Top</p>
	                    <input
	                      type="checkbox"
	                      checked={selectedPlacement.alwaysOnTop}
	                      onChange={(e) => updateSplatText(selectedPlacement.id, { alwaysOnTop: e.target.checked })}
	                    />
	                  </div>
	                  <p className="mt-2 text-[10px] text-[#7a7570]">Renders above the splat.</p>
	                </div>
	              </div>

	              <div>
	                <FieldLabel>Position</FieldLabel>
		                <div className="grid grid-cols-3 gap-2">
		                  {(["x", "y", "z"] as const).map((axis) => (
		                    <input
		                      key={axis}
		                      type="number"
		                      step="0.01"
		                      value={selectedPlacement.position[axis]}
		                      onChange={(e) => {
		                        const value = Number(e.target.value);
		                        if (axis === "x") updateSplatText(selectedPlacement.id, { position: { x: value } });
		                        else if (axis === "y") updateSplatText(selectedPlacement.id, { position: { y: value } });
		                        else updateSplatText(selectedPlacement.id, { position: { z: value } });
		                      }}
		                      className={inputClass}
		                    />
		                  ))}
		                </div>
	                <div className="grid grid-cols-3 gap-2 mt-2">
	                  <button onClick={() => handleNudgeSelected(-0.03, 0, 0)} className={softButtonClass}>−X</button>
	                  <button onClick={() => handleNudgeSelected(0, 0.03, 0)} className={softButtonClass}>+Y</button>
	                  <button onClick={() => handleNudgeSelected(0, 0, 0.03)} className={softButtonClass}>+Z</button>
	                </div>
	                <div className="grid grid-cols-3 gap-2 mt-2">
	                  <button onClick={() => handleNudgeSelected(0.03, 0, 0)} className={softButtonClass}>+X</button>
	                  <button onClick={() => handleNudgeSelected(0, -0.03, 0)} className={softButtonClass}>−Y</button>
	                  <button onClick={() => handleNudgeSelected(0, 0, -0.03)} className={softButtonClass}>−Z</button>
	                </div>
	              </div>
	            </div>
	          )}
	        </div>
	      </div>

	      {/* Viewport */}
	      <div className="space-y-6">
	        <div className="flex items-center justify-between">
	          <SectionTitle>Scene</SectionTitle>
	          <div className="flex items-center gap-2">
	            <button onClick={() => viewportRef.current?.resetView()} className={softButtonClass}>
	              Reset View
	            </button>
	            <button onClick={() => viewportRef.current?.focusSelected()} disabled={!selectedTextId} className={`${softButtonClass} ${!selectedTextId ? "opacity-40 cursor-not-allowed" : ""}`}>
	              Focus
	            </button>
	            <button onClick={handleDownloadSnapshot} disabled={!plyBase64 && !plyUrl} className={`${softButtonClass} ${!plyBase64 && !plyUrl ? "opacity-40 cursor-not-allowed" : ""}`}>
	              Snapshot
	            </button>
	          </div>
	        </div>

	        <div className="border border-[#18171a] bg-[#08080a] h-[560px] overflow-hidden relative">
	          <SplatViewport
	            ref={viewportRef}
	            active={activeTab === "splat"}
	            plyBase64={plyBase64}
	            plyUrl={plyUrl}
	            textPlacements={textPlacements}
	            selectedTextId={selectedTextId}
	            mode={viewportMode}
	            pointSize={pointSize}
	            showGrid={showGrid}
	            showAxes={showAxes}
	            onSelectTextId={setSelectedTextId}
	            onMoveText={handleViewportMove}
	            onPlace={handleViewportPlace}
	            onSceneStats={(stats) => setSceneStats(stats)}
	          />
	        </div>

	        <div className="border border-[#18171a] bg-[#08080a] p-5 grid md:grid-cols-3 gap-6">
	          <div>
	            <p className="text-[10px] tracking-[0.28em] uppercase text-[#5a5550] mb-3">Viewport</p>
	            <div className="space-y-3">
	              <div className="flex items-center justify-between">
	                <span className="text-[11px] text-[#7a7570]">Grid</span>
	                <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
	              </div>
	              <div className="flex items-center justify-between">
	                <span className="text-[11px] text-[#7a7570]">Axes</span>
	                <input type="checkbox" checked={showAxes} onChange={(e) => setShowAxes(e.target.checked)} />
	              </div>
	            </div>
	          </div>

	          <div>
	            <p className="text-[10px] tracking-[0.28em] uppercase text-[#5a5550] mb-3">Point Size</p>
	            <input type="range" min="0.5" max="4" step="0.1" value={pointSize} onChange={(e) => setPointSize(Number(e.target.value))} className="w-full" />
	            <div className="mt-2 text-[10px] text-[#5a5550] tracking-wider">{pointSize.toFixed(1)} px</div>
	          </div>

	          <div>
	            <p className="text-[10px] tracking-[0.28em] uppercase text-[#5a5550] mb-3">Placement</p>
	            <div className="border border-[#18171a] bg-[#0a0a0c] p-4">
	              <p className="text-[11px] text-[#7a7570] leading-relaxed">
	                {viewportMode === "place"
	                  ? "Double‑click in the viewport to place your next label."
	                  : "Click a label to select. Drag the gizmo to move it."}
	              </p>
	              {viewportMode === "place" && (
	                <button onClick={() => setViewportMode("select")} className="mt-3 w-full py-2 border border-[#c9a227]/30 text-[10px] tracking-[0.25em] uppercase text-[#c9a227] hover:bg-[#c9a227]/10">
	                  Cancel Place Mode
	                </button>
	              )}
	            </div>
	          </div>
	        </div>
	      </div>
	    </div>
	  );
	}

// ============================================================================
// Music Panel - ElevenLabs Music Generation
// ============================================================================

function MusicPanel() {
  // Selective store subscriptions to prevent re-renders from other panels
  const music = useAppStore(state => state.music);
  const setMusic = useAppStore(state => state.setMusic);
  const { prompt, lyrics, duration, mode, result, error, isLoading } = music;
  const audioRef = useRef<HTMLAudioElement>(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setMusic({ isLoading: true, error: null, result: null });

    try {
      const response = await invoke<{ success: boolean; audio_url?: string; error?: string }>("generate_music", {
        prompt,
        lyrics: mode === "lyrics" ? lyrics : null,
        duration,
      });

      if (response.success && response.audio_url) {
        setMusic({ result: response.audio_url, isLoading: false });
      } else {
        setMusic({ error: response.error || "Music generation failed", isLoading: false });
      }
    } catch (err) {
      setMusic({ error: getErrorMessage(err), isLoading: false });
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const a = document.createElement("a");
    a.href = result;
    a.download = `generated_music_${duration}s.mp3`;
    a.click();
  };

  return (
    <div className="grid lg:grid-cols-[1fr,1.2fr] gap-20">
      <div className="space-y-10">
        <SectionTitle>Music Generation</SectionTitle>
        <p className="text-[11px] text-[#5a5550] -mt-6">
          ElevenLabs Music API — AI-powered music creation
        </p>

        {/* Mode Toggle */}
        <div>
          <FieldLabel>Generation Mode</FieldLabel>
          <div className="flex gap-2 mt-2">
            <button
              onClick={() => setMusic({ mode: "simple" })}
              className={`flex-1 py-2 text-[10px] tracking-[0.2em] uppercase border ${
                mode === "simple"
                  ? "border-[#c9a227] text-[#c9a227] bg-[#c9a227]/10"
                  : "border-[#18171a] text-[#5a5550] hover:border-[#3d3a38]"
              }`}
            >
              Simple
            </button>
            <button
              onClick={() => setMusic({ mode: "lyrics" })}
              className={`flex-1 py-2 text-[10px] tracking-[0.2em] uppercase border ${
                mode === "lyrics"
                  ? "border-[#c9a227] text-[#c9a227] bg-[#c9a227]/10"
                  : "border-[#18171a] text-[#5a5550] hover:border-[#3d3a38]"
              }`}
            >
              With Lyrics
            </button>
          </div>
        </div>

        {/* Prompt */}
        <div>
          <FieldLabel>Music Description</FieldLabel>
          <textarea
            value={prompt}
            onChange={(e) => setMusic({ prompt: e.target.value })}
            placeholder="Describe the music you want... e.g., 'upbeat electronic dance track with synth leads'"
            className="w-full h-24 bg-[#0c0c0e] border border-[#18171a] px-4 py-3 text-[12px] leading-relaxed text-[#b0a890] placeholder-[#3d3a38] focus:outline-none focus:border-[#c9a227]/30 resize-none"
          />
        </div>

        {/* Lyrics (conditional) */}
        {mode === "lyrics" && (
          <div>
            <FieldLabel>Lyrics</FieldLabel>
            <textarea
              value={lyrics}
              onChange={(e) => setMusic({ lyrics: e.target.value })}
              placeholder="Enter your song lyrics here..."
              className="w-full h-32 bg-[#0c0c0e] border border-[#18171a] px-4 py-3 text-[12px] leading-relaxed text-[#b0a890] placeholder-[#3d3a38] focus:outline-none focus:border-[#c9a227]/30 resize-none font-mono"
            />
          </div>
        )}

        {/* Duration */}
        <div>
          <div className="flex justify-between text-[10px] text-[#5a5550] mb-2">
            <FieldLabel>Duration</FieldLabel>
            <span className="text-[#c9a227]">{duration} seconds</span>
          </div>
          <input
            type="range"
            min="15"
            max="120"
            step="5"
            value={duration}
            onChange={(e) => setMusic({ duration: Number(e.target.value) })}
            className="w-full"
          />
          <div className="flex justify-between text-[9px] text-[#3d3a38] mt-1">
            <span>15s</span>
            <span>120s</span>
          </div>
        </div>

        <ActionButton onClick={handleGenerate} disabled={!prompt.trim()} loading={isLoading}>
          Generate Music
        </ActionButton>

        {error && <ErrorDisplay message={error} />}
      </div>

      {/* Result Side */}
      <div className="space-y-6">
        <SectionTitle>Generated Track</SectionTitle>
        {result ? (
          <div className="space-y-6">
            {/* Audio Player Card */}
            <div className="border border-[#c9a227]/30 bg-[#c9a227]/5 p-6">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 border border-[#c9a227]/50 flex items-center justify-center bg-[#0a0a0c]">
                  <svg className="w-8 h-8 text-[#c9a227]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                  </svg>
                </div>
                <div className="flex-1">
                  <h3 className="text-[13px] text-[#c9a227] tracking-wider mb-1">Track Ready</h3>
                  <p className="text-[10px] text-[#5a5550] line-clamp-2">{prompt}</p>
                </div>
              </div>

              {/* Custom Audio Player */}
              <audio
                ref={audioRef}
                src={result}
                controls
                className="w-full mb-4"
                style={{ filter: "sepia(0.3) hue-rotate(10deg)" }}
              />

              {/* Track Info */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-[#0a0a0c] p-3 border border-[#18171a]">
                  <p className="text-[9px] text-[#5a5550] uppercase tracking-wider mb-1">Duration</p>
                  <p className="text-[14px] text-[#c9a227]">{duration}s</p>
                </div>
                <div className="bg-[#0a0a0c] p-3 border border-[#18171a]">
                  <p className="text-[9px] text-[#5a5550] uppercase tracking-wider mb-1">Mode</p>
                  <p className="text-[14px] text-[#c9a227] capitalize">{mode}</p>
                </div>
              </div>

              {/* Download Button */}
              <button
                onClick={handleDownload}
                className="w-full py-3 bg-[#c9a227] text-[#0a0a0c] text-[11px] tracking-[0.3em] uppercase font-medium hover:bg-[#d4b23a] transition-colors"
              >
                Download Audio
              </button>
            </div>

            {/* Prompt Display */}
            <div className="border border-[#18171a] p-4 bg-[#08080a]">
              <p className="text-[10px] text-[#5a5550] tracking-wider uppercase mb-2">Prompt Used</p>
              <p className="text-[11px] text-[#7a7570]">{prompt}</p>
              {mode === "lyrics" && lyrics && (
                <>
                  <p className="text-[10px] text-[#5a5550] tracking-wider uppercase mt-4 mb-2">Lyrics</p>
                  <p className="text-[11px] text-[#7a7570] whitespace-pre-wrap font-mono">{lyrics}</p>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="aspect-video border border-dashed border-[#18171a] flex flex-col items-center justify-center gap-4">
            <div className="w-16 h-16 border border-[#18171a] flex items-center justify-center">
              <svg className="w-8 h-8 text-[#3d3a38]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
              </svg>
            </div>
            <p className="text-[11px] text-[#3d3a38] tracking-wider">
              {isLoading ? "Generating music..." : "Describe your music to generate"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Wan Video Panel - Full Implementation with All Models & Audio Reactivity
// ============================================================================

function VideoPanel() {
  // Selective store subscription to prevent re-renders from other panels
  const wan = useAppStore(state => state.video);
  const setWan = useAppStore(state => state.setVideo);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Memoize model info lookup
  const modelInfo = useMemo(() => VIDEO_MODEL_INFO[wan.model], [wan.model]);

  // Analyze audio with SAM Audio, HPSS, chromagram
  const handleAnalyzeAudio = async () => {
    if (!wan.audioReactivity.audioBase64) return;
    setWan({ isAnalyzing: true });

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
            bandEnergy: (response.band_energy as AudioAnalysis["bandEnergy"]) || {
              subBass: [], bass: [], lowMid: [], mid: [], highMid: [], presence: [], brilliance: [],
            },
            onsets: [],
            rmsEnvelope: [],
          },
          isAnalyzing: false,
        });
      } else {
        setWan({ error: response.error || "Audio analysis failed", isAnalyzing: false });
      }
    } catch (err) {
      setWan({ error: err instanceof Error ? err.message : "Audio analysis error", isAnalyzing: false });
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
    setWan({ isGenerating: true, error: null, videoUrl: null, videoBase64: null, processingStep: "generating" });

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
        }
      );

      if (response.success) {
        setWan({
          videoUrl: response.video_url || null,
          videoBase64: response.video_base64 || null,
          processingStep: "idle",
          isGenerating: false,
        });
      } else {
        setWan({ error: response.error || "Generation failed", processingStep: "idle", isGenerating: false });
      }
    } catch (err) {
      setWan({ error: getErrorMessage(err), processingStep: "idle", isGenerating: false });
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
            {wan.previewUrl && (
              <img src={wan.previewUrl} alt="Reference" className="mt-2 w-full h-24 object-cover border border-[#18171a]" />
            )}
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
              onChange={(e) => setWan({ resolution: e.target.value as WanResolution })}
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
              onChange={(e) => setWan({ frameCount: Number(e.target.value) as WanFrameCount })}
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
                    disabled={wan.isAnalyzing}
                    className="w-full py-2 border border-purple-500/30 text-[10px] tracking-[0.2em] uppercase text-purple-400 hover:bg-purple-500/10 disabled:opacity-50"
                  >
                    {wan.isAnalyzing ? "Analyzing (SAM Audio + HPSS + Chromagram)..." : "Analyze Audio"}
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
                          onChange={(e) => updateMapping(index, { source: e.target.value as AudioReactiveMapping["source"] })}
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

        <ActionButton onClick={handleGenerate} disabled={!wan.prompt.trim()} loading={wan.isGenerating}>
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
// Audio Analysis Panel - Envelope, Spectrogram, Source Separation
// This is the key view for audio-reactive content creation
// ============================================================================

// Spectrogram color schemes - defined outside component to prevent recreation
const SPECTROGRAM_COLOR_SCHEMES: Record<string, (value: number) => string> = {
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
  plasma: (v) => {
    const r = Math.floor(13 + v * 230);
    const g = Math.floor(8 + v * 92);
    const b = Math.floor(135 + v * (-35));
    return `rgb(${r},${g},${b})`;
  },
};

function DynamicsPanel() {
  // Selective store subscriptions to prevent re-renders from other panels
  const envelope = useAppStore(state => state.dynamics);
  const setEnvelope = useAppStore(state => state.setDynamics);
  const spectrogram = useAppStore(state => state.spectrum);
  const setSpectrogram = useAppStore(state => state.setSpectrum);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const samCanvasRef = useRef<HTMLCanvasElement>(null);
  const spectrogramCanvasRef = useRef<HTMLCanvasElement>(null);
  const bandsCanvasRef = useRef<HTMLCanvasElement>(null);
  const spectralCanvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const isolatedAudioRef = useRef<HTMLAudioElement>(null);  // For playing isolated stems
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationRef = useRef<number | null>(null);

  // Memoize playhead percentage calculation
  const playheadPercent = useMemo(
    () => envelope.duration ? (envelope.currentTime / envelope.duration) * 100 : 0,
    [envelope.duration, envelope.currentTime]
  );

  // Initialize Web Audio for spectrogram
  const initAudio = async () => {
    if (!audioRef.current || audioContextRef.current) return;
    try {
      const audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = spectrogram.fftSize;
      analyser.smoothingTimeConstant = spectrogram.smoothing;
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
    const canvas = spectrogramCanvasRef.current;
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
    const getColor = SPECTROGRAM_COLOR_SCHEMES[spectrogram.colorScheme] || SPECTROGRAM_COLOR_SCHEMES.viridis;
    const barHeight = height / bufferLength;

    for (let i = 0; i < bufferLength; i++) {
      const value = dataArray[i] / 255;
      const y = height - (i + 1) * barHeight;
      ctx.fillStyle = getColor(value);
      ctx.fillRect(width - 1, y, 1, barHeight);
    }

    animationRef.current = requestAnimationFrame(drawSpectrogram);
  };

  // Cleanup spectrogram on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
      if (audioContextRef.current) audioContextRef.current.close();
    };
  }, []);

  // Initialize spectrogram canvas
  useEffect(() => {
    const canvas = spectrogramCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#08080a";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (!envelope.audioBase64) {
          ctx.fillStyle = "#1a1918";
          ctx.font = "12px monospace";
          ctx.textAlign = "center";
          ctx.fillText("Load audio and press Play to see spectrogram", canvas.width / 2, canvas.height / 2);
        }
      }
    }
  }, [envelope.audioBase64]);

  // Analyze audio to extract envelope data
  const handleAnalyze = async () => {
    if (!envelope.audioBase64) return;
    setEnvelope({ isAnalyzing: true });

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
          isAnalyzing: false,
        });
      } else {
        setEnvelope({ error: response.error || "Analysis failed", isAnalyzing: false });
      }
    } catch (err) {
      setEnvelope({ error: err instanceof Error ? err.message : "Analysis error", isAnalyzing: false });
    }
  };

  // Draw envelope visualization
  const drawEnvelope = () => {
    const canvas = canvasRef.current;
    const ctx = clearCanvas(canvas);
    if (!ctx || !canvas) return;

    const { width, height } = canvas;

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
      // Metadata
      fps: envelope.targetFps,
      duration: envelope.duration,
      bpm: envelope.bpm,
      numFrames: envelope.frameEnergies.length,

      // Core dynamics
      rmsEnergy: envelope.frameEnergies,
      peakEnvelope: envelope.peakCurve,
      harmonicEnergy: envelope.harmonicCurve,
      percussiveEnergy: envelope.percussiveCurve,

      // Spectral features (for Wan audio-reactive)
      spectralCentroid: envelope.spectralCentroid,   // Brightness - good for saturation
      spectralFlux: envelope.spectralFlux,           // Change rate - good for motion intensity
      spectralRolloff: envelope.spectralRolloff,     // Frequency rolloff
      zeroCrossingRate: envelope.zeroCrossingRate,   // Roughness
      onsetStrength: envelope.onsetStrength,         // Transients - good for triggering effects

      // Frequency bands (7 bands)
      frequencyBands: {
        subBass: envelope.frequencyBands.subBass,    // 20-60 Hz - bass drops
        bass: envelope.frequencyBands.bass,          // 60-250 Hz - kick drums
        lowMid: envelope.frequencyBands.lowMid,      // 250-500 Hz - warmth
        mid: envelope.frequencyBands.mid,            // 500-2000 Hz - vocals
        highMid: envelope.frequencyBands.highMid,    // 2000-4000 Hz - presence
        presence: envelope.frequencyBands.presence,  // 4000-6000 Hz - clarity
        brilliance: envelope.frequencyBands.brilliance, // 6000-20000 Hz - air
      },

      // Chromagram (12 pitch classes over time)
      chromagram: envelope.chromagram,

      // Beat markers (timestamps in ms)
      beats: envelope.beats,

      // Source separation
      separatedTracks: envelope.separatedTracks.map(t => ({
        label: t.label,
        envelope: t.curve,
        color: t.color,
      })),

      // Legacy fields for compatibility
      vocalEnergies: envelope.vocalsCurve,
      musicEnergies: envelope.musicCurve,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${envelope.audioFilename.replace(/\.[^/.]+$/, "")}_audio_reactive.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // SAM Audio source separation (Demucs with HPSS fallback)
  const handleSeparate = async () => {
    if (!envelope.audioBase64) return;
    setEnvelope({ isSeparating: true });

    try {
      const response = await invoke<{
        success: boolean;
        vocals_envelope?: number[];
        music_envelope?: number[];
        tracks?: Array<{ label: string; envelope: number[]; color: string; audio_base64?: string }>;
        error?: string;
      }>("separate_audio_sources", {
        audioBase64: envelope.audioBase64,
        targetFps: envelope.targetFps,
      });

      if (response.success) {
        setEnvelope({
          vocalsCurve: response.vocals_envelope || [],
          musicCurve: response.music_envelope || [],
          separatedTracks: response.tracks?.map(t => ({
            label: t.label,
            curve: t.envelope,
            color: t.color,
            audioBase64: t.audio_base64 || null,
          })) || [],
          selectedTrackIndex: null,
          playingIsolated: false,
          isSeparating: false,
        });
      } else {
        setEnvelope({ error: response.error || "Source separation failed", isSeparating: false });
      }
    } catch (err) {
      setEnvelope({ error: err instanceof Error ? err.message : "Separation error", isSeparating: false });
    }
  };

  // Full audio dynamics analysis for Wan audio-reactive (includes source separation)
  const handleFullDynamics = async () => {
    if (!envelope.audioBase64) return;
    setEnvelope({ isAnalyzingDynamics: true, isSeparating: true, error: null });

    try {
      // Run dynamics analysis and source separation in parallel (use allSettled to handle partial failures)
      const [dynamicsResult, separationResult] = await Promise.allSettled([
        invoke<{
          success: boolean;
          rms_envelope?: number[];
          peak_envelope?: number[];
          harmonic_envelope?: number[];
          percussive_envelope?: number[];
          spectral_centroid?: number[];
          spectral_flux?: number[];
          spectral_rolloff?: number[];
          zero_crossing_rate?: number[];
          onset_strength?: number[];
          frequency_bands?: {
            sub_bass: number[];
            bass: number[];
            low_mid: number[];
            mid: number[];
            high_mid: number[];
            presence: number[];
            brilliance: number[];
          };
          chromagram?: number[][];
          beats?: number[];
          bpm?: number;
          downbeats?: number[];
          duration?: number;
          sample_rate?: number;
          num_frames?: number;
          error?: string;
        }>("analyze_audio_dynamics", {
          audioBase64: envelope.audioBase64,
          targetFps: envelope.targetFps,
        }),
        invoke<{
          success: boolean;
          vocals_envelope?: number[];
          music_envelope?: number[];
          tracks?: Array<{ label: string; envelope: number[]; color: string; audio_base64?: string }>;
          error?: string;
        }>("separate_audio_sources", {
          audioBase64: envelope.audioBase64,
          targetFps: envelope.targetFps,
        }),
      ]);

      // Extract results (handle rejected promises gracefully)
      const dynamicsResponse = dynamicsResult.status === "fulfilled" ? dynamicsResult.value : null;
      const separationResponse = separationResult.status === "fulfilled" ? separationResult.value : null;

      const updates: Partial<typeof envelope> = {};
      const errors: string[] = [];

      // Process dynamics results
      if (dynamicsResponse?.success) {
        Object.assign(updates, {
          energyCurve: dynamicsResponse.rms_envelope || [],
          peakCurve: dynamicsResponse.peak_envelope || [],
          harmonicCurve: dynamicsResponse.harmonic_envelope || [],
          percussiveCurve: dynamicsResponse.percussive_envelope || [],
          spectralCentroid: dynamicsResponse.spectral_centroid || [],
          spectralFlux: dynamicsResponse.spectral_flux || [],
          spectralRolloff: dynamicsResponse.spectral_rolloff || [],
          zeroCrossingRate: dynamicsResponse.zero_crossing_rate || [],
          onsetStrength: dynamicsResponse.onset_strength || [],
          frequencyBands: {
            subBass: dynamicsResponse.frequency_bands?.sub_bass || [],
            bass: dynamicsResponse.frequency_bands?.bass || [],
            lowMid: dynamicsResponse.frequency_bands?.low_mid || [],
            mid: dynamicsResponse.frequency_bands?.mid || [],
            highMid: dynamicsResponse.frequency_bands?.high_mid || [],
            presence: dynamicsResponse.frequency_bands?.presence || [],
            brilliance: dynamicsResponse.frequency_bands?.brilliance || [],
          },
          chromagram: dynamicsResponse.chromagram || [],
          beats: dynamicsResponse.beats || [],
          bpm: dynamicsResponse.bpm || null,
          duration: dynamicsResponse.duration || null,
          sampleRate: dynamicsResponse.sample_rate || null,
          frameEnergies: dynamicsResponse.rms_envelope || [],
          reactiveExportReady: true,
        });
      } else {
        const err = dynamicsResult.status === "rejected"
          ? String(dynamicsResult.reason)
          : dynamicsResponse?.error || "Dynamics analysis failed";
        errors.push(err);
      }

      // Process source separation results
      if (separationResponse?.success) {
        Object.assign(updates, {
          vocalsCurve: separationResponse.vocals_envelope || [],
          musicCurve: separationResponse.music_envelope || [],
          separatedTracks: separationResponse.tracks?.map(t => ({
            label: t.label,
            curve: t.envelope,
            color: t.color,
            audioBase64: t.audio_base64 || null,
          })) || [],
          selectedTrackIndex: null,
          playingIsolated: false,
        });
      } else {
        const err = separationResult.status === "rejected"
          ? String(separationResult.reason)
          : separationResponse?.error || "Source separation failed";
        errors.push(err);
      }

      // Apply updates and set error if both failed
      setEnvelope({
        ...updates,
        isAnalyzingDynamics: false,
        isSeparating: false,
        error: errors.length === 2 ? errors.join("; ") : null,
      });

      // Log partial failures
      if (errors.length === 1) {
        console.warn("Partial analysis failure:", errors[0]);
      }
    } catch (err) {
      const errorMsg = getErrorMessage(err);
      console.error("Full dynamics analysis error:", err);
      setEnvelope({ error: `Analysis failed: ${errorMsg}`, isAnalyzingDynamics: false, isSeparating: false });
    }
  };

  // Toggle isolated playback mode
  const toggleIsolatedPlayback = (enable: boolean) => {
    const mainAudio = audioRef.current;
    const isolatedAudio = isolatedAudioRef.current;

    if (!mainAudio) return;

    if (enable && envelope.selectedTrackIndex !== null) {
      const track = envelope.separatedTracks[envelope.selectedTrackIndex];
      if (track?.audioBase64 && isolatedAudio) {
        // Pause main audio, play isolated
        mainAudio.pause();
        isolatedAudio.src = track.audioBase64;
        isolatedAudio.currentTime = mainAudio.currentTime;
        isolatedAudio.play();
        setEnvelope({ playingIsolated: true, isPlaying: true });
      }
    } else {
      // Switch back to main audio
      if (isolatedAudio) {
        isolatedAudio.pause();
        if (mainAudio && envelope.isPlaying) {
          mainAudio.currentTime = isolatedAudio.currentTime;
          mainAudio.play();
        }
      }
      setEnvelope({ playingIsolated: false });
    }
  };

  // Handle track selection in SAM canvas
  const handleSamCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = samCanvasRef.current;
    if (!canvas || envelope.separatedTracks.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const trackHeight = canvas.height / envelope.separatedTracks.length;
    const trackIndex = Math.floor(y / trackHeight);

    if (trackIndex >= 0 && trackIndex < envelope.separatedTracks.length) {
      const wasSelected = envelope.selectedTrackIndex === trackIndex;
      const newSelectedIndex = wasSelected ? null : trackIndex;

      // Update selection
      setEnvelope({ selectedTrackIndex: newSelectedIndex });

      // If we had isolated playback on and deselected, switch back to main
      if (wasSelected && envelope.playingIsolated) {
        toggleIsolatedPlayback(false);
      }
    }

    // Also handle timeline seek
    handleTimelineClick(e);
  };

  // Handle hover on SAM canvas
  const handleSamCanvasHover = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = samCanvasRef.current;
    if (!canvas || envelope.separatedTracks.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const trackHeight = canvas.height / envelope.separatedTracks.length;
    const trackIndex = Math.floor(y / trackHeight);

    if (trackIndex >= 0 && trackIndex < envelope.separatedTracks.length) {
      setEnvelope({ hoveredTrackIndex: trackIndex });
    } else {
      setEnvelope({ hoveredTrackIndex: null });
    }
  };

  // Draw frequency bands visualization
  const drawFrequencyBands = () => {
    const canvas = bandsCanvasRef.current;
    const ctx = clearCanvas(canvas);
    if (!ctx || !canvas) return;

    const { width, height } = canvas;

    const bands = envelope.frequencyBands;
    const bandNames = ["subBass", "bass", "lowMid", "mid", "highMid", "presence", "brilliance"] as const;
    const bandColors = ["#ff0040", "#ff4000", "#ff8000", "#ffff00", "#80ff00", "#00ff80", "#00ffff"];

    if (!bands.subBass.length) {
      ctx.fillStyle = "#1a1918";
      ctx.font = "12px monospace";
      ctx.textAlign = "center";
      ctx.fillText("Run Full Analysis to see frequency bands", width / 2, height / 2);
      return;
    }

    const dataLength = bands.subBass.length;
    const xScale = width / dataLength;
    const bandHeight = height / bandNames.length;

    bandNames.forEach((name, bandIndex) => {
      const data = bands[name];
      const yOffset = bandIndex * bandHeight;
      const color = bandColors[bandIndex];

      // Draw filled area
      ctx.beginPath();
      ctx.moveTo(0, yOffset + bandHeight);
      for (let i = 0; i < data.length; i++) {
        const x = i * xScale;
        const y = yOffset + bandHeight - data[i] * bandHeight * 0.9;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, yOffset + bandHeight);
      ctx.closePath();
      ctx.fillStyle = color + "30";
      ctx.fill();

      // Draw line
      ctx.beginPath();
      for (let i = 0; i < data.length; i++) {
        const x = i * xScale;
        const y = yOffset + bandHeight - data[i] * bandHeight * 0.9;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // Draw playhead
    if (envelope.duration && envelope.currentTime > 0) {
      const x = (envelope.currentTime / envelope.duration) * width;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
  };

  // Draw spectral features (centroid, flux, onset strength)
  const drawSpectralFeatures = () => {
    const canvas = spectralCanvasRef.current;
    const ctx = clearCanvas(canvas);
    if (!ctx || !canvas) return;

    const { width, height } = canvas;

    if (!envelope.spectralCentroid.length) {
      ctx.fillStyle = "#1a1918";
      ctx.font = "12px monospace";
      ctx.textAlign = "center";
      ctx.fillText("Run Full Analysis to see spectral features", width / 2, height / 2);
      return;
    }

    const dataLength = envelope.spectralCentroid.length;
    const xScale = width / dataLength;

    // Draw spectral centroid (brightness) - cyan
    ctx.beginPath();
    for (let i = 0; i < envelope.spectralCentroid.length; i++) {
      const x = i * xScale;
      const y = height - envelope.spectralCentroid[i] * height * 0.3;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "#00ffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Draw spectral flux (change rate) - magenta
    ctx.beginPath();
    for (let i = 0; i < envelope.spectralFlux.length; i++) {
      const x = i * xScale;
      const y = height - envelope.spectralFlux[i] * height * 0.3 - height * 0.33;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "#ff00ff";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Draw onset strength (transients) - yellow
    ctx.beginPath();
    for (let i = 0; i < envelope.onsetStrength.length; i++) {
      const x = i * xScale;
      const y = height - envelope.onsetStrength[i] * height * 0.3 - height * 0.66;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "#ffff00";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Labels
    ctx.font = "9px monospace";
    ctx.fillStyle = "#00ffff";
    ctx.fillText("Brightness", 4, height - 4);
    ctx.fillStyle = "#ff00ff";
    ctx.fillText("Flux", 4, height * 0.66 - 4);
    ctx.fillStyle = "#ffff00";
    ctx.fillText("Transients", 4, height * 0.33 - 4);

    // Draw playhead
    if (envelope.duration && envelope.currentTime > 0) {
      const x = (envelope.currentTime / envelope.duration) * width;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
  };

  // Redraw frequency bands when data changes
  useEffect(() => {
    drawFrequencyBands();
  }, [envelope.frequencyBands, envelope.currentTime]);

  // Redraw spectral features when data changes
  useEffect(() => {
    drawSpectralFeatures();
  }, [envelope.spectralCentroid, envelope.spectralFlux, envelope.onsetStrength, envelope.currentTime]);

  // Draw SAM Audio separation visualization
  const drawSamAudio = () => {
    const canvas = samCanvasRef.current;
    const ctx = clearCanvas(canvas);
    if (!ctx || !canvas) return;

    const { width, height } = canvas;

    const tracks = envelope.separatedTracks;
    if (tracks.length === 0) {
      ctx.fillStyle = "#1a1918";
      ctx.font = "12px monospace";
      ctx.textAlign = "center";
      ctx.fillText("Run SAM Audio separation to see vocals/music tracks", width / 2, height / 2);
      return;
    }

    const dataLength = tracks[0].curve.length;
    if (dataLength === 0) return;

    const xScale = width / dataLength;
    const trackHeight = height / tracks.length;

    tracks.forEach((track, trackIndex) => {
      const yOffset = trackIndex * trackHeight;
      const trackCenter = yOffset + trackHeight / 2;
      const isSelected = envelope.selectedTrackIndex === trackIndex;
      const isHovered = envelope.hoveredTrackIndex === trackIndex;

      // Draw selection/hover background
      if (isSelected) {
        ctx.fillStyle = track.color + "20";
        ctx.fillRect(0, yOffset, width, trackHeight);
        // Selection border
        ctx.strokeStyle = track.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(1, yOffset + 1, width - 2, trackHeight - 2);
      } else if (isHovered) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
        ctx.fillRect(0, yOffset, width, trackHeight);
      }

      // Draw track label (with selection indicator)
      ctx.fillStyle = isSelected ? "#ffffff" : track.color;
      ctx.font = isSelected ? "bold 10px monospace" : "10px monospace";
      ctx.textAlign = "left";
      ctx.fillText((isSelected ? "▶ " : "") + track.label, 8, yOffset + 14);

      // Draw horizontal center line
      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, trackCenter);
      ctx.lineTo(width, trackCenter);
      ctx.stroke();

      // Draw envelope as filled area
      ctx.beginPath();
      ctx.moveTo(0, trackCenter);
      for (let i = 0; i < track.curve.length; i++) {
        const x = i * xScale;
        const y = trackCenter - track.curve[i] * (trackHeight / 2) * 0.9;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, trackCenter);
      ctx.closePath();
      ctx.fillStyle = track.color + (isSelected ? "60" : "40");  // Higher opacity if selected
      ctx.fill();

      // Draw envelope line
      ctx.beginPath();
      for (let i = 0; i < track.curve.length; i++) {
        const x = i * xScale;
        const y = trackCenter - track.curve[i] * (trackHeight / 2) * 0.9;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = track.color;
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.stroke();
    });

    // Draw playhead
    if (envelope.duration && envelope.currentTime > 0) {
      const x = (envelope.currentTime / envelope.duration) * width;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
  };

  // Redraw SAM Audio when tracks or selection changes
  useEffect(() => {
    drawSamAudio();
  }, [envelope.separatedTracks, envelope.currentTime, envelope.selectedTrackIndex, envelope.hoveredTrackIndex]);

  // Unified play/pause with spectrogram (handles both main and isolated audio)
  const handlePlay = async () => {
    if (envelope.playingIsolated && isolatedAudioRef.current) {
      // Playing isolated audio
      isolatedAudioRef.current.play();
      setEnvelope({ isPlaying: true });
    } else if (audioRef.current) {
      // Playing main audio
      if (!audioContextRef.current) await initAudio();
      if (audioContextRef.current?.state === "suspended") await audioContextRef.current.resume();
      audioRef.current.play();
      setEnvelope({ isPlaying: true });
      drawSpectrogram();
    }
  };

  const handlePause = () => {
    if (envelope.playingIsolated && isolatedAudioRef.current) {
      isolatedAudioRef.current.pause();
    }
    if (audioRef.current) audioRef.current.pause();
    setEnvelope({ isPlaying: false });
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
  };

  // Seek to position when clicking on timeline (works with canvas or div)
  const handleTimelineClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!envelope.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    const newTime = percent * envelope.duration;

    // Sync both audio elements
    if (audioRef.current) audioRef.current.currentTime = newTime;
    if (isolatedAudioRef.current) isolatedAudioRef.current.currentTime = newTime;
    setEnvelope({ currentTime: newTime });
  };

  return (
    <div className="space-y-6">
      <SectionTitle>Audio Analysis</SectionTitle>

      <div className="grid lg:grid-cols-[280px,1fr] gap-6">
        {/* Left Column: Controls */}
        <div className="space-y-4">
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
              {/* Hidden audio element */}
              <audio
                ref={audioRef}
                src={envelope.audioBase64}
                onTimeUpdate={(e) => {
                  setEnvelope({ currentTime: e.currentTarget.currentTime });
                  // Sync isolated audio if playing
                  if (!envelope.playingIsolated && isolatedAudioRef.current) {
                    isolatedAudioRef.current.currentTime = e.currentTarget.currentTime;
                  }
                }}
                onLoadedMetadata={(e) => setEnvelope({ duration: e.currentTarget.duration })}
                onPlay={() => { setEnvelope({ isPlaying: true }); drawSpectrogram(); }}
                onPause={() => { setEnvelope({ isPlaying: false }); if (animationRef.current) cancelAnimationFrame(animationRef.current); }}
                onEnded={handlePause}
                style={{ display: "none" }}
              />
              {/* Hidden isolated audio element for solo playback */}
              <audio
                ref={isolatedAudioRef}
                onTimeUpdate={(e) => {
                  if (envelope.playingIsolated) {
                    setEnvelope({ currentTime: e.currentTarget.currentTime });
                  }
                }}
                onEnded={() => {
                  setEnvelope({ playingIsolated: false, isPlaying: false });
                }}
                style={{ display: "none" }}
              />

              {/* Play/Pause Button */}
              <button
                onClick={envelope.isPlaying ? handlePause : handlePlay}
                className="w-full py-3 border border-[#c9a227]/50 text-[11px] tracking-[0.2em] uppercase text-[#c9a227] hover:bg-[#c9a227]/10"
              >
                {envelope.isPlaying ? "⏸ Pause" : "▶ Play"}
              </button>

              {/* Time Display */}
              <div className="flex justify-between text-[10px] text-[#5a5550]">
                <span>{envelope.currentTime.toFixed(1)}s</span>
                <span>{envelope.duration?.toFixed(1)}s</span>
              </div>

              {/* Analysis Buttons */}
              <div className="space-y-2">
                <ActionButton onClick={handleAnalyze} loading={envelope.isAnalyzing}>
                  Analyze Envelope
                </ActionButton>
                <ActionButton onClick={handleSeparate} loading={envelope.isSeparating}>
                  Separate Sources
                </ActionButton>
                <button
                  onClick={handleFullDynamics}
                  disabled={envelope.isAnalyzingDynamics || envelope.isSeparating}
                  className={`w-full py-3 text-[11px] tracking-[0.3em] uppercase transition-all duration-300 ${
                    envelope.isAnalyzingDynamics || envelope.isSeparating
                      ? "border border-[#18171a] text-[#3d3a38] cursor-not-allowed"
                      : "border border-purple-500/50 text-purple-400 hover:border-purple-500 hover:bg-purple-500/10"
                  }`}
                >
                  {envelope.isAnalyzingDynamics || envelope.isSeparating ? "Full Analysis..." : "Full Analysis + Separation"}
                </button>
              </div>

              {/* Stats */}
              {envelope.energyCurve.length > 0 && (
                <div className="border border-[#18171a] p-3 bg-[#08080a] space-y-1 text-[10px]">
                  <div className="flex justify-between">
                    <span className="text-[#5a5550]">BPM:</span>
                    <span className="text-[#c9a227]">{envelope.bpm?.toFixed(0) || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5a5550]">Beats:</span>
                    <span className="text-[#c9a227]">{envelope.beats.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5a5550]">Frames:</span>
                    <span className="text-[#c9a227]">{envelope.frameEnergies.length}</span>
                  </div>
                </div>
              )}

              {/* Export FPS */}
              <div>
                <FieldLabel>Export FPS</FieldLabel>
                <select
                  value={envelope.targetFps}
                  onChange={(e) => setEnvelope({ targetFps: Number(e.target.value) })}
                  className="w-full bg-[#0c0c0e] border border-[#18171a] px-3 py-2 text-[10px] text-[#b0a890]"
                >
                  <option value={16}>16 fps</option>
                  <option value={24}>24 fps</option>
                  <option value={30}>30 fps</option>
                  <option value={60}>60 fps</option>
                </select>
              </div>

              {/* Export */}
              {envelope.frameEnergies.length > 0 && (
                <button
                  onClick={handleExport}
                  className="w-full py-2 border border-green-500/30 text-[9px] tracking-[0.2em] uppercase text-green-400 hover:bg-green-500/10"
                >
                  Export JSON
                </button>
              )}

              {/* Display Options */}
              <div className="space-y-2 pt-2 border-t border-[#18171a]">
                <FieldLabel>Display</FieldLabel>
                <label className="flex items-center gap-2 text-[10px] text-[#807a70] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={envelope.showEnergy}
                    onChange={(e) => setEnvelope({ showEnergy: e.target.checked })}
                    className="accent-[#c9a227]"
                  />
                  RMS Energy
                </label>
                <label className="flex items-center gap-2 text-[10px] text-[#807a70] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={envelope.showPeak}
                    onChange={(e) => setEnvelope({ showPeak: e.target.checked })}
                    className="accent-[#c9a227]"
                  />
                  Peak Envelope
                </label>
                <label className="flex items-center gap-2 text-[10px] text-[#807a70] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={envelope.showBeats}
                    onChange={(e) => setEnvelope({ showBeats: e.target.checked })}
                    className="accent-[#c9a227]"
                  />
                  Beat Markers
                </label>
              </div>
            </>
          )}
        </div>

        {/* Right Column: Stacked Visualizations with Synced Timeline */}
        <div className="space-y-1">
          {/* Envelope Chart */}
          <div className="relative border border-[#18171a] bg-[#08080a]">
            <div className="absolute top-2 left-3 text-[9px] tracking-wider uppercase text-[#5a5550] z-10">
              Envelope (RMS + HPSS)
            </div>
            <canvas
              ref={canvasRef}
              width={800}
              height={150}
              className="w-full"
              style={{ imageRendering: "pixelated" }}
              onClick={handleTimelineClick}
            />
            {/* Playhead overlay */}
            {envelope.duration && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/80 pointer-events-none z-20"
                style={{ left: `${playheadPercent}%` }}
              />
            )}
          </div>

          {/* Source Separation Chart - Interactive */}
          <div className="relative border border-[#18171a] bg-[#08080a]">
            <div className="absolute top-2 left-3 text-[9px] tracking-wider uppercase text-[#5a5550] z-10">
              Source Separation (Click to select track)
            </div>
            <canvas
              ref={samCanvasRef}
              width={800}
              height={160}
              className="w-full cursor-pointer"
              style={{ imageRendering: "pixelated" }}
              onClick={handleSamCanvasClick}
              onMouseMove={handleSamCanvasHover}
              onMouseLeave={() => setEnvelope({ hoveredTrackIndex: null })}
            />
            {/* Playhead overlay */}
            {envelope.duration && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/80 pointer-events-none z-20"
                style={{ left: `${playheadPercent}%` }}
              />
            )}
          </div>

          {/* Selected Track Detail */}
          {envelope.selectedTrackIndex !== null && envelope.separatedTracks[envelope.selectedTrackIndex] && (
            <div className="border border-[#18171a] bg-[#08080a] p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded"
                    style={{ backgroundColor: envelope.separatedTracks[envelope.selectedTrackIndex].color }}
                  />
                  <span className="text-[11px] tracking-wider uppercase text-white">
                    {envelope.separatedTracks[envelope.selectedTrackIndex].label}
                  </span>
                </div>
                <button
                  onClick={() => setEnvelope({ selectedTrackIndex: null })}
                  className="text-[9px] text-[#5a5550] hover:text-white"
                >
                  ✕ Close
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 text-[9px]">
                <div className="text-center p-2 bg-[#0a0a0c] rounded">
                  <div className="text-[#5a5550] mb-1">Peak</div>
                  <div className="text-[#c9a227]">
                    {(Math.max(...envelope.separatedTracks[envelope.selectedTrackIndex].curve) * 100).toFixed(0)}%
                  </div>
                </div>
                <div className="text-center p-2 bg-[#0a0a0c] rounded">
                  <div className="text-[#5a5550] mb-1">Avg</div>
                  <div className="text-[#c9a227]">
                    {(envelope.separatedTracks[envelope.selectedTrackIndex].curve.reduce((a, b) => a + b, 0) /
                      envelope.separatedTracks[envelope.selectedTrackIndex].curve.length * 100).toFixed(0)}%
                  </div>
                </div>
                <div className="text-center p-2 bg-[#0a0a0c] rounded">
                  <div className="text-[#5a5550] mb-1">Current</div>
                  <div className="text-[#c9a227]">
                    {envelope.duration && envelope.currentTime > 0
                      ? (envelope.separatedTracks[envelope.selectedTrackIndex].curve[
                          Math.floor((envelope.currentTime / envelope.duration) *
                            envelope.separatedTracks[envelope.selectedTrackIndex].curve.length)
                        ] * 100 || 0).toFixed(0) + "%"
                      : "—"}
                  </div>
                </div>
                <div className="text-center p-2 bg-[#0a0a0c] rounded">
                  <div className="text-[#5a5550] mb-1">Frames</div>
                  <div className="text-[#c9a227]">
                    {envelope.separatedTracks[envelope.selectedTrackIndex].curve.length}
                  </div>
                </div>
              </div>
              {/* Solo Button */}
              {envelope.separatedTracks[envelope.selectedTrackIndex]?.audioBase64 && (
                <button
                  onClick={() => toggleIsolatedPlayback(!envelope.playingIsolated)}
                  className={`w-full mt-3 py-2.5 text-[10px] tracking-[0.3em] uppercase transition-all duration-200 ${
                    envelope.playingIsolated
                      ? "border-2 border-[#c9a227] text-[#c9a227] bg-[#c9a227]/10"
                      : "border border-[#3d3a38] text-[#5a5550] hover:border-[#c9a227]/50 hover:text-[#c9a227]"
                  }`}
                >
                  {envelope.playingIsolated ? "◼ Stop Solo" : "♪ Solo Track"}
                </button>
              )}
              {!envelope.separatedTracks[envelope.selectedTrackIndex]?.audioBase64 && (
                <div className="mt-3 py-2 text-center text-[9px] text-[#3d3a38] border border-dashed border-[#1a1918]">
                  Solo playback unavailable — re-run source separation
                </div>
              )}
            </div>
          )}

          {/* Frequency Bands Chart */}
          <div className="relative border border-[#18171a] bg-[#08080a]">
            <div className="absolute top-2 left-3 text-[9px] tracking-wider uppercase text-[#5a5550] z-10">
              Frequency Bands (Sub-Bass → Brilliance)
            </div>
            <canvas
              ref={bandsCanvasRef}
              width={800}
              height={140}
              className="w-full"
              style={{ imageRendering: "pixelated" }}
              onClick={handleTimelineClick}
            />
            {/* Playhead overlay */}
            {envelope.duration && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/80 pointer-events-none z-20"
                style={{ left: `${playheadPercent}%` }}
              />
            )}
          </div>

          {/* Spectral Features Chart */}
          <div className="relative border border-[#18171a] bg-[#08080a]">
            <div className="absolute top-2 left-3 text-[9px] tracking-wider uppercase text-[#5a5550] z-10">
              Spectral Features (Brightness / Flux / Transients)
            </div>
            <canvas
              ref={spectralCanvasRef}
              width={800}
              height={100}
              className="w-full"
              style={{ imageRendering: "pixelated" }}
              onClick={handleTimelineClick}
            />
            {/* Playhead overlay */}
            {envelope.duration && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/80 pointer-events-none z-20"
                style={{ left: `${playheadPercent}%` }}
              />
            )}
          </div>

          {/* Spectrogram Chart */}
          <div className="relative border border-[#18171a] bg-[#08080a]">
            <div className="absolute top-2 left-3 text-[9px] tracking-wider uppercase text-[#5a5550] z-10">
              Spectrogram (Real-time Frequency)
            </div>
            <canvas
              ref={spectrogramCanvasRef}
              width={800}
              height={150}
              className="w-full"
              style={{ imageRendering: "pixelated" }}
            />
          </div>

          {/* Timeline Scrubber */}
          {envelope.duration && (
            <div
              className="h-6 bg-[#08080a] border border-[#18171a] cursor-pointer relative"
              onClick={handleTimelineClick}
            >
              {/* Progress bar */}
              <div
                className="absolute top-0 left-0 bottom-0 bg-[#c9a227]/20"
                style={{ width: `${playheadPercent}%` }}
              />
              {/* Beat markers */}
              {envelope.beats.map((beat, i) => (
                <div
                  key={i}
                  className="absolute top-0 bottom-0 w-px bg-red-500/50"
                  style={{ left: `${(beat / envelope.duration!) * 100}%` }}
                />
              ))}
              {/* Playhead */}
              <div
                className="absolute top-0 bottom-0 w-1 bg-[#c9a227]"
                style={{ left: `${playheadPercent}%`, transform: "translateX(-50%)" }}
              />
              {/* Time labels */}
              <div className="absolute inset-0 flex justify-between items-center px-2 text-[8px] text-[#5a5550] pointer-events-none">
                <span>0:00</span>
                <span>{Math.floor(envelope.duration / 60)}:{(envelope.duration % 60).toFixed(0).padStart(2, "0")}</span>
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="flex flex-wrap gap-3 text-[8px] tracking-wider uppercase pt-2">
            {/* Envelope */}
            <div className="flex items-center gap-1">
              <div className="w-3 h-1.5 bg-[#c9a227]" />
              <span className="text-[#5a5550]">RMS</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-1.5 bg-blue-500/50" />
              <span className="text-[#5a5550]">Harmonic</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-1.5 bg-orange-500/50" />
              <span className="text-[#5a5550]">Percussive</span>
            </div>
            <div className="w-px h-3 bg-[#2a2825]" />
            {/* Sources */}
            <div className="flex items-center gap-1">
              <div className="w-3 h-1.5 bg-green-500" />
              <span className="text-[#5a5550]">Vocals</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-1.5 bg-purple-500" />
              <span className="text-[#5a5550]">Music</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-1.5 bg-orange-500" />
              <span className="text-[#5a5550]">Drums</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-1.5 bg-blue-500" />
              <span className="text-[#5a5550]">Bass</span>
            </div>
            <div className="w-px h-3 bg-[#2a2825]" />
            {/* Spectral */}
            <div className="flex items-center gap-1">
              <div className="w-3 h-1.5 bg-cyan-400" />
              <span className="text-[#5a5550]">Brightness</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-1.5 bg-fuchsia-500" />
              <span className="text-[#5a5550]">Flux</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-1.5 bg-yellow-400" />
              <span className="text-[#5a5550]">Transients</span>
            </div>
          </div>

          {/* Audio-Reactive Export Panel */}
          {envelope.reactiveExportReady && (
            <div className="border border-purple-500/30 bg-purple-950/20 p-4 mt-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] tracking-wider uppercase text-purple-400">
                  Audio-Reactive Export for Wan
                </span>
                <span className="text-[9px] text-purple-400/60">
                  {envelope.frameEnergies.length} frames @ {envelope.targetFps}fps
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[9px] mb-3">
                <div className="text-center p-2 bg-[#0a0a0c] rounded">
                  <div className="text-[#5a5550] mb-1">BPM</div>
                  <div className="text-purple-400">{envelope.bpm?.toFixed(0) || "—"}</div>
                </div>
                <div className="text-center p-2 bg-[#0a0a0c] rounded">
                  <div className="text-[#5a5550] mb-1">Beats</div>
                  <div className="text-purple-400">{envelope.beats.length}</div>
                </div>
                <div className="text-center p-2 bg-[#0a0a0c] rounded">
                  <div className="text-[#5a5550] mb-1">Duration</div>
                  <div className="text-purple-400">{envelope.duration?.toFixed(1)}s</div>
                </div>
              </div>
              <p className="text-[9px] text-[#5a5550] mb-3">
                Export audio dynamics for Wan video generation. Data includes RMS, HPSS, spectral features,
                frequency bands, beats, and source separation curves.
              </p>
              <button
                onClick={handleExport}
                className="w-full py-2 border border-purple-500/50 text-[10px] tracking-[0.2em] uppercase text-purple-400 hover:bg-purple-500/10 hover:border-purple-500"
              >
                Export Reactive JSON
              </button>
            </div>
          )}
        </div>
      </div>

      {envelope.error && <ErrorDisplay message={envelope.error} />}
    </div>
  );
}
