import { useEffect, useState } from "react";
import { X } from "lucide-react";
import * as api from "../api/vault";
import type { AppConfig, ContextMatchResult, SyncStatus } from "../types";

interface SettingsModalProps {
  open: boolean;
  config: AppConfig;
  syncStatus: SyncStatus;
  syncing: boolean;
  appVersion: string;
  availableUpdateVersion: string | null;
  checkingUpdate: boolean;
  installingUpdate: boolean;
  updateProgress: number | null;
  onCheckUpdate: () => Promise<void>;
  onInstallUpdate: () => Promise<void>;
  onClose: () => void;
  onSaveConfig: (cfg: AppConfig) => Promise<void>;
  onSyncNow: () => Promise<void>;
  onCloneVault: (repoUrl: string, targetPath: string) => Promise<void>;
}

export function SettingsModal({
  open,
  config,
  syncStatus,
  syncing,
  appVersion,
  availableUpdateVersion,
  checkingUpdate,
  installingUpdate,
  updateProgress,
  onCheckUpdate,
  onInstallUpdate,
  onClose,
  onSaveConfig,
  onSyncNow,
  onCloneVault,
}: SettingsModalProps) {
  const [tab, setTab] = useState<"sync" | "context" | "specs">("sync");
  const [vaultPath, setVaultPath] = useState(config.vaultPath);
  const [repoUrl, setRepoUrl] = useState(config.repoUrl);
  const [cloning, setCloning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [simPrompt, setSimPrompt] = useState(
    "Add a crop raid storm event to Protect Your Farm"
  );
  const [simResult, setSimResult] = useState<ContextMatchResult | null>(null);

  useEffect(() => {
    setVaultPath(config.vaultPath);
    setRepoUrl(config.repoUrl);
    setErrorMsg(null);
  }, [config, open]);

  useEffect(() => {
    if (open && tab === "context") {
      api.testContextLookup(simPrompt).then(setSimResult).catch(() => {});
    }
  }, [open, tab]);

  if (!open) return null;

  const runTest = async () => {
    const res = await api.testContextLookup(simPrompt);
    setSimResult(res);
  };

  const handleSavePaths = async () => {
    setErrorMsg(null);
    try {
      await onSaveConfig({ ...config, vaultPath, repoUrl });
    } catch (e) {
      setErrorMsg(String(e));
    }
  };

  const handleClone = async () => {
    setErrorMsg(null);
    setCloning(true);
    try {
      await onCloneVault(repoUrl, vaultPath);
    } catch (e) {
      setErrorMsg(String(e));
    } finally {
      setCloning(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-backdrop-fade fixed inset-x-0 top-12 bottom-0 z-50 bg-black/55 backdrop-blur-[3px] flex items-center justify-center p-4"
    >
      <div className="animate-modal-pop w-full max-w-2xl max-h-[85vh] bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">
              Antimatter — Sync &amp; Technical Specs
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--muted-foreground)]">
              v{appVersion} · Tauri v2
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-[var(--secondary)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-2.5 border-b border-[var(--border)] flex gap-5 text-xs">
          {(
            [
              ["sync", "GitHub Sync"],
              ["context", "Smart Context Test"],
              ["specs", "Tauri v2 & Folders"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`pb-2.5 border-b-2 transition-colors ${
                tab === id
                  ? "border-[var(--primary)] text-[var(--foreground)] font-medium"
                  : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto scroll-thin space-y-4 flex-1 text-xs">
          {tab === "sync" && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[var(--background)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-medium flex items-center gap-2">
                    <span
                      className="w-[7px] h-[7px] rounded-full shrink-0"
                      style={{
                        backgroundColor: syncStatus.vaultExists
                          ? "var(--success)"
                          : "var(--warning)",
                      }}
                    />
                    <span>
                      {syncStatus.vaultExists
                        ? "Connected to Cloud Brain"
                        : "Cloud Brain Not Cloned Locally Yet"}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--muted-foreground)]">
                    {syncStatus.lastMessage} ({syncStatus.branch})
                  </div>
                </div>

                {syncStatus.vaultExists ? (
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={onSyncNow}
                    className="h-8 px-3.5 rounded-lg bg-[var(--secondary)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] font-medium transition-colors disabled:opacity-60"
                  >
                    {syncing ? "Syncing…" : "Sync Now"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={cloning}
                    onClick={handleClone}
                    className="h-8 px-3.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-medium disabled:opacity-60"
                  >
                    {cloning ? "Cloning…" : "Clone from GitHub"}
                  </button>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-[var(--error)]/10 border border-[var(--error)]/40 text-[var(--error)]">
                  {errorMsg}
                </div>
              )}

              {/* Vault Location & Repo */}
              <div className="p-4 rounded-lg bg-[var(--background)] border border-[var(--border)] space-y-3">
                <div>
                  <label className="block text-[var(--muted-foreground)] mb-1">
                    Local Vault Folder
                  </label>
                  <input
                    type="text"
                    value={vaultPath}
                    onChange={(e) => setVaultPath(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg bg-[var(--card)] border border-[var(--border)] font-mono text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--muted-foreground)] mb-1">
                    Private GitHub Repository URL
                  </label>
                  <input
                    type="text"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg bg-[var(--card)] border border-[var(--border)] font-mono text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSavePaths}
                    className="h-8 px-3 rounded-lg bg-[var(--secondary)] hover:bg-[var(--border)] font-medium"
                  >
                    Update Path
                  </button>
                </div>
              </div>

              {/* Toggles */}
              <div className="space-y-2.5">
                <label className="flex items-center justify-between p-3.5 rounded-lg bg-[var(--background)] border border-[var(--border)] cursor-pointer">
                  <div>
                    <div className="font-medium text-[var(--foreground)]">
                      Auto-sync whenever Antigravity opens
                    </div>
                    <div className="text-[var(--muted-foreground)] mt-0.5">
                      Installs a startup hook in ~/.gemini/config/hooks.json so Gemini pulls latest automatically.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.autoSyncHook}
                    onChange={(e) =>
                      onSaveConfig({ ...config, autoSyncHook: e.target.checked })
                    }
                    className="accent-[var(--primary)] w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-lg bg-[var(--background)] border border-[var(--border)] cursor-pointer">
                  <div>
                    <div className="font-medium text-[var(--foreground)]">
                      Secret &amp; cookie guard
                    </div>
                    <div className="text-[var(--muted-foreground)] mt-0.5">
                      Blocks API keys, GitHub tokens, and Roblox .ROBLOSECURITY cookies before pushing.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.secretGuard}
                    onChange={(e) =>
                      onSaveConfig({ ...config, secretGuard: e.target.checked })
                    }
                    className="accent-[var(--primary)] w-4 h-4"
                  />
                </label>

                <div className="flex items-center justify-between p-3.5 rounded-lg bg-[var(--background)] border border-[var(--border)]">
                  <div>
                    <div className="font-medium text-[var(--foreground)]">Appearance</div>
                    <div className="text-[var(--muted-foreground)] mt-0.5">
                      Calm Antigravity monochrome theme.
                    </div>
                  </div>
                  <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--card)] p-0.5">
                    {(["dark", "light"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onSaveConfig({ ...config, theme: mode })}
                        className={`px-2.5 py-1 rounded-md capitalize ${
                          config.theme === mode
                            ? "bg-[var(--secondary)] text-[var(--foreground)] font-medium"
                            : "text-[var(--muted-foreground)]"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--border)]">
                  <div>
                    <div className="font-medium text-[var(--foreground)]">
                      App Updates (v{appVersion})
                    </div>
                    <div className="text-[var(--muted-foreground)]">
                      {availableUpdateVersion
                        ? `Antimatter v${availableUpdateVersion} is ready to install.`
                        : "Checks signed GitHub Releases automatically on launch."}
                    </div>
                  </div>
                  {availableUpdateVersion ? (
                    <button
                      type="button"
                      disabled={installingUpdate}
                      onClick={onInstallUpdate}
                      className="h-8 px-3 rounded-lg bg-[var(--success)] text-white font-medium hover:opacity-90 transition-opacity shrink-0 disabled:opacity-60"
                    >
                      {installingUpdate
                        ? updateProgress !== null
                          ? `Updating ${updateProgress}%…`
                          : "Installing…"
                        : `Install v${availableUpdateVersion} & Restart`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={checkingUpdate}
                      onClick={onCheckUpdate}
                      className="h-8 px-3 rounded-lg bg-[var(--secondary)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] font-medium transition-colors shrink-0 disabled:opacity-60"
                    >
                      {checkingUpdate ? "Checking…" : "Check for Updates"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === "context" && (
            <div className="space-y-3.5">
              <p className="text-[var(--muted-foreground)]">
                Test how Antigravity picks only matching notes by name from your Second Brain so your chats stay fast and focused.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={simPrompt}
                  onChange={(e) => setSimPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") runTest();
                  }}
                  className="flex-1 h-9 px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                />
                <button
                  type="button"
                  onClick={runTest}
                  className="h-9 px-3.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-medium"
                >
                  Test
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg bg-[var(--background)] border border-[var(--border)] overflow-hidden">
                  <div className="px-3 py-2 border-b border-[var(--border)] font-medium flex items-center gap-1.5">
                    <span className="w-[7px] h-[7px] rounded-full bg-[var(--success)]" />
                    Pulled into conversation ({simResult?.matched.length ?? 0})
                  </div>
                  <div className="p-2 space-y-1">
                    {(simResult?.matched ?? []).map((n) => (
                      <div
                        key={n.path}
                        className="px-2.5 py-1.5 rounded bg-[var(--card)] border border-[var(--card-border)] text-[var(--foreground)]"
                      >
                        {n.title}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg bg-[var(--background)] border border-[var(--border)] overflow-hidden">
                  <div className="px-3 py-2 border-b border-[var(--border)] font-medium flex items-center gap-1.5 text-[var(--muted-foreground)]">
                    <span className="w-[7px] h-[7px] rounded-full bg-[var(--muted-foreground)]" />
                    Left out ({simResult?.skipped.length ?? 0})
                  </div>
                  <div className="p-2 space-y-1 opacity-75">
                    {(simResult?.skipped ?? []).map((n) => (
                      <div
                        key={n.path}
                        className="px-2.5 py-1.5 rounded text-[var(--muted-foreground)]"
                      >
                        {n.title}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "specs" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-lg bg-[var(--background)] border border-[var(--border)] space-y-1.5">
                  <div className="font-medium text-[var(--foreground)]">
                    Native Desktop Runtime
                  </div>
                  <p className="text-[var(--muted-foreground)]">
                    Built with <strong>Tauri v2 (Rust) + React + TypeScript</strong>. Zero Electron bloat — compiles to native Windows (.msi/.exe) and Linux (.deb/.AppImage) packages.
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-[var(--background)] border border-[var(--border)] space-y-1.5">
                  <div className="font-medium text-[var(--foreground)]">
                    Safe Auto-Filing
                  </div>
                  <p className="text-[var(--muted-foreground)]">
                    Every note and game board saves into its strict folder automatically and refreshes{" "}
                    <code className="font-mono">brain-index.json</code> without overwriting existing files.
                  </p>
                </div>
              </div>

              <div className="rounded-lg bg-[var(--background)] border border-[var(--border)] overflow-hidden">
                <div className="px-3.5 py-2 border-b border-[var(--border)] font-medium">
                  Canonical Cloud Brain Folder Structure
                </div>
                <div className="divide-y divide-[var(--border)] font-mono">
                  {[
                    ["instructions/", "Global rules & GEMINI.md"],
                    ["skills/", "Reusable Antigravity skills"],
                    ["games/<game>/", "Dedicated board.json + notes per game"],
                    ["memory/", "Preferences & Roblox Studio guides"],
                    ["processes/", "Step-by-step checklists"],
                    ["ideas/", "Unassigned game ideas"],
                  ].map(([dir, desc]) => (
                    <div key={dir} className="px-3.5 py-2 flex justify-between gap-4">
                      <span>{dir}</span>
                      <span className="text-[var(--muted-foreground)] font-sans">
                        {desc}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
