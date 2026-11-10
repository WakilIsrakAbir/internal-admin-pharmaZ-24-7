//! Secrets in the OS credential vault (Windows Credential Manager, macOS Keychain,
//! Secret Service on Linux). Only allow-listed keys can be read or written.

use crate::error::{AppError, AppResult};

const SERVICE: &str = "com.pharmaz247.admin";
const ALLOWED_KEYS: &[&str] = &["refresh_token", "platform_api_key"];

fn entry(key: &str) -> AppResult<keyring::Entry> {
    if !ALLOWED_KEYS.contains(&key) {
        return Err(AppError::InvalidInput(format!("unknown secure key: {key}")));
    }
    Ok(keyring::Entry::new(SERVICE, key)?)
}

/// Returns the stored value, or `None` when nothing is stored under `key`.
#[tauri::command]
pub async fn secure_store_get(key: String) -> AppResult<Option<String>> {
    match entry(&key)?.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(err) => Err(err.into()),
    }
}

#[tauri::command]
pub async fn secure_store_set(key: String, value: String) -> AppResult<()> {
    entry(&key)?.set_password(&value)?;
    Ok(())
}

/// Deletes the value. Succeeds when nothing was stored.
#[tauri::command]
pub async fn secure_store_delete(key: String) -> AppResult<()> {
    match entry(&key)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(err) => Err(err.into()),
    }
}
