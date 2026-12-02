use crate::hooks;
use crate::models::{SyncResult, SyncStatus};
use chrono::Utc;
use regex::Regex;
use std::fs;
use std::path::Path;
use std::process::Command;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

fn run_git(vault: &Path, args: &[&str]) -> Result<String, String> {
    let mut cmd = Command::new("git");
    cmd.arg("-C").arg(vault).args(args);

    #[cfg(target_os = "windows")]
    {
        // CREATE_NO_WINDOW prevents black console flashes on Windows
        cmd.creation_flags(0x0800_0000);
    }

    let output = cmd
        .output()
        .map_err(|e| format!("Could not run git (is Git installed?): {e}"))?;

    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
        Err(if !stderr.is_empty() { stderr } else { stdout })
    }
}

pub fn scan_text_for_secrets(content: &str) -> Option<&'static str> {
    let checks: &[(&str, &str)] = &[
        (
            r"_\|WARNING:-DO-NOT-SHARE-THIS\.--",
            "Roblox .ROBLOSECURITY cookie",
        ),
        (r"ghp_[A-Za-z0-9]{20,}", "GitHub Personal Access Token"),
        (r"github_pat_[A-Za-z0-9_]{20,}", "GitHub Fine-Grained Token"),
        (r"gho_[A-Za-z0-9]{20,}", "GitHub OAuth Token"),
        (r"AIza[0-9A-Za-z_-]{35}", "Google API Key"),
        (r"sk-[A-Za-z0-9]{20,}", "Secret API Key"),
        (r"-----BEGIN [A-Z ]*PRIVATE KEY-----", "Private Key Material"),
    ];
    for (pattern, label) in checks {
        if let Ok(re) = Regex::new(pattern) {
            if re.is_match(content) {
                return Some(label);
            }
        }
    }
    None
}

fn scan_staged_secrets(vault: &Path) -> Result<(), String> {
    let staged = run_git(vault, &["diff", "--cached", "--name-only", "--diff-filter=ACM"])?;
    for rel in staged.lines() {
        let rel = rel.trim();
        if rel.is_empty() || rel == "scripts/sync.sh" || rel == "scripts/sync.ps1" {
            continue;
        }
        let full = vault.join(rel);
        if let Ok(text) = fs::read_to_string(&full) {
            if let Some(kind) = scan_text_for_secrets(&text) {
                // Unstage to keep index clean
                let _ = run_git(vault, &["reset", "HEAD", "--", rel]);
                return Err(format!(
                    "Blocked push: detected {kind} inside '{rel}'. Remove it before syncing."
                ));
            }
        }
    }
    Ok(())
}

pub fn get_sync_status(vault: &Path) -> SyncStatus {
    let vault_exists = vault.is_dir();
    let hook_installed = hooks::is_startup_hook_installed();

    if !vault_exists {
        return SyncStatus {
            vault_exists: false,
            is_git_repo: false,
            branch: "—".to_string(),
            remote_url: None,
            pending_changes: 0,
            hook_installed,
            last_message: "Vault folder not cloned yet on this device.".to_string(),
        };
    }

    let is_git_repo = run_git(vault, &["rev-parse", "--is-inside-work-tree"]).is_ok();
    if !is_git_repo {
        return SyncStatus {
            vault_exists: true,
            is_git_repo: false,
            branch: "local".to_string(),
            remote_url: None,
            pending_changes: 0,
            hook_installed,
            last_message: "Local folder ready (connect Git remote to sync across devices).".to_string(),
        };
    }

    let branch = run_git(vault, &["rev-parse", "--abbrev-ref", "HEAD"])
        .unwrap_or_else(|_| "main".to_string());
    let remote_url = run_git(vault, &["remote", "get-url", "origin"]).ok();
    let pending_changes = run_git(vault, &["status", "--porcelain"])
        .map(|out| out.lines().filter(|l| !l.trim().is_empty()).count())
        .unwrap_or(0);

    let last_message = if pending_changes > 0 {
        format!("{pending_changes} local change(s) waiting to sync")
    } else {
        "Up to date".to_string()
    };

    SyncStatus {
        vault_exists: true,
        is_git_repo: true,
        branch,
        remote_url,
        pending_changes,
        hook_installed,
        last_message,
    }
}

pub fn sync_vault(vault: &Path, secret_guard: bool, auto_sync_hook: bool) -> Result<SyncResult, String> {
    if !vault.is_dir() {
        return Err(format!(
            "Vault directory '{}' does not exist yet. Clone or connect it first.",
            vault.display()
        ));
    }

    let is_git = run_git(vault, &["rev-parse", "--is-inside-work-tree"]).is_ok();
    let mut notes: Vec<String> = Vec::new();

    if is_git {
        let has_remote = run_git(vault, &["remote", "get-url", "origin"]).is_ok();

        // 1. Stage local edits & scan for secrets first
        run_git(vault, &["add", "-A"])?;
        if secret_guard {
            scan_staged_secrets(vault)?;
        }

        // 2. Commit if anything is staged
        let has_staged = run_git(vault, &["diff", "--cached", "--name-only"])?
            .lines()
            .any(|l| !l.trim().is_empty());

        if has_staged {
            let msg = format!("antimatter: sync {}", Utc::now().format("%Y-%m-%d %H:%M UTC"));
            run_git(vault, &["commit", "-m", &msg])?;
            notes.push("Committed local updates".to_string());
        }

        // 3. Pull & push if remote is configured
        if has_remote {
            let branch = run_git(vault, &["rev-parse", "--abbrev-ref", "HEAD"])
                .unwrap_or_else(|_| "main".to_string());

            // Try pull --rebase (ignore error if remote repo is empty/unborn)
            match run_git(vault, &["pull", "--rebase", "origin", &branch]) {
                Ok(_) => notes.push("Pulled latest from GitHub".to_string()),
                Err(err) => {
                    if !err.contains("couldn't find remote ref") {
                        notes.push(format!("Pull skipped ({err})"));
                    }
                }
            }

            run_git(vault, &["push", "-u", "origin", &branch])?;
            notes.push("Pushed to GitHub".to_string());
        } else {
            notes.push("Saved locally (no GitHub remote configured)".to_string());
        }
    } else {
        notes.push("Synced local files to Antigravity".to_string());
    }

    // 4. Mirror GEMINI.md, skills, vault location pointer & startup hook to Antigravity
    hooks::apply_antigravity_bridge(vault, auto_sync_hook)?;

    let status = get_sync_status(vault);
    Ok(SyncResult {
        ok: true,
        message: if notes.is_empty() {
            "Synced cleanly".to_string()
        } else {
            notes.join(" · ")
        },
        status,
    })
}

pub fn clone_vault(repo_url: &str, target_dir: &Path, auto_sync_hook: bool) -> Result<SyncResult, String> {
    if target_dir.exists() {
        return Err(format!(
            "Target path '{}' already exists.",
            target_dir.display()
        ));
    }
    if let Some(parent) = target_dir.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create parent folder: {e}"))?;
    }

    let mut cmd = Command::new("git");
    cmd.arg("clone").arg(repo_url).arg(target_dir);

    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(0x0800_0000);
    }

    let output = cmd
        .output()
        .map_err(|e| format!("Failed to launch git clone: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(format!("git clone failed: {stderr}"));
    }

    crate::vault::ensure_canonical_layout(target_dir)?;
    hooks::apply_antigravity_bridge(target_dir, auto_sync_hook)?;

    let status = get_sync_status(target_dir);
    Ok(SyncResult {
        ok: true,
        message: "Cloned Cloud Brain and linked Antigravity.".to_string(),
        status,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_roblox_cookie_and_tokens() {
        assert!(scan_text_for_secrets("_|WARNING:-DO-NOT-SHARE-THIS.--FAKE1234").is_some());
        assert!(scan_text_for_secrets("token = ghp_1234567890abcdefghijklmno").is_some());
        assert!(scan_text_for_secrets("Normal Luau script with ProfileStore").is_none());
    }
}
