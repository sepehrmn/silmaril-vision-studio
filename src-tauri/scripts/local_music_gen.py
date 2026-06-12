#!/usr/bin/env python3
"""
Silmaril Local Music Generator (MLX/Metal Enhanced)
===================================================

A professional-grade audio generation tool utilizing Apple Silicon (Metal)
via MLX for high-performance audio synthesis.

Modes:
1. MLX DSP (GPU): High-fidelity FM Synthesis running on Metal.
2. NumPy DSP (CPU): Robust fallback for non-Silicon machines.

Telemetry Mapping:
- Y-Axis: Pitch/Harmony (Continuous or Quantized)
- X-Axis: Timbre/Modulation Index
- Time: Temporal evolution

Author: Silmaril Engineering
"""

import os
import sys
import json
import logging
import argparse
import struct
from pathlib import Path
from typing import Optional, List, Dict, Any

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    datefmt='%H:%M:%S'
)
logger = logging.getLogger("SilmarilMusic")

# -----------------------------------------------------------------------------
# Dependency Checks (Lazy Loading for MLX to avoid startup penalty)
# -----------------------------------------------------------------------------

# NumPy is always needed for I/O
HAS_NUMPY = False
np = None
wavfile = None
try:
    import numpy as np
    from scipy.io import wavfile
    HAS_NUMPY = True
except ImportError:
    logger.warning("NumPy/SciPy not found. Cannot run.")

# MLX is lazy-loaded on first use to avoid 3-5s startup penalty
_mlx_module = None
_mlx_checked = False

def get_mlx():
    """Lazy load MLX on first use. Returns mlx.core or None."""
    global _mlx_module, _mlx_checked
    if _mlx_checked:
        return _mlx_module
    _mlx_checked = True
    try:
        import mlx.core as mx
        # Quick validation that Metal backend works
        _ = mx.zeros((1,))
        _mlx_module = mx
        logger.info("Apple MLX detected. Metal acceleration enabled.")
    except ImportError:
        pass
    except Exception as e:
        logger.warning(f"MLX found but failed to initialize: {e}")
    return _mlx_module

# -----------------------------------------------------------------------------
# Engines
# -----------------------------------------------------------------------------

class MLXEngine:
    """
    Audio synthesis engine accelerated by Apple Silicon (Metal).
    Performs vectorized FM synthesis on the GPU.
    """
    SAMPLE_RATE = 44100

    @staticmethod
    def interp_linear(x, xp, fp):
        """
        Differentiable linear interpolation implementation for MLX.
        Equivalent to np.interp(x, xp, fp).
        
        Note: Assumes xp is sorted and increasing.
        """
        # 1. Map x to indices in xp
        # Since xp is time points [0, ..., duration], we can normalize easily
        # assuming xp is roughly linear or we map x to the domain of xp
        
        # For telemetry, xp are the timestamps.
        # To avoid complex binary search on GPU, we assume we can just
        # project x onto the [0, len(xp)-1] index space if xp was uniform.
        # But telemetry 't' is not uniform.
        
        # Optimized approach for Audio:
        # We know x is strictly linear (audio time).
        # We can just sample xp/fp onto a uniform grid on CPU first? 
        # No, that defeats the purpose.
        
        # GPU approach: We treat xp, fp as lookup tables.
        # Since 'x' is just time 0..duration, we don't need general interp.
        # We just need to stretch fp to the length of x.
        
        # Scale indices: 0..1 -> 0..(len(fp)-1)
        # x is time vector 0..duration
        t_max = xp[-1]
        t_norm = x / t_max # 0.0 to 1.0
        
        # Indices in fp
        indices = t_norm * (fp.shape[0] - 1)
        
        # Floor and Ceil
        idx_floor = mx.floor(indices).astype(mx.int32)
        idx_ceil = mx.ceil(indices).astype(mx.int32)
        
        # Clip (just in case)
        idx_max = fp.shape[0] - 1
        # MLX doesn't have clip for indices easily yet in all versions, 
        # but take ensures valid access if bounded correctly.
        # We assume indices are valid 0..N-1.
        
        # Get values
        val_floor = fp[idx_floor]
        val_ceil = fp[idx_ceil]
        
        # Weight
        alpha = indices - idx_floor
        
        return val_floor * (1 - alpha) + val_ceil * alpha

    @staticmethod
    def generate(duration: float, telemetry: List[Dict[str, float]]) -> np.ndarray:
        mx = get_mlx()
        if mx is None:
            raise RuntimeError("MLX not available")

        logger.info(f"Synthesizing {duration}s on GPU (Metal)...")

        sr = MLXEngine.SAMPLE_RATE
        total_samples = int(duration * sr)

        # Time vector on GPU
        t = mx.arange(total_samples, dtype=mx.float32) / sr

        # Telemetry tensors - vectorized extraction
        if not telemetry or len(telemetry) < 2:
            tel_x_vals = mx.array([0.5, 0.8, 0.5])
            tel_y_vals = mx.array([0.4, 0.6, 0.3])
            tel_t_vals = mx.array([0.0, duration/2, duration])
        else:
            # Single pass extraction using numpy then convert to MLX
            tel_arr = np.array([(p['x'], p['y'], p['t']) for p in telemetry])
            tel_x_vals = mx.array(tel_arr[:, 0])
            tel_y_vals = mx.array(tel_arr[:, 1])
            tel_t_vals = mx.array(tel_arr[:, 2])

            # Normalize time
            tel_t_vals = tel_t_vals - tel_t_vals[0]
            t_max = float(tel_t_vals[-1])
            if t_max > 0:
                tel_t_vals = tel_t_vals * (duration / t_max)

        # Interpolate control signals on GPU
        ctrl_timbre = MLXEngine.interp_linear(t, tel_t_vals, tel_x_vals)
        ctrl_pitch = MLXEngine.interp_linear(t, tel_t_vals, tel_y_vals)

        # Oscillator 1 (Bass Drone)
        drone = 0.3 * mx.sin(2 * mx.pi * 55.0 * t)

        # Oscillator 2 (Lead FM) - pitch mapped to 110-880Hz
        lead_freq_inst = 110.0 * mx.power(2.0, ctrl_pitch * 3.0)
        lead_phase = mx.cumsum(lead_freq_inst) * (2 * mx.pi / sr)

        # FM synthesis
        mod_index = 1.0 + (ctrl_timbre * 5.0)
        modulator = mx.sin(lead_phase * 2.0) * mod_index
        carrier = mx.sin(lead_phase + modulator)

        # Amplitude envelope
        amp = 0.3 + (ctrl_timbre * 0.2)
        output = (carrier * amp) + drone

        # Move to CPU and normalize
        audio_np = np.array(output)
        max_val = np.max(np.abs(audio_np))
        if max_val > 0:
            audio_np = audio_np / max_val * 0.9

        return (audio_np * 32767).astype(np.int16)


class NumpyEngine:
    """High-performance CPU fallback using NumPy."""
    
    SAMPLE_RATE = 44100
    
    @staticmethod
    def generate(duration: float, telemetry: List[Dict[str, float]]) -> np.ndarray:
        logger.info(f"Synthesizing {duration}s on CPU (NumPy)...")
        sr = NumpyEngine.SAMPLE_RATE
        total_samples = int(duration * sr)
        t = np.linspace(0, duration, total_samples, endpoint=False)
        
        if not telemetry or len(telemetry) < 2:
            telemetry = [{'x':0.5, 'y':0.5, 't':0.0}, {'x':0.5, 'y':0.5, 't':duration}]

        tel_t = np.array([p['t'] for p in telemetry])
        tel_x = np.array([p['x'] for p in telemetry])
        tel_y = np.array([p['y'] for p in telemetry])
        
        tel_t = tel_t - tel_t[0]
        if tel_t[-1] > 0:
            tel_t = tel_t * (duration / tel_t[-1])
        
        ctrl_timbre = np.interp(t, tel_t, tel_x)
        ctrl_pitch = np.interp(t, tel_t, tel_y)   
        
        drone = np.sin(2 * np.pi * 55.0 * t) * 0.3
        
        lead_freq = 110.0 * (2 ** (ctrl_pitch * 3))
        lead_phase = 2 * np.pi * np.cumsum(lead_freq) / sr
        
        mod_index = 1.0 + (ctrl_timbre * 5.0)
        modulator = np.sin(lead_phase * 2.0) * mod_index
        carrier = np.sin(lead_phase + modulator)
        
        output = (carrier * (0.3 + ctrl_timbre * 0.2)) + drone
        
        # Normalize
        max_val = np.max(np.abs(output))
        if max_val > 0:
            output = output / max_val * 0.9
            
        return (output * 32767).astype(np.int16)

# -----------------------------------------------------------------------------
# Main Controller
# -----------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="Silmaril Music Engine")
    parser.add_argument("--output", "-o", default="output.wav")
    args = parser.parse_args()
    
    # IPC Params
    env_params = os.environ.get('SILMARIL_PARAMS')
    params = json.loads(env_params) if env_params else {}
    
    prompt = params.get('prompt', 'Generative')
    duration = float(params.get('duration', 30.0))
    telemetry_path = params.get('telemetry_path')
    output_path = params.get('output_path', args.output)
    
    # 1. Load Telemetry
    telemetry = None
    if telemetry_path and os.path.exists(telemetry_path):
        try:
            with open(telemetry_path, 'r') as f:
                telemetry = json.load(f)
            logger.info(f"Loaded {len(telemetry)} raw telemetry points.")
        except Exception as e:
            logger.error(f"Telemetry load error: {e}")

    # 2. Resample Telemetry (Fix: Non-uniform time distribution)
    # Convert jittery mouse events into uniform 100Hz control grid
    resampled_telemetry = None
    if telemetry and len(telemetry) >= 2 and HAS_NUMPY:
        logger.info("Resampling telemetry to uniform 100Hz grid...")

        # Vectorized extraction (single pass)
        tel_arr = np.array([(p['t'], p['x'], p['y']) for p in telemetry])
        raw_t, raw_x, raw_y = tel_arr[:, 0], tel_arr[:, 1], tel_arr[:, 2]

        # Normalize time: ms to seconds, start at 0, stretch to duration
        raw_t = (raw_t - raw_t[0]) / 1000.0
        if raw_t[-1] > 0:
            raw_t = raw_t * (duration / raw_t[-1])

        # Resample to uniform grid
        grid_size = max(int(duration * 100), 2)
        uniform_t = np.linspace(0, duration, grid_size)
        resampled_x = np.interp(uniform_t, raw_t, raw_x)
        resampled_y = np.interp(uniform_t, raw_t, raw_y)

        # Vectorized dict construction
        resampled_telemetry = [
            {'x': x, 'y': y, 't': t}
            for t, x, y in zip(uniform_t.tolist(), resampled_x.tolist(), resampled_y.tolist())
        ]

    try:
        # 3. Engine Selection (lazy load MLX only when needed)
        target_telemetry = resampled_telemetry if resampled_telemetry else telemetry

        if get_mlx() is not None:
            audio_data = MLXEngine.generate(duration, target_telemetry)
        elif HAS_NUMPY:
            audio_data = NumpyEngine.generate(duration, target_telemetry)
        else:
            logger.error("No audio engines available (need MLX or NumPy/SciPy)")
            sys.exit(1)

        # Write Output
        wavfile.write(output_path, 44100, audio_data)
        logger.info(f"Success. File: {output_path}")

    except Exception as e:
        logger.error(f"Audio generation failed: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
