import { useState } from "react";
import {
  ArrowRight,
  ExternalLink,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { BrainNote, GameBoard } from "../types";
import { ContextMenu, type ContextMenuEntry } from "./ContextMenu";

interface AllGamesViewProps {
  games: GameBoard[];
  notes: BrainNote[];
  search: string;
  onSelectGame: (gameId: string) => void;
  onOpenNewGame: () => void;
  onEditGame: (game: GameBoard) => void;
  onDeleteGame: (game: GameBoard) => void;
}

export function AllGamesView({
  games,
  notes,
  search,
  onSelectGame,
  onOpenNewGame,
  onEditGame,
  onDeleteGame,
}: AllGamesViewProps) {
  const [ctxMenu, setCtxMenu] = useState<{
    game: GameBoard;
    x: number;
    y: number;
  } | null>(null);

  const q = search.trim().toLowerCase();

  const grouped = games.reduce<Record<string, GameBoard[]>>((acc, g) => {
    if (q && !(g.name + " " + g.type + " " + g.pitch).toLowerCase().includes(q)) {
      return acc;
    }
    const key = g.type || "General";
    if (!acc[key]) acc[key] = [];
    acc[key].push(g);
    return acc;
  }, {});

  const typeKeys = Object.keys(grouped);

  const menuEntries: ContextMenuEntry[] = ctxMenu
    ? [
        { type: "header", label: ctxMenu.game.name },
        {
          type: "item",
          label: "Open Game Card",
          icon: <ExternalLink className="w-3.5 h-3.5" />,
          onSelect: () => onSelectGame(ctxMenu.game.id),
        },
        {
          type: "item",
          label: "Edit Game…",
          icon: <Pencil className="w-3.5 h-3.5" />,
          onSelect: () => onEditGame(ctxMenu.game),
        },
        { type: "divider" },
        {
          type: "item",
          label: "Delete Game",
          icon: <Trash2 className="w-3.5 h-3.5" />,
          danger: true,
          onSelect: () => onDeleteGame(ctxMenu.game),
        },
      ]
    : [];

  return (
    <section className="flex-1 overflow-y-auto scroll-thin p-5 sm:p-8 animate-view-enter">
      <div className="max-w-6xl mx-auto space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Games</h1>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              Each game has its own separate horizontal board and full-screen notes, grouped cleanly by game type.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewGame}
            className="btn-pop h-9 px-4 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Game</span>
          </button>
        </div>

        {typeKeys.length === 0 ? (
          <div className="p-12 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)]/40 text-center space-y-4 animate-card-in">
            <div className="w-10 h-10 rounded-xl bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center mx-auto text-[var(--primary)]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <div className="text-sm font-semibold">No games yet</div>
              <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto leading-relaxed">
                Create your first Roblox Studio game to automatically generate its dedicated Kanban board and isolated folder inside your Cloud Brain.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenNewGame}
              className="btn-pop h-9 px-5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Game</span>
            </button>
          </div>
        ) : (
          <div className="space-y-7">
            {typeKeys.map((typeName) => (
              <div key={typeName} className="space-y-3">
                <h2 className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
                  {typeName}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {grouped[typeName].map((g) => {
                    const activeCards = g.cards.filter((c) => c.col === "in-progress").length;
                    const noteCnt = notes.filter((n) => n.gameId === g.id).length;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => onSelectGame(g.id)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setCtxMenu({ game: g, x: e.clientX, y: e.clientY });
                        }}
                        className="card-pop group text-left p-4.5 rounded-xl bg-[var(--card)] border border-[var(--card-border)] hover:border-[var(--primary)]/70 flex flex-col justify-between gap-4 cursor-pointer"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-sm font-semibold text-[var(--foreground)] truncate">
                              {g.name}
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-[var(--muted-foreground)] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-[var(--primary)] transition-all duration-200 shrink-0" />
                          </div>
                          <p className="text-xs text-[var(--muted-foreground)] leading-relaxed line-clamp-2">
                            {g.pitch || "Open dedicated board and game notes."}
                          </p>
                        </div>
                        <div className="pt-2.5 border-t border-[var(--card-border)] flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                          <span>
                            {g.cards.length} card{g.cards.length === 1 ? "" : "s"} · {activeCards} active
                          </span>
                          <span>
                            {noteCnt} note{noteCnt === 1 ? "" : "s"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {ctxMenu && (
        <ContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          entries={menuEntries}
          onClose={() => setCtxMenu(null)}
        />
      )}
    </section>
  );
}
