mod config;
mod git_sync;
mod hooks;
mod models;
mod vault;

use models::{
    AppConfig, BrainNote, ContextMatchResult, CreateGameRequest, CreateNoteRequest, GameBoard,
    SyncResult, VaultSnapshot,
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            load_workspace,
            save_settings,
            save_game_board,
            create_game,
            save_brain_note,
            create_brain_note,
            sync_now,
            clone_cloud_vault,
            test_context_lookup
        ])
        .run(tauri::generate_context!())
        .expect("error while running Antimatter");
}
