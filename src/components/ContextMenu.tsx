import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type ContextMenuEntry =
  | {
      type: "header";
      label: string;
    }
  | {
      type: "divider";
    }
  | {
      type: "item";
      label: string;
      icon?: React.ReactNode;
      dotColor?: string;
      shortcut?: string;
      danger?: boolean;
      disabled?: boolean;
      onSelect: () => void;
    }
  | {
      type: "custom";
      key: string;
      render: () => React.ReactNode;
    };

interface ContextMenuProps {
  x: number;
  y: number;
  entries: ContextMenuEntry[];
  onClose: () => void;
}

export function ContextMenu({ x, y, entries, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 10;
    const minTop = 52;
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(minTop, window.innerHeight - rect.height - pad);
    setPos({
      left: Math.min(Math.max(pad, x), maxLeft),
      top: Math.min(Math.max(minTop, y), maxTop),
    });
  }, [x, y, entries.length]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onBlur = () => onClose();

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", onBlur);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={menuRef}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: pos.left, top: pos.top }}
      className="animate-modal-pop fixed z-[100] min-w-[212px] max-w-[264px] py-1.5 rounded-xl bg-[var(--card)]/96 backdrop-blur-md border border-[var(--border)] shadow-2xl select-none"
    >
      {entries.map((entry, idx) => {
        if (entry.type === "divider") {
          return (
            <div
              key={`div-${idx}`}
              className="my-1.5 h-px bg-[var(--border)]/80"
            />
          );
        }
        if (entry.type === "header") {
          return (
            <div
              key={`hdr-${idx}`}
              className="px-3 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] truncate"
            >
              {entry.label}
            </div>
          );
        }
        if (entry.type === "custom") {
          return (
            <div key={entry.key} className="px-2.5 py-1.5">
              {entry.render()}
            </div>
          );
        }
        return (
          <button
            key={`item-${idx}-${entry.label}`}
            type="button"
            disabled={entry.disabled}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              entry.onSelect();
            }}
            className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-45 ${
              entry.danger
                ? "text-[var(--error)] hover:bg-[var(--error)]/12"
                : "text-[var(--foreground)] hover:bg-[var(--secondary)]"
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              {entry.dotColor ? (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.dotColor }}
                />
              ) : (
                entry.icon && (
                  <span className="shrink-0 opacity-85">{entry.icon}</span>
                )
              )}
              <span className="truncate">{entry.label}</span>
            </span>
            {entry.shortcut && (
              <kbd className="text-[10px] font-medium text-[var(--muted-foreground)] bg-[var(--secondary)]/80 border border-[var(--border)] rounded px-1.5 py-0.5 shrink-0">
                {entry.shortcut}
              </kbd>
            )}
          </button>
        );
      })}
    </div>,
    document.body
  );
}
