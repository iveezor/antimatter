mod config;
mod git_sync;
mod hooks;
mod models;
mod vault;

use models::{
    AppConfig, BrainNote, ContextMatchResult, CreateGameRequest, CreateNoteRequest, GameBoard,
    GameCanvas, SyncResult, VaultSnapshot,
};
use std::path::PathBuf;

#[tauri::command]
fn load_workspace() -> Result<VaultSnapshot, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);

    let (games, notes) = if vault_path.is_dir() {
        let _ = vault::ensure_canonical_layout(&vault_path);
        (
            vault::load_games(&vault_path)?,
            vault::load_brain_notes(&vault_path)?,
        )
    } else {
        (Vec::new(), Vec::new())
    };

    let sync_status = git_sync::get_sync_status(&vault_path);
    Ok(VaultSnapshot {
        config: cfg,
        games,
        notes,
        sync_status,
    })
}

#[tauri::command]
fn save_settings(new_config: AppConfig) -> Result<VaultSnapshot, String> {
    config::save_config(&new_config)?;
    let vault_path = PathBuf::from(&new_config.vault_path);
    if vault_path.is_dir() {
        let _ = hooks::apply_antigravity_bridge(&vault_path, new_config.auto_sync_hook);
    }
    load_workspace()
}

#[tauri::command]
fn save_game_board(board: GameBoard) -> Result<GameBoard, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);
    vault::save_game_board(&vault_path, &board)
}

#[tauri::command]
fn create_game(req: CreateGameRequest) -> Result<VaultSnapshot, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);
    vault::create_game(&vault_path, req)?;
    load_workspace()
}

#[tauri::command]
fn delete_game(game_id: String) -> Result<VaultSnapshot, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);
    vault::delete_game(&vault_path, &game_id)?;
    load_workspace()
}

#[tauri::command]
fn save_brain_note(path: String, body: String) -> Result<BrainNote, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);
    vault::save_brain_note(&vault_path, &path, &body)
}

#[tauri::command]
fn create_brain_note(req: CreateNoteRequest) -> Result<BrainNote, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);
    vault::create_brain_note(&vault_path, req)
}

#[tauri::command]
fn sync_now() -> Result<SyncResult, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);
    git_sync::sync_vault(&vault_path, cfg.secret_guard, cfg.auto_sync_hook)
}

#[tauri::command]
fn clone_cloud_vault(repo_url: String, target_path: String) -> Result<VaultSnapshot, String> {
    let mut cfg = config::load_config();
    cfg.repo_url = repo_url.trim().to_string();
    cfg.vault_path = target_path.trim().to_string();
    config::save_config(&cfg)?;

    let target = PathBuf::from(&cfg.vault_path);
    git_sync::clone_vault(&cfg.repo_url, &target, cfg.auto_sync_hook)?;
    load_workspace()
}

#[tauri::command]
fn test_context_lookup(prompt: String) -> Result<ContextMatchResult, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);
    if !vault_path.is_dir() {
        return Ok(ContextMatchResult {
            matched: Vec::new(),
            skipped: Vec::new(),
        });
    }
    vault::test_context_match(&vault_path, &prompt)
}

#[tauri::command]
fn load_game_canvas(game_id: String) -> Result<GameCanvas, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);
    vault::load_game_canvas(&vault_path, &game_id)
}

#[tauri::command]
fn save_game_canvas(canvas: GameCanvas) -> Result<GameCanvas, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);
    vault::save_game_canvas(&vault_path, &canvas)
}

#[tauri::command]
fn save_canvas_image(
    game_id: String,
    filename: String,
    data_base64: String,
) -> Result<String, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);
    vault::save_canvas_image(&vault_path, &game_id, &filename, &data_base64)
}

#[tauri::command]
fn read_vault_image(rel_path: String) -> Result<String, String> {
    let cfg = config::load_config();
    let vault_path = PathBuf::from(&cfg.vault_path);
    vault::read_vault_image(&vault_path, &rel_path)
}

#[cfg(target_os = "windows")]
fn apply_windows_rounded_corners(window: &tauri::WebviewWindow) {
    use core::ffi::c_void;

    #[link(name = "dwmapi")]
    extern "system" {
        fn DwmSetWindowAttribute(
            hwnd: *mut c_void,
            dw_attribute: u32,
            pv_attribute: *const c_void,
            cb_attribute: u32,
        ) -> i32;
    }

    const DWMWA_WINDOW_CORNER_PREFERENCE: u32 = 33;
    const DWMWCP_ROUND: u32 = 2;

    if let Ok(hwnd) = window.hwnd() {
        let preference = DWMWCP_ROUND;
        unsafe {
            let _ = DwmSetWindowAttribute(
                hwnd.0 as *mut c_void,
                DWMWA_WINDOW_CORNER_PREFERENCE,
                &preference as *const u32 as *const c_void,
                core::mem::size_of::<u32>() as u32,
            );
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|_app| {
            #[cfg(target_os = "windows")]
            {
                use tauri::Manager;
                if let Some(window) = _app.get_webview_window("main") {
                    apply_windows_rounded_corners(&window);
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_workspace,
            save_settings,
            save_game_board,
            create_game,
            delete_game,
            save_brain_note,
            create_brain_note,
            sync_now,
            clone_cloud_vault,
            test_context_lookup,
            load_game_canvas,
            save_game_canvas,
            save_canvas_image,
            read_vault_image
        ])
        .run(tauri::generate_context!())
        .expect("error while running Antimatter");
}
