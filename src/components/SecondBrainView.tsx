import { useCallback, useEffect, useState } from "react";
import {
  ChevronDown,
  Columns2,
  Copy,
  Eye,
  FileText,
  Network,
  Pencil,
} from "lucide-react";
import { BRAIN_CATEGORIES, type BrainNote, type GameBoard } from "../types";
import { BrainGraphView } from "./BrainGraphView";
import { ContextMenu, type ContextMenuEntry } from "./ContextMenu";
import { MarkdownView } from "./MarkdownView";

type NoteViewMode = "preview" | "split" | "edit";
type BrainTab = "notes" | "graph";

interface SecondBrainViewProps {
  notes: BrainNote[];
  games: GameBoard[];
  activeNotePath: string | null;
  search: string;
  onSelectNote: (path: string) => void;
  onSelectGame?: (gameId: string) => void;
  onSaveNote: (path: string, body: string) => Promise<void>;
  onOpenNewNote: () => void;
}

export function SecondBrainView({
  notes,
  games,
  activeNotePath,
  search,
  onSelectNote,
  onSelectGame,
  onSaveNote,
  onOpenNewNote,
}: SecondBrainViewProps) {
  const [brainTab, setBrainTab] = useState<BrainTab>("notes");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [mode, setMode] = useState<NoteViewMode>("preview");
  const [noteMenu, setNoteMenu] = useState<{
    note: BrainNote;
    x: number;
    y: number;
  } | null>(null);
  const activeNote =
    notes.find((n) => n.path === activeNotePath) || notes[0] || null;

  const [draftBody, setDraftBody] = useState(activeNote?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraftBody(activeNote?.body ?? "");
    setSavedNotice(false);
  }, [activeNote?.path, activeNote?.body]);

  const isDirty = Boolean(activeNote) && draftBody !== (activeNote?.body ?? "");

  const handleSave = useCallback(async () => {
    if (!activeNote || saving) return;
    setSaving(true);
    try {
      await onSaveNote(activeNote.path, draftBody);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  }, [activeNote, draftBody, onSaveNote, saving]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        if (!activeNote) return;
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeNote, handleSave]);

  const handleEditorKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextValue =
        draftBody.slice(0, start) + "  " + draftBody.slice(end);
      setDraftBody(nextValue);
      setSavedNotice(false);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const q = search.trim().toLowerCase();
  const gameNameMap = new Map(games.map((g) => [g.id, g.name]));

  const noteMenuEntries: ContextMenuEntry[] = noteMenu
    ? [
        { type: "header", label: noteMenu.note.title },
        {
          type: "item",
          label: "Open in Preview",
          icon: <Eye className="w-3.5 h-3.5" />,
          onSelect: () => {
            onSelectNote(noteMenu.note.path);
            setMode("preview");
          },
        },
        {
          type: "item",
          label: "Open in Split",
          icon: <Columns2 className="w-3.5 h-3.5" />,
          onSelect: () => {
            onSelectNote(noteMenu.note.path);
            setMode("split");
          },
        },
        {
          type: "item",
          label: "Open in Edit",
          icon: <Pencil className="w-3.5 h-3.5" />,
          onSelect: () => {
            onSelectNote(noteMenu.note.path);
            setMode("edit");
          },
        },
        { type: "divider" },
        {
          type: "item",
          label: "Copy Vault Path",
          icon: <Copy className="w-3.5 h-3.5" />,
          onSelect: () => {
            navigator.clipboard?.writeText(noteMenu.note.path).catch(() => {});
          },
        },
      ]
    : [];

  const renderNoteRow = (note: BrainNote) => {
    const active = activeNote?.path === note.path;
    return (
      <button
        key={note.path}
        type="button"
        onClick={() => onSelectNote(note.path)}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setNoteMenu({ note, x: e.clientX, y: e.clientY });
        }}
        className={`btn-subtle w-full text-left px-2.5 py-1.5 rounded-lg text-xs truncate cursor-pointer ${
          active
            ? "bg-[var(--secondary)] text-[var(--foreground)] font-medium shadow-xs"
            : "text-[var(--muted-foreground)] hover:bg-[var(--secondary)]/80 hover:text-[var(--foreground)]"
        }`}
      >
        {note.title}
      </button>
    );
  };

  return (
    <section className="flex-1 flex flex-col min-h-0 animate-view-enter">
      {/* Second Brain Sub-header: Notes | Entire Brain Graph View */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-[var(--border)] bg-[var(--background)]/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <p className="text-xs text-[var(--muted-foreground)] truncate max-w-xl">
          Synced Antigravity Cloud Brain · {notes.length} note{notes.length === 1 ? "" : "s"} across {games.length} game{games.length === 1 ? "" : "s"}
        </p>

        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--sidebar)] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setBrainTab("notes")}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-all duration-200 cursor-pointer ${
              brainTab === "notes"
                ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Notes</span>
          </button>
          <button
            type="button"
            onClick={() => setBrainTab("graph")}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-all duration-200 cursor-pointer ${
              brainTab === "graph"
                ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            <span>Graph View</span>
          </button>
        </div>
      </div>

      {brainTab === "graph" ? (
        <div
          key="brain-graph-pane"
          className="flex-1 min-h-0 flex flex-col animate-view-enter"
        >
          <BrainGraphView
            mode="brain"
            games={games}
            notes={notes}
            search={search}
            onOpenNote={(path) => {
              onSelectNote(path);
              setBrainTab("notes");
            }}
            onOpenGame={onSelectGame}
          />
        </div>
      ) : (
      <div className="flex-1 flex flex-col md:flex-row min-h-0 animate-view-enter">
      {/* Human-Friendly Hierarchical Folder Tree */}
      <div className="w-full md:w-72 shrink-0 border-b md:border-b-0 md:border-r border-[var(--border)] bg-[var(--sidebar)]/50 flex flex-col max-h-64 md:max-h-none">
        <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--muted-foreground)]">
            Organized Folders
          </span>
          <button
            type="button"
            onClick={onOpenNewNote}
            className="btn-subtle text-xs text-[var(--primary)] hover:underline font-medium cursor-pointer"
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
                  className="btn-subtle w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--secondary)] text-xs font-medium text-[var(--foreground)] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[var(--muted-foreground)] transition-transform duration-200 ${
                        isCollapsed ? "-rotate-90" : ""
                      }`}
                    />
                    <span>{cat.label}</span>
                  </span>
                  <span className="text-[var(--muted-foreground)] font-normal">
                    {items.length}
                  </span>
                </button>

                <div
                  className="accordion-grid"
                  data-collapsed={isCollapsed ? "true" : "false"}
                >
                  <div className="accordion-inner">
                    <div className="mt-0.5 ml-4 pl-2.5 border-l border-[var(--border)] space-y-0.5 pb-1">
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
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Calm Spacious Markdown Reader & Editor */}
      <div className="flex-1 min-w-0 flex flex-col overflow-y-auto scroll-thin p-5 sm:p-7">
        {activeNote ? (
          <div
            key={activeNote.path}
            className={`${
              mode === "split" ? "max-w-none" : "max-w-4xl"
            } w-full mx-auto space-y-4 flex-1 flex flex-col animate-view-enter`}
          >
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

              <div className="flex items-center gap-2 shrink-0">
                {/* Preview / Split / Edit Switcher */}
                <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--sidebar)] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setMode("preview")}
                    title="Rendered Markdown preview"
                    className={`px-2.5 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                      mode === "preview"
                        ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                        : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("split")}
                    title="Side-by-side editor and live preview"
                    className={`hidden lg:flex px-2.5 py-1 rounded-md items-center gap-1.5 transition-all cursor-pointer ${
                      mode === "split"
                        ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                        : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    <Columns2 className="w-3.5 h-3.5" />
                    <span>Split</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("edit")}
                    title="Edit raw Markdown"
                    className={`px-2.5 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                      mode === "edit"
                        ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                        : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                </div>

                {(mode !== "preview" || isDirty) && (
                  <button
                    type="button"
                    disabled={saving || !isDirty}
                    onClick={handleSave}
                    title="Save note (Ctrl+S)"
                    className={`btn-pop h-8 px-3.5 rounded-lg text-xs font-medium shrink-0 disabled:opacity-50 cursor-pointer ${
                      isDirty
                        ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                        : "bg-[var(--secondary)] text-[var(--muted-foreground)]"
                    }`}
                  >
                    {saving ? "Saving…" : isDirty ? "Save" : "Saved"}
                  </button>
                )}
              </div>
            </div>

            {mode === "preview" ? (
              <div
                key="sb-preview"
                onDoubleClick={() => setMode("edit")}
                title="Double-click to edit Markdown"
                className="animate-view-enter w-full flex-1 min-h-[300px] p-5 sm:p-7 rounded-xl bg-[var(--card)] border border-[var(--card-border)]"
              >
                <MarkdownView content={draftBody} />
              </div>
            ) : mode === "split" ? (
              <div
                key="sb-split"
                className="animate-view-enter flex-1 min-h-[360px] grid grid-cols-1 lg:grid-cols-2 gap-4"
              >
                <textarea
                  value={draftBody}
                  onChange={(e) => {
                    setDraftBody(e.target.value);
                    setSavedNotice(false);
                  }}
                  onKeyDown={handleEditorKeyDown}
                  spellCheck={false}
                  placeholder="Write Markdown…"
                  className="w-full h-full min-h-[360px] p-4 rounded-xl bg-[var(--card)] border border-[var(--card-border)] font-mono text-[13px] leading-relaxed text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)] resize-none scroll-thin"
                />
                <div className="w-full h-full min-h-[360px] p-6 rounded-xl bg-[var(--card)] border border-[var(--card-border)] overflow-y-auto scroll-thin">
                  <MarkdownView content={draftBody} />
                </div>
              </div>
            ) : (
              <textarea
                key="sb-edit"
                value={draftBody}
                onChange={(e) => {
                  setDraftBody(e.target.value);
                  setSavedNotice(false);
                }}
                onKeyDown={handleEditorKeyDown}
                rows={16}
                spellCheck={false}
                placeholder="Write Markdown…"
                className="animate-view-enter w-full flex-1 min-h-[340px] p-4 rounded-xl bg-[var(--card)] border border-[var(--card-border)] font-mono text-[13px] leading-relaxed text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)] resize-y scroll-thin"
              />
            )}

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
              <span className="opacity-60 font-mono text-[11px]">
                {activeNote.path}
              </span>
            </div>

            {savedNotice && (
              <div className="text-xs text-[var(--success)] animate-view-enter">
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
              className="btn-pop h-8 px-3.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer"
            >
              + New Note
            </button>
          </div>
        )}
      </div>
      </div>
      )}

      {noteMenu && (
        <ContextMenu
          x={noteMenu.x}
          y={noteMenu.y}
          entries={noteMenuEntries}
          onClose={() => setNoteMenu(null)}
        />
      )}
    </section>
  );
}
