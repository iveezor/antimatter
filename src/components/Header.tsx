import type { RefObject } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  ArrowDownToLine,
  ChevronRight,
  PanelLeft,
  Plus,
  RefreshCw,
  Search,
  Settings,
  X,
} from "lucide-react";
import { isTauriRuntime } from "../api/vault";

interface HeaderProps {
  title: string;
  subtitle?: string;
  search: string;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  onSearchChange: (val: string) => void;
  syncing: boolean;
  syncOk: boolean;
  onSync: () => void;
  primaryLabel?: string;
  onPrimaryAction?: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenSettings?: () => void;
  availableUpdateVersion?: string | null;
  installingUpdate?: boolean;
  updateProgress?: number | null;
  onInstallUpdate?: () => void;
  isMaximized: boolean;
  isFocused: boolean;
  minimal?: boolean;
}

export function Header({
  title,
  subtitle,
  search,
  searchInputRef,
  onSearchChange,
  syncing,
  syncOk,
  onSync,
  primaryLabel,
  onPrimaryAction,
  sidebarOpen,
  onToggleSidebar,
  onOpenSettings,
  availableUpdateVersion,
  installingUpdate = false,
  updateProgress = null,
  onInstallUpdate,
  isMaximized,
  isFocused,
  minimal = false,
}: HeaderProps) {
  const handleMinimize = () => {
    if (!isTauriRuntime()) return;
    getCurrentWindow().minimize().catch(() => {});
  };

  const handleToggleMaximize = () => {
    if (!isTauriRuntime()) return;
    getCurrentWindow().toggleMaximize().catch(() => {});
  };

  const handleClose = () => {
    if (!isTauriRuntime()) return;
    getCurrentWindow().close().catch(() => {});
  };

  return (
    <header
      data-tauri-drag-region
      className="sticky top-0 z-40 h-12 shrink-0 bg-[var(--titlebar)] border-b border-[var(--border)] flex items-center select-none"
    >
      {/* Left: App Mark, Sidebar Toggle & Workspace Breadcrumb */}
      <div
        data-tauri-drag-region
        className={`flex items-center gap-2 pl-3 pr-2 min-w-0 flex-1 transition-opacity duration-150 ${
          isFocused ? "opacity-100" : "opacity-65"
        }`}
      >
        <div
          data-tauri-drag-region
          className="w-7 h-7 rounded-lg bg-[var(--secondary)]/90 border border-[var(--border)] flex items-center justify-center shrink-0"
        >
          <svg
            className="w-4 h-4 text-[var(--foreground)] pointer-events-none"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            viewBox="0 0 24 24"
          >
            <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
            <ellipse
              cx="12"
              cy="12"
              rx="9"
              ry="3.8"
              transform="rotate(-30 12 12)"
            />
            <ellipse
              cx="12"
              cy="12"
              rx="9"
              ry="3.8"
              transform="rotate(30 12 12)"
            />
          </svg>
        </div>

        {!minimal && (
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            aria-label="Toggle sidebar"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              sidebarOpen
                ? "text-[var(--foreground)] bg-[var(--secondary)]/70 hover:bg-[var(--secondary)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)]"
            }`}
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}

        <div
          data-tauri-drag-region
          className="flex items-center gap-1.5 min-w-0 pl-0.5 text-[14px]"
        >
          {!minimal && (
            <>
              <span
                data-tauri-drag-region
                className="hidden lg:inline font-medium text-[var(--muted-foreground)] shrink-0"
              >
                Antimatter
              </span>
              <ChevronRight className="hidden lg:block w-3.5 h-3.5 text-[var(--muted-foreground)]/60 shrink-0 pointer-events-none" />
            </>
          )}
          <span
            data-tauri-drag-region
            className="font-semibold tracking-tight text-[var(--foreground)] truncate"
          >
            {title}
          </span>
          {subtitle && (
            <span
              data-tauri-drag-region
              className="hidden xl:inline-flex items-center ml-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-[var(--secondary)]/85 border border-[var(--border)]/80 text-[var(--muted-foreground)] truncate"
            >
              {subtitle}
            </span>
          )}
        </div>
      </div>

      {/* Center: Antigravity-style Command / Workspace Search Ruler */}
      {!minimal && (
        <div
          data-tauri-drag-region
          className={`hidden sm:flex items-center justify-center px-2 w-full max-w-[380px] lg:max-w-[450px] shrink transition-opacity duration-150 ${
            isFocused ? "opacity-100" : "opacity-65"
          }`}
        >
          <div className="relative w-full group">
            <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search workspace…"
              className="w-full h-8 pl-9 pr-14 rounded-lg bg-[var(--background)]/85 border border-[var(--border)] text-[13.5px] text-[var(--foreground)] placeholder:text-[var(--placeholder)] focus:outline-none focus:border-[var(--primary)]/80 focus:bg-[var(--background)] transition-colors"
            />
            {search ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="hidden md:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]/85 bg-[var(--secondary)]/85 border border-[var(--border)] rounded absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                Ctrl K
              </kbd>
            )}
          </div>
        </div>
      )}

      {/* Right: Workspace Quick Actions + Window Controls */}
      <div
        data-tauri-drag-region
        className="flex items-center justify-end flex-1 h-full shrink-0"
      >
        {!minimal && (
          <div
            data-tauri-drag-region
            className={`flex items-center gap-1.5 pr-2 transition-opacity duration-150 ${
              isFocused ? "opacity-100" : "opacity-65"
            }`}
          >
            {availableUpdateVersion && onInstallUpdate && (
              <button
                type="button"
                onClick={onInstallUpdate}
                disabled={installingUpdate}
                title={`Download and install Antimatter v${availableUpdateVersion}`}
                className="btn-pop h-8 px-3 rounded-lg bg-[var(--success)]/15 border border-[var(--success)]/40 text-[var(--success)] hover:bg-[var(--success)] hover:text-white text-[13px] font-medium flex items-center gap-1.5 shrink-0 disabled:opacity-75 cursor-pointer"
              >
                <ArrowDownToLine
                  className={`w-4 h-4 ${installingUpdate ? "animate-bounce" : ""}`}
                />
                <span>
                  {installingUpdate
                    ? updateProgress !== null
                      ? `Updating ${updateProgress}%`
                      : "Updating…"
                    : `Update v${availableUpdateVersion}`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onSync}
              disabled={syncing}
              title="Sync with Cloud Brain"
              className="btn-subtle h-8 px-2.5 rounded-lg hover:bg-[var(--secondary)] flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${
                  syncing
                    ? "animate-spin text-[var(--primary)]"
                    : syncOk
                      ? "text-[var(--success)]"
                      : "text-[var(--warning)]"
                }`}
              />
              <span className="hidden xl:inline">
                {syncing ? "Syncing…" : "Synced"}
              </span>
            </button>

            {primaryLabel && onPrimaryAction && (
              <button
                type="button"
                onClick={onPrimaryAction}
                className="btn-pop h-8 px-3 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-[13.5px] font-medium flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">{primaryLabel}</span>
              </button>
            )}

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                title="Sync & Specs Settings"
                aria-label="Open settings"
                className="btn-subtle w-8 h-8 rounded-lg hover:bg-[var(--secondary)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}

            <div className="h-5 w-px bg-[var(--border)] ml-1" />
          </div>
        )}

        {/* Custom Antigravity / Windows Window Controls: Dash, Square, Close */}
        <div
          className={`flex items-center h-full shrink-0 transition-opacity duration-150 ${
            isFocused ? "opacity-100" : "opacity-60"
          }`}
        >
          <button
            type="button"
            tabIndex={-1}
            onClick={handleMinimize}
            title="Minimize"
            aria-label="Minimize window"
            className="w-12 h-full flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors"
          >
            <svg
              className="w-3.5 h-3.5"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden="true"
            >
              <line
                x1="1.5"
                y1="6"
                x2="10.5"
                y2="6"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={handleToggleMaximize}
            title={isMaximized ? "Restore" : "Maximize"}
            aria-label={isMaximized ? "Restore window" : "Maximize window"}
            className="w-12 h-full flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors"
          >
            {isMaximized ? (
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="1.5"
                  y="3.5"
                  width="7"
                  height="7"
                  rx="1.25"
                  stroke="currentColor"
                  strokeWidth="1.15"
                />
                <path
                  d="M3.5 3.5V2.75C3.5 2.06 4.06 1.5 4.75 1.5H9.25C9.94 1.5 10.5 2.06 10.5 2.75V7.25C10.5 7.94 9.94 8.5 9.25 8.5H8.5"
                  stroke="currentColor"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="1.75"
                  y="1.75"
                  width="8.5"
                  height="8.5"
                  rx="1.5"
                  stroke="currentColor"
                  strokeWidth="1.15"
                />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={handleClose}
            title="Close"
            aria-label="Close window"
            className="w-12 h-full flex items-center justify-center text-[var(--muted-foreground)] hover:bg-[#e81123] hover:text-white active:bg-[#c50f1f] transition-colors"
          >
            <svg
              className="w-3.5 h-3.5"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2.25 2.25L9.75 9.75M9.75 2.25L2.25 9.75"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
