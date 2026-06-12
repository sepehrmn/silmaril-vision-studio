//! Error types for Silmaril Vision Studio
//!
//! Proper error types using thiserror for structured error handling.

use thiserror::Error;

/// Application-level errors
#[derive(Error, Debug)]
pub enum AppError {
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),

    #[error("Python execution failed: {0}")]
    PythonExecution(String),

    #[error("Invalid path: {0}")]
    InvalidPath(String),

    #[error("File not found: {0}")]
    FileNotFound(String),

    #[error("Command execution failed: {0}")]
    CommandFailed(String),

    #[error("JSON error: {0}")]
    Json(#[from] serde_json::Error),

    #[error("Configuration error: {0}")]
    Config(String),
}

/// Convert AppError to String for Tauri command compatibility.
/// Tauri 2.0 commands require Result<T, String> for error serialization.
/// Once Tauri supports custom error types natively, this can be removed
/// and commands can return Result<T, AppError> directly.
impl From<AppError> for String {
    fn from(err: AppError) -> Self {
        err.to_string()
    }
}

/// Result type alias for commands
pub type CommandResult<T> = Result<T, String>;
