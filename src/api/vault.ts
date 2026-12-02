import { invoke } from "@tauri-apps/api/core";
import type {
  AppConfig,
  BrainNote,
  ContextMatchResult,
  CreateGameRequest,
  CreateNoteRequest,
  GameBoard,
  GameCanvas,
  SyncResult,
  VaultSnapshot,
} from "../types";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

// Browser-only fallback state so `npm run dev` previews cleanly outside Tauri too
let browserState: VaultSnapshot = {
  config: {
    vaultPath: "~/antigravity-cloud-brain",
    repoUrl: "https://github.com/iveezor/antigravity-cloud-brain.git",
    autoSyncHook: true,
    secretGuard: true,
    theme: "dark",
  },
  games: [
    {
      id: "protect-your-farm",
      name: "Protect Your Farm",
      type: "Simulator & Defense",
      pitch: "Plant and mutate crops, build defenses, and survive midnight pest raids.",
      columns: [
        { id: "ideas", title: "Ideas", dot: "var(--muted-foreground)" },
        { id: "todo", title: "To Do", dot: "var(--foreground)" },
        { id: "in-progress", title: "In Progress", dot: "var(--primary)" },
        { id: "done", title: "Done", dot: "var(--success)" },
      ],
      cards: [
        {
          id: "g1-1",
          col: "ideas",
          title: "Midnight storm crop raid event",
          desc: "Every 20 minutes a storm boosts mutation chances while pests raid outer plots.",
          checklist: [
            { text: "Add server storm timer attribute", done: true },
            { text: "Scale pest health by player count", done: false },
          ],
          notePaths: ["games/protect-your-farm/context.md"],
        },
        {
          id: "g1-2",
          col: "in-progress",
          title: "ProfileStore saving & safe shutdown",
          desc: "Save farm plots, seeds, and tool upgrades cleanly with BindToClose.",
          checklist: [
            { text: "Handle PlayerAdded startup race", done: true },
            { text: "Test shutdown lock release in Studio", done: false },
          ],
          notePaths: ["memory/roblox-studio/known-pitfalls.md"],
        },
      ],
    },
    {
      id: "animal-fighters",
      name: "Animal Fighters",
      type: "Action & Combat",
      pitch: "Collect and evolve animal companions for fast-paced arena battles.",
      columns: [
        { id: "ideas", title: "Ideas", dot: "var(--muted-foreground)" },
        { id: "todo", title: "To Do", dot: "var(--foreground)" },
        { id: "in-progress", title: "In Progress", dot: "var(--primary)" },
        { id: "done", title: "Done", dot: "var(--success)" },
      ],
      cards: [
        {
          id: "g2-1",
          col: "ideas",
          title: "Tag-team evolution combo finisher",
          desc: "Two evolved pets trigger a synchronized burst skill with shared cooldown.",
          checklist: [],
          notePaths: [],
        },
      ],
    },
  ],
  notes: [
    {
      id: "instructions/GEMINI.md",
      folder: "instructions",
      gameId: null,
      title: "Global Antigravity Instructions",
      path: "instructions/GEMINI.md",
      keywords: ["instructions", "gemini", "global", "rules"],
      body: "# Global Antigravity Instructions\n\nRead brain-index.json first and pull only notes relevant by name.",
    },
    {
      id: "memory/preferences.md",
      folder: "memory",
      gameId: null,
      title: "Developer Preferences",
      path: "memory/preferences.md",
      keywords: ["preferences", "tauri", "react", "windows", "linux"],
      body: "# Developer Preferences\n\n- Always use Tauri v2 (Rust) + React + TypeScript (never Electron).\n- Calm Antigravity-native UI.",
    },
    {
      id: "games/protect-your-farm/context.md",
      folder: "games",
      gameId: "protect-your-farm",
      title: "Protect Your Farm",
      path: "games/protect-your-farm/context.md",
      keywords: ["protect your farm", "farm", "crop", "raid"],
      body: "# Protect Your Farm\n\nPlant seeds -> defend plots from pests and midnight raids -> harvest mutated crops.",
    },
    {
      id: "memory/roblox-studio/known-pitfalls.md",
      folder: "memory",
      gameId: null,
      title: "Roblox Known Pitfalls",
      path: "memory/roblox-studio/known-pitfalls.md",
      keywords: ["pitfalls", "datastore", "bindtoclose", "playeradded"],
      body: "# Roblox Known Pitfalls\n\n- Always pair Players.PlayerAdded with Players:GetPlayers().\n- Always wire game:BindToClose().",
    },
  ],
  syncStatus: {
    vaultExists: true,
    isGitRepo: true,
    branch: "main",
    remoteUrl: "https://github.com/iveezor/antigravity-cloud-brain.git",
    pendingChanges: 0,
    hookInstalled: true,
    lastMessage: "Preview mode (launch via Tauri for live filesystem & Git sync)",
  },
};

export async function loadWorkspace(): Promise<VaultSnapshot> {
  if (isTauriRuntime()) {
    return invoke<VaultSnapshot>("load_workspace");
  }
  return structuredClone(browserState);
}

export async function saveSettings(newConfig: AppConfig): Promise<VaultSnapshot> {
  if (isTauriRuntime()) {
    return invoke<VaultSnapshot>("save_settings", { newConfig });
  }
  browserState.config = { ...newConfig };
  browserState.syncStatus.hookInstalled = newConfig.autoSyncHook;
  return structuredClone(browserState);
}

export async function saveGameBoard(board: GameBoard): Promise<GameBoard> {
  if (isTauriRuntime()) {
    return invoke<GameBoard>("save_game_board", { board });
  }
  const idx = browserState.games.findIndex((g) => g.id === board.id);
  if (idx >= 0) browserState.games[idx] = structuredClone(board);
  else browserState.games.push(structuredClone(board));
  return structuredClone(board);
}

export async function createGame(req: CreateGameRequest): Promise<VaultSnapshot> {
  if (isTauriRuntime()) {
    return invoke<VaultSnapshot>("create_game", { req });
  }
  const slug = req.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (browserState.games.some((g) => g.id === slug)) {
    throw new Error(`Game '${slug}' already exists.`);
  }
  browserState.games.push({
    id: slug,
    name: req.name.trim(),
    type: req.type.trim() || "General",
    pitch: req.pitch.trim(),
    columns: [
      { id: "ideas", title: "Ideas", dot: "var(--muted-foreground)" },
      { id: "todo", title: "To Do", dot: "var(--foreground)" },
      { id: "in-progress", title: "In Progress", dot: "var(--primary)" },
      { id: "done", title: "Done", dot: "var(--success)" },
    ],
    cards: [],
  });
  browserState.notes.push({
    id: `games/${slug}/context.md`,
    folder: "games",
    gameId: slug,
    title: req.name.trim(),
    path: `games/${slug}/context.md`,
    keywords: [req.name.trim().toLowerCase(), slug],
    body: `# ${req.name.trim()}\n\n${req.pitch.trim() || "Describe the core loop here."}`,
  });
  return structuredClone(browserState);
}

export async function deleteGame(gameId: string): Promise<VaultSnapshot> {
  if (isTauriRuntime()) {
    return invoke<VaultSnapshot>("delete_game", { gameId });
  }
  browserState.games = browserState.games.filter((g) => g.id !== gameId);
  browserState.notes = browserState.notes.filter((n) => n.gameId !== gameId);
  return structuredClone(browserState);
}

export async function saveBrainNote(path: string, body: string): Promise<BrainNote> {
  if (isTauriRuntime()) {
    return invoke<BrainNote>("save_brain_note", { path, body });
  }
  const note = browserState.notes.find((n) => n.path === path);
  if (!note) throw new Error(`Note '${path}' not found.`);
  note.body = body;
  const h1 = body.split("\n").find((l) => l.trim().startsWith("# "));
  if (h1) note.title = h1.trim().slice(2).trim();
  return structuredClone(note);
}

export async function createBrainNote(req: CreateNoteRequest): Promise<BrainNote> {
  if (isTauriRuntime()) {
    return invoke<BrainNote>("create_brain_note", { req });
  }
  const slug = req.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const path =
    req.folder === "skills"
      ? `skills/${slug}/SKILL.md`
      : req.folder === "instructions"
        ? `instructions/rules/${slug}.md`
        : req.folder === "games"
          ? `games/${req.gameId}/systems/${slug}.md`
          : `${req.folder}/${slug}.md`;
  if (browserState.notes.some((n) => n.path === path)) {
    throw new Error(`A note already exists at '${path}'.`);
  }
  const note: BrainNote = {
    id: path,
    folder: req.folder,
    gameId: req.folder === "games" ? req.gameId : null,
    title: req.title.trim(),
    path,
    keywords: [req.title.trim().toLowerCase(), req.folder],
    body: req.body || `# ${req.title.trim()}\n\nWrite your notes here.`,
  };
  browserState.notes.push(note);
  return structuredClone(note);
}

export async function syncNow(): Promise<SyncResult> {
  if (isTauriRuntime()) {
    return invoke<SyncResult>("sync_now");
  }
  return {
    ok: true,
    message: "Synced cleanly (browser preview)",
    status: structuredClone(browserState.syncStatus),
  };
}

export async function cloneCloudVault(
  repoUrl: string,
  targetPath: string
): Promise<VaultSnapshot> {
  if (isTauriRuntime()) {
    return invoke<VaultSnapshot>("clone_cloud_vault", { repoUrl, targetPath });
  }
  browserState.config.repoUrl = repoUrl;
  browserState.config.vaultPath = targetPath;
  return structuredClone(browserState);
}

export async function testContextLookup(prompt: string): Promise<ContextMatchResult> {
  if (isTauriRuntime()) {
    return invoke<ContextMatchResult>("test_context_lookup", { prompt });
  }
  const q = prompt.toLowerCase();
  const matched: BrainNote[] = [];
  const skipped: BrainNote[] = [];
  for (const n of browserState.notes) {
    const hit =
      n.keywords.some((k) => q.includes(k)) ||
      q.includes(n.title.toLowerCase()) ||
      (n.gameId ? q.includes(n.gameId) || q.includes(n.gameId.replace(/-/g, " ")) : false);
    if (hit) matched.push(n);
    else skipped.push(n);
  }
  return { matched, skipped };
}

const browserCanvases: Record<string, GameCanvas> = {};
const browserImages: Record<string, string> = {};

export async function loadGameCanvas(gameId: string): Promise<GameCanvas> {
  if (isTauriRuntime()) {
    return invoke<GameCanvas>("load_game_canvas", { gameId });
  }
  if (!browserCanvases[gameId]) {
    browserCanvases[gameId] = {
      schemaVersion: 1,
      gameId,
      viewport: { x: 40, y: 40, zoom: 1 },
      nodes: [
        {
          id: "ref-grid",
          kind: "reference",
          title: "Ground Grid Visual Reference",
          text: "Drop or paste a screenshot of the ground placement grid here. Note stud spacing, tile highlight glow, and invalid-placement red tint.",
          imagePath: null,
          x: 60,
          y: 90,
          width: 280,
          color: "blue",
        },
        {
          id: "note-rules",
          kind: "note",
          title: "Grid Snapping Rules",
          text: "- 2x2 stud grid snap on walkable plot floor\n- Press R to rotate 90° smoothly\n- Server validates plot bounds & overlap",
          imagePath: null,
          x: 420,
          y: 90,
          width: 270,
          color: "amber",
        },
        {
          id: "out-system",
          kind: "output",
          title: "GridPlacementController.luau",
          text: "AI / MCP target output spec combining the visual reference and snapping rules.",
          imagePath: null,
          x: 770,
          y: 120,
          width: 280,
          color: "emerald",
        },
      ],
      edges: [
        { id: "e-1", from: "ref-grid", to: "out-system", label: "visual ref" },
        { id: "e-2", from: "note-rules", to: "out-system", label: "rules" },
      ],
    };
  }
  return structuredClone(browserCanvases[gameId]);
}

export async function saveGameCanvas(canvas: GameCanvas): Promise<GameCanvas> {
  if (isTauriRuntime()) {
    return invoke<GameCanvas>("save_game_canvas", { canvas });
  }
  browserCanvases[canvas.gameId] = structuredClone(canvas);
  return structuredClone(canvas);
}

export async function saveCanvasImage(
  gameId: string,
  filename: string,
  dataBase64: string
): Promise<string> {
  if (isTauriRuntime()) {
    return invoke<string>("save_canvas_image", { gameId, filename, dataBase64 });
  }
  const rel = `games/${gameId}/assets/${Date.now()}-${filename}`;
  browserImages[rel] = dataBase64;
  return rel;
}

export async function readVaultImage(relPath: string): Promise<string> {
  if (isTauriRuntime()) {
    return invoke<string>("read_vault_image", { relPath });
  }
  return browserImages[relPath] ?? "";
}
