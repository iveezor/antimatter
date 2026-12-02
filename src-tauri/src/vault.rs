use crate::models::{
    BrainIndex, BrainIndexEntry, BrainNote, ContextMatchResult, CreateGameRequest,
    CreateNoteRequest, GameBoard, KanbanColumn,
};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Component, Path, PathBuf};

pub const CANONICAL_FOLDERS: &[(&str, &str)] = &[
    (
        "instructions",
        "Always-loaded global instructions (GEMINI.md) and global rules",
    ),
    ("skills", "Reusable Antigravity skills (<skill-name>/SKILL.md)"),
    (
        "games",
        "One isolated folder per game (context.md, board.json, systems/)",
    ),
    (
        "memory",
        "Cross-project developer preferences, Roblox Studio standards, and training log",
    ),
    ("processes", "Step-by-step repeatable workflows and checklists"),
    (
        "ideas",
        "Unassigned game and app ideas before promotion to games/",
    ),
    ("knowledge", "Portable Antigravity Knowledge Items"),
];

pub fn slugify(input: &str) -> String {
    let mut out = String::new();
    let mut prev_dash = false;
    for ch in input.trim().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch.to_ascii_lowercase());
            prev_dash = false;
        } else if !prev_dash && !out.is_empty() {
            out.push('-');
            prev_dash = true;
        }
    }
    out.trim_matches('-').to_string()
}

pub fn ensure_canonical_layout(vault: &Path) -> Result<(), String> {
    for (folder, _) in CANONICAL_FOLDERS {
        fs::create_dir_all(vault.join(folder))
            .map_err(|e| format!("Failed to create folder {folder}: {e}"))?;
    }
    fs::create_dir_all(vault.join("instructions").join("rules"))
        .map_err(|e| format!("Failed to create instructions/rules: {e}"))?;
    Ok(())
}

/// Validates that a relative path stays strictly inside the vault (blocks `..` and absolute paths).
pub fn resolve_safe_rel_path(vault: &Path, rel: &str) -> Result<PathBuf, String> {
    let clean = rel.replace('\\', "/");
    let p = Path::new(&clean);
    if p.is_absolute() {
        return Err("Absolute paths are not allowed inside the vault.".to_string());
    }
    for comp in p.components() {
        match comp {
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err("Invalid path: directory traversal is blocked.".to_string());
            }
            _ => {}
        }
    }
    Ok(vault.join(p))
}

pub fn default_columns() -> Vec<KanbanColumn> {
    vec![
        KanbanColumn {
            id: "ideas".to_string(),
            title: "Ideas".to_string(),
            dot: "var(--muted-foreground)".to_string(),
        },
        KanbanColumn {
            id: "todo".to_string(),
            title: "To Do".to_string(),
            dot: "var(--foreground)".to_string(),
        },
        KanbanColumn {
            id: "in-progress".to_string(),
            title: "In Progress".to_string(),
            dot: "var(--primary)".to_string(),
        },
        KanbanColumn {
            id: "done".to_string(),
            title: "Done".to_string(),
            dot: "var(--success)".to_string(),
        },
    ]
}

pub fn load_games(vault: &Path) -> Result<Vec<GameBoard>, String> {
    let games_dir = vault.join("games");
    if !games_dir.is_dir() {
        return Ok(Vec::new());
    }

    let mut boards = Vec::new();
    let entries = fs::read_dir(&games_dir)
        .map_err(|e| format!("Failed to read games directory: {e}"))?;

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let dir_name = entry.file_name().to_string_lossy().to_string();
        if dir_name.starts_with('_') || dir_name.starts_with('.') {
            continue;
        }
        let board_file = path.join("board.json");
        if board_file.is_file() {
            let raw = fs::read_to_string(&board_file)
                .map_err(|e| format!("Failed to read {}: {e}", board_file.display()))?;
            if let Ok(mut board) = serde_json::from_str::<GameBoard>(&raw) {
                if board.id.is_empty() {
                    board.id = dir_name.clone();
                }
                if board.name.is_empty() {
                    board.name = prettify_slug(&dir_name);
                }
                if board.columns.is_empty() {
                    board.columns = default_columns();
                }
                boards.push(board);
            }
        } else {
            // Game directory exists without board.json yet — expose a default empty board
            boards.push(GameBoard {
                id: dir_name.clone(),
                name: prettify_slug(&dir_name),
                game_type: "General".to_string(),
                pitch: String::new(),
                columns: default_columns(),
                cards: Vec::new(),
            });
        }
    }

    boards.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(boards)
}

pub fn save_game_board(vault: &Path, board: &GameBoard) -> Result<GameBoard, String> {
    let slug = slugify(&board.id);
    if slug.is_empty() || slug.starts_with('_') {
        return Err("Invalid game ID.".to_string());
    }
    let game_dir = vault.join("games").join(&slug);
    fs::create_dir_all(&game_dir).map_err(|e| format!("Failed to create game folder: {e}"))?;

    let mut clean = board.clone();
    clean.id = slug.clone();

    let json = serde_json::to_string_pretty(&clean)
        .map_err(|e| format!("Failed to serialize board: {e}"))?;
    fs::write(game_dir.join("board.json"), json)
        .map_err(|e| format!("Failed to save board.json: {e}"))?;

    let _ = rebuild_brain_index(vault);
    Ok(clean)
}

pub fn create_game(vault: &Path, req: CreateGameRequest) -> Result<GameBoard, String> {
    let name = req.name.trim();
    if name.is_empty() {
        return Err("Game name cannot be empty.".to_string());
    }
    let slug = slugify(name);
    if slug.is_empty() || slug.starts_with('_') {
        return Err("Game name must include letters or numbers.".to_string());
    }

    ensure_canonical_layout(vault)?;
    let game_dir = vault.join("games").join(&slug);
    if game_dir.exists() {
        return Err(format!(
            "A game folder named 'games/{slug}' already exists. Refusing to overwrite."
        ));
    }

    fs::create_dir_all(game_dir.join("systems"))
        .map_err(|e| format!("Failed to create game folder: {e}"))?;

    let game_type = if req.game_type.trim().is_empty() {
        "General".to_string()
    } else {
        req.game_type.trim().to_string()
    };
    let pitch = req.pitch.trim().to_string();

    let board = GameBoard {
        id: slug.clone(),
        name: name.to_string(),
        game_type: game_type.clone(),
        pitch: pitch.clone(),
        columns: default_columns(),
        cards: Vec::new(),
    };

    let board_json = serde_json::to_string_pretty(&board)
        .map_err(|e| format!("Failed to serialize board: {e}"))?;
    fs::write(game_dir.join("board.json"), board_json)
        .map_err(|e| format!("Failed to write board.json: {e}"))?;

    let context_md = format!(
        "# {name}\n\n## Game Type\n{game_type}\n\n## Pitch & Core Loop\n{}\n\n## Systems & Architecture\n- Add server services, client controllers, and key conventions here.\n",
        if pitch.is_empty() {
            "Describe the core gameplay loop here."
        } else {
            &pitch
        }
    );
    fs::write(game_dir.join("context.md"), context_md)
        .map_err(|e| format!("Failed to write context.md: {e}"))?;

    rebuild_brain_index(vault)?;
    Ok(board)
}

fn prettify_slug(s: &str) -> String {
    s.split(['-', '_'])
        .filter(|part| !part.is_empty())
        .map(|part| {
            let mut chars = part.chars();
            match chars.next() {
                Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn extract_title(rel_path: &str, body: &str) -> String {
    // 1. Look for first Markdown H1 heading
    for line in body.lines() {
        let trimmed = line.trim();
        if let Some(rest) = trimmed.strip_prefix("# ") {
            let t = rest.trim();
            if !t.is_empty() {
                return t.to_string();
            }
        }
    }
    // 2. Fallback to YAML frontmatter name:
    if body.starts_with("---") {
        for line in body.lines().skip(1) {
            if line.trim() == "---" {
                break;
            }
            if let Some(rest) = line.trim().strip_prefix("name:") {
                let t = rest.trim().trim_matches('"').trim_matches('\'');
                if !t.is_empty() {
                    return prettify_slug(t);
                }
            }
        }
    }
    // 3. Fallback to file or parent folder stem
    let p = Path::new(rel_path);
    let stem = p.file_stem().and_then(|s| s.to_str()).unwrap_or("note");
    if stem.eq_ignore_ascii_case("SKILL") || stem.eq_ignore_ascii_case("context") {
        if let Some(parent) = p.parent().and_then(|d| d.file_name()).and_then(|s| s.to_str()) {
            return prettify_slug(parent);
        }
    }
    prettify_slug(stem)
}

fn extract_summary(body: &str) -> String {
    let mut in_frontmatter = false;
    for (idx, line) in body.lines().enumerate() {
        let trimmed = line.trim();
        if idx == 0 && trimmed == "---" {
            in_frontmatter = true;
            continue;
        }
        if in_frontmatter {
            if trimmed == "---" {
                in_frontmatter = false;
            }
            continue;
        }
        if trimmed.is_empty()
            || trimmed.starts_with('#')
            || trimmed.starts_with('>')
            || trimmed.starts_with("```")
            || trimmed.starts_with("---")
        {
            continue;
        }
        let cleaned = trimmed.trim_start_matches(['-', '*', ' ']).trim();
        if !cleaned.is_empty() {
            let mut s: String = cleaned.chars().take(130).collect();
            if cleaned.chars().count() > 130 {
                s.push('…');
            }
            return s;
        }
    }
    "Second Brain note".to_string()
}

fn derive_keywords(folder: &str, game_id: &Option<String>, rel_path: &str, title: &str) -> Vec<String> {
    let mut set: Vec<String> = Vec::new();
    let mut push_unique = |val: String| {
        let v = val.trim().to_lowercase();
        if v.len() >= 2 && !set.contains(&v) {
            set.push(v);
        }
    };

    push_unique(folder.to_string());
    if let Some(gid) = game_id {
        push_unique(gid.clone());
        push_unique(gid.replace('-', " "));
    }
    push_unique(title.to_string());

    let p = Path::new(rel_path);
    if let Some(stem) = p.file_stem().and_then(|s| s.to_str()) {
        if !stem.eq_ignore_ascii_case("SKILL") && !stem.eq_ignore_ascii_case("context") {
            push_unique(stem.replace(['-', '_'], " "));
        }
    }
    for word in title.split(|c: char| !c.is_alphanumeric()) {
        let lower = word.to_lowercase();
        if lower.len() >= 4
            && !matches!(
                lower.as_str(),
                "with" | "from" | "that" | "this" | "your" | "notes" | "guide" | "overview" | "template"
            )
        {
            push_unique(lower);
        }
    }
    set.truncate(10);
    set
}

fn collect_md_files(root: &Path, dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') || name == "_template" || name == "GEMINI.template.md" {
            continue;
        }
        if path.is_dir() {
            collect_md_files(root, &path, out);
        } else if path.extension().and_then(|e| e.to_str()) == Some("md") {
            out.push(path);
        }
    }
}

pub fn load_brain_notes(vault: &Path) -> Result<Vec<BrainNote>, String> {
    let index_aliases: BTreeMap<String, Vec<String>> = fs::read_to_string(vault.join("brain-index.json"))
        .ok()
        .and_then(|raw| serde_json::from_str::<BrainIndex>(&raw).ok())
        .map(|idx| {
            idx.entries
                .into_iter()
                .map(|e| (e.path, e.aliases))
                .collect()
        })
        .unwrap_or_default();

    let mut notes = Vec::new();
    let scan_folders = ["instructions", "skills", "games", "memory", "processes", "ideas"];

    for folder in scan_folders {
        let dir = vault.join(folder);
        if !dir.is_dir() {
            continue;
        }
        let mut files = Vec::new();
        collect_md_files(vault, &dir, &mut files);
        files.sort();

        for file in files {
            let Ok(rel) = file.strip_prefix(vault) else {
                continue;
            };
            let rel_str = rel.to_string_lossy().replace('\\', "/");
            let body = fs::read_to_string(&file).unwrap_or_default();
            let title = extract_title(&rel_str, &body);

            let game_id = if folder == "games" {
                rel_str.split('/').nth(1).map(|s| s.to_string())
            } else {
                None
            };

            let keywords = index_aliases
                .get(&rel_str)
                .cloned()
                .filter(|v| !v.is_empty())
                .unwrap_or_else(|| derive_keywords(folder, &game_id, &rel_str, &title));

            notes.push(BrainNote {
                id: rel_str.clone(),
                folder: folder.to_string(),
                game_id,
                title,
                path: rel_str,
                keywords,
                body,
            });
        }
    }

    Ok(notes)
}

pub fn save_brain_note(vault: &Path, rel_path: &str, body: &str) -> Result<BrainNote, String> {
    let full = resolve_safe_rel_path(vault, rel_path)?;
    if let Some(parent) = full.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create parent folder: {e}"))?;
    }
    fs::write(&full, body).map_err(|e| format!("Failed to save note: {e}"))?;
    rebuild_brain_index(vault)?;

    let notes = load_brain_notes(vault)?;
    let normalized = rel_path.replace('\\', "/");
    notes
        .into_iter()
        .find(|n| n.path == normalized)
        .ok_or_else(|| format!("Saved file '{normalized}' could not be reloaded."))
}

pub fn create_brain_note(vault: &Path, req: CreateNoteRequest) -> Result<BrainNote, String> {
    let title = req.title.trim();
    if title.is_empty() {
        return Err("Note title cannot be empty.".to_string());
    }
    let slug = slugify(title);
    if slug.is_empty() {
        return Err("Note title must contain letters or numbers.".to_string());
    }

    ensure_canonical_layout(vault)?;

    // Enforce strict canonical folder routing so existing structures are never disturbed
    let rel_path = match req.folder.as_str() {
        "instructions" => format!("instructions/rules/{slug}.md"),
        "skills" => format!("skills/{slug}/SKILL.md"),
        "games" => {
            let gid = req
                .game_id
                .as_deref()
                .map(slugify)
                .filter(|s| !s.is_empty())
                .ok_or_else(|| "Select a target game for a game note.".to_string())?;
            format!("games/{gid}/systems/{slug}.md")
        }
        "memory" => format!("memory/{slug}.md"),
        "processes" => format!("processes/{slug}.md"),
        "ideas" => format!("ideas/{slug}.md"),
        other => {
            return Err(format!("Unknown canonical folder '{other}'."));
        }
    };

    let full = resolve_safe_rel_path(vault, &rel_path)?;
    if full.exists() {
        return Err(format!(
            "A note already exists at '{rel_path}'. Refusing to overwrite existing structure."
        ));
    }

    let content = if let Some(custom_body) = req.body.filter(|b| !b.trim().is_empty()) {
        custom_body
    } else if req.folder == "skills" {
        format!(
            "---\nname: {slug}\ndescription: {title}\n---\n\n# {title}\n\nDescribe when Antigravity should invoke this skill and the steps to follow.\n"
        )
    } else {
        format!("# {title}\n\nWrite your notes here. Antigravity will pull this automatically when relevant.\n")
    };

    save_brain_note(vault, &rel_path, &content)
}

pub fn rebuild_brain_index(vault: &Path) -> Result<BrainIndex, String> {
    let notes = load_brain_notes(vault)?;
    let mut folders = BTreeMap::new();
    for (k, v) in CANONICAL_FOLDERS {
        folders.insert((*k).to_string(), (*v).to_string());
    }

    let entries = notes
        .into_iter()
        .map(|n| {
            let entry_name = if n.folder == "games" && n.path.ends_with("/context.md") {
                n.game_id.clone().unwrap_or_else(|| slugify(&n.title))
            } else {
                slugify(&n.title)
            };
            BrainIndexEntry {
                name: entry_name,
                folder: n.folder,
                path: n.path,
                aliases: n.keywords,
                summary: extract_summary(&n.body),
            }
        })
        .collect();

    let index = BrainIndex {
        schema_version: 1,
        vault_name: "antigravity-cloud-brain".to_string(),
        companion_app: "Antimatter".to_string(),
        folders,
        entries,
    };

    let json = serde_json::to_string_pretty(&index)
        .map_err(|e| format!("Failed to serialize brain-index.json: {e}"))?;
    fs::write(vault.join("brain-index.json"), json)
        .map_err(|e| format!("Failed to write brain-index.json: {e}"))?;

    Ok(index)
}

pub fn test_context_match(vault: &Path, prompt: &str) -> Result<ContextMatchResult, String> {
    let q = prompt.to_lowercase();
    let notes = load_brain_notes(vault)?;
    let mut matched = Vec::new();
    let mut skipped = Vec::new();

    for note in notes {
        let hit = note.keywords.iter().any(|k| !k.is_empty() && q.contains(k))
            || q.contains(&note.title.to_lowercase())
            || note
                .game_id
                .as_ref()
                .is_some_and(|gid| q.contains(gid) || q.contains(&gid.replace('-', " ")));
        if hit {
            matched.push(note);
        } else {
            skipped.push(note);
        }
    }

    // Fallback to preferences if nothing matched
    if matched.is_empty() {
        if let Some(pos) = skipped.iter().position(|n| n.path == "memory/preferences.md") {
            matched.push(skipped.remove(pos));
        }
    }

    Ok(ContextMatchResult { matched, skipped })
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn enforces_canonical_routing_and_blocks_overwrites() {
        let dir = tempdir().unwrap();
        let vault = dir.path();

        let game = create_game(
            vault,
            CreateGameRequest {
                name: "Protect Your Farm".into(),
                game_type: "Simulator & Defense".into(),
                pitch: "Defend crops from midnight raids".into(),
            },
        )
        .unwrap();
        assert_eq!(game.id, "protect-your-farm");
        assert!(vault.join("games/protect-your-farm/board.json").is_file());
        assert!(vault.join("games/protect-your-farm/context.md").is_file());

        // Duplicate game must fail instead of overwriting
        let dup = create_game(
            vault,
            CreateGameRequest {
                name: "Protect Your Farm".into(),
                game_type: "Simulator & Defense".into(),
                pitch: "Overwrite attempt".into(),
            },
        );
        assert!(dup.is_err());

        // Skill routes strictly into skills/<slug>/SKILL.md
        let skill = create_brain_note(
            vault,
            CreateNoteRequest {
                folder: "skills".into(),
                game_id: None,
                title: "Luau Reviewer".into(),
                body: None,
            },
        )
        .unwrap();
        assert_eq!(skill.path, "skills/luau-reviewer/SKILL.md");

        // Selective by-name matching pulls Protect Your Farm and skips unrelated skill
        let res = test_context_match(vault, "Add a storm raid to Protect Your Farm").unwrap();
        assert!(res.matched.iter().any(|n| n.path == "games/protect-your-farm/context.md"));
        assert!(res.skipped.iter().any(|n| n.path == "skills/luau-reviewer/SKILL.md"));
    }

    #[test]
    fn blocks_path_traversal() {
        let dir = tempdir().unwrap();
        assert!(resolve_safe_rel_path(dir.path(), "../outside.md").is_err());
        assert!(resolve_safe_rel_path(dir.path(), "/etc/passwd").is_err());
    }
}
