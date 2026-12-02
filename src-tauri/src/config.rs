use crate::models::AppConfig;
use std::fs;
use std::path::PathBuf;

pub const DEFAULT_REPO_URL: &str = "https://github.com/iveezor/antigravity-cloud-brain.git";

pub fn default_vault_path() -> PathBuf {
    if let Ok(env_path) = std::env::var("ANTIGRAVITY_CLOUD_BRAIN") {
        if !env_path.trim().is_empty() {
            return PathBuf::from(env_path);
        }
    }
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    home.join("antigravity-cloud-brain")
}

fn config_file_path() -> PathBuf {
    let base = dirs::config_dir()
        .or_else(dirs::home_dir)
        .unwrap_or_else(|| PathBuf::from("."));
    base.join("antimatter").join("config.json")
}

pub fn load_config() -> AppConfig {
    let path = config_file_path();
    if let Ok(raw) = fs::read_to_string(&path) {
        if let Ok(mut cfg) = serde_json::from_str::<AppConfig>(&raw) {
            if cfg.vault_path.trim().is_empty() {
                cfg.vault_path = default_vault_path().to_string_lossy().to_string();
            }
            if cfg.repo_url.trim().is_empty() {
                cfg.repo_url = DEFAULT_REPO_URL.to_string();
            }
            if cfg.theme != "light" && cfg.theme != "dark" {
                cfg.theme = "dark".to_string();
            }
            return cfg;
        }
    }

    AppConfig {
        vault_path: default_vault_path().to_string_lossy().to_string(),
        repo_url: DEFAULT_REPO_URL.to_string(),
        auto_sync_hook: true,
        secret_guard: true,
        theme: "dark".to_string(),
    }
}

pub fn save_config(config: &AppConfig) -> Result<(), String> {
    let path = config_file_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create config dir: {e}"))?;
    }
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Failed to serialize config: {e}"))?;
    fs::write(&path, json).map_err(|e| format!("Failed to write config: {e}"))?;
    Ok(())
}
