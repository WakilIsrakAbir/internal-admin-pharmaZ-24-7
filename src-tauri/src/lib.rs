//! PharmaZ247 Admin: Tauri entry point.
//!
//! The Rust side is intentionally small:
//! - `tauri-plugin-http` sends every API request (no CORS, host allowlist in capabilities).
//! - `commands::secure_store` keeps the refresh token in the OS credential vault.
//! - The remaining plugins handle preferences, window size/position, single instance and logs.

mod commands;
mod error;

#[cfg(desktop)]
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        // Must be registered first so a second launch focuses the existing window.
        builder = builder
            .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.unminimize();
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }))
            .plugin(tauri_plugin_process::init())
            .plugin(tauri_plugin_updater::Builder::new().build())
            .plugin(tauri_plugin_window_state::Builder::new().build());
    }

    builder
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(if cfg!(debug_assertions) {
                    log::LevelFilter::Debug
                } else {
                    log::LevelFilter::Info
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            commands::secure_store::secure_store_get,
            commands::secure_store::secure_store_set,
            commands::secure_store::secure_store_delete,
        ])
        .run(tauri::generate_context!())
        .expect("error while running PharmaZ247 Admin");
}
