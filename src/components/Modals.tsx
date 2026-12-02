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
