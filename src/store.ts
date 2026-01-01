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
  | "local_music"
  | "video"
  | "dynamics";

// Panel States
export interface GeneratePanelState {
  prompt: string;
  imageSize: string;
  quality: string;
  result: string | null;
  error: string | null;
  isLoading: boolean;
}

export interface EditPanelState {
  prompt: string;
  imageUrl: string;
  previewUrl: string | null;
  quality: string;
  result: string | null;
  error: string | null;
  isLoading: boolean;
}

export interface LayersPanelState {
  imageUrl: string;
  previewUrl: string | null;
  numLayers: number;
  result: Array<{ url: string; label: string }> | null;
  error: string | null;
  isLoading: boolean;
}

export interface DepthPanelState {
  imageUrl: string;
  previewUrl: string | null;
  result: string | null;
  error: string | null;
  isLoading: boolean;
}

export interface TextPlacement {
  id: string;
  text: string;
  position: { x: number; y: number; z: number };
  style: {
    fontSize: number;
    color: string;
    fontWeight: number;
    opacity: number;
  };
  billboard: boolean;
  alwaysOnTop: boolean;
  visible: boolean;
  startTime: number;
  endTime: number;
}

export type TextPlacementPatch = Partial<Omit<TextPlacement, "position" | "style">> & {
  position?: Partial<TextPlacement["position"]>;
  style?: Partial<TextPlacement["style"]>;
};

export interface SplatPanelState {
  imageUrl: string;
  previewUrl: string | null;
  plyBase64: string | null;
  plyUrl: string | null;
  fileSizeMB: number | null;
  textPlacements: TextPlacement[];
  error: string | null;
  successMessage: string | null;
  isLoading: boolean;
}

export interface MusicPanelState {
  prompt: string;
  lyrics: string;
  duration: number;
  mode: "simple" | "lyrics";
  result: string | null;
  error: string | null;
  isLoading: boolean;
}

export interface LocalMusicPanelState {
  prompt: string;
  duration: number;
  useTelemetry: boolean;
  telemetryData: Array<{ x: number; y: number; t: number }>; // Normalized 0-1
  result: string | null; // Path to generated audio
  error: string | null;
  isLoading: boolean;
  isRecordingTelemetry: boolean;
}

// Video Models - includes Wan, LTX-2
export type VideoModel =
  | "wan21-t2v"
  | "wan21-vace"
  | "wan21-control"
  | "wan22-ti2v"
  | "ltx-2"
  | "ltx-13b";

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
};

export interface WanPanelState {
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
  // Loading states (persisted across tab switches)
  isGenerating: boolean;
  isAnalyzing: boolean;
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

export interface SpectrogramPanelState {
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

// Audio Dynamics Panel - Temporal energy analysis for audio-reactive content
// Professional terminology: dynamics = amplitude variation over time
export type DynamicsDisplayMode = "waveform" | "energy" | "peak" | "layered";

export interface DynamicsMarker {
  time: number;
  label: string;
  type: "beat" | "transient" | "section" | "cue";
  color: string;
}

export interface DynamicsRegion {
  startTime: number;
  endTime: number;
  label: string;
  intensity: number;
  type: "intro" | "verse" | "chorus" | "bridge" | "drop" | "outro" | "ambient";
}

export interface DynamicsPanelState {
  audioUrl: string | null;
  audioBase64: string | null;
  audioFilename: string;
  duration: number | null;
  sampleRate: number | null;

  // Display configuration
  displayMode: DynamicsDisplayMode;
  showWaveform: boolean;
  showEnergy: boolean;
  showPeak: boolean;
  showBeats: boolean;
  showTransients: boolean;

  // Computed dynamics data
  waveformData: number[];
  energyCurve: number[];         // RMS energy (renamed for clarity)
  peakCurve: number[];
  harmonicCurve: number[];       // Tonal content
  percussiveCurve: number[];     // Rhythmic content

  // Temporal markers
  beats: number[];
  transients: number[];          // Renamed from onsets
  bpm: number | null;

  // Segmentation
  markers: DynamicsMarker[];
  regions: DynamicsRegion[];

  // Transport
  isPlaying: boolean;
  currentTime: number;
  zoomLevel: number;
  scrollPosition: number;

  // Export
  targetFps: number;
  frameEnergies: number[];

  // SAM Audio source separation
  samAudioEnabled: boolean;
  isSeparating: boolean;
  vocalsCurve: number[];
  musicCurve: number[];
  separatedTracks: Array<{
    label: string;
    curve: number[];
    color: string;
    audioBase64: string | null;  // Playable isolated audio
  }>;

  // Isolated playback
  playingIsolated: boolean;  // True when playing a selected isolated track

  // Interactive track selection
  selectedTrackIndex: number | null;
  hoveredTrackIndex: number | null;

  // Advanced audio dynamics for Wan audio-reactive
  spectralCentroid: number[];      // Brightness/timbre over time (Hz normalized 0-1)
  spectralFlux: number[];          // Rate of spectral change (good for transitions)
  spectralRolloff: number[];       // Frequency below which 85% energy lies
  zeroCrossingRate: number[];      // Roughness/noisiness indicator
  onsetStrength: number[];         // Transient detection strength
  chromagram: number[][];          // 12 pitch classes over time [time][12]

  // Frequency band energy (7 bands over time)
  frequencyBands: {
    subBass: number[];    // 20-60 Hz - for bass drops, rumble
    bass: number[];       // 60-250 Hz - kick drums, bass
    lowMid: number[];     // 250-500 Hz - warmth
    mid: number[];        // 500-2000 Hz - vocals, instruments
    highMid: number[];    // 2000-4000 Hz - presence
    presence: number[];   // 4000-6000 Hz - clarity
    brilliance: number[]; // 6000-20000 Hz - air, shimmer
  };

  // Audio-reactive export
  reactiveExportReady: boolean;

  // Loading states (persisted across tab switches)
  isAnalyzing: boolean;
  isAnalyzingDynamics: boolean;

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
  addSplatText: (placement: TextPlacement) => void;
  updateSplatText: (id: string, patch: TextPlacementPatch) => void;
  removeSplatText: (id: string) => void;
  clearSplatText: () => void;

  music: MusicPanelState;
  setMusic: (state: Partial<MusicPanelState>) => void;

  localMusic: LocalMusicPanelState;
  setLocalMusic: (state: Partial<LocalMusicPanelState>) => void;

  video: WanPanelState;
  setVideo: (state: Partial<WanPanelState>) => void;

  spectrum: SpectrogramPanelState;
  setSpectrum: (state: Partial<SpectrogramPanelState>) => void;

  dynamics: DynamicsPanelState;
  setDynamics: (state: Partial<DynamicsPanelState>) => void;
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
    isLoading: false,
  },
  setGenerate: (state) => set((prev) => ({ generate: { ...prev.generate, ...state } })),

  edit: {
    prompt: "",
    imageUrl: "",
    previewUrl: null,
    quality: "hd",
    result: null,
    error: null,
    isLoading: false,
  },
  setEdit: (state) => set((prev) => ({ edit: { ...prev.edit, ...state } })),

  layers: {
    imageUrl: "",
    previewUrl: null,
    numLayers: 4,
    result: null,
    error: null,
    isLoading: false,
  },
  setLayers: (state) => set((prev) => ({ layers: { ...prev.layers, ...state } })),

  depth: {
    imageUrl: "",
    previewUrl: null,
    result: null,
    error: null,
    isLoading: false,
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
    successMessage: null,
    isLoading: false,
  },
  setSplat: (state) => set((prev) => ({ splat: { ...prev.splat, ...state } })),
  addSplatText: (placement) =>
    set((prev) => ({ splat: { ...prev.splat, textPlacements: [placement, ...prev.splat.textPlacements] } })),
  updateSplatText: (id, patch) =>
    set((prev) => ({
      splat: {
        ...prev.splat,
        textPlacements: prev.splat.textPlacements.map((t) => {
          if (t.id !== id) return t;
          return {
            ...t,
            ...patch,
            position: { ...t.position, ...(patch.position ?? {}) },
            style: { ...t.style, ...(patch.style ?? {}) },
          };
        }),
      },
    })),
  removeSplatText: (id) =>
    set((prev) => ({
      splat: { ...prev.splat, textPlacements: prev.splat.textPlacements.filter((t) => t.id !== id) },
    })),
  clearSplatText: () => set((prev) => ({ splat: { ...prev.splat, textPlacements: [] } })),

  music: {
    prompt: "",
    lyrics: "",
    duration: 60,
    mode: "simple",
    result: null,
    error: null,
    isLoading: false,
  },
  setMusic: (state) => set((prev) => ({ music: { ...prev.music, ...state } })),

  localMusic: {
    prompt: "",
    duration: 30,
    useTelemetry: false,
    telemetryData: [],
    result: null,
    error: null,
    isLoading: false,
    isRecordingTelemetry: false,
  },
  setLocalMusic: (state) => set((prev) => ({ localMusic: { ...prev.localMusic, ...state } })),

  video: {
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
    isGenerating: false,
    isAnalyzing: false,
  },
  setVideo: (state) => set((prev) => ({ video: { ...prev.video, ...state } })),

  spectrum: {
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
  setSpectrum: (state) => set((prev) => ({ spectrum: { ...prev.spectrum, ...state } })),

  dynamics: {
    audioUrl: null,
    audioBase64: null,
    audioFilename: "",
    duration: null,
    sampleRate: null,
    displayMode: "layered",
    showWaveform: true,
    showEnergy: true,
    showPeak: false,
    showBeats: true,
    showTransients: false,
    waveformData: [],
    energyCurve: [],
    peakCurve: [],
    harmonicCurve: [],
    percussiveCurve: [],
    beats: [],
    transients: [],
    bpm: null,
    markers: [],
    regions: [],
    isPlaying: false,
    currentTime: 0,
    zoomLevel: 1,
    scrollPosition: 0,
    targetFps: 24,
    frameEnergies: [],
    samAudioEnabled: true,
    isSeparating: false,
    vocalsCurve: [],
    musicCurve: [],
    separatedTracks: [],
    playingIsolated: false,
    selectedTrackIndex: null,
    hoveredTrackIndex: null,
    spectralCentroid: [],
    spectralFlux: [],
    spectralRolloff: [],
    zeroCrossingRate: [],
    onsetStrength: [],
    chromagram: [],
    frequencyBands: {
      subBass: [],
      bass: [],
      lowMid: [],
      mid: [],
      highMid: [],
      presence: [],
      brilliance: [],
    },
    reactiveExportReady: false,
    isAnalyzing: false,
    isAnalyzingDynamics: false,
    error: null,
  },
  setDynamics: (state) => set((prev) => ({ dynamics: { ...prev.dynamics, ...state } })),
}));
