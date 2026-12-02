import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Columns2,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Kanban,
  Layers,
  Network,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import * as api from "../api/vault";
import type { BrainNote, GameBoard, GameCanvas, KanbanCard } from "../types";
import { BrainGraphView } from "./BrainGraphView";
import { ContextMenu, type ContextMenuEntry } from "./ContextMenu";
import { GameCanvasView } from "./GameCanvasView";
import { MarkdownView, stripMarkdownSnippet } from "./MarkdownView";

type NoteMode = "preview" | "split" | "edit";
type GameCardTab = "board" | "canvas" | "graph" | "notes";

interface GameWorkspaceProps {
  game: GameBoard;
  allGames: GameBoard[];
  allNotes: BrainNote[];
  gameNotes: BrainNote[];
  search: string;
  onUpdateBoard: (board: GameBoard) => void;
  onSaveNote: (path: string, body: string) => Promise<void>;
  onOpenCard: (card: KanbanCard) => void;
  onOpenAddCard: (colId: string) => void;
  onOpenBrainNote: (notePath: string) => void;
  onOpenAddGameNote: () => void;
  onNotify?: (msg: string, isError?: boolean) => void;
}

export function GameWorkspace({
  game,
  allGames,
  allNotes,
  gameNotes,
  search,
  onUpdateBoard,
  onSaveNote,
  onOpenCard,
  onOpenAddCard,
  onOpenBrainNote,
  onOpenAddGameNote,
  onNotify,
}: GameWorkspaceProps) {
  const [tab, setTab] = useState<GameCardTab>("board");
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [dragGhost, setDragGhost] = useState<{
    card: KanbanCard;
    x: number;
    y: number;
    width: number;
  } | null>(null);
  const pointerDragRef = useRef<{
    card: KanbanCard;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    active: boolean;
    overCol: string | null;
  } | null>(null);
  const gameRef = useRef(game);
  gameRef.current = game;
  const [addingCol, setAddingCol] = useState(false);
  const [newColTitle, setNewColTitle] = useState("");
  const [cardMenu, setCardMenu] = useState<{
    card: KanbanCard;
    x: number;
    y: number;
  } | null>(null);

  // Per-game Visual Canvas state (`games/<slug>/canvas.json`)
  const [gameCanvas, setGameCanvas] = useState<GameCanvas>({
    schemaVersion: 1,
    gameId: game.id,
    viewport: { x: 40, y: 40, zoom: 1 },
    nodes: [],
    edges: [],
  });
  const saveCanvasTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .loadGameCanvas(game.id)
      .then((loaded) => {
        if (!cancelled) setGameCanvas(loaded);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [game.id]);

  const handleCanvasChange = useCallback(
    (next: GameCanvas) => {
      setGameCanvas(next);
      if (saveCanvasTimerRef.current) {
        window.clearTimeout(saveCanvasTimerRef.current);
      }
      saveCanvasTimerRef.current = window.setTimeout(() => {
        api.saveGameCanvas(next).catch((err) => onNotify?.(String(err), true));
      }, 450);
    },
    [onNotify]
  );

  useEffect(() => {
    return () => {
      if (saveCanvasTimerRef.current) {
        window.clearTimeout(saveCanvasTimerRef.current);
      }
    };
  }, []);

  // Full-screen Game Notes state
  const [selectedNotePath, setSelectedNotePath] = useState<string | null>(
    gameNotes[0]?.path ?? null
  );
  const [noteMode, setNoteMode] = useState<NoteMode>("preview");
  const [draftBody, setDraftBody] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const q = search.trim().toLowerCase();

  const filteredNotes = gameNotes.filter((n) => {
    if (!q) return true;
    return (n.title + " " + n.body + " " + n.keywords.join(" "))
      .toLowerCase()
      .includes(q);
  });

  const activeNote =
    filteredNotes.find((n) => n.path === selectedNotePath) ||
    gameNotes.find((n) => n.path === selectedNotePath) ||
    filteredNotes[0] ||
    gameNotes[0] ||
    null;

  useEffect(() => {
    if (!gameNotes.some((n) => n.path === selectedNotePath)) {
      setSelectedNotePath(gameNotes[0]?.path ?? null);
    }
  }, [game.id, gameNotes, selectedNotePath]);

  useEffect(() => {
    setDraftBody(activeNote?.body ?? "");
    setSavedNotice(false);
  }, [activeNote?.path, activeNote?.body]);

  const isDirty = Boolean(activeNote) && draftBody !== (activeNote?.body ?? "");

  const handleSaveActiveNote = useCallback(async () => {
    if (!activeNote || savingNote) return;
    setSavingNote(true);
    try {
      await onSaveNote(activeNote.path, draftBody);
      setSavedNotice(true);
    } finally {
      setSavingNote(false);
    }
  }, [activeNote, draftBody, onSaveNote, savingNote]);

  useEffect(() => {
    if (tab !== "notes") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        if (!activeNote) return;
        e.preventDefault();
        handleSaveActiveNote();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tab, activeNote, handleSaveActiveNote]);

  const handleEditorKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextValue = draftBody.slice(0, start) + "  " + draftBody.slice(end);
      setDraftBody(nextValue);
      setSavedNotice(false);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const startCardPointerDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, card: KanbanCard) => {
      if (e.button !== 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      pointerDragRef.current = {
        card,
        startX: e.clientX,
        startY: e.clientY,
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top,
        width: rect.width,
        active: false,
        overCol: null,
      };

      let rafId: number | null = null;
      let latestClientX = e.clientX;
      let latestClientY = e.clientY;

      const detectColumn = (cx: number, cy: number): string | null => {
        const els = document.elementsFromPoint(cx, cy);
        for (const el of els) {
          const colEl = (el as HTMLElement).closest?.("[data-kanban-col]") as HTMLElement | null;
          if (colEl?.dataset.kanbanCol) {
            return colEl.dataset.kanbanCol;
          }
        }
        return null;
      };

      const flushMove = () => {
        rafId = null;
        const drag = pointerDragRef.current;
        if (!drag || !drag.active) return;
        const colId = detectColumn(latestClientX, latestClientY);
        drag.overCol = colId;
        setDragOverCol((prev) => (prev === colId ? prev : colId));
        setDragGhost({
          card: drag.card,
          x: latestClientX - drag.offsetX,
          y: latestClientY - drag.offsetY,
          width: drag.width,
        });
      };

      const onMove = (ev: PointerEvent) => {
        const drag = pointerDragRef.current;
        if (!drag) return;
        latestClientX = ev.clientX;
        latestClientY = ev.clientY;

        if (!drag.active) {
          const dist = Math.hypot(
            ev.clientX - drag.startX,
            ev.clientY - drag.startY
          );
          if (dist < 5) return;
          drag.active = true;
          document.body.style.userSelect = "none";
          document.body.style.cursor = "grabbing";
        }

        if (rafId === null) {
          rafId = window.requestAnimationFrame(flushMove);
        }
      };

      const cleanup = () => {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        document.body.style.userSelect = "";
        document.body.style.cursor = "";
      };

      const onCancel = () => {
        cleanup();
        pointerDragRef.current = null;
        setDragGhost(null);
        setDragOverCol(null);
      };

      const onUp = (ev: PointerEvent) => {
        cleanup();
        const drag = pointerDragRef.current;
        pointerDragRef.current = null;
        setDragGhost(null);
        setDragOverCol(null);
        if (!drag) return;

        if (!drag.active) {
          onOpenCard(drag.card);
          return;
        }

        const targetCol = detectColumn(ev.clientX, ev.clientY) ?? drag.overCol;
        if (targetCol && targetCol !== drag.card.col) {
          const curGame = gameRef.current;
          const updated: GameBoard = {
            ...curGame,
            cards: curGame.cards.map((c) =>
              c.id === drag.card.id ? { ...c, col: targetCol } : c
            ),
          };
          onUpdateBoard(updated);
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    },
    [onOpenCard, onUpdateBoard]
  );

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newColTitle.trim();
    if (!title) return;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const updated: GameBoard = {
      ...game,
      columns: [
        ...game.columns,
        {
          id: `${slug || "col"}-${Date.now()}`,
          title,
          dot: "var(--muted-foreground)",
        },
      ],
    };
    setNewColTitle("");
    setAddingCol(false);
    onUpdateBoard(updated);
  };

  const canvasNodeCount = gameCanvas.nodes.filter((n) => n.kind !== "frame").length;

  return (
    <section
      key={game.id}
      className="flex-1 flex flex-col min-h-0 animate-view-enter"
    >
      {/* Game Card Sub-header */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-[var(--border)] bg-[var(--background)]/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <p className="text-xs text-[var(--muted-foreground)] truncate max-w-xl">
          {game.pitch || "Dedicated Kanban, visual reference canvas, brain graph, and notes for this game."}
        </p>

        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--sidebar)] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab("board")}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-all duration-200 cursor-pointer ${
              tab === "board"
                ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            <span>Kanban</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("canvas")}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-all duration-200 cursor-pointer ${
              tab === "canvas"
                ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>
              Canvas{canvasNodeCount > 0 ? ` (${canvasNodeCount})` : ""}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("graph")}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-all duration-200 cursor-pointer ${
              tab === "graph"
                ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            <span>Graph View</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("notes")}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-all duration-200 cursor-pointer ${
              tab === "notes"
                ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Game Notes ({gameNotes.length})</span>
          </button>
        </div>
      </div>

      {/* Active Game Card Tab */}
      {tab === "canvas" ? (
        <div
          key="canvas-pane"
          className="flex-1 min-h-0 flex flex-col animate-view-enter"
        >
          <GameCanvasView
            game={game}
            canvas={gameCanvas}
            onChangeCanvas={handleCanvasChange}
            onNotify={onNotify}
          />
        </div>
      ) : tab === "graph" ? (
        <div
          key="graph-pane"
          className="flex-1 min-h-0 flex flex-col animate-view-enter"
        >
          <BrainGraphView
            mode="game"
            game={game}
            gameCanvas={gameCanvas}
            games={allGames}
            notes={allNotes}
            search={search}
            onOpenNote={(path) => {
              if (path.startsWith(`games/${game.id}/`)) {
                setSelectedNotePath(path);
                setTab("notes");
              } else {
                onOpenBrainNote(path);
              }
            }}
            onOpenCard={(card) => {
              setTab("board");
              onOpenCard(card);
            }}
            onOpenCanvas={() => setTab("canvas")}
          />
        </div>
      ) : tab === "board" ? (
        <div
          key="board-pane"
          className="flex-1 min-h-0 overflow-x-auto overflow-y-auto scroll-thin p-4 sm:p-6 animate-view-enter"
        >
          <div className="flex flex-row flex-nowrap gap-4 items-start min-w-max pb-4">
            {game.columns.map((col) => {
              const colCards = game.cards.filter((c) => {
                if (c.col !== col.id) return false;
                if (q && !(c.title + " " + c.desc).toLowerCase().includes(q)) {
                  return false;
                }
                return true;
              });

              const isDragTarget =
                dragGhost !== null &&
                dragOverCol === col.id &&
                dragGhost.card.col !== col.id;

              return (
                <div
                  key={col.id}
                  data-kanban-col={col.id}
                  className={`w-76 shrink-0 rounded-xl border flex flex-col transition-all duration-200 ${
                    isDragTarget
                      ? "bg-[var(--primary)]/[0.07] border-[var(--primary)] ring-2 ring-[var(--primary)]/25 scale-[1.008]"
                      : "bg-[var(--sidebar)] border-[var(--border)]"
                  }`}
                >
                  <div className="px-3.5 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-[7px] h-[7px] rounded-full shrink-0"
                        style={{ backgroundColor: col.dot }}
                      />
                      <span className="text-sm font-medium">{col.title}</span>
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-[var(--secondary)]/80 text-[var(--muted-foreground)]">
                        {colCards.length}
                      </span>
                    </div>
                  </div>

                  <div className="px-2.5 pb-2 space-y-2.5 min-h-[84px]">
                    {isDragTarget && (
                      <div className="h-1.5 rounded-full bg-[var(--primary)]/75 animate-pulse mx-1" />
                    )}

                    {colCards.length === 0 ? (
                      <div
                        className={`py-6 rounded-lg border border-dashed text-center text-xs transition-colors ${
                          isDragTarget
                            ? "border-[var(--primary)]/60 text-[var(--primary)] bg-[var(--primary)]/5"
                            : "border-[var(--border)]/70 text-[var(--muted-foreground)] opacity-65"
                        }`}
                      >
                        {isDragTarget ? "Release to move here" : "Drop a card here"}
                      </div>
                    ) : (
                      colCards.map((card) => {
                        const done = card.checklist.filter((i) => i.done).length;
                        const total = card.checklist.length;
                        const noteCount = card.notePaths.length;
                        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                        const isDraggingThis = dragGhost?.card.id === card.id;

                        return (
                          <div
                            key={card.id}
                            onPointerDown={(e) => startCardPointerDrag(e, card)}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setCardMenu({ card, x: e.clientX, y: e.clientY });
                            }}
                            className={`card-pop animate-card-in p-3.5 rounded-xl bg-[var(--card)] border border-[var(--card-border)] hover:border-[var(--primary)]/75 cursor-grab active:cursor-grabbing select-none space-y-2.5 ${
                              isDraggingThis
                                ? "opacity-30 scale-[0.97] border-dashed border-[var(--primary)]"
                                : ""
                            }`}
                          >
                            <div className="text-sm font-medium leading-snug text-[var(--foreground)]">
                              {card.title}
                            </div>
                            {card.desc && (
                              <p className="text-xs text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                                {card.desc}
                              </p>
                            )}
                            {total > 0 && (
                              <div className="w-full h-1 rounded-full bg-[var(--secondary)] overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor:
                                      pct === 100
                                        ? "var(--success)"
                                        : "var(--primary)",
                                  }}
                                />
                              </div>
                            )}
                            {(total > 0 || noteCount > 0) && (
                              <div className="pt-0.5 flex items-center gap-3 text-xs text-[var(--muted-foreground)]">
                                {total > 0 && (
                                  <span
                                    className={`flex items-center gap-1 ${
                                      done === total ? "text-[var(--success)]" : ""
                                    }`}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    {done}/{total}
                                  </span>
                                )}
                                {noteCount > 0 && (
                                  <span className="flex items-center gap-1">
                                    <FileText className="w-3.5 h-3.5" />
                                    {noteCount} note{noteCount > 1 ? "s" : ""}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="px-2.5 pb-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenAddCard(col.id)}
                      className="btn-subtle w-full py-2 px-2.5 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] text-left flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add card</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Flexible Inline + Add Column */}
            <div className="w-64 shrink-0">
              {addingCol ? (
                <form
                  onSubmit={handleAddColumn}
                  className="animate-modal-pop p-3 rounded-xl bg-[var(--sidebar)] border border-[var(--border)] space-y-2.5"
                >
                  <input
                    autoFocus
                    type="text"
                    value={newColTitle}
                    onChange={(e) => setNewColTitle(e.target.value)}
                    placeholder="Column name (e.g. Playtesting)"
                    className="w-full h-8 px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="submit"
                      className="btn-pop h-7 px-3 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingCol(false);
                        setNewColTitle("");
                      }}
                      className="btn-subtle h-7 px-2.5 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingCol(true)}
                  className="btn-subtle w-full py-3 px-4 rounded-xl border border-dashed border-[var(--border)] hover:border-[var(--primary)] hover:bg-[var(--sidebar)] text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add column</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Full-Screen Two-Pane Game Notes Workspace */
        <div
          key="notes-pane"
          className="flex-1 min-h-0 flex flex-col md:flex-row animate-view-enter"
        >
          {gameNotes.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-4">
              <div className="w-11 h-11 rounded-xl bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center text-[var(--primary)]">
                <FileText className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-semibold">
                  No notes for {game.name} yet
                </div>
                <p className="text-xs text-[var(--muted-foreground)] max-w-md leading-relaxed">
                  Add design docs, system specs, or Roblox pitfalls specific to {game.name}. Antigravity pulls these automatically whenever you work on this game.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAddGameNote}
                className="btn-pop h-9 px-4 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create First Game Note</span>
              </button>
            </div>
          ) : (
            <>
              {/* Left Note List Rail */}
              <div className="w-full md:w-72 lg:w-80 shrink-0 border-b md:border-b-0 md:border-r border-[var(--border)] bg-[var(--sidebar)]/45 flex flex-col max-h-56 md:max-h-none">
                <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--muted-foreground)] truncate">
                    {game.name} Notes ({filteredNotes.length})
                  </span>
                  <button
                    type="button"
                    onClick={onOpenAddGameNote}
                    className="btn-subtle text-xs text-[var(--primary)] hover:underline font-medium shrink-0 cursor-pointer"
                  >
                    + Add Note
                  </button>
                </div>

                <div className="p-2.5 space-y-1.5 overflow-y-auto scroll-thin flex-1">
                  {filteredNotes.length === 0 ? (
                    <div className="px-3 py-4 text-xs text-[var(--muted-foreground)] text-center">
                      No matching notes for "{search}".
                    </div>
                  ) : (
                    filteredNotes.map((note) => {
                      const active = activeNote?.path === note.path;
                      return (
                        <button
                          key={note.path}
                          type="button"
                          onClick={() => setSelectedNotePath(note.path)}
                          className={`btn-subtle w-full text-left p-3 rounded-xl border space-y-1 cursor-pointer ${
                            active
                              ? "bg-[var(--card)] border-[var(--primary)]/70 shadow-xs"
                              : "bg-transparent border-transparent hover:bg-[var(--secondary)]/70 hover:border-[var(--border)]"
                          }`}
                        >
                          <div className="text-xs font-semibold text-[var(--foreground)] truncate">
                            {note.title}
                          </div>
                          <p className="text-[11px] text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                            {stripMarkdownSnippet(note.body) || "Empty note"}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Full-Width Markdown Reader & Editor */}
              <div className="flex-1 min-w-0 flex flex-col overflow-y-auto scroll-thin p-5 sm:p-7">
                {activeNote && (
                  <div
                    key={activeNote.path}
                    className="w-full max-w-5xl mx-auto space-y-4 flex-1 flex flex-col animate-view-enter"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="text-xs text-[var(--muted-foreground)]">
                          Games / {game.name}
                        </div>
                        <h2 className="text-lg font-semibold tracking-tight text-[var(--foreground)] truncate">
                          {activeNote.title}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--sidebar)] p-0.5 text-xs">
                          <button
                            type="button"
                            onClick={() => setNoteMode("preview")}
                            className={`px-2.5 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                              noteMode === "preview"
                                ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setNoteMode("split")}
                            className={`hidden xl:flex px-2.5 py-1 rounded-md items-center gap-1.5 transition-all cursor-pointer ${
                              noteMode === "split"
                                ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                            }`}
                          >
                            <Columns2 className="w-3.5 h-3.5" />
                            <span>Split</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setNoteMode("edit")}
                            className={`px-2.5 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                              noteMode === "edit"
                                ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                            }`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>

                        {(noteMode !== "preview" || isDirty) && (
                          <button
                            type="button"
                            disabled={savingNote || !isDirty}
                            onClick={handleSaveActiveNote}
                            title="Save note (Ctrl+S)"
                            className={`btn-pop h-8 px-3.5 rounded-lg text-xs font-medium shrink-0 disabled:opacity-50 cursor-pointer ${
                              isDirty
                                ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                                : "bg-[var(--secondary)] text-[var(--muted-foreground)]"
                            }`}
                          >
                            {savingNote ? "Saving…" : isDirty ? "Save" : "Saved"}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenBrainNote(activeNote.path)}
                          title="Open in full Second Brain tree"
                          className="btn-subtle h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--secondary)] text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] flex items-center gap-1.5 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Second Brain</span>
                        </button>
                      </div>
                    </div>

                    {noteMode === "preview" ? (
                      <div
                        key="gm-preview"
                        onDoubleClick={() => setNoteMode("edit")}
                        title="Double-click to edit Markdown"
                        className="animate-view-enter w-full flex-1 min-h-[320px] p-5 sm:p-7 rounded-xl bg-[var(--card)] border border-[var(--card-border)]"
                      >
                        <MarkdownView content={draftBody} />
                      </div>
                    ) : noteMode === "split" ? (
                      <div
                        key="gm-split"
                        className="animate-view-enter flex-1 min-h-[360px] grid grid-cols-1 xl:grid-cols-2 gap-4"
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
                        key="gm-edit"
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
                      <span>
                        Antigravity pulls this automatically when you work on {game.name}.
                      </span>
                      <span className="opacity-60 font-mono text-[11px]">
                        {activeNote.path}
                      </span>
                    </div>

                    {savedNotice && (
                      <div className="text-xs text-[var(--success)] animate-view-enter">
                        Saved to your Cloud Brain and refreshed index.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {cardMenu && (
        <ContextMenu
          x={cardMenu.x}
          y={cardMenu.y}
          entries={(() => {
            const card = cardMenu.card;
            const otherCols = game.columns.filter((c) => c.id !== card.col);
            const entries: ContextMenuEntry[] = [
              { type: "header", label: card.title },
              {
                type: "item",
                label: "Edit Card",
                icon: <Pencil className="w-3.5 h-3.5" />,
                onSelect: () => onOpenCard(card),
              },
              {
                type: "item",
                label: "Duplicate Card",
                icon: <Copy className="w-3.5 h-3.5" />,
                onSelect: () => {
                  const copy: KanbanCard = {
                    ...card,
                    id: `card-${Date.now()}`,
                    title: `${card.title} (Copy)`,
                    checklist: card.checklist.map((item) => ({
                      ...item,
                      id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    })),
                    notePaths: [...card.notePaths],
                  };
                  onUpdateBoard({ ...game, cards: [copy, ...game.cards] });
                },
              },
            ];
            if (otherCols.length > 0) {
              entries.push(
                { type: "divider" },
                { type: "header", label: "Move to" },
                ...otherCols.map<ContextMenuEntry>((targetCol) => ({
                  type: "item",
                  label: targetCol.title,
                  dotColor: targetCol.dot,
                  onSelect: () => {
                    onUpdateBoard({
                      ...game,
                      cards: game.cards.map((c) =>
                        c.id === card.id ? { ...c, col: targetCol.id } : c
                      ),
                    });
                  },
                }))
              );
            }
            entries.push(
              { type: "divider" },
              {
                type: "item",
                label: "Delete Card",
                icon: <Trash2 className="w-3.5 h-3.5" />,
                danger: true,
                onSelect: () => {
                  onUpdateBoard({
                    ...game,
                    cards: game.cards.filter((c) => c.id !== card.id),
                  });
                },
              }
            );
            return entries;
          })()}
          onClose={() => setCardMenu(null)}
        />
      )}

      {dragGhost &&
        createPortal(
          <div
            style={{
              left: 0,
              top: 0,
              width: dragGhost.width,
              transform: `translate3d(${dragGhost.x}px, ${dragGhost.y}px, 0) rotate(1.2deg) scale(1.02)`,
            }}
            className="fixed z-[110] pointer-events-none p-3.5 rounded-xl bg-[var(--card)] border border-[var(--primary)] shadow-2xl space-y-2 will-change-transform"
          >
            <div className="text-sm font-medium leading-snug text-[var(--foreground)]">
              {dragGhost.card.title}
            </div>
            {dragGhost.card.desc && (
              <p className="text-xs text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                {dragGhost.card.desc}
              </p>
            )}
          </div>,
          document.body
        )}
    </section>
  );
}
