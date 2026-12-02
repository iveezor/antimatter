import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import * as updater from "./api/updater";
import * as api from "./api/vault";
import { AllGamesView } from "./components/AllGamesView";
import { CardDrawer } from "./components/CardDrawer";
import { GameWorkspace } from "./components/GameWorkspace";
import { Header } from "./components/Header";
import {
  DeleteGameModal,
  EditGameModal,
  NewCardModal,
  NewGameModal,
  NewNoteModal,
} from "./components/Modals";
import { SecondBrainView } from "./components/SecondBrainView";
import { SettingsModal } from "./components/SettingsModal";
import { Sidebar, type ActiveView } from "./components/Sidebar";
import type {
  AppConfig,
  BrainFolder,
  CreateGameRequest,
  CreateNoteRequest,
  GameBoard,
  KanbanCard,
  VaultSnapshot,
} from "./types";

export default function App() {
  const [snapshot, setSnapshot] = useState<VaultSnapshot | null>(null);
  const [view, setView] = useState<ActiveView>("game");
  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [activeNotePath, setActiveNotePath] = useState<string | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isFocused, setIsFocused] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [appVersion, setAppVersion] = useState("0.2.3");
  const [availableUpdate, setAvailableUpdate] =
    useState<updater.AvailableUpdate | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<number | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(
    null
  );

  // Modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newGameOpen, setNewGameOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<GameBoard | null>(null);
  const [deletingGame, setDeletingGame] = useState<GameBoard | null>(null);
  const [newCardState, setNewCardState] = useState<{
    open: boolean;
    colId: string;
  }>({ open: false, colId: "ideas" });
  const [newNoteState, setNewNoteState] = useState<{
    open: boolean;
    folder: BrainFolder;
    gameId: string | null;
  }>({ open: false, folder: "memory", gameId: null });

  // Suppress native Windows/WebView right-click menu everywhere except editable text inputs
  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener("contextmenu", onContextMenu);
    return () => window.removeEventListener("contextmenu", onContextMenu);
  }, []);

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3400);
  }, []);

  const hydrate = useCallback(async () => {
    const data = await api.loadWorkspace();
    setSnapshot(data);
    document.documentElement.classList.toggle("dark", data.config.theme !== "light");
    setActiveGameId((prev) => {
      if (prev && data.games.some((g) => g.id === prev)) return prev;
      return data.games[0]?.id ?? null;
    });
    if (data.games.length === 0) {
      setView("all-games");
    }
    setActiveNotePath((prev) => prev || data.notes[0]?.path || null);
  }, []);

  useEffect(() => {
    hydrate().catch((err) => showToast(String(err), true));
  }, [hydrate, showToast]);

  useEffect(() => {
    if (!api.isTauriRuntime()) return;
    const appWindow = getCurrentWindow();
    let disposed = false;
    const unlisteners: Array<() => void> = [];

    appWindow
      .isMaximized()
      .then((max) => {
        if (!disposed) setIsMaximized(max);
      })
      .catch(() => {});

    appWindow
      .isFocused()
      .then((focused) => {
        if (!disposed) setIsFocused(focused);
      })
      .catch(() => {});

    appWindow
      .onResized(() => {
        appWindow
          .isMaximized()
          .then((max) => {
            if (!disposed) setIsMaximized(max);
          })
          .catch(() => {});
      })
      .then((unlisten) => {
        if (disposed) unlisten();
        else unlisteners.push(unlisten);
      })
      .catch(() => {});

    appWindow
      .onFocusChanged(({ payload }) => {
        if (!disposed) setIsFocused(payload);
      })
      .then((unlisten) => {
        if (disposed) unlisten();
        else unlisteners.push(unlisten);
      })
      .catch(() => {});

    return () => {
      disposed = true;
      for (const unlisten of unlisteners) {
        unlisten();
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }
      if (e.key === "Escape") {
        if (document.activeElement === searchInputRef.current) {
          searchInputRef.current?.blur();
        }
        setActiveCardId(null);
        setSettingsOpen(false);
        setNewGameOpen(false);
        setEditingGame(null);
        setDeletingGame(null);
        setNewCardState((s) => ({ ...s, open: false }));
        setNewNoteState((s) => ({ ...s, open: false }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    updater.getAppVersion().then(setAppVersion).catch(() => {});
    if (!api.isTauriRuntime()) return;
    const timer = window.setTimeout(() => {
      updater
        .checkForAppUpdate()
        .then((found) => {
          if (found) setAvailableUpdate(found);
        })
        .catch(() => {
          // Silently ignore offline / transient network errors on startup
        });
    }, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  const handleCheckUpdate = useCallback(async () => {
    if (!api.isTauriRuntime()) {
      showToast("Auto-updates run in the desktop app.");
      return;
    }
    setCheckingUpdate(true);
    try {
      const found = await updater.checkForAppUpdate();
      if (found) {
        setAvailableUpdate(found);
        showToast(`Antimatter v${found.version} is available!`);
      } else {
        setAvailableUpdate(null);
        showToast(`You're up to date (v${appVersion}).`);
      }
    } catch (err) {
      showToast(`Update check failed: ${String(err)}`, true);
    } finally {
      setCheckingUpdate(false);
    }
  }, [appVersion, showToast]);

  const handleInstallUpdate = useCallback(async () => {
    if (!availableUpdate || installingUpdate) return;
    setInstallingUpdate(true);
    setUpdateProgress(0);
    try {
      await updater.installAppUpdate(availableUpdate, setUpdateProgress);
    } catch (err) {
      showToast(`Update install failed: ${String(err)}`, true);
      setInstallingUpdate(false);
      setUpdateProgress(null);
    }
  }, [availableUpdate, installingUpdate, showToast]);

  const handleToggleSidebar = useCallback(() => {
    if (window.innerWidth < 768) {
      setMobileMenuOpen((v) => !v);
    } else {
      setSidebarOpen((v) => !v);
    }
  }, []);

  const windowFrameClass = isMaximized
    ? "h-screen flex flex-col bg-[var(--background)] text-[var(--foreground)] overflow-hidden"
    : "h-screen flex flex-col bg-[var(--background)] text-[var(--foreground)] overflow-hidden border border-[var(--window-border)]";

  if (!snapshot) {
    return (
      <div className={windowFrameClass}>
        <Header
          title="Antimatter"
          search=""
          onSearchChange={() => {}}
          syncing={false}
          syncOk={true}
          onSync={() => {}}
          sidebarOpen={false}
          onToggleSidebar={() => {}}
          isMaximized={isMaximized}
          isFocused={isFocused}
          minimal
        />
        <div className="flex-1 flex items-center justify-center text-xs text-[var(--muted-foreground)]">
          Loading Antimatter…
        </div>
      </div>
    );
  }

  const activeGame =
    snapshot.games.find((g) => g.id === activeGameId) || snapshot.games[0] || null;
  const activeCard =
    activeGame?.cards.find((c) => c.id === activeCardId) || null;

  const handleUpdateBoard = async (updatedBoard: GameBoard) => {
    // Optimistic update
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            games: prev.games.map((g) =>
              g.id === updatedBoard.id ? updatedBoard : g
            ),
          }
        : prev
    );
    try {
      await api.saveGameBoard(updatedBoard);
    } catch (err) {
      showToast(String(err), true);
    }
  };

  const handleCreateCard = (
    gameId: string,
    colId: string,
    title: string,
    desc: string
  ) => {
    const target = snapshot.games.find((g) => g.id === gameId);
    if (!target) return;
    const card: KanbanCard = {
      id: `card-${Date.now()}`,
      col: colId,
      title,
      desc,
      checklist: [],
      notePaths: [],
    };
    const updated: GameBoard = { ...target, cards: [card, ...target.cards] };
    setActiveGameId(gameId);
    setView("game");
    handleUpdateBoard(updated);
  };

  const handleCreateGame = async (req: CreateGameRequest) => {
    const next = await api.createGame(req);
    setSnapshot(next);
    const created = next.games.find(
      (g) => g.name.toLowerCase() === req.name.trim().toLowerCase()
    );
    if (created) {
      setActiveGameId(created.id);
      setView("game");
    }
    showToast(`Created ${req.name}`);
  };

  const handleEditGame = async (updated: GameBoard) => {
    await handleUpdateBoard(updated);
    showToast(`Updated ${updated.name}`);
  };

  const handleDeleteGame = async (gameId: string) => {
    const targetName =
      snapshot.games.find((g) => g.id === gameId)?.name ?? "game";
    const next = await api.deleteGame(gameId);
    setSnapshot(next);
    setActiveCardId(null);
    if (activeGameId === gameId) {
      const fallback = next.games[0]?.id ?? null;
      setActiveGameId(fallback);
      if (!fallback) setView("all-games");
    }
    showToast(`Deleted ${targetName}`);
  };

  const handleSaveNote = async (path: string, body: string) => {
    const saved = await api.saveBrainNote(path, body);
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            notes: prev.notes.map((n) => (n.path === saved.path ? saved : n)),
          }
        : prev
    );
  };

  const handleCreateNote = async (req: CreateNoteRequest) => {
    const created = await api.createBrainNote(req);
    setSnapshot((prev) =>
      prev ? { ...prev, notes: [...prev.notes, created] } : prev
    );
    setActiveNotePath(created.path);
    setView("brain");
    showToast(`Saved note in ${created.folder}/`);
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const res = await api.syncNow();
      await hydrate();
      showToast(res.message);
    } catch (err) {
      showToast(String(err), true);
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveConfig = async (cfg: AppConfig) => {
    const next = await api.saveSettings(cfg);
    setSnapshot(next);
    document.documentElement.classList.toggle("dark", next.config.theme !== "light");
    showToast("Settings updated");
  };

  const handleCloneVault = async (repoUrl: string, targetPath: string) => {
    const next = await api.cloneCloudVault(repoUrl, targetPath);
    setSnapshot(next);
    if (next.games[0]) {
      setActiveGameId(next.games[0].id);
      setView("game");
    }
    showToast("Cloned Cloud Brain and linked Antigravity");
  };

  const headerTitle =
    view === "game" && activeGame
      ? activeGame.name
      : view === "brain"
        ? "Second Brain"
        : "All Games";

  const headerSub =
    view === "game" && activeGame
      ? activeGame.type
      : view === "brain"
        ? "Synced Memory"
        : "Organized by type";

  const primaryLabel =
    view === "game" && activeGame
      ? "New Card"
      : view === "brain"
        ? "New Note"
        : "New Game";

  const handlePrimaryAction = () => {
    if (view === "game" && activeGame) {
      setNewCardState({ open: true, colId: activeGame.columns[0]?.id ?? "ideas" });
    } else if (view === "brain") {
      setNewNoteState({ open: true, folder: "memory", gameId: activeGameId });
    } else {
      setNewGameOpen(true);
    }
  };

  return (
    <div className={windowFrameClass}>
      <Header
        title={headerTitle}
        subtitle={headerSub}
        search={search}
        searchInputRef={searchInputRef}
        onSearchChange={setSearch}
        syncing={syncing}
        syncOk={snapshot.syncStatus.vaultExists}
        onSync={handleSyncNow}
        primaryLabel={primaryLabel}
        onPrimaryAction={handlePrimaryAction}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={handleToggleSidebar}
        onOpenSettings={() => setSettingsOpen(true)}
        availableUpdateVersion={availableUpdate?.version ?? null}
        installingUpdate={installingUpdate}
        updateProgress={updateProgress}
        onInstallUpdate={handleInstallUpdate}
        isMaximized={isMaximized}
        isFocused={isFocused}
      />

      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        <Sidebar
          openDesktop={sidebarOpen}
          openMobile={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          view={view}
          activeGameId={activeGame?.id ?? null}
          games={snapshot.games}
          totalNotes={snapshot.notes.length}
          syncOk={snapshot.syncStatus.vaultExists}
          onSelectView={(nextView) => {
            setView(nextView);
            setActiveCardId(null);
            setMobileMenuOpen(false);
          }}
          onSelectGame={(gameId) => {
            setActiveGameId(gameId);
            setView("game");
            setActiveCardId(null);
            setMobileMenuOpen(false);
          }}
          onOpenNewGame={() => {
            setNewGameOpen(true);
            setMobileMenuOpen(false);
          }}
          onOpenSettings={() => {
            setSettingsOpen(true);
            setMobileMenuOpen(false);
          }}
        />

        <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {view === "game" && activeGame ? (
            <GameWorkspace
              game={activeGame}
              allGames={snapshot.games}
              allNotes={snapshot.notes}
              gameNotes={snapshot.notes.filter(
                (n) => n.folder === "games" && n.gameId === activeGame.id
              )}
              search={search}
              onUpdateBoard={handleUpdateBoard}
              onSaveNote={handleSaveNote}
              onOpenCard={(card) => setActiveCardId(card.id)}
              onOpenAddCard={(colId) => setNewCardState({ open: true, colId })}
              onOpenBrainNote={(path) => {
                setActiveNotePath(path);
                setView("brain");
              }}
              onOpenAddGameNote={() =>
                setNewNoteState({
                  open: true,
                  folder: "games",
                  gameId: activeGame.id,
                })
              }
              onNotify={showToast}
            />
          ) : view === "brain" ? (
            <SecondBrainView
              notes={snapshot.notes}
              games={snapshot.games}
              activeNotePath={activeNotePath}
              search={search}
              onSelectNote={setActiveNotePath}
              onSelectGame={(gameId) => {
                setActiveGameId(gameId);
                setView("game");
              }}
              onSaveNote={handleSaveNote}
              onOpenNewNote={() =>
                setNewNoteState({
                  open: true,
                  folder: "memory",
                  gameId: activeGame?.id ?? null,
                })
              }
            />
          ) : (
            <AllGamesView
              games={snapshot.games}
              notes={snapshot.notes}
              search={search}
              onSelectGame={(gameId) => {
                setActiveGameId(gameId);
                setView("game");
              }}
              onOpenNewGame={() => setNewGameOpen(true)}
              onEditGame={(g) => setEditingGame(g)}
              onDeleteGame={(g) => setDeletingGame(g)}
            />
          )}
        </main>

        {activeGame && activeCard && (
          <CardDrawer
            game={activeGame}
            card={activeCard}
            allNotes={snapshot.notes}
            onSaveCard={(updatedCard) => {
              const nextBoard: GameBoard = {
                ...activeGame,
                cards: activeGame.cards.map((c) =>
                  c.id === updatedCard.id ? updatedCard : c
                ),
              };
              handleUpdateBoard(nextBoard);
            }}
            onArchiveCard={(cardId) => {
              const nextBoard: GameBoard = {
                ...activeGame,
                cards: activeGame.cards.filter((c) => c.id !== cardId),
              };
              setActiveCardId(null);
              handleUpdateBoard(nextBoard);
            }}
            onOpenNote={(path) => {
              setActiveCardId(null);
              setActiveNotePath(path);
              setView("brain");
            }}
            onClose={() => setActiveCardId(null)}
          />
        )}
      </div>

      {/* Modals */}
      <NewCardModal
        open={newCardState.open}
        games={snapshot.games}
        defaultGameId={activeGame?.id ?? ""}
        defaultColId={newCardState.colId}
        onClose={() => setNewCardState((s) => ({ ...s, open: false }))}
        onCreate={handleCreateCard}
      />

      <NewGameModal
        open={newGameOpen}
        onClose={() => setNewGameOpen(false)}
        onCreate={handleCreateGame}
      />

      <EditGameModal
        game={editingGame}
        onClose={() => setEditingGame(null)}
        onSave={handleEditGame}
      />

      <DeleteGameModal
        game={deletingGame}
        onClose={() => setDeletingGame(null)}
        onConfirm={handleDeleteGame}
      />

      <NewNoteModal
        open={newNoteState.open}
        games={snapshot.games}
        defaultFolder={newNoteState.folder}
        defaultGameId={newNoteState.gameId}
        onClose={() => setNewNoteState((s) => ({ ...s, open: false }))}
        onCreate={handleCreateNote}
      />

      <SettingsModal
        open={settingsOpen}
        config={snapshot.config}
        syncStatus={snapshot.syncStatus}
        syncing={syncing}
        appVersion={appVersion}
        availableUpdateVersion={availableUpdate?.version ?? null}
        checkingUpdate={checkingUpdate}
        installingUpdate={installingUpdate}
        updateProgress={updateProgress}
        onCheckUpdate={handleCheckUpdate}
        onInstallUpdate={handleInstallUpdate}
        onClose={() => setSettingsOpen(false)}
        onSaveConfig={handleSaveConfig}
        onSyncNow={handleSyncNow}
        onCloneVault={handleCloneVault}
      />

      {/* Quiet Toast */}
      {toast && (
        <div
          className={`animate-toast-pop fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-lg border shadow-lg text-xs ${
            toast.isError
              ? "bg-[var(--card)] border-[var(--error)] text-[var(--error)]"
              : "bg-[var(--card)] border-[var(--border)] text-[var(--foreground)]"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
