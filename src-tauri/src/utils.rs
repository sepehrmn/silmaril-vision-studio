//! Utility functions for Silmaril Vision Studio
//!
//! These helpers may be used in future features.

#![allow(dead_code)]

use std::path::Path;
use std::fs;

/// Get file extension from path
pub fn get_extension(path: &str) -> Option<String> {
    Path::new(path)
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|s| s.to_lowercase())
}

/// Check if a path is an image
pub fn is_image(path: &str) -> bool {
    matches!(
        get_extension(path).as_deref(),
        Some("png") | Some("jpg") | Some("jpeg") | Some("webp") | Some("gif")
    )
}

/// Check if a path is a video
pub fn is_video(path: &str) -> bool {
    matches!(
        get_extension(path).as_deref(),
        Some("mp4") | Some("mov") | Some("avi") | Some("webm")
    )
}

/// Check if a path is audio
pub fn is_audio(path: &str) -> bool {
    matches!(
        get_extension(path).as_deref(),
        Some("mp3") | Some("wav") | Some("flac") | Some("ogg") | Some("m4a")
    )
}

/// Ensure a directory exists
pub fn ensure_dir(path: &Path) -> std::io::Result<()> {
    if !path.exists() {
        fs::create_dir_all(path)?;
    }
    Ok(())
}

/// Get MIME type from extension
pub fn get_mime_type(path: &str) -> &'static str {
    match get_extension(path).as_deref() {
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("webp") => "image/webp",
        Some("gif") => "image/gif",
        Some("mp4") => "video/mp4",
        Some("mov") => "video/quicktime",
        Some("webm") => "video/webm",
        Some("mp3") => "audio/mpeg",
        Some("wav") => "audio/wav",
        Some("flac") => "audio/flac",
        Some("ogg") => "audio/ogg",
        Some("m4a") => "audio/mp4",
        Some("ply") => "application/octet-stream",
        _ => "application/octet-stream",
    }
}
