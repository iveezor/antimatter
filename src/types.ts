export type BrainFolder =
  | "instructions"
  | "skills"
  | "games"
  | "memory"
  | "processes"
  | "ideas";

export interface AppConfig {
  vaultPath: string;
  repoUrl: string;
  autoSyncHook: boolean;
  secretGuard: boolean;
  theme: "dark" | "light";
}

export interface KanbanColumn {
  id: string;
  title: string;
  dot: string;
}

export interface ChecklistItem {
  text: string;
  done: boolean;
}

export interface KanbanCard {
  id: string;
  col: string;
  title: string;
  desc: string;
  checklist: ChecklistItem[];
  notePaths: string[];
}

export interface GameBoard {
  id: string;
  name: string;
  type: string;
  pitch: string;
  columns: KanbanColumn[];
  cards: KanbanCard[];
}

export interface BrainNote {
  id: string;
  folder: BrainFolder;
  gameId: string | null;
  title: string;
  path: string;
  keywords: string[];
  body: string;
}

export interface SyncStatus {
  vaultExists: boolean;
  isGitRepo: boolean;
  branch: string;
  remoteUrl: string | null;
  pendingChanges: number;
  hookInstalled: boolean;
  lastMessage: string;
}

export interface SyncResult {
  ok: boolean;
  message: string;
  status: SyncStatus;
}

export interface VaultSnapshot {
  config: AppConfig;
  games: GameBoard[];
  notes: BrainNote[];
  syncStatus: SyncStatus;
}

export interface CreateGameRequest {
  name: string;
  type: string;
  pitch: string;
}

export interface CreateNoteRequest {
  folder: BrainFolder;
  gameId: string | null;
  title: string;
  body?: string;
}

export interface ContextMatchResult {
  matched: BrainNote[];
  skipped: BrainNote[];
}

export const BRAIN_CATEGORIES: { id: BrainFolder; label: string }[] = [
  { id: "instructions", label: "Instructions" },
  { id: "skills", label: "Skills" },
  { id: "games", label: "Games" },
  { id: "memory", label: "Memory & Preferences" },
  { id: "processes", label: "Processes" },
  { id: "ideas", label: "Ideas" },
];

export const DEFAULT_GAME_TYPES = [
  "Simulator & Defense",
  "Action & Combat",
  "Tycoon & Strategy",
  "RPG & Adventure",
  "Social & Cozy",
];
