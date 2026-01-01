import { useRef, useEffect, useState, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useAppStore } from "../../store";
import {
  SectionTitle,
  FieldLabel,
  ActionButton,
  ErrorDisplay,
  getErrorMessage,
} from "../common";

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
  const animationFrameRef = useRef<number | null>(null);

  // Optimized drawing loop
  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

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

    // Draw path
    if (telemetryData.length > 0) {
      ctx.strokeStyle = "#c9a227";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      
      const first = telemetryData[0];
      ctx.moveTo(first.x * canvas.width, first.y * canvas.height);
      
      // Simplify path for rendering performance if needed (omitted for now as count < 10k)
      for (let i = 1; i < telemetryData.length; i++) {
        const point = telemetryData[i];
        ctx.lineTo(point.x * canvas.width, point.y * canvas.height);
      }
      ctx.stroke();

      // Start Point
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(first.x * canvas.width, first.y * canvas.height, 3, 0, Math.PI * 2);
      ctx.fill();

      // End Point
      const last = telemetryData[telemetryData.length - 1];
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
  useEffect(() => {
    if (isRecordingTelemetry) {
      const animate = () => {
        drawCanvas();
        animationFrameRef.current = requestAnimationFrame(animate);
      };
      animate();
    } else {
      drawCanvas();
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isRecordingTelemetry, drawCanvas]);

  // Handle Input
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

    // Use functional state update for atomicity
    setLocalMusic({
      telemetryData: [...telemetryData, { x: cx, y: cy, t }],
    });
  };

  const toggleRecording = () => {
    setLocalMusic({ isRecordingTelemetry: !isRecordingTelemetry });
    if (!isRecordingTelemetry) {
        setLocalMusic({ telemetryData: [] }); // Clear on start
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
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
        setLocalMusic({ result: response.audio_url, isLoading: false });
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
                  onClick={() => setLocalMusic({ telemetryData: [] })}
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
                 {/* Simple Visualization */}
                 <div className="flex gap-1 items-end h-16 w-full justify-center px-4">
                    {[...Array(30)].map((_, i) => (
                        <div 
                            key={i} 
                            className="w-1.5 bg-[#c9a227]" 
                            style={{ 
                                height: `${20 + Math.random() * 80}%`, 
                                opacity: 0.3 + Math.random() * 0.7 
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
