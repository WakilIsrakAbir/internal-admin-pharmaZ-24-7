use serde::{Serialize, Serializer};

/// Errors returned from Tauri commands. Serialized as a plain message string for the UI.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("secure storage error: {0}")]
    SecureStore(#[from] keyring::Error),

    #[error("{0}")]
    InvalidInput(String),
}

impl Serialize for AppError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;
