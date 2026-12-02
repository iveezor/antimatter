import type { BrainNote, GameBoard } from "../types";

interface AllGamesViewProps {
  games: GameBoard[];
  notes: BrainNote[];
  search: string;
  onSelectGame: (gameId: string) => void;
  onOpenNewGame: () => void;
}

export function AllGamesView({
  games,
  notes,
  search,
  onSelectGame,
  onOpenNewGame,
}: AllGamesViewProps) {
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

  return (
    <section className="flex-1 overflow-y-auto scroll-thin p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold tracking-tight">Games</h1>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Each game has its own separate horizontal board and notes, grouped cleanly by game type.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewGame}
            className="h-8 px-3 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium hover:opacity-90"
          >
            + New Game
          </button>
        </div>

        {typeKeys.length === 0 ? (
          <div className="p-10 rounded-xl border border-dashed border-[var(--border)] text-center space-y-3">
            <div className="text-sm font-medium">No games yet</div>
            <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
              Create your first Roblox Studio game to automatically generate its dedicated Kanban board and isolated folder inside your Cloud Brain.
            </p>
            <button
              type="button"
              onClick={onOpenNewGame}
              className="h-8 px-4 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium"
            >
              Create First Game
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {typeKeys.map((typeName) => (
              <div key={typeName} className="space-y-3">
                <h2 className="text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                  {typeName}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {grouped[typeName].map((g) => {
                    const activeCards = g.cards.filter((c) => c.col === "in-progress").length;
                    const noteCnt = notes.filter((n) => n.gameId === g.id).length;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => onSelectGame(g.id)}
                        className="text-left p-4 rounded-xl bg-[var(--card)] border border-[var(--card-border)] hover:border-[var(--primary)] transition-colors flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <div className="text-sm font-semibold text-[var(--foreground)]">
                            {g.name}
                          </div>
                          <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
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
    </section>
  );
}
