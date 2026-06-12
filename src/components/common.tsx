import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";

// Type declaration for Tauri internals
declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

// Check if running in Tauri
export const isTauri = () => {
  return typeof window !== "undefined" && window.__TAURI_INTERNALS__ !== undefined;
};

// Upload handler with proper error handling
export async function handleFileUpload(
  filters: { name: string; extensions: string[] }[],
  onSuccess: (filePath: string, base64: string, mimeType: string) => void,
  onError?: (error: string) => void
) {
  // Check if we're in Tauri
  if (!isTauri()) {
    onError?.("Run with 'cargo tauri dev' to enable file uploads");
    return;
  }

  try {
    // Use home directory as default to speed up dialog (prevents scanning all volumes)
    const selected = await open({
      multiple: false,
      filters,
      defaultPath: "~",
    });

    if (!selected) return;

    const filePath = typeof selected === "string" ? selected : String(selected);

    const fileData = await readFile(filePath);

    // Convert to base64 using chunked approach (avoids call stack issues and O(n²) concatenation)
    const bytes = new Uint8Array(fileData);
    const chunkSize = 0x8000; // 32KB chunks
    const chunks: string[] = [];
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
      chunks.push(String.fromCharCode(...chunk));
    }
    const base64 = btoa(chunks.join(""));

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
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error("Upload error:", errorMsg);
    onError?.(errorMsg);
  }
}

// ============================================================================
// Navigation Tab
// ============================================================================

export function NavTab({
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
    </button>
  );
}

// ============================================================================
// Shared UI Components
// ============================================================================

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-8 text-[13px] font-light tracking-[0.4em] uppercase text-[#c9a227]">
      {children}
    </h2>
  );
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="block text-[10px] tracking-[0.2em] uppercase text-[#5a5550] mb-2">
      {children}
    </label>
  );
}

export function ActionButton({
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
        w-full py-3 text-[11px] tracking-[0.3em] uppercase
        transition-all duration-300
        ${disabled || loading
          ? "border border-[#18171a] text-[#3d3a38] cursor-not-allowed"
          : "border border-[#c9a227]/50 text-[#c9a227] hover:border-[#c9a227] hover:bg-[#c9a227]/10"
        }
      `}
    >
      {loading ? "Processing..." : children}
    </button>
  );
}

// Simple upload button with original styling
export function UploadButton({
  label,
  filename,
  accept,
  onUpload,
}: {
  label: string;
  filename?: string;
  accept: "image" | "audio" | "video";
  onUpload: (filePath: string, base64: string, mimeType: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  const filters = {
    image: [{ name: "Image", extensions: ["png", "jpg", "jpeg", "webp", "gif"] }],
    audio: [{ name: "Audio", extensions: ["mp3", "wav", "m4a", "flac", "ogg"] }],
    video: [{ name: "Video", extensions: ["mp4", "webm", "mov"] }],
  };

  const handleClick = async () => {
    setError(null);
    try {
      await handleFileUpload(
        filters[accept],
        onUpload,
        (err) => setError(err)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  return (
    <div>
      <button
        onClick={handleClick}
        className="w-full py-3 border border-dashed border-[#2a2825] text-[10px] tracking-[0.2em] uppercase text-[#5a5550] hover:border-[#c9a227]/50 hover:text-[#c9a227]"
      >
        {filename ? filename.split("/").pop() : label}
      </button>
      {error && (
        <p className="mt-1 text-[9px] text-red-400">{error}</p>
      )}
    </div>
  );
}

export function ErrorDisplay({ message }: { message: string }) {
  return (
    <div className="border border-red-900/40 bg-red-950/20 p-4 max-h-48 overflow-y-auto">
      <p className="text-[9px] tracking-[0.15em] uppercase text-red-500 mb-2 font-medium">Error</p>
      <p className="text-[11px] text-red-400 font-mono whitespace-pre-wrap break-all leading-relaxed">
        {message}
      </p>
    </div>
  );
}

// Helper to extract error message from various error types
export function getErrorMessage(err: unknown): string {
  if (typeof err === "string") {
    return err;
  }
  if (err instanceof Error) {
    return err.message;
  }
  if (typeof err === "object" && err !== null) {
    // Tauri sometimes returns { message: string } or similar
    if ("message" in err && typeof (err as { message: unknown }).message === "string") {
      return (err as { message: string }).message;
    }
    // Try to stringify the object
    try {
      return JSON.stringify(err, null, 2);
    } catch {
      return String(err);
    }
  }
  return "An unknown error occurred";
}
