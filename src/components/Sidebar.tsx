import { Folder, Layers, LayoutGrid, Plus } from "lucide-react";
import type { GameBoard } from "../types";

export type ActiveView = "game" | "all-games" | "brain";

interface SidebarProps {
  openDesktop: boolean;
  openMobile: boolean;
  onCloseMobile: () => void;
  view: ActiveView;
  activeGameId: string | null;
  games: GameBoard[];
  totalNotes: number;
  syncOk: boolean;
  onSelectView: (view: ActiveView) => void;
  onSelectGame: (gameId: string) => void;
  onOpenNewGame: () => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  openDesktop,
  openMobile,
  onCloseMobile,
  view,
  activeGameId,
  games,
  totalNotes,
  syncOk,
  onSelectView,
  onSelectGame,
  onOpenNewGame,
  onOpenSettings,
}: SidebarProps) {
  const activeGame =
    games.find((g) => g.id === activeGameId) || games[0] || null;

  const gamesByType = games.reduce<Record<string, GameBoard[]>>((acc, g) => {
    const key = g.type || "General";
    if (!acc[key]) acc[key] = [];
    acc[key].push(g);
    return acc;
  }, {});

  return (
    <>
      {/* Mobile fading backdrop */}
      <div
        onClick={onCloseMobile}
        aria-hidden={!openMobile}
        className={`fixed inset-x-0 top-10 bottom-0 z-20 bg-black/45 backdrop-blur-[2px] md:hidden transition-opacity duration-200 ${
          openMobile
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      />

      {/* Desktop + Mobile Animated Sidebar */}
      <aside
        className={`sidebar-shell z-20 fixed md:static top-10 bottom-0 left-0 shrink-0 overflow-hidden bg-[var(--sidebar)] border-r ${
          openMobile
            ? "translate-x-0 opacity-100 pointer-events-auto w-60 border-[var(--border)]"
            : "-translate-x-full opacity-0 pointer-events-none w-60 border-transparent"
        } ${
          openDesktop
            ? "md:translate-x-0 md:w-60 md:opacity-100 md:pointer-events-auto md:border-[var(--border)]"
            : "md:translate-x-0 md:w-0 md:opacity-0 md:pointer-events-none md:border-transparent"
        }`}
      >
        <div
          className={`w-60 h-full flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            openDesktop ? "md:translate-x-0" : "md:-translate-x-3"
          }`}
        >
          <div className="p-3 space-y-5 flex-1 overflow-y-auto scroll-thin">
            {/* Primary Workspace Links */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  if (activeGame) {
                    onSelectGame(activeGame.id);
                  } else {
                    onOpenNewGame();
                  }
                }}
                className={`btn-subtle w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm cursor-pointer ${
                  view === "game"
                    ? "bg-[var(--secondary)] text-[var(--foreground)] font-medium shadow-xs"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--secondary)]/80 hover:text-[var(--foreground)]"
                }`}
              >
                <span className="flex items-center gap-2.5 shrink-0">
                  <Layers className="w-4 h-4 text-[var(--primary)]" />
                  <span>Game Card</span>
                </span>
                {activeGame && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)] truncate max-w-[92px]">
                    {activeGame.name}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onSelectView("all-games")}
                className={`btn-subtle w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm cursor-pointer ${
                  view === "all-games"
                    ? "bg-[var(--secondary)] text-[var(--foreground)] font-medium shadow-xs"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--secondary)]/80 hover:text-[var(--foreground)]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <LayoutGrid className="w-4 h-4 opacity-80" />
                  <span>All Games</span>
                </span>
                <span className="text-xs opacity-75">{games.length}</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectView("brain")}
                className={`btn-subtle w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm cursor-pointer ${
                  view === "brain"
                    ? "bg-[var(--secondary)] text-[var(--foreground)] font-medium shadow-xs"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--secondary)]/80 hover:text-[var(--foreground)]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Folder className="w-4 h-4 opacity-80" />
                  <span>Second Brain</span>
                </span>
                <span className="text-xs opacity-75">{totalNotes}</span>
              </button>
            </div>

            {/* Per-Game Boards Grouped by Game Type */}
            <div className="pt-3 border-t border-[var(--border)] space-y-3">
              <div className="px-2.5 flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--muted-foreground)]">
                  Your Games
                </span>
                <button
                  type="button"
                  onClick={onOpenNewGame}
                  title="Create new game"
                  className="btn-subtle p-1 rounded-md hover:bg-[var(--secondary)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {Object.keys(gamesByType).length === 0 ? (
                <div className="px-2.5 py-2 text-xs text-[var(--muted-foreground)]">
                  No games yet. Click + to create one.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {Object.entries(gamesByType).map(([typeName, list]) => (
                    <div key={typeName} className="space-y-0.5">
                      <div className="px-2.5 pb-1 text-[11px] font-medium text-[var(--muted-foreground)] opacity-80">
                        {typeName}
                      </div>
                      {list.map((g) => {
                        const active = view === "game" && activeGameId === g.id;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => onSelectGame(g.id)}
                            className={`btn-subtle w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm ${
                              active
                                ? "bg-[var(--secondary)] text-[var(--foreground)] font-medium shadow-xs"
                                : "text-[var(--muted-foreground)] hover:bg-[var(--secondary)]/80 hover:text-[var(--foreground)]"
                            }`}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <span
                                className="w-[7px] h-[7px] rounded-full shrink-0 transition-transform duration-200"
                                style={{
                                  backgroundColor: active
                                    ? "var(--primary)"
                                    : "var(--muted-foreground)",
                                  transform: active ? "scale(1.15)" : "scale(1)",
                                }}
                              />
                              <span className="truncate">{g.name}</span>
                            </span>
                            <span className="text-xs opacity-70">{g.cards.length}</span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Anchored Bottom Footer: Antimatter + Tucked Sync & Specs */}
          <div className="p-3 border-t border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-md bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center shrink-0">
                <svg
                  className="w-3.5 h-3.5 text-[var(--foreground)]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  viewBox="0 0 24 24"
                >
                  <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
                  <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-30 12 12)" />
                  <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(30 12 12)" />
                </svg>
              </div>
              <span className="text-sm font-medium tracking-tight truncate">
                Antimatter
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenSettings}
              title="Sync, Tauri Specs & Settings"
              className="btn-subtle flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-[var(--secondary)] text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] shrink-0"
            >
              <span
                className="w-[7px] h-[7px] rounded-full shrink-0"
                style={{
                  backgroundColor: syncOk ? "var(--success)" : "var(--warning)",
                }}
              />
              <span>Sync &amp; Specs</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
