use chrono::Local;
use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};

const HOOK_KEY: &str = "antimatter-cloud-brain-sync";

fn home_dir() -> Result<PathBuf, String> {
    dirs::home_dir().ok_or_else(|| "Could not resolve home directory.".to_string())
}

fn hooks_json_path() -> Result<PathBuf, String> {
    Ok(home_dir()?.join(".gemini").join("config").join("hooks.json"))
}

pub fn is_startup_hook_installed() -> bool {
    let Ok(path) = hooks_json_path() else {
        return false;
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return false;
    };
    raw.contains(HOOK_KEY)
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    if !src.is_dir() {
        return Ok(());
    }
    fs::create_dir_all(dst).map_err(|e| format!("Failed to create {}: {e}", dst.display()))?;
    for entry in fs::read_dir(src).map_err(|e| format!("Failed to read {}: {e}", src.display()))? {
        let entry = entry.map_err(|e| e.to_string())?;
        let name = entry.file_name().to_string_lossy().to_string();
        if name == ".git" || name == ".gitkeep" {
            continue;
        }
        let s_path = entry.path();
        let d_path = dst.join(&name);
        if s_path.is_dir() {
            copy_dir_recursive(&s_path, &d_path)?;
        } else {
            fs::copy(&s_path, &d_path)
                .map_err(|e| format!("Failed to copy {}: {e}", s_path.display()))?;
        }
    }
    Ok(())
}

/// Mirrors the vault's GEMINI.md, skills/, rules pointer, and optional Antigravity startup pull hook.
pub fn apply_antigravity_bridge(vault: &Path, enable_startup_hook: bool) -> Result<(), String> {
    let home = home_dir()?;
    let gemini_dir = home.join(".gemini");
    let agents_rules_dir = home.join(".agents").join("rules");

    fs::create_dir_all(&gemini_dir).map_err(|e| format!("Failed to create ~/.gemini: {e}"))?;
    fs::create_dir_all(&agents_rules_dir)
        .map_err(|e| format!("Failed to create ~/.agents/rules: {e}"))?;

    // 1. Sync instructions/GEMINI.md -> ~/.gemini/GEMINI.md (backup if different)
    let src_gemini = vault.join("instructions").join("GEMINI.md");
    let dst_gemini = gemini_dir.join("GEMINI.md");
    if src_gemini.is_file() {
        if dst_gemini.is_file() {
            let a = fs::read(&src_gemini).unwrap_or_default();
            let b = fs::read(&dst_gemini).unwrap_or_default();
            if a != b {
                let stamp = Local::now().format("%Y%m%d-%H%M%S");
                let backup = gemini_dir.join(format!("GEMINI.md.backup.{stamp}"));
                let _ = fs::copy(&dst_gemini, backup);
            }
        }
        fs::copy(&src_gemini, &dst_gemini)
            .map_err(|e| format!("Failed to install GEMINI.md: {e}"))?;
    }

    // 2. Sync skills/<name>/SKILL.md -> ~/.gemini/config/skills/ (and antigravity/skills/ if present)
    let skills_src = vault.join("skills");
    if skills_src.is_dir() {
        let mut targets = vec![gemini_dir.join("config").join("skills")];
        let ag_dir = gemini_dir.join("antigravity");
        if ag_dir.is_dir() {
            targets.push(ag_dir.join("skills"));
        }

        for entry in fs::read_dir(&skills_src).into_iter().flatten().flatten() {
            let path = entry.path();
            if path.is_dir() && path.join("SKILL.md").is_file() {
                let name = entry.file_name();
                for t in &targets {
                    copy_dir_recursive(&path, &t.join(&name))?;
                }
            }
        }
    }

    // 3. Write machine-local vault path pointer (never committed to Git)
    let vault_str = vault.to_string_lossy();
    let pointer = format!(
        "# Machine-Local Cloud Brain Location (Managed by Antimatter — Do Not Commit)\n\n\
         - **Vault Path on This Device**: `{vault_str}`\n\
         - **Index Manifest**: `{}`\n\
         - **Instructions Directory**: `{}`\n\
         - **Skills Directory**: `{}`\n\
         - **Games Directory**: `{}`\n\
         - **Memory Directory**: `{}`\n\
         - **Processes Directory**: `{}`\n\
         - **Ideas Directory**: `{}`\n",
        vault.join("brain-index.json").display(),
        vault.join("instructions").display(),
        vault.join("skills").display(),
        vault.join("games").display(),
        vault.join("memory").display(),
        vault.join("processes").display(),
        vault.join("ideas").display(),
    );
    fs::write(agents_rules_dir.join("cloud-brain-location.md"), pointer)
        .map_err(|e| format!("Failed to write cloud-brain-location.md: {e}"))?;

    // 4. Configure or remove Antigravity startup auto-sync hook
    set_startup_hook(vault, enable_startup_hook)?;

    Ok(())
}

pub fn set_startup_hook(vault: &Path, enabled: bool) -> Result<(), String> {
    let hooks_path = hooks_json_path()?;
    if let Some(parent) = hooks_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create ~/.gemini/config: {e}"))?;
    }
    let existing = fs::read_to_string(&hooks_path).ok();
    let updated = merge_hook_json(existing.as_deref(), vault, enabled)?;
    fs::write(&hooks_path, updated)
        .map_err(|e| format!("Failed to write hooks.json: {e}"))?;
    Ok(())
}

pub fn merge_hook_json(existing_raw: Option<&str>, vault: &Path, enabled: bool) -> Result<String, String> {
    let mut root: Value = existing_raw
        .and_then(|raw| serde_json::from_str(raw).ok())
        .unwrap_or_else(|| json!({}));

    if !root.is_object() {
        root = json!({});
    }

    let obj = root.as_object_mut().unwrap();
    let hooks_entry = obj
        .entry("hooks")
        .or_insert_with(|| json!({}));

    if !hooks_entry.is_object() {
        *hooks_entry = json!({});
    }
    let hooks_map = hooks_entry.as_object_mut().unwrap();

    let pre = hooks_map
        .entry("SessionStart")
        .or_insert_with(|| json!([]));
    if !pre.is_array() {
        *pre = json!([]);
    }
    let arr = pre.as_array_mut().unwrap();

    // Remove any previous Antimatter entry without touching other user hooks
    arr.retain(|item| item.get("id").and_then(|v| v.as_str()) != Some(HOOK_KEY));

    if enabled {
        let vault_str = vault.to_string_lossy().replace('"', "\\\"");
        let cmd = format!("git -C \"{vault_str}\" pull --rebase --autostash >/dev/null 2>&1 || true");
        #[cfg(target_os = "windows")]
        let cmd = format!("git -C \"{vault_str}\" pull --rebase --autostash");

        arr.push(json!({
            "id": HOOK_KEY,
            "description": "Pull latest Antigravity Cloud Brain updates from GitHub on session open",
            "command": cmd
        }));
    }

    serde_json::to_string_pretty(&root).map_err(|e| format!("Failed to serialize hooks.json: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn merges_and_removes_hook_without_clobbering_other_hooks() {
        let existing = r#"{
            "hooks": {
                "SessionStart": [
                    { "id": "user-custom-hook", "command": "echo hi" }
                ]
            }
        }"#;
        let vault = Path::new("/tmp/antigravity-cloud-brain");
        let added = merge_hook_json(Some(existing), vault, true).unwrap();
        assert!(added.contains("user-custom-hook"));
        assert!(added.contains(HOOK_KEY));

        let removed = merge_hook_json(Some(&added), vault, false).unwrap();
        assert!(removed.contains("user-custom-hook"));
        assert!(!removed.contains(HOOK_KEY));
    }
}
