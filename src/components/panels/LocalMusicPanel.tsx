import { useRef, useEffect, useCallback } from "react";
import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import { useAppStore } from "../../store";
import {
  SectionTitle,
  FieldLabel,
  ActionButton,
  ErrorDisplay,
  getErrorMessage,
} from "../common";

// Pre-generate stable visualization bar heights (avoids re-render jitter)
const VISUALIZATION_BARS = Array.from({ length: 30 }, (_, i) => ({
  height: 20 + ((i * 17 + 7) % 80), // Deterministic pseudo-random
  opacity: 0.3 + ((i * 13 + 3) % 70) / 100,
}));

export function LocalMusicPanel() {
  const localMusic = useAppStore((state) => state.localMusic);
  const setLocalMusic = useAppStore((state) => state.setLocalMusic);
  const {
    prompt,
    duration,
    useTelemetry,
    telemetryData,
    result,
    error,
    isLoading,
    isRecordingTelemetry,
  } = localMusic;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  // Use ref during recording to avoid state updates on every mouse move
  const recordingBufferRef = useRef<{ x: number; y: number; t: number }[]>([]);

  // Cache canvas context on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      ctxRef.current = canvas.getContext("2d");
    }
  }, []);

  // Optimized drawing loop - uses cached context
  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;

    // Clear
    ctx.fillStyle = "#08080a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid
    ctx.strokeStyle = "#18171a";
    ctx.lineWidth = 1;
    ctx.beginPath();
    const gridSize = 40;
    for (let i = 0; i < canvas.width; i += gridSize) {
      ctx.moveTo(i, 0);
      ctx.lineTo(i, canvas.height);
    }
    for (let i = 0; i < canvas.height; i += gridSize) {
      ctx.moveTo(0, i);
      ctx.lineTo(canvas.width, i);
    }
    ctx.stroke();

    // Draw path - use buffer during recording, state otherwise
    const dataSource = isRecordingTelemetry ? recordingBufferRef.current : telemetryData;
    if (dataSource.length > 0) {
      ctx.strokeStyle = "#c9a227";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();

      const first = dataSource[0];
      ctx.moveTo(first.x * canvas.width, first.y * canvas.height);

      // Simplify path for rendering performance if needed (omitted for now as count < 10k)
      for (let i = 1; i < dataSource.length; i++) {
        const point = dataSource[i];
        ctx.lineTo(point.x * canvas.width, point.y * canvas.height);
      }
      ctx.stroke();

      // Start Point
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(first.x * canvas.width, first.y * canvas.height, 3, 0, Math.PI * 2);
      ctx.fill();

      // End Point
      const last = dataSource[dataSource.length - 1];
      ctx.fillStyle = "#c9a227";
      ctx.beginPath();
      ctx.arc(last.x * canvas.width, last.y * canvas.height, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Recording Indicator (blinking)
    if (isRecordingTelemetry) {
      const time = Date.now();
      if (Math.floor(time / 500) % 2 === 0) {
        ctx.fillStyle = "#ff4040";
        ctx.beginPath();
        ctx.arc(canvas.width - 15, 15, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [telemetryData, isRecordingTelemetry]);

  // Request Animation Frame for smooth updates during recording
  // Note: We intentionally exclude drawCanvas from deps to avoid loop re-registration
  useEffect(() => {
    let isActive = true;

    if (isRecordingTelemetry) {
      const animate = () => {
        if (!isActive) return;
        drawCanvas();
        animationFrameRef.current = requestAnimationFrame(animate);
      };
      animate();
    } else {
      drawCanvas();
    }

    return () => {
      isActive = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecordingTelemetry]);

  // Redraw when telemetry data changes (after recording stops)
  useEffect(() => {
    if (!isRecordingTelemetry) {
      drawCanvas();
    }
  }, [telemetryData, isRecordingTelemetry, drawCanvas]);

  // Handle Input - push to ref during recording (no state updates = no re-renders)
  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isRecordingTelemetry) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    // Clamp 0-1
    const cx = Math.max(0, Math.min(1, x));
    const cy = Math.max(0, Math.min(1, y));
    const t = Date.now();

    // Push to buffer ref (no state update = no re-render)
    recordingBufferRef.current.push({ x: cx, y: cy, t });
  };

  const toggleRecording = () => {
    if (isRecordingTelemetry) {
      // Stopping: sync buffer to state
      setLocalMusic({
        isRecordingTelemetry: false,
        telemetryData: [...recordingBufferRef.current],
      });
    } else {
      // Starting: clear buffer and state
      recordingBufferRef.current = [];
      setLocalMusic({ isRecordingTelemetry: true, telemetryData: [] });
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    // Clear previous result immediately to free memory (base64 audio can be 5-7MB)
    setLocalMusic({ isLoading: true, error: null, result: null });

    try {
      const response = await invoke<{ success: boolean; audio_url?: string; error?: string }>(
        "generate_local_music",
        {
          prompt: prompt.trim(),
          duration: Math.max(5, Math.min(300, duration)), // Clamp duration
          telemetry: useTelemetry ? telemetryData : null,
        }
      );

      if (response.success && response.audio_url) {
        // Convert file:// URLs to asset:// for Tauri's asset protocol
        const audioUrl = response.audio_url.startsWith("file://")
          ? convertFileSrc(response.audio_url.replace("file://", ""))
          : response.audio_url;
        setLocalMusic({ result: audioUrl, isLoading: false });
      } else {
        setLocalMusic({
          error: response.error || "Generation failed",
          isLoading: false,
        });
      }
    } catch (err) {
      setLocalMusic({ error: getErrorMessage(err), isLoading: false });
    }
  };

  return (
    <div className="grid lg:grid-cols-[1fr,1.2fr] gap-20">
      <div className="space-y-10">
        <SectionTitle>Local Music Generation</SectionTitle>
        <p className="text-[11px] text-[#5a5550] -mt-6">
          Powered by Tencent SongGeneration (MLX/CoreML) with Human Telemetry
        </p>

        <div>
          <FieldLabel>Prompt</FieldLabel>
          <textarea
            value={prompt}
            onChange={(e) => setLocalMusic({ prompt: e.target.value })}
            placeholder="Describe the music style, mood, instruments..."
            className="w-full h-24 bg-[#0c0c0e] border border-[#18171a] px-4 py-3 text-[12px] leading-relaxed text-[#b0a890] placeholder-[#3d3a38] focus:outline-none focus:border-[#c9a227]/30 resize-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <FieldLabel>Duration (seconds)</FieldLabel>
            <input
              type="range"
              min="10"
              max="180"
              value={duration}
              onChange={(e) => setLocalMusic({ duration: Number(e.target.value) })}
              className="w-full"
            />
            <div className="mt-1 text-[10px] text-[#5a5550] text-right">{duration}s</div>
          </div>
          <div>
            <FieldLabel>Telemetry</FieldLabel>
             <label className="flex items-center gap-2 text-[11px] text-[#b0a890] mt-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useTelemetry}
                onChange={(e) => setLocalMusic({ useTelemetry: e.target.checked })}
                className="accent-[#c9a227]"
              />
              Use Mouse Gestures
            </label>
          </div>
        </div>

        {useTelemetry && (
          <div>
            <div className="flex justify-between items-center mb-2">
              <FieldLabel>Human Telemetry Input</FieldLabel>
              <div className="flex gap-2">
                 <button
                  onClick={toggleRecording}
                  className={`px-3 py-1 text-[9px] tracking-[0.2em] uppercase border transition-colors ${
                    isRecordingTelemetry
                      ? "border-red-500 text-red-400 bg-red-500/10 animate-pulse"
                      : "border-[#18171a] text-[#807a70] hover:text-[#c9a227] hover:border-[#c9a227]/30"
                  }`}
                >
                  {isRecordingTelemetry ? "Stop Rec" : "Record"}
                </button>
                <button
                  onClick={() => {
                    recordingBufferRef.current = [];
                    setLocalMusic({ telemetryData: [] });
                  }}
                  disabled={isRecordingTelemetry}
                  className={`px-3 py-1 text-[9px] tracking-[0.2em] uppercase border border-[#18171a] text-[#807a70] ${isRecordingTelemetry ? "opacity-50 cursor-not-allowed" : "hover:text-red-400"}`}
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="border border-[#18171a] bg-[#000] relative group">
              <canvas
                ref={canvasRef}
                width={600}
                height={240}
                onMouseMove={handleCanvasMouseMove}
                className={`w-full h-auto block ${isRecordingTelemetry ? "cursor-crosshair" : "cursor-default"}`}
              />
               {!isRecordingTelemetry && telemetryData.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <p className="text-[10px] text-[#3d3a38] tracking-widest uppercase">Click Record to Start</p>
                </div>
              )}
            </div>
            <p className="mt-2 text-[10px] text-[#5a5550]">
              Record mouse movements to influence generation dynamics (Y=Pitch, X=Timbre).
            </p>
          </div>
        )}

        <ActionButton onClick={handleGenerate} disabled={!prompt.trim() || isLoading} loading={isLoading}>
          {isLoading ? "Generating Audio..." : "Generate Music"}
        </ActionButton>

        {error && <ErrorDisplay message={error} />}
      </div>

      <div>
        <SectionTitle>Result</SectionTitle>
        <div className="border border-[#18171a] aspect-video flex flex-col items-center justify-center bg-[#08080a] p-10 relative overflow-hidden">
          {result ? (
            <div className="w-full space-y-6 z-10">
              <div className="w-full h-32 flex items-center justify-center bg-[#0c0c0e] border border-[#18171a] relative">
                 {/* Simple Visualization - uses pre-generated stable values */}
                 <div className="flex gap-1 items-end h-16 w-full justify-center px-4">
                    {VISUALIZATION_BARS.map((bar, i) => (
                        <div
                            key={i}
                            className="w-1.5 bg-[#c9a227]"
                            style={{
                                height: `${bar.height}%`,
                                opacity: bar.opacity
                            }}
                        />
                    ))}
                 </div>
              </div>
              
              <audio controls src={result} className="w-full h-8" />
              
              <div className="flex justify-center">
                  <a
                    href={result}
                    download="generated_song.wav"
                    className="px-6 py-2 border border-[#c9a227]/30 text-[10px] tracking-[0.2em] uppercase text-[#c9a227] hover:bg-[#c9a227]/10 transition-colors"
                  >
                    Download WAV
                  </a>
              </div>
            </div>
          ) : (
            <div className="text-center">
                <p className="text-[9px] tracking-[0.3em] uppercase text-[#1a1918]">
                {isLoading ? "Synthesizing..." : "Ready to Generate"}
                </p>
            </div>
          )}
          
          {/* Background Ambient Effect */}
          {isLoading && (
              <div className="absolute inset-0 bg-[#c9a227]/5 animate-pulse" />
          )}
        </div>
      </div>
    </div>
  );
}
