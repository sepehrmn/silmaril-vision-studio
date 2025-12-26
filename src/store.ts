import { create } from "zustand";

// ============================================================================
// Types
// ============================================================================

export type TabType =
  | "generate"
  | "edit"
  | "layers"
  | "depth"
  | "splat"
  | "music"
  | "lyrics"
  | "volumetric"
  | "wan"
  | "spectrogram"
  | "envelope"
  | "kandinsky";

// Panel States
interface GeneratePanelState {
  prompt: string;
  imageSize: string;
  quality: string;
  result: string | null;
  error: string | null;
}

interface EditPanelState {
  prompt: string;
  imageUrl: string;
  previewUrl: string | null;
  quality: string;
  result: string | null;
  error: string | null;
}

interface LayersPanelState {
  imageUrl: string;
  previewUrl: string | null;
  numLayers: number;
  result: Array<{ url: string; label: string }> | null;
  error: string | null;
}

interface DepthPanelState {
  imageUrl: string;
  previewUrl: string | null;
  result: string | null;
  error: string | null;
}

export interface TextPlacement {
  id: string;
  text: string;
  position: { x: number; y: number; z: number };
  style: {
    fontSize: number;
    color: string;
    fontWeight: number;
  };
  startTime: number;
  endTime: number;
}

interface SplatPanelState {
  imageUrl: string;
  previewUrl: string | null;
  plyBase64: string | null;
  plyUrl: string | null;
  fileSizeMB: number | null;
  textPlacements: TextPlacement[];
  error: string | null;
}

interface MusicPanelState {
  prompt: string;
  lyrics: string;
  duration: number;
  mode: "simple" | "lyrics";
  result: string | null;
  error: string | null;
}

interface LyricVideoPanelState {
  audioUrl: string | null;
  audioBase64: string | null;
  audioFilename: string;
  backgroundUrl: string | null;
  transcription: { text: string; words: Array<{ word: string; start: number; end: number }> } | null;
  error: string | null;
}

// Video Models - includes Wan, LTX-2, Kandinsky-5
export type VideoModel =
  | "wan21-t2v"
  | "wan21-vace"
  | "wan21-control"
  | "wan22-ti2v"
  | "ltx-2"
  | "ltx-13b"
  | "kandinsky-5-video";

export type WanControlType = "depth" | "canny" | "pose" | "mlsd";
export type WanResolution = "480p" | "720p" | "1080p" | "4k";
export type WanFrameCount = 17 | 33 | 49 | 65 | 81 | 129;

// Audio reactivity for video generation
export interface AudioReactivity {
  enabled: boolean;
  audioUrl: string | null;
  audioBase64: string | null;
  audioFilename: string;
  beatTimestamps: number[];
  amplitudeProfile: number[];
  reactivityStrength: number;
  bpm: number | null;
}

// Advanced audio analysis (SAM Audio, Chromagram, HPSS)
export type AudioSeparationTrack = "vocals" | "drums" | "bass" | "other" | "harmonic" | "percussive";

export interface AudioAnalysis {
  // Beat/tempo analysis
  beats: number[];
  bpm: number | null;
  downbeats: number[];

  // Chromagram (12 pitch classes over time)
  chromagram: number[][] | null; // [time][12 chroma bins]
  keySignature: string | null; // e.g., "C major", "A minor"
  chordProgression: Array<{ time: number; chord: string }>;

  // HPSS (Harmonic-Percussive Source Separation)
  harmonicAmplitude: number[];
  percussiveAmplitude: number[];

  // SAM Audio source separation
  separatedTracks: Record<AudioSeparationTrack, {
    url: string | null;
    amplitude: number[];
  }>;

  // Frequency band energy over time
  bandEnergy: {
    subBass: number[];    // 20-60 Hz
    bass: number[];       // 60-250 Hz
    lowMid: number[];     // 250-500 Hz
    mid: number[];        // 500-2000 Hz
    highMid: number[];    // 2000-4000 Hz
    presence: number[];   // 4000-6000 Hz
    brilliance: number[]; // 6000-20000 Hz
  };

  // Onset detection
  onsets: number[];

  // RMS energy envelope
  rmsEnvelope: number[];
}

// Audio-reactive mapping: which audio feature controls what visual parameter
export type ReactiveTarget =
  | "controlStrength"      // ControlNet strength
  | "guidanceScale"        // CFG scale
  | "motionIntensity"      // Motion amount
  | "colorShift"           // Hue/saturation shift
  | "zoomPulse"            // Camera zoom
  | "panDirection"         // Camera pan
  | "noiseVariation";      // Noise seed variation

export interface AudioReactiveMapping {
  source: "amplitude" | "beats" | "harmonic" | "percussive" | "bass" | "vocals" | "drums" | "chromaEnergy";
  target: ReactiveTarget;
  strength: number; // 0-1
  invert: boolean;
  smoothing: number; // 0-1, temporal smoothing
}

export const VIDEO_MODEL_INFO: Record<VideoModel, {
  name: string;
  description: string;
  supportsImage: boolean;
  supportsControl: boolean;
  supportsAudio: boolean;
  maxResolution: WanResolution;
  provider: "local" | "cloud";
}> = {
  "wan21-t2v": {
    name: "Wan 2.1 T2V",
    description: "1.3B - Text to Video",
    supportsImage: false,
    supportsControl: false,
    supportsAudio: false,
    maxResolution: "720p",
    provider: "local",
  },
  "wan21-vace": {
    name: "Wan 2.1 VACE",
    description: "1.3B - All-in-one (R2V, V2V, Controls)",
    supportsImage: true,
    supportsControl: true,
    supportsAudio: false,
    maxResolution: "480p",
    provider: "local",
  },
  "wan21-control": {
    name: "Wan 2.1 Control",
    description: "1.3B - Fun Control (Depth/Pose/Canny)",
    supportsImage: true,
    supportsControl: true,
    supportsAudio: false,
    maxResolution: "720p",
    provider: "local",
  },
  "wan22-ti2v": {
    name: "Wan 2.2 TI2V",
    description: "5B - Text+Image to Video (Best Quality)",
    supportsImage: true,
    supportsControl: false,
    supportsAudio: false,
    maxResolution: "720p",
    provider: "local",
  },
  "ltx-2": {
    name: "LTX-2",
    description: "4K@50fps with Audio - Lightricks",
    supportsImage: true,
    supportsControl: true,
    supportsAudio: true,
    maxResolution: "4k",
    provider: "local",
  },
  "ltx-13b": {
    name: "LTX-Video 13B",
    description: "13B - Fastest High Quality",
    supportsImage: true,
    supportsControl: false,
    supportsAudio: true,
    maxResolution: "1080p",
    provider: "local",
  },
  "kandinsky-5-video": {
    name: "Kandinsky 5 Video",
    description: "Video generation with MPS",
    supportsImage: true,
    supportsControl: false,
    supportsAudio: false,
    maxResolution: "720p",
    provider: "local",
  },
};

interface WanPanelState {
  model: VideoModel;
  prompt: string;
  negativePrompt: string;
  imageUrl: string;
  previewUrl: string | null;
  controlType: WanControlType;
  controlImageUrl: string | null;
  controlPreviewUrl: string | null;
  controlStrength: number;
  resolution: WanResolution;
  frameCount: WanFrameCount;
  samplingSteps: number;
  guidanceScale: number;
  seed: number | null;
  // Audio reactivity
  audioReactivity: AudioReactivity;
  // Advanced audio analysis
  audioAnalysis: AudioAnalysis | null;
  audioReactiveMappings: AudioReactiveMapping[];
  // Processing
  processingStep: "idle" | "extracting" | "analyzing" | "separating" | "generating" | "encoding";
  progress: number;
  videoUrl: string | null;
  videoBase64: string | null;
  error: string | null;
}

export type SpectrogramColorScheme = "viridis" | "magma" | "inferno" | "plasma" | "cool" | "warm";
export type SpectrogramScale = "linear" | "logarithmic" | "mel";

export interface FrequencyBand {
  name: string;
  minFreq: number;
  maxFreq: number;
  color: string;
  amplitude: number;
}

interface SpectrogramPanelState {
  audioUrl: string | null;
  audioBase64: string | null;
  audioFilename: string;
  duration: number | null;
  sampleRate: number | null;
  colorScheme: SpectrogramColorScheme;
  scale: SpectrogramScale;
  fftSize: number;
  smoothing: number;
  minDecibels: number;
  maxDecibels: number;
  bands: FrequencyBand[];
  showBands: boolean;
  isPlaying: boolean;
  currentTime: number;
  error: string | null;
}

// Envelope/Waveform Panel - Total audio intensity over time
// This is the key visualization for audio-reactive content
export type EnvelopeDisplayMode = "waveform" | "rms" | "peak" | "combined";

export interface EnvelopeMarker {
  time: number;       // seconds
  label: string;
  type: "beat" | "onset" | "section" | "custom";
  color: string;
}

export interface EnvelopeRegion {
  startTime: number;
  endTime: number;
  label: string;
  intensity: number;  // 0-1, average intensity in this region
  type: "intro" | "verse" | "chorus" | "bridge" | "drop" | "outro" | "custom";
}

interface EnvelopePanelState {
  audioUrl: string | null;
  audioBase64: string | null;
  audioFilename: string;
  duration: number | null;
  sampleRate: number | null;

  // Display settings
  displayMode: EnvelopeDisplayMode;
  showWaveform: boolean;
  showRmsEnvelope: boolean;
  showPeakEnvelope: boolean;
  showBeats: boolean;
  showOnsets: boolean;

  // Envelope data (computed from audio)
  waveformData: number[];        // Raw waveform samples (downsampled for display)
  rmsEnvelope: number[];         // RMS energy over time (0-1)
  peakEnvelope: number[];        // Peak amplitude over time (0-1)
  harmonicEnvelope: number[];    // Harmonic content intensity
  percussiveEnvelope: number[];  // Percussive content intensity

  // Beat/onset markers
  beats: number[];               // Beat timestamps in seconds
  onsets: number[];              // Onset timestamps (any sound start)
  bpm: number | null;

  // User-defined regions for mapping to video segments
  markers: EnvelopeMarker[];
  regions: EnvelopeRegion[];

  // Playback
  isPlaying: boolean;
  currentTime: number;
  zoomLevel: number;             // 1 = fit to view, higher = zoomed in
  scrollPosition: number;        // 0-1, position in scrollable view

  // Export settings for video generation
  exportFps: number;             // Target video FPS for envelope export
  exportedFrameEnergies: number[]; // Per-frame energy values for video sync

  error: string | null;
}

interface KandinskyPanelState {
  prompt: string;
  negativePrompt: string;
  width: number;
  height: number;
  steps: number;
  mode: "image" | "video";
  result: string | null;
  error: string | null;
}

interface AppState {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;

  generate: GeneratePanelState;
  setGenerate: (state: Partial<GeneratePanelState>) => void;

  edit: EditPanelState;
  setEdit: (state: Partial<EditPanelState>) => void;

  layers: LayersPanelState;
  setLayers: (state: Partial<LayersPanelState>) => void;

  depth: DepthPanelState;
  setDepth: (state: Partial<DepthPanelState>) => void;

  splat: SplatPanelState;
  setSplat: (state: Partial<SplatPanelState>) => void;

  music: MusicPanelState;
  setMusic: (state: Partial<MusicPanelState>) => void;

  lyricVideo: LyricVideoPanelState;
  setLyricVideo: (state: Partial<LyricVideoPanelState>) => void;

  wan: WanPanelState;
  setWan: (state: Partial<WanPanelState>) => void;

  spectrogram: SpectrogramPanelState;
  setSpectrogram: (state: Partial<SpectrogramPanelState>) => void;

  envelope: EnvelopePanelState;
  setEnvelope: (state: Partial<EnvelopePanelState>) => void;

  kandinsky: KandinskyPanelState;
  setKandinsky: (state: Partial<KandinskyPanelState>) => void;
}

// ============================================================================
// Default States
// ============================================================================

const defaultFrequencyBands: FrequencyBand[] = [
  { name: "Sub Bass", minFreq: 20, maxFreq: 60, color: "#ff0040", amplitude: 0 },
  { name: "Bass", minFreq: 60, maxFreq: 250, color: "#ff4000", amplitude: 0 },
  { name: "Low Mid", minFreq: 250, maxFreq: 500, color: "#ff8000", amplitude: 0 },
  { name: "Mid", minFreq: 500, maxFreq: 2000, color: "#ffff00", amplitude: 0 },
  { name: "High Mid", minFreq: 2000, maxFreq: 4000, color: "#80ff00", amplitude: 0 },
  { name: "Presence", minFreq: 4000, maxFreq: 6000, color: "#00ff80", amplitude: 0 },
  { name: "Brilliance", minFreq: 6000, maxFreq: 20000, color: "#00ffff", amplitude: 0 },
];

// ============================================================================
// Store
// ============================================================================

export const useAppStore = create<AppState>((set) => ({
  activeTab: "generate",
  setActiveTab: (tab) => set({ activeTab: tab }),

  generate: {
    prompt: "",
    imageSize: "square_hd",
    quality: "hd",
    result: null,
    error: null,
  },
  setGenerate: (state) => set((prev) => ({ generate: { ...prev.generate, ...state } })),

  edit: {
    prompt: "",
    imageUrl: "",
    previewUrl: null,
    quality: "hd",
    result: null,
    error: null,
  },
  setEdit: (state) => set((prev) => ({ edit: { ...prev.edit, ...state } })),

  layers: {
    imageUrl: "",
    previewUrl: null,
    numLayers: 4,
    result: null,
    error: null,
  },
  setLayers: (state) => set((prev) => ({ layers: { ...prev.layers, ...state } })),

  depth: {
    imageUrl: "",
    previewUrl: null,
    result: null,
    error: null,
  },
  setDepth: (state) => set((prev) => ({ depth: { ...prev.depth, ...state } })),

  splat: {
    imageUrl: "",
    previewUrl: null,
    plyBase64: null,
    plyUrl: null,
    fileSizeMB: null,
    textPlacements: [],
    error: null,
  },
  setSplat: (state) => set((prev) => ({ splat: { ...prev.splat, ...state } })),

  music: {
    prompt: "",
    lyrics: "",
    duration: 60,
    mode: "simple",
    result: null,
    error: null,
  },
  setMusic: (state) => set((prev) => ({ music: { ...prev.music, ...state } })),

  lyricVideo: {
    audioUrl: null,
    audioBase64: null,
    audioFilename: "",
    backgroundUrl: null,
    transcription: null,
    error: null,
  },
  setLyricVideo: (state) => set((prev) => ({ lyricVideo: { ...prev.lyricVideo, ...state } })),

  wan: {
    model: "wan21-t2v",
    prompt: "",
    negativePrompt: "",
    imageUrl: "",
    previewUrl: null,
    controlType: "pose",
    controlImageUrl: null,
    controlPreviewUrl: null,
    controlStrength: 0.8,
    resolution: "480p",
    frameCount: 49,
    samplingSteps: 25,
    guidanceScale: 5.0,
    seed: null,
    audioReactivity: {
      enabled: false,
      audioUrl: null,
      audioBase64: null,
      audioFilename: "",
      beatTimestamps: [],
      amplitudeProfile: [],
      reactivityStrength: 0.7,
      bpm: null,
    },
    audioAnalysis: null,
    audioReactiveMappings: [
      { source: "percussive", target: "controlStrength", strength: 0.5, invert: false, smoothing: 0.3 },
      { source: "harmonic", target: "guidanceScale", strength: 0.3, invert: false, smoothing: 0.6 },
    ],
    processingStep: "idle",
    progress: 0,
    videoUrl: null,
    videoBase64: null,
    error: null,
  },
  setWan: (state) => set((prev) => ({ wan: { ...prev.wan, ...state } })),

  spectrogram: {
    audioUrl: null,
    audioBase64: null,
    audioFilename: "",
    duration: null,
    sampleRate: null,
    colorScheme: "viridis",
    scale: "logarithmic",
    fftSize: 2048,
    smoothing: 0.8,
    minDecibels: -90,
    maxDecibels: -10,
    bands: defaultFrequencyBands,
    showBands: true,
    isPlaying: false,
    currentTime: 0,
    error: null,
  },
  setSpectrogram: (state) => set((prev) => ({ spectrogram: { ...prev.spectrogram, ...state } })),

  envelope: {
    audioUrl: null,
    audioBase64: null,
    audioFilename: "",
    duration: null,
    sampleRate: null,
    displayMode: "combined",
    showWaveform: true,
    showRmsEnvelope: true,
    showPeakEnvelope: false,
    showBeats: true,
    showOnsets: false,
    waveformData: [],
    rmsEnvelope: [],
    peakEnvelope: [],
    harmonicEnvelope: [],
    percussiveEnvelope: [],
    beats: [],
    onsets: [],
    bpm: null,
    markers: [],
    regions: [],
    isPlaying: false,
    currentTime: 0,
    zoomLevel: 1,
    scrollPosition: 0,
    exportFps: 24,
    exportedFrameEnergies: [],
    error: null,
  },
  setEnvelope: (state) => set((prev) => ({ envelope: { ...prev.envelope, ...state } })),

  kandinsky: {
    prompt: "",
    negativePrompt: "",
    width: 1024,
    height: 1024,
    steps: 30,
    mode: "image",
    result: null,
    error: null,
  },
  setKandinsky: (state) => set((prev) => ({ kandinsky: { ...prev.kandinsky, ...state } })),
}));
