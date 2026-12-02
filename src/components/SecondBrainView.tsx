import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { BRAIN_CATEGORIES, type BrainNote, type GameBoard } from "../types";

interface SecondBrainViewProps {
  notes: BrainNote[];
  games: GameBoard[];
  activeNotePath: string | null;
  search: string;
  onSelectNote: (path: string) => void;
  onSaveNote: (path: string, body: string) => Promise<void>;
  onOpenNewNote: () => void;
}

export function SecondBrainView({
  notes,
  games,
  activeNotePath,
  search,
  onSelectNote,
  onSaveNote,
  onOpenNewNote,
}: SecondBrainViewProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const activeNote =
    notes.find((n) => n.path === activeNotePath) || notes[0] || null;

  const [draftBody, setDraftBody] = useState(activeNote?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraftBody(activeNote?.body ?? "");
    setSavedNotice(false);
  }, [activeNote?.path, activeNote?.body]);

  const q = search.trim().toLowerCase();

  const handleSave = async () => {
    if (!activeNote) return;
    setSaving(true);
    try {
      await onSaveNote(activeNote.path, draftBody);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  const gameNameMap = new Map(games.map((g) => [g.id, g.name]));

  const renderNoteRow = (note: BrainNote) => {
    const active = activeNote?.path === note.path;
    return (
      <button
        key={note.path}
        type="button"
        onClick={() => onSelectNote(note.path)}
        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors truncate ${
          active
            ? "bg-[var(--secondary)] text-[var(--foreground)] font-medium"
            : "text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)]"
        }`}
      >
        {note.title}
      </button>
    );
  };

  return (
    <section className="flex-1 flex flex-col md:flex-row min-h-0">
      {/* Human-Friendly Hierarchical Folder Tree */}
      <div className="w-full md:w-72 shrink-0 border-b md:border-b-0 md:border-r border-[var(--border)] bg-[var(--sidebar)]/50 flex flex-col max-h-64 md:max-h-none">
        <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--muted-foreground)]">
            Organized Folders
          </span>
          <button
            type="button"
            onClick={onOpenNewNote}
            className="text-xs text-[var(--primary)] hover:underline font-medium"
          >
            + New Note
          </button>
        </div>

        <div className="p-2.5 space-y-1.5 overflow-y-auto scroll-thin flex-1">
          {BRAIN_CATEGORIES.map((cat) => {
            const items = notes.filter((n) => {
              if (n.folder !== cat.id) return false;
              if (q) {
                const hay = (
                  n.title +
                  " " +
                  n.body +
                  " " +
                  n.keywords.join(" ")
                ).toLowerCase();
                if (!hay.includes(q)) return false;
              }
              return true;
            });

            if (q && items.length === 0) return null;
            const isCollapsed = !!collapsed[cat.id] && !q;

            return (
              <div key={cat.id}>
                <button
                  type="button"
                  onClick={() =>
                    setCollapsed((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))
                  }
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--secondary)] text-xs font-medium text-[var(--foreground)]"
                >
                  <span className="flex items-center gap-2">
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[var(--muted-foreground)] transition-transform ${
                        isCollapsed ? "-rotate-90" : ""
                      }`}
                    />
                    <span>{cat.label}</span>
                  </span>
                  <span className="text-[var(--muted-foreground)] font-normal">
                    {items.length}
                  </span>
                </button>

                {!isCollapsed && (
                  <div className="mt-0.5 ml-4 pl-2.5 border-l border-[var(--border)] space-y-0.5">
                    {items.length === 0 ? (
                      <div className="px-2.5 py-1 text-xs text-[var(--muted-foreground)] opacity-60">
                        Empty
                      </div>
                    ) : cat.id === "games" ? (
                      Object.entries(
                        items.reduce<Record<string, BrainNote[]>>((acc, n) => {
                          const label =
                            (n.gameId && gameNameMap.get(n.gameId)) ||
                            n.gameId ||
                            "Other";
                          if (!acc[label]) acc[label] = [];
                          acc[label].push(n);
                          return acc;
                        }, {})
                      ).map(([gameLabel, gNotes]) => (
                        <div key={gameLabel} className="space-y-0.5">
                          <div className="px-2 pt-1.5 pb-0.5 text-xs text-[var(--muted-foreground)] opacity-75">
                            {gameLabel}
                          </div>
                          {gNotes.map(renderNoteRow)}
                        </div>
                      ))
                    ) : (
                      items.map(renderNoteRow)
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Calm Spacious Editor */}
      <div className="flex-1 min-w-0 flex flex-col overflow-y-auto scroll-thin p-5 sm:p-7">
        {activeNote ? (
          <div className="max-w-3xl w-full mx-auto space-y-4 flex-1 flex flex-col">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="text-xs text-[var(--muted-foreground)]">
                  {BRAIN_CATEGORIES.find((c) => c.id === activeNote.folder)?.label}
                  {activeNote.gameId
                    ? ` / ${gameNameMap.get(activeNote.gameId) || activeNote.gameId}`
                    : ""}
                </div>
                <h1 className="text-lg font-semibold tracking-tight text-[var(--foreground)]">
                  {activeNote.title}
                </h1>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="h-8 px-3.5 rounded-lg bg-[var(--secondary)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] text-xs font-medium transition-colors shrink-0 disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </div>

            <textarea
              value={draftBody}
              onChange={(e) => {
                setDraftBody(e.target.value);
                setSavedNotice(false);
              }}
              rows={16}
              className="w-full flex-1 min-h-[280px] p-4 rounded-xl bg-[var(--card)] border border-[var(--card-border)] text-sm leading-relaxed text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)] resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[var(--muted-foreground)]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span>Pulled when you mention:</span>
                <div className="flex flex-wrap gap-1">
                  {activeNote.keywords.slice(0, 6).map((k) => (
                    <span
                      key={k}
                      className="px-2 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--foreground)]"
                    >
                      {k}
                    </span>
                  ))}
                </div>
              </div>
              <span className="opacity-60">{activeNote.path}</span>
            </div>

            {savedNotice && (
              <div className="text-xs text-[var(--success)]">
                Saved to your Second Brain and refreshed index.
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3">
            <div className="text-sm font-medium">No Second Brain notes found yet</div>
            <p className="text-xs text-[var(--muted-foreground)] max-w-sm">
              Connect your Cloud Brain folder in Sync &amp; Specs or create your first note.
            </p>
            <button
              type="button"
              onClick={onOpenNewNote}
              className="h-8 px-3.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium"
            >
              + New Note
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
