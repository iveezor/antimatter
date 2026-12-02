import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { BrainNote, GameBoard, KanbanCard } from "../types";

interface CardDrawerProps {
  game: GameBoard;
  card: KanbanCard;
  allNotes: BrainNote[];
  onSaveCard: (updated: KanbanCard) => void;
  onArchiveCard: (cardId: string) => void;
  onOpenNote: (path: string) => void;
  onClose: () => void;
}

export function CardDrawer({
  game,
  card,
  allNotes,
  onSaveCard,
  onArchiveCard,
  onOpenNote,
  onClose,
}: CardDrawerProps) {
  const [title, setTitle] = useState(card.title);
  const [desc, setDesc] = useState(card.desc);
  const [newStep, setNewStep] = useState("");

  useEffect(() => {
    setTitle(card.title);
    setDesc(card.desc);
  }, [card.id, card.title, card.desc]);

  const currentCol = game.columns.find((c) => c.id === card.col);
  const linkedNotes = card.notePaths
    .map((p) => allNotes.find((n) => n.path === p))
    .filter((n): n is BrainNote => Boolean(n));

  const commitEdits = (overrides?: Partial<KanbanCard>) => {
    onSaveCard({
      ...card,
      title: title.trim() || card.title,
      desc: desc.trim(),
      ...overrides,
    });
  };

  const handleAddStep = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newStep.trim();
    if (!text) return;
    setNewStep("");
    commitEdits({
      checklist: [...card.checklist, { text, done: false }],
    });
  };

  return (
    <>
      <div
        onClick={() => {
          commitEdits();
          onClose();
        }}
        className="animate-backdrop-fade fixed inset-x-0 top-10 bottom-0 z-25 bg-black/25 backdrop-blur-[1.5px]"
      />
      <aside className="animate-drawer-slide fixed top-10 bottom-0 right-0 z-30 w-full max-w-md bg-[var(--sidebar)] border-l border-[var(--border)] flex flex-col shadow-2xl">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2">
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--foreground)] font-medium truncate">
            {game.name} · {currentCol?.title ?? ""}
          </span>
          <button
            type="button"
            onClick={() => {
              commitEdits();
              onClose();
            }}
            className="btn-subtle p-1.5 rounded-md hover:bg-[var(--secondary)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
            aria-label="Close card inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

      <div className="p-5 space-y-5 overflow-y-auto scroll-thin flex-1">
        <div className="space-y-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => commitEdits()}
            className="w-full bg-transparent text-base font-semibold text-[var(--foreground)] focus:outline-none"
          />
          <textarea
            rows={3}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            onBlur={() => commitEdits()}
            placeholder="Add notes or details…"
            className="w-full p-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs leading-relaxed text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)] resize-none"
          />
        </div>

        {/* Move Column */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-[var(--muted-foreground)]">
            Move to column
          </div>
          <div className="flex flex-wrap gap-1.5">
            {game.columns.map((c) => {
              const active = card.col === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => commitEdits({ col: c.id })}
                  className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
                    active
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent font-medium"
                      : "bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {c.title}
                </button>
              );
            })}
          </div>
        </div>

        {/* Checklist */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-[var(--muted-foreground)]">
            Checklist
          </div>
          <div className="space-y-1.5">
            {card.checklist.map((item, idx) => (
              <label
                key={`${idx}-${item.text}`}
                className="flex items-center gap-2.5 p-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={(e) => {
                    const next = card.checklist.map((it, i) =>
                      i === idx ? { ...it, done: e.target.checked } : it
                    );
                    commitEdits({ checklist: next });
                  }}
                  className="accent-[var(--primary)]"
                />
                <span
                  className={
                    item.done
                      ? "line-through text-[var(--muted-foreground)]"
                      : "text-[var(--foreground)]"
                  }
                >
                  {item.text}
                </span>
              </label>
            ))}
          </div>

          <form onSubmit={handleAddStep} className="flex gap-1.5 pt-1">
            <input
              type="text"
              value={newStep}
              onChange={(e) => setNewStep(e.target.value)}
              placeholder="Add a step…"
              className="flex-1 h-8 px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
            />
            <button
              type="submit"
              className="h-8 px-3 rounded-lg bg-[var(--secondary)] hover:bg-[var(--border)] text-xs font-medium"
            >
              Add
            </button>
          </form>
        </div>

        {/* Linked Notes */}
        {linkedNotes.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--muted-foreground)]">
              Related Second Brain notes
            </div>
            <div className="space-y-1.5">
              {linkedNotes.map((n) => (
                <button
                  key={n.path}
                  type="button"
                  onClick={() => {
                    commitEdits();
                    onOpenNote(n.path);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] hover:border-[var(--primary)] text-xs text-left"
                >
                  <span className="truncate">{n.title}</span>
                  <span className="text-[var(--muted-foreground)] shrink-0 ml-2">
                    Open →
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="px-5 py-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            commitEdits();
            onClose();
          }}
          className="btn-pop h-8 px-3.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer"
        >
          Done
        </button>
        <button
          type="button"
          onClick={() => onArchiveCard(card.id)}
          className="btn-subtle h-8 px-3 rounded-lg hover:bg-[var(--secondary)] text-xs text-[var(--error)] cursor-pointer"
        >
          Archive card
        </button>
      </div>
      </aside>
    </>
  );
}
