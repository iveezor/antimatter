import { Menu, Plus, RefreshCw, Search } from "lucide-react";

interface HeaderProps {
  title: string;
  subtitle?: string;
  search: string;
  onSearchChange: (val: string) => void;
  syncing: boolean;
  syncOk: boolean;
  onSync: () => void;
  primaryLabel: string;
  onPrimaryAction: () => void;
  onToggleMobileMenu: () => void;
}

export function Header({
  title,
  subtitle,
  search,
  onSearchChange,
  syncing,
  syncOk,
  onSync,
  primaryLabel,
  onPrimaryAction,
  onToggleMobileMenu,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-12 shrink-0 bg-[var(--sidebar)] border-b border-[var(--border)] px-3 sm:px-5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="md:hidden p-1.5 rounded-md hover:bg-[var(--secondary)] text-[var(--muted-foreground)]"
          aria-label="Toggle sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-semibold tracking-tight truncate">{title}</span>
          {subtitle && (
            <span className="hidden sm:inline-block text-xs px-2 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--muted-foreground)] truncate">
              {subtitle}
            </span>
          )}
        </div>
      </div>

      <div className="hidden sm:flex items-center flex-1 max-w-sm">
        <div className="relative w-full">
          <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search…"
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)] placeholder:text-[var(--placeholder)] focus:outline-none focus:border-[var(--primary)]"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onSync}
          disabled={syncing}
          title="Sync with Cloud Brain"
          className="h-8 px-2.5 rounded-lg hover:bg-[var(--secondary)] flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${
              syncing
                ? "animate-spin text-[var(--primary)]"
                : syncOk
                  ? "text-[var(--success)]"
                  : "text-[var(--warning)]"
            }`}
          />
          <span className="hidden md:inline">{syncing ? "Syncing…" : "Synced"}</span>
        </button>

        <button
          type="button"
          onClick={onPrimaryAction}
          className="h-8 px-3 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium hover:opacity-90 transition-opacity flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{primaryLabel}</span>
        </button>
      </div>
    </header>
  );
}
