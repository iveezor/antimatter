import { useState } from "react";
import { Check, FileText, Plus } from "lucide-react";
import type { BrainNote, GameBoard, KanbanCard } from "../types";
import { stripMarkdownSnippet } from "./MarkdownView";

interface GameWorkspaceProps {
  game: GameBoard;
  gameNotes: BrainNote[];
  search: string;
  onUpdateBoard: (board: GameBoard) => void;
  onOpenCard: (card: KanbanCard) => void;
  onOpenAddCard: (colId: string) => void;
  onOpenBrainNote: (notePath: string) => void;
  onOpenAddGameNote: () => void;
}

export function GameWorkspace({
  game,
  gameNotes,
  search,
  onUpdateBoard,
  onOpenCard,
  onOpenAddCard,
  onOpenBrainNote,
  onOpenAddGameNote,
}: GameWorkspaceProps) {
  const [tab, setTab] = useState<"board" | "notes">("board");
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [addingCol, setAddingCol] = useState(false);
  const [newColTitle, setNewColTitle] = useState("");

  const q = search.trim().toLowerCase();

  const handleDropOnColumn = (colId: string) => {
    setDragOverCol(null);
    if (!draggedCardId) return;
    const card = game.cards.find((c) => c.id === draggedCardId);
    setDraggedCardId(null);
    if (!card || card.col === colId) return;
    const updated: GameBoard = {
      ...game,
      cards: game.cards.map((c) => (c.id === card.id ? { ...c, col: colId } : c)),
    };
    onUpdateBoard(updated);
  };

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

  return (
    <section className="flex-1 flex flex-col min-h-0">
      {/* Sub-header */}
      <div className="px-4 sm:px-6 pt-3.5 pb-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <p className="text-xs text-[var(--muted-foreground)] truncate max-w-2xl">
          {game.pitch || "Dedicated board and notes for this game."}
        </p>

        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--sidebar)] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab("board")}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              tab === "board"
                ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Board
          </button>
          <button
            type="button"
            onClick={() => setTab("notes")}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              tab === "notes"
                ? "bg-[var(--card)] text-[var(--foreground)] font-medium shadow-sm"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Game Notes ({gameNotes.length})
          </button>
        </div>
      </div>

      {/* Single-Axis Horizontal-Scrolling Kanban */}
      {tab === "board" ? (
        <div className="flex-1 min-h-0 overflow-x-auto overflow-y-auto scroll-thin p-4 sm:p-6">
          <div className="flex flex-row flex-nowrap gap-4 items-start min-w-max pb-4">
            {game.columns.map((col) => {
              const colCards = game.cards.filter((c) => {
                if (c.col !== col.id) return false;
                if (q && !(c.title + " " + c.desc).toLowerCase().includes(q)) {
                  return false;
                }
                return true;
              });

              const isDragTarget = dragOverCol === col.id;

              return (
                <div
                  key={col.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(col.id);
                  }}
                  onDragLeave={() => setDragOverCol((prev) => (prev === col.id ? null : prev))}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnColumn(col.id);
                  }}
                  className={`w-72 shrink-0 rounded-xl border flex flex-col transition-colors ${
                    isDragTarget
                      ? "bg-[var(--secondary)] border-[var(--primary)]"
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
                      <span className="text-xs text-[var(--muted-foreground)]">
                        {colCards.length}
                      </span>
                    </div>
                  </div>

                  <div className="px-2.5 pb-2 space-y-2.5 min-h-[80px]">
                    {colCards.length === 0 ? (
                      <div className="py-5 text-center text-xs text-[var(--muted-foreground)] opacity-60">
                        Drop a card here
                      </div>
                    ) : (
                      colCards.map((card) => {
                        const done = card.checklist.filter((i) => i.done).length;
                        const total = card.checklist.length;
                        const noteCount = card.notePaths.length;

                        return (
                          <div
                            key={card.id}
                            draggable
                            onDragStart={() => setDraggedCardId(card.id)}
                            onDragEnd={() => {
                              setDraggedCardId(null);
                              setDragOverCol(null);
                            }}
                            onClick={() => onOpenCard(card)}
                            className={`p-3.5 rounded-lg bg-[var(--card)] border border-[var(--card-border)] hover:border-[var(--primary)] cursor-pointer transition-colors space-y-2 ${
                              draggedCardId === card.id ? "opacity-50" : ""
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
                            {(total > 0 || noteCount > 0) && (
                              <div className="pt-1 flex items-center gap-3 text-xs text-[var(--muted-foreground)]">
                                {total > 0 && (
                                  <span className="flex items-center gap-1">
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
                      className="w-full py-2 px-2.5 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] text-left flex items-center gap-1.5 transition-colors"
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
                  className="p-3 rounded-xl bg-[var(--sidebar)] border border-[var(--border)] space-y-2.5"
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
                      className="h-7 px-3 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingCol(false);
                        setNewColTitle("");
                      }}
                      className="h-7 px-2.5 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingCol(true)}
                  className="w-full py-3 px-4 rounded-xl border border-dashed border-[var(--border)] hover:border-[var(--primary)] hover:bg-[var(--sidebar)] text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] flex items-center justify-center gap-2 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add column</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto scroll-thin p-4 sm:p-6">
          <div className="max-w-3xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Notes for {game.name}</h2>
                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                  Antigravity pulls these automatically whenever you work on this game.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAddGameNote}
                className="h-8 px-3 rounded-lg border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--secondary)] text-xs font-medium"
              >
                + Add Note
              </button>
            </div>

            {gameNotes.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-[var(--border)] text-center text-xs text-[var(--muted-foreground)]">
                No notes for {game.name} yet.
              </div>
            ) : (
              <div className="space-y-3">
                {gameNotes.map((note) => (
                  <button
                    key={note.path}
                    type="button"
                    onClick={() => onOpenBrainNote(note.path)}
                    className="w-full text-left p-4 rounded-xl bg-[var(--card)] border border-[var(--card-border)] hover:border-[var(--primary)] transition-colors space-y-1.5"
                  >
                    <div className="text-sm font-medium text-[var(--foreground)]">
                      {note.title}
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                      {stripMarkdownSnippet(note.body)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
