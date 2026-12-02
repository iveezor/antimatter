use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub vault_path: String,
    pub repo_url: String,
    pub auto_sync_hook: bool,
    pub secret_guard: bool,
    pub theme: String, // "dark" | "light"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KanbanColumn {
    pub id: String,
    pub title: String,
    #[serde(default = "default_col_dot")]
    pub dot: String,
}

fn default_col_dot() -> String {
    "var(--muted-foreground)".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChecklistItem {
    pub text: String,
    pub done: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KanbanCard {
    pub id: String,
    pub col: String,
    pub title: String,
    #[serde(default)]
    pub desc: String,
    #[serde(default)]
    pub checklist: Vec<ChecklistItem>,
    #[serde(default)]
    pub note_paths: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameBoard {
    pub id: String,
    pub name: String,
    #[serde(rename = "type", default = "default_game_type")]
    pub game_type: String,
    #[serde(default)]
    pub pitch: String,
    pub columns: Vec<KanbanColumn>,
    #[serde(default)]
    pub cards: Vec<KanbanCard>,
}

fn default_game_type() -> String {
    "General".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrainNote {
    pub id: String,
    pub folder: String, // instructions | skills | games | memory | processes | ideas
    pub game_id: Option<String>,
    pub title: String,
    pub path: String, // Always normalized forward-slash relative path inside vault
    pub keywords: Vec<String>,
    pub body: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrainIndexEntry {
    pub name: String,
    pub folder: String,
    pub path: String,
    pub aliases: Vec<String>,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrainIndex {
    pub schema_version: u32,
    pub vault_name: String,
    pub companion_app: String,
    pub folders: BTreeMap<String, String>,
    pub entries: Vec<BrainIndexEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncStatus {
    pub vault_exists: bool,
    pub is_git_repo: bool,
    pub branch: String,
    pub remote_url: Option<String>,
    pub pending_changes: usize,
    pub hook_installed: bool,
    pub last_message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncResult {
    pub ok: bool,
    pub message: String,
    pub status: SyncStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultSnapshot {
    pub config: AppConfig,
    pub games: Vec<GameBoard>,
    pub notes: Vec<BrainNote>,
    pub sync_status: SyncStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateGameRequest {
    pub name: String,
    #[serde(rename = "type")]
    pub game_type: String,
    pub pitch: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateNoteRequest {
    pub folder: String,
    pub game_id: Option<String>,
    pub title: String,
    pub body: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContextMatchResult {
    pub matched: Vec<BrainNote>,
    pub skipped: Vec<BrainNote>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CanvasViewport {
    #[serde(default)]
    pub x: f64,
    #[serde(default)]
    pub y: f64,
    #[serde(default = "default_zoom")]
    pub zoom: f64,
}

fn default_zoom() -> f64 {
    1.0
}

impl Default for CanvasViewport {
    fn default() -> Self {
        Self {
            x: 0.0,
            y: 0.0,
            zoom: 1.0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CanvasNode {
    pub id: String,
    #[serde(default = "default_node_kind")]
    pub kind: String, // "reference" | "note" | "output" | "frame"
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub text: String,
    #[serde(default)]
    pub image_path: Option<String>,
    #[serde(default)]
    pub x: f64,
    #[serde(default)]
    pub y: f64,
    #[serde(default = "default_node_width")]
    pub width: f64,
    #[serde(default)]
    pub height: Option<f64>,
    #[serde(default = "default_node_color")]
    pub color: String, // "neutral" | "blue" | "emerald" | "amber" | "purple" | "rose"
}

fn default_node_kind() -> String {
    "note".to_string()
}

fn default_node_width() -> f64 {
    280.0
}

fn default_node_color() -> String {
    "neutral".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CanvasEdge {
    pub id: String,
    pub from: String,
    pub to: String,
    #[serde(default)]
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameCanvas {
    #[serde(default = "default_schema_version")]
    pub schema_version: u32,
    pub game_id: String,
    #[serde(default)]
    pub viewport: CanvasViewport,
    #[serde(default)]
    pub nodes: Vec<CanvasNode>,
    #[serde(default)]
    pub edges: Vec<CanvasEdge>,
}

fn default_schema_version() -> u32 {
    1
}
