import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  BRAIN_CATEGORIES,
  DEFAULT_GAME_TYPES,
  type BrainFolder,
  type CreateGameRequest,
  type CreateNoteRequest,
  type GameBoard,
} from "../types";

interface NewCardModalProps {
  open: boolean;
  games: GameBoard[];
  defaultGameId: string;
  defaultColId: string;
  onClose: () => void;
  onCreate: (gameId: string, colId: string, title: string, desc: string) => void;
}

export function NewCardModal({
  open,
  games,
  defaultGameId,
  defaultColId,
  onClose,
  onCreate,
}: NewCardModalProps) {
  const [gameId, setGameId] = useState(defaultGameId);
  const [colId, setColId] = useState(defaultColId);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");

  useEffect(() => {
    if (open) {
      setGameId(defaultGameId || games[0]?.id || "");
      setColId(defaultColId || "ideas");
      setTitle("");
      setDesc("");
    }
  }, [open, defaultGameId, defaultColId, games]);

  if (!open) return null;

  const selectedGame = games.find((g) => g.id === gameId) || games[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !selectedGame) return;
    onCreate(selectedGame.id, colId, title.trim(), desc.trim());
    onClose();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-backdrop-fade fixed inset-x-0 top-10 bottom-0 z-50 bg-black/50 backdrop-blur-[3px] flex items-center justify-center p-4"
    >
      <div className="animate-modal-pop w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between">
          <span className="text-sm font-semibold">Add to Board</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--secondary)] text-[var(--muted-foreground)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label className="block text-xs text-[var(--muted-foreground)] mb-1">
              Title
            </label>
            <input
              autoFocus
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Add midnight storm mutation event"
              className="w-full h-9 px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--muted-foreground)] mb-1">
                Game
              </label>
              <select
                value={gameId}
                onChange={(e) => {
                  setGameId(e.target.value);
                  const nextGame = games.find((g) => g.id === e.target.value);
                  setColId(nextGame?.columns[0]?.id ?? "ideas");
                }}
                className="w-full h-9 px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)]"
              >
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[var(--muted-foreground)] mb-1">
                Column
              </label>
              <select
                value={colId}
                onChange={(e) => setColId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)]"
              >
                {(selectedGame?.columns ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--muted-foreground)] mb-1">
              Notes
            </label>
            <textarea
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Short pitch, mechanics, or reminders…"
              className="w-full p-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-lg border border-[var(--border)] text-xs text-[var(--muted-foreground)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-pop h-8 px-4 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer"
            >
              Add Card
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface NewGameModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (req: CreateGameRequest) => Promise<void>;
}

export function NewGameModal({ open, onClose, onCreate }: NewGameModalProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState(DEFAULT_GAME_TYPES[0]);
  const [customType, setCustomType] = useState("");
  const [pitch, setPitch] = useState("");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName("");
      setType(DEFAULT_GAME_TYPES[0]);
      setCustomType("");
      setPitch("");
      setErr(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const chosenType = type === "__custom__" ? customType.trim() || "General" : type;
    try {
      await onCreate({ name: name.trim(), type: chosenType, pitch: pitch.trim() });
      onClose();
    } catch (error) {
      setErr(String(error));
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-backdrop-fade fixed inset-x-0 top-10 bottom-0 z-50 bg-black/50 backdrop-blur-[3px] flex items-center justify-center p-4"
    >
      <div className="animate-modal-pop w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between">
          <span className="text-sm font-semibold">Create New Game</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--secondary)] text-[var(--muted-foreground)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {err && (
            <div className="p-2.5 rounded-lg bg-[var(--error)]/10 border border-[var(--error)]/40 text-xs text-[var(--error)]">
              {err}
            </div>
          )}

          <div>
            <label className="block text-xs text-[var(--muted-foreground)] mb-1">
              Game Name
            </label>
            <input
              autoFocus
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Protect Your Farm"
              className="w-full h-9 px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div>
            <label className="block text-xs text-[var(--muted-foreground)] mb-1">
              Game Type
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)]"
            >
              {DEFAULT_GAME_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
              <option value="__custom__">Custom game type…</option>
            </select>
          </div>

          {type === "__custom__" && (
            <div>
              <label className="block text-xs text-[var(--muted-foreground)] mb-1">
                Custom Game Type
              </label>
              <input
                required
                type="text"
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                placeholder="e.g. Horror & Survival"
                className="w-full h-9 px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-[var(--muted-foreground)] mb-1">
              Short Pitch
            </label>
            <input
              type="text"
              value={pitch}
              onChange={(e) => setPitch(e.target.value)}
              placeholder="One-line summary of the core loop"
              className="w-full h-9 px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-lg border border-[var(--border)] text-xs text-[var(--muted-foreground)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-pop h-8 px-4 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer"
            >
              Create Game &amp; Board
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface NewNoteModalProps {
  open: boolean;
  games: GameBoard[];
  defaultFolder: BrainFolder;
  defaultGameId: string | null;
  onClose: () => void;
  onCreate: (req: CreateNoteRequest) => Promise<void>;
}

export function NewNoteModal({
  open,
  games,
  defaultFolder,
  defaultGameId,
  onClose,
  onCreate,
}: NewNoteModalProps) {
  const [folder, setFolder] = useState<BrainFolder>(defaultFolder);
  const [gameId, setGameId] = useState<string>(defaultGameId || games[0]?.id || "");
  const [title, setTitle] = useState("");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFolder(defaultFolder);
      setGameId(defaultGameId || games[0]?.id || "");
      setTitle("");
      setErr(null);
    }
  }, [open, defaultFolder, defaultGameId, games]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await onCreate({
        folder,
        gameId: folder === "games" ? gameId || null : null,
        title: title.trim(),
      });
      onClose();
    } catch (error) {
      setErr(String(error));
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-backdrop-fade fixed inset-x-0 top-10 bottom-0 z-50 bg-black/50 backdrop-blur-[3px] flex items-center justify-center p-4"
    >
      <div className="animate-modal-pop w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between">
          <span className="text-sm font-semibold">New Second Brain Note</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--secondary)] text-[var(--muted-foreground)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {err && (
            <div className="p-2.5 rounded-lg bg-[var(--error)]/10 border border-[var(--error)]/40 text-xs text-[var(--error)]">
              {err}
            </div>
          )}

          <div>
            <label className="block text-xs text-[var(--muted-foreground)] mb-1">
              Save under
            </label>
            <select
              value={folder}
              onChange={(e) => setFolder(e.target.value as BrainFolder)}
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)]"
            >
              {BRAIN_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {folder === "games" && (
            <div>
              <label className="block text-xs text-[var(--muted-foreground)] mb-1">
                Game
              </label>
              <select
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)]"
              >
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs text-[var(--muted-foreground)] mb-1">
              Title
            </label>
            <input
              autoFocus
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Raid Event Balancing"
              className="w-full h-9 px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-lg border border-[var(--border)] text-xs text-[var(--muted-foreground)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-pop h-8 px-4 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer"
            >
              Create Note
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface EditGameModalProps {
  game: GameBoard | null;
  onClose: () => void;
  onSave: (updated: GameBoard) => Promise<void>;
}

export function EditGameModal({ game, onClose, onSave }: EditGameModalProps) {
  const [name, setName] = useState("");
  const [gameType, setGameType] = useState(DEFAULT_GAME_TYPES[0]);
  const [customType, setCustomType] = useState("");
  const [pitch, setPitch] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!game) return;
    setName(game.name);
    if (DEFAULT_GAME_TYPES.includes(game.type)) {
      setGameType(game.type);
      setCustomType("");
    } else {
      setGameType("__custom__");
      setCustomType(game.type);
    }
    setPitch(game.pitch);
  }, [game]);

  if (!game) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const resolvedType =
      gameType === "__custom__"
        ? customType.trim() || "General"
        : gameType;
    setSaving(true);
    try {
      await onSave({
        ...game,
        name: trimmedName,
        type: resolvedType,
        pitch: pitch.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-backdrop-fade fixed inset-x-0 top-10 bottom-0 z-50 bg-black/50 backdrop-blur-[3px] flex items-center justify-center p-4"
    >
      <div className="animate-modal-pop w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between">
          <span className="text-sm font-semibold">Edit Game</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--secondary)] text-[var(--muted-foreground)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label className="block text-xs text-[var(--muted-foreground)] mb-1">
              Game Name
            </label>
            <input
              autoFocus
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div>
            <label className="block text-xs text-[var(--muted-foreground)] mb-1">
              Game Type
            </label>
            <select
              value={gameType}
              onChange={(e) => setGameType(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
            >
              {DEFAULT_GAME_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
              <option value="__custom__">Custom type…</option>
            </select>
            {gameType === "__custom__" && (
              <input
                type="text"
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                placeholder="e.g. Horror Co-op"
                className="mt-2 w-full h-9 px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
              />
            )}
          </div>

          <div>
            <label className="block text-xs text-[var(--muted-foreground)] mb-1">
              Description / Core Loop
            </label>
            <textarea
              rows={3}
              value={pitch}
              onChange={(e) => setPitch(e.target.value)}
              placeholder="Short description of the game…"
              className="w-full p-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs leading-relaxed text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)] resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="btn-subtle h-8 px-3 rounded-lg border border-[var(--border)] text-xs text-[var(--muted-foreground)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-pop h-8 px-4 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteGameModalProps {
  game: GameBoard | null;
  onClose: () => void;
  onConfirm: (gameId: string) => Promise<void>;
}

export function DeleteGameModal({
  game,
  onClose,
  onConfirm,
}: DeleteGameModalProps) {
  const [deleting, setDeleting] = useState(false);

  if (!game) return null;

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm(game.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-backdrop-fade fixed inset-x-0 top-10 bottom-0 z-50 bg-black/50 backdrop-blur-[3px] flex items-center justify-center p-4"
    >
      <div className="animate-modal-pop w-full max-w-sm bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between">
          <span className="text-sm font-semibold text-[var(--error)]">
            Delete Game
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--secondary)] text-[var(--muted-foreground)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
            Delete <strong className="text-[var(--foreground)]">{game.name}</strong> and its isolated folder{" "}
            <code className="font-mono text-[11px]">games/{game.id}/</code> (board, canvas, assets, and game notes)?
          </p>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-subtle h-8 px-3 rounded-lg border border-[var(--border)] text-xs text-[var(--muted-foreground)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirm}
              className="btn-pop h-8 px-4 rounded-lg bg-[var(--error)] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {deleting ? "Deleting…" : "Delete Game"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
