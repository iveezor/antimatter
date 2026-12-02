import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Brain,
  ExternalLink,
  FileText,
  Folder,
  Gamepad2,
  GitBranch,
  Kanban,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import {
  BRAIN_CATEGORIES,
  type BrainNote,
  type GameBoard,
  type GameCanvas,
  type KanbanCard,
} from "../types";
import { stripMarkdownSnippet } from "./MarkdownView";

type GraphNodeCategory =
  | "root"
  | "folder"
  | "instructions"
  | "skills"
  | "games"
  | "memory"
  | "processes"
  | "ideas"
  | "kanban"
  | "canvas";

interface GraphNode {
  id: string;
  label: string;
  subtitle?: string;
  path?: string;
  summary?: string;
  category: GraphNodeCategory;
  col: number; // 0 = root, 1 = branch folder/hub, 2 = leaf item
  x: number;
  y: number;
  width: number;
  notePath?: string;
  gameId?: string;
  card?: KanbanCard;
  openCanvas?: boolean;
}

interface GraphEdge {
  id: string;
  from: string;
  to: string;
  kind: "hierarchy" | "cross";
}

interface BrainGraphViewProps {
  mode: "game" | "brain";
  game?: GameBoard;
  gameCanvas?: GameCanvas | null;
  games: GameBoard[];
  notes: BrainNote[];
  search: string;
  onOpenNote?: (path: string) => void;
  onOpenGame?: (gameId: string) => void;
  onOpenCard?: (card: KanbanCard) => void;
  onOpenCanvas?: () => void;
}

const CATEGORY_META: Record<
  GraphNodeCategory,
  { label: string; color: string; bg: string; border: string }
> = {
  root: {
    label: "Hub",
    color: "#3b82f6",
    bg: "rgba(59, 130, 246, 0.14)",
    border: "rgba(59, 130, 246, 0.55)",
  },
  folder: {
    label: "Folder",
    color: "#9499a6",
    bg: "rgba(148, 153, 166, 0.12)",
    border: "rgba(148, 153, 166, 0.4)",
  },
  instructions: {
    label: "Instructions",
    color: "#60a5fa",
    bg: "rgba(96, 165, 250, 0.12)",
    border: "rgba(96, 165, 250, 0.45)",
  },
  skills: {
    label: "Skills",
    color: "#a855f7",
    bg: "rgba(168, 85, 247, 0.13)",
    border: "rgba(168, 85, 247, 0.48)",
  },
  games: {
    label: "Game Files",
    color: "#38bdf8",
    bg: "rgba(56, 189, 248, 0.13)",
    border: "rgba(56, 189, 248, 0.48)",
  },
  memory: {
    label: "Memory",
    color: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.12)",
    border: "rgba(245, 158, 11, 0.45)",
  },
  processes: {
    label: "Processes",
    color: "#22c55e",
    bg: "rgba(34, 197, 94, 0.12)",
    border: "rgba(34, 197, 94, 0.45)",
  },
  ideas: {
    label: "Ideas",
    color: "#f43f5e",
    bg: "rgba(244, 63, 94, 0.12)",
    border: "rgba(244, 63, 94, 0.45)",
  },
  kanban: {
    label: "Kanban",
    color: "#10b981",
    bg: "rgba(16, 185, 129, 0.12)",
    border: "rgba(16, 185, 129, 0.45)",
  },
  canvas: {
    label: "Canvas",
    color: "#ec4899",
    bg: "rgba(236, 72, 153, 0.12)",
    border: "rgba(236, 72, 153, 0.45)",
  },
};

function NodeIcon({ category }: { category: GraphNodeCategory }) {
  const cls = "w-3.5 h-3.5 shrink-0";
  switch (category) {
    case "root":
      return <Brain className={cls} />;
    case "skills":
      return <Sparkles className={cls} />;
    case "games":
      return <Gamepad2 className={cls} />;
    case "kanban":
      return <Kanban className={cls} />;
    case "canvas":
      return <Layers className={cls} />;
    case "processes":
      return <GitBranch className={cls} />;
    case "memory":
      return <Wrench className={cls} />;
    case "folder":
      return <Folder className={cls} />;
    default:
      return <FileText className={cls} />;
  }
}

interface BranchSpec {
  id: string;
  label: string;
  subtitle: string;
  path?: string;
  category: GraphNodeCategory;
  openCanvas?: boolean;
  leaves: Array<{
    id: string;
    label: string;
    subtitle?: string;
    path?: string;
    summary?: string;
    category: GraphNodeCategory;
    notePath?: string;
    gameId?: string;
    card?: KanbanCard;
    openCanvas?: boolean;
  }>;
}

function layoutHierarchy(
  rootSpec: {
    id: string;
    label: string;
    subtitle: string;
    path?: string;
    summary?: string;
  },
  branches: BranchSpec[]
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const COL_X = [60, 390, 740];
  const LEAF_GAP_Y = 74;
  const BRANCH_GAP_Y = 44;

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  let cursorY = 60;
  const branchCenters: number[] = [];

  for (const branch of branches) {
    const leafCount = Math.max(1, branch.leaves.length);
    const blockHeight = leafCount * LEAF_GAP_Y;
    const branchCenterY = cursorY + blockHeight / 2 - 26;
    branchCenters.push(branchCenterY);

    nodes.push({
      id: branch.id,
      label: branch.label,
      subtitle: branch.subtitle,
      path: branch.path,
      category: branch.category,
      col: 1,
      x: COL_X[1],
      y: branchCenterY,
      width: 230,
      openCanvas: branch.openCanvas,
    });

    edges.push({
      id: `h-${rootSpec.id}-${branch.id}`,
      from: rootSpec.id,
      to: branch.id,
      kind: "hierarchy",
    });

    branch.leaves.forEach((leaf, idx) => {
      const ly = cursorY + idx * LEAF_GAP_Y;
      nodes.push({
        id: leaf.id,
        label: leaf.label,
        subtitle: leaf.subtitle,
        path: leaf.path,
        summary: leaf.summary,
        category: leaf.category,
        col: 2,
        x: COL_X[2],
        y: ly,
        width: 260,
        notePath: leaf.notePath,
        gameId: leaf.gameId,
        card: leaf.card,
        openCanvas: leaf.openCanvas,
      });
      edges.push({
        id: `h-${branch.id}-${leaf.id}`,
        from: branch.id,
        to: leaf.id,
        kind: "hierarchy",
      });
    });

    cursorY += blockHeight + BRANCH_GAP_Y;
  }

  const rootY =
    branchCenters.length > 0
      ? (branchCenters[0] + branchCenters[branchCenters.length - 1]) / 2
      : 180;

  nodes.unshift({
    id: rootSpec.id,
    label: rootSpec.label,
    subtitle: rootSpec.subtitle,
    path: rootSpec.path,
    summary: rootSpec.summary,
    category: "root",
    col: 0,
    x: COL_X[0],
    y: rootY,
    width: 240,
  });

  return { nodes, edges };
}

export function BrainGraphView({
  mode,
  game,
  gameCanvas,
  games,
  notes,
  search,
  onOpenNote,
  onOpenGame,
  onOpenCard,
  onOpenCanvas,
}: BrainGraphViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState({ x: 36, y: 24, zoom: 0.9 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [customPos, setCustomPos] = useState<
    Record<string, { x: number; y: number }>
  >({});
  const [hiddenCats, setHiddenCats] = useState<Record<string, boolean>>({});

  const [panState, setPanState] = useState<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [dragState, setDragState] = useState<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Build hierarchical graph + cross-links
  const { baseNodes, allEdges } = useMemo(() => {
    const crossEdges: GraphEdge[] = [];
    const seenCross = new Set<string>();
    const addCross = (from: string, to: string) => {
      if (from === to) return;
      const key = `${from}->${to}`;
      if (seenCross.has(key)) return;
      seenCross.add(key);
      crossEdges.push({ id: `x-${key}`, from, to, kind: "cross" });
    };

    if (mode === "game" && game) {
      const gameNotes = notes.filter(
        (n) => n.folder === "games" && n.gameId === game.id
      );
      const linkedNotePaths = new Set<string>();
      for (const c of game.cards) {
        for (const p of c.notePaths) linkedNotePaths.add(p);
      }

      const gameCorpus = (
        game.name +
        " " +
        game.type +
        " " +
        game.pitch +
        " " +
        gameNotes.map((n) => n.body).join(" ") +
        " " +
        game.cards.map((c) => c.title + " " + c.desc).join(" ")
      ).toLowerCase();

      // Skills powering this game's brain (Roblox/game skills + explicitly linked/mentioned skills)
      const gameSkills = notes.filter((n) => {
        if (n.folder !== "skills") return false;
        const p = n.path.toLowerCase();
        if (linkedNotePaths.has(n.path)) return true;
        if (
          p.includes("roblox") ||
          p.includes("model-router") ||
          p.includes("visual")
        ) {
          return true;
        }
        return n.keywords.some((k) => k.length > 3 && gameCorpus.includes(k));
      });

      // Memory guides connected to this game (Roblox Studio memory + linked memory)
      const gameMemory = notes.filter((n) => {
        if (n.folder !== "memory") return false;
        if (linkedNotePaths.has(n.path)) return true;
        return (
          n.path.startsWith("memory/roblox-studio/") ||
          n.path === "memory/preferences.md"
        );
      });

      // Processes relevant to this game
      const gameProcesses = notes.filter((n) => {
        if (n.folder !== "processes") return false;
        if (linkedNotePaths.has(n.path)) return true;
        return n.path.toLowerCase().includes("roblox");
      });

      const canvasNodes = (gameCanvas?.nodes ?? []).filter(
        (n) => n.kind !== "frame"
      );

      const branches: BranchSpec[] = [
        {
          id: "branch-game-files",
          label: "Game Folder",
          subtitle: `games/${game.id}/ (${gameNotes.length} notes)`,
          path: `games/${game.id}/`,
          category: "games",
          leaves: gameNotes.map((n) => ({
            id: `note:${n.path}`,
            label: n.title,
            subtitle: n.path.replace(`games/${game.id}/`, ""),
            path: n.path,
            summary: stripMarkdownSnippet(n.body).slice(0, 160),
            category: "games",
            notePath: n.path,
          })),
        },
        {
          id: "branch-canvas",
          label: "Reference Canvas",
          subtitle: `${canvasNodes.length} visual node${canvasNodes.length === 1 ? "" : "s"}`,
          path: `games/${game.id}/canvas.json`,
          category: "canvas",
          openCanvas: true,
          leaves: canvasNodes.slice(0, 8).map((cn) => ({
            id: `canvas:${cn.id}`,
            label: cn.title || "Untitled Node",
            subtitle: cn.kind === "reference" ? "Reference Image" : cn.kind === "output" ? "Target Output" : "Design Note",
            path: cn.imagePath ?? `games/${game.id}/canvas.json`,
            summary: cn.text.slice(0, 160),
            category: "canvas",
            openCanvas: true,
          })),
        },
        {
          id: "branch-kanban",
          label: "Kanban Board",
          subtitle: `${game.cards.length} task${game.cards.length === 1 ? "" : "s"} · ${game.columns.length} columns`,
          path: `games/${game.id}/board.json`,
          category: "kanban",
          leaves: game.cards.slice(0, 8).map((card) => {
            const colTitle =
              game.columns.find((c) => c.id === card.col)?.title ?? card.col;
            return {
              id: `card:${card.id}`,
              label: card.title,
              subtitle: colTitle,
              summary: card.desc,
              category: "kanban",
              card,
            };
          }),
        },
        {
          id: "branch-skills",
          label: "Game Skills",
          subtitle: `${gameSkills.length} active skill${gameSkills.length === 1 ? "" : "s"}`,
          path: "skills/",
          category: "skills",
          leaves: gameSkills.map((n) => ({
            id: `note:${n.path}`,
            label: n.title,
            subtitle: n.path,
            path: n.path,
            summary: stripMarkdownSnippet(n.body).slice(0, 160),
            category: "skills",
            notePath: n.path,
          })),
        },
        {
          id: "branch-memory",
          label: "Roblox Standards & Memory",
          subtitle: `${gameMemory.length} guide${gameMemory.length === 1 ? "" : "s"}`,
          path: "memory/roblox-studio/",
          category: "memory",
          leaves: gameMemory.map((n) => ({
            id: `note:${n.path}`,
            label: n.title,
            subtitle: n.path.replace("memory/", ""),
            path: n.path,
            summary: stripMarkdownSnippet(n.body).slice(0, 160),
            category: "memory",
            notePath: n.path,
          })),
        },
      ];

      if (gameProcesses.length > 0) {
        branches.push({
          id: "branch-processes",
          label: "Workflows",
          subtitle: `${gameProcesses.length} process${gameProcesses.length === 1 ? "" : "es"}`,
          path: "processes/",
          category: "processes",
          leaves: gameProcesses.map((n) => ({
            id: `note:${n.path}`,
            label: n.title,
            subtitle: n.path,
            path: n.path,
            summary: stripMarkdownSnippet(n.body).slice(0, 160),
            category: "processes",
            notePath: n.path,
          })),
        });
      }

      const { nodes, edges } = layoutHierarchy(
        {
          id: `game-root:${game.id}`,
          label: game.name,
          subtitle: `${game.type} · Game Brain`,
          path: `games/${game.id}/`,
          summary: game.pitch || "Organized hierarchy of files, skills, canvas references, and Kanban tasks powering this game.",
        },
        branches
      );

      const nodeIds = new Set(nodes.map((n) => n.id));

      // Cross-link Kanban cards -> linked notes
      for (const card of game.cards) {
        const fromId = `card:${card.id}`;
        if (!nodeIds.has(fromId)) continue;
        for (const np of card.notePaths) {
          const toId = `note:${np}`;
          if (nodeIds.has(toId)) addCross(fromId, toId);
        }
      }

      // Cross-link Canvas edges
      for (const ce of gameCanvas?.edges ?? []) {
        const fromId = `canvas:${ce.from}`;
        const toId = `canvas:${ce.to}`;
        if (nodeIds.has(fromId) && nodeIds.has(toId)) {
          addCross(fromId, toId);
        }
      }

      // Cross-link skills/notes that explicitly reference other included note paths
      const includedNotes = [...gameNotes, ...gameSkills, ...gameMemory, ...gameProcesses];
      for (const src of includedNotes) {
        const fromId = `note:${src.path}`;
        if (!nodeIds.has(fromId)) continue;
        for (const dst of includedNotes) {
          if (src.path === dst.path) continue;
          const toId = `note:${dst.path}`;
          if (!nodeIds.has(toId)) continue;
          if (src.body.includes(dst.path)) {
            addCross(fromId, toId);
          }
        }
      }

      return { baseNodes: nodes, allEdges: [...edges, ...crossEdges] };
    }

    // FULL SECOND BRAIN MODE (entire antigravity-cloud-brain)
    const branches: BranchSpec[] = BRAIN_CATEGORIES.map((cat) => {
      if (cat.id === "games") {
        return {
          id: `folder:${cat.id}`,
          label: cat.label,
          subtitle: `${games.length} game${games.length === 1 ? "" : "s"}`,
          path: "games/",
          category: "games",
          leaves: games.map((g) => {
            const gNoteCount = notes.filter(
              (n) => n.folder === "games" && n.gameId === g.id
            ).length;
            return {
              id: `game:${g.id}`,
              label: g.name,
              subtitle: `${g.type} · ${g.cards.length} cards · ${gNoteCount} notes`,
              path: `games/${g.id}/`,
              summary: g.pitch || "Click to open this game's Game Card.",
              category: "games",
              gameId: g.id,
            };
          }),
        };
      }

      const catNotes = notes.filter((n) => n.folder === cat.id);
      return {
        id: `folder:${cat.id}`,
        label: cat.label,
        subtitle: `${cat.id}/ (${catNotes.length})`,
        path: `${cat.id}/`,
        category: cat.id as GraphNodeCategory,
        leaves: catNotes.map((n) => ({
          id: `note:${n.path}`,
          label: n.title,
          subtitle: n.path,
          path: n.path,
          summary: stripMarkdownSnippet(n.body).slice(0, 160),
          category: cat.id as GraphNodeCategory,
          notePath: n.path,
        })),
      };
    });

    const { nodes, edges } = layoutHierarchy(
      {
        id: "vault-root",
        label: "Second Brain",
        subtitle: `antigravity-cloud-brain · ${notes.length} notes · ${games.length} games`,
        path: "brain-index.json",
        summary: "Complete hierarchical map of your instructions, skills, games, memory, processes, and ideas.",
      },
      branches
    );

    const nodeIds = new Set(nodes.map((n) => n.id));

    // Cross-links between notes referencing each other's paths
    for (const src of notes) {
      const fromId =
        src.folder === "games" && src.gameId
          ? `game:${src.gameId}`
          : `note:${src.path}`;
      if (!nodeIds.has(fromId)) continue;
      for (const dst of notes) {
        if (src.path === dst.path) continue;
        const toId =
          dst.folder === "games" && dst.gameId
            ? `game:${dst.gameId}`
            : `note:${dst.path}`;
        if (!nodeIds.has(toId) || fromId === toId) continue;
        if (src.body.includes(dst.path)) {
          addCross(fromId, toId);
        }
      }
    }

    // Cross-links from games to linked card notes
    for (const g of games) {
      const fromId = `game:${g.id}`;
      if (!nodeIds.has(fromId)) continue;
      for (const card of g.cards) {
        for (const np of card.notePaths) {
          const toId = `note:${np}`;
          if (nodeIds.has(toId)) addCross(fromId, toId);
        }
      }
    }

    return { baseNodes: nodes, allEdges: [...edges, ...crossEdges] };
  }, [game, gameCanvas, games, mode, notes]);

  // Reset custom positions & fit view when switching mode or game
  const fitGraph = useCallback(
    (nodesToFit: GraphNode[]) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || nodesToFit.length === 0) return;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const n of nodesToFit) {
        minX = Math.min(minX, n.x);
        minY = Math.min(minY, n.y);
        maxX = Math.max(maxX, n.x + n.width);
        maxY = Math.max(maxY, n.y + 58);
      }
      const pad = 64;
      const bw = Math.max(240, maxX - minX);
      const bh = Math.max(200, maxY - minY);
      const zoom = Math.min(
        1.0,
        Math.max(
          0.35,
          Math.min((rect.width - pad * 2) / bw, (rect.height - pad * 2) / bh)
        )
      );
      const x = rect.width / 2 - ((minX + maxX) / 2) * zoom;
      const y = rect.height / 2 - ((minY + maxY) / 2) * zoom;
      setViewport({ x, y, zoom });
    },
    []
  );

  useEffect(() => {
    setCustomPos({});
    setSelectedId(null);
    setHoveredId(null);
    const t = window.setTimeout(() => fitGraph(baseNodes), 30);
    return () => window.clearTimeout(t);
  }, [mode, game?.id, fitGraph, baseNodes.length]);

  const nodes = useMemo(
    () =>
      baseNodes
        .filter((n) => !hiddenCats[n.category])
        .map((n) => {
          const override = customPos[n.id];
          return override ? { ...n, x: override.x, y: override.y } : n;
        }),
    [baseNodes, customPos, hiddenCats]
  );

  const nodeMap = useMemo(
    () => new Map(nodes.map((n) => [n.id, n])),
    [nodes]
  );

  const visibleEdges = useMemo(
    () => allEdges.filter((e) => nodeMap.has(e.from) && nodeMap.has(e.to)),
    [allEdges, nodeMap]
  );

  // Connected neighbor highlighting on hover/select
  const focusId = hoveredId ?? selectedId;
  const connectedIds = useMemo(() => {
    if (!focusId) return null;
    const set = new Set<string>([focusId]);
    for (const e of visibleEdges) {
      if (e.from === focusId) set.add(e.to);
      if (e.to === focusId) set.add(e.from);
    }
    return set;
  }, [focusId, visibleEdges]);

  const q = search.trim().toLowerCase();

  // Pointer listeners for pan & node dragging
  useEffect(() => {
    if (!panState && !dragState) return;
    const onMove = (e: PointerEvent) => {
      if (panState) {
        setViewport((vp) => ({
          ...vp,
          x: panState.origX + (e.clientX - panState.startX),
          y: panState.origY + (e.clientY - panState.startY),
        }));
      } else if (dragState) {
        const dx = (e.clientX - dragState.startClientX) / viewport.zoom;
        const dy = (e.clientY - dragState.startClientY) / viewport.zoom;
        setCustomPos((prev) => ({
          ...prev,
          [dragState.id]: {
            x: dragState.origX + dx,
            y: dragState.origY + dy,
          },
        }));
      }
    };
    const onUp = () => {
      setPanState(null);
      setDragState(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [dragState, panState, viewport.zoom]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.min(2, Math.max(0.3, Number((viewport.zoom * factor).toFixed(3))));
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const wx = (mx - viewport.x) / viewport.zoom;
    const wy = (my - viewport.y) / viewport.zoom;
    setViewport({
      x: mx - wx * nextZoom,
      y: my - wy * nextZoom,
      zoom: nextZoom,
    });
  };

  const setZoomCentered = (nextZoom: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const clamped = Math.min(2, Math.max(0.3, Number(nextZoom.toFixed(2))));
    if (!rect) {
      setViewport((vp) => ({ ...vp, zoom: clamped }));
      return;
    }
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const wx = (cx - viewport.x) / viewport.zoom;
    const wy = (cy - viewport.y) / viewport.zoom;
    setViewport({
      x: cx - wx * clamped,
      y: cy - wy * clamped,
      zoom: clamped,
    });
  };

  const activeCategories = useMemo(() => {
    const cats = new Set<GraphNodeCategory>();
    for (const n of baseNodes) {
      if (n.category !== "root") cats.add(n.category);
    }
    return Array.from(cats);
  }, [baseNodes]);

  const selectedNode = selectedId ? nodeMap.get(selectedId) ?? null : null;
  const selectedConnections = useMemo(() => {
    if (!selectedNode) return [];
    const list: GraphNode[] = [];
    for (const e of visibleEdges) {
      if (e.from === selectedNode.id) {
        const t = nodeMap.get(e.to);
        if (t) list.push(t);
      } else if (e.to === selectedNode.id) {
        const s = nodeMap.get(e.from);
        if (s) list.push(s);
      }
    }
    return list;
  }, [nodeMap, selectedNode, visibleEdges]);

  const gridSize = 26 * viewport.zoom;

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.button !== 1) return;
        if (
          e.target === e.currentTarget ||
          (e.target as HTMLElement).dataset.graphBg === "true"
        ) {
          setSelectedId(null);
          setPanState({
            startX: e.clientX,
            startY: e.clientY,
            origX: viewport.x,
            origY: viewport.y,
          });
        }
      }}
      className="relative flex-1 min-h-0 overflow-hidden bg-[var(--background)] select-none cursor-grab active:cursor-grabbing"
      style={{
        backgroundImage:
          "radial-gradient(circle, color-mix(in srgb, var(--muted-foreground) 22%, transparent) 1.1px, transparent 1.1px)",
        backgroundSize: `${gridSize}px ${gridSize}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
      }}
    >
      {/* Floating Filter Legend Bar */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute top-3.5 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none"
      >
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--card)]/95 backdrop-blur-md border border-[var(--border)] shadow-lg pointer-events-auto">
          <span className="text-[11px] font-semibold text-[var(--foreground)] px-1.5">
            {mode === "game" && game
              ? `${game.name} Brain`
              : "Entire Second Brain"}
          </span>
          <div className="h-3.5 w-px bg-[var(--border)]" />
          {activeCategories.map((cat) => {
            const meta = CATEGORY_META[cat];
            const isHidden = Boolean(hiddenCats[cat]);
            return (
              <button
                key={cat}
                type="button"
                onClick={() =>
                  setHiddenCats((prev) => ({ ...prev, [cat]: !prev[cat] }))
                }
                className={`btn-subtle px-2 py-0.5 rounded-full text-[11px] flex items-center gap-1.5 border cursor-pointer ${
                  isHidden
                    ? "opacity-40 border-[var(--border)] bg-transparent text-[var(--muted-foreground)]"
                    : "border-[var(--border)] bg-[var(--secondary)]/70 text-[var(--foreground)]"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--card)]/90 backdrop-blur-sm border border-[var(--border)] text-[11px] text-[var(--muted-foreground)] pointer-events-auto">
          <span>
            {nodes.length} nodes · {visibleEdges.length} connections
          </span>
        </div>
      </div>

      {/* World Layer */}
      <div
        data-graph-bg="true"
        className="absolute inset-0 origin-top-left"
        style={{
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
        }}
      >
        {/* SVG Edges */}
        <svg
          className="absolute overflow-visible pointer-events-none"
          style={{ left: 0, top: 0, width: 1, height: 1 }}
        >
          {visibleEdges.map((edge) => {
            const src = nodeMap.get(edge.from);
            const dst = nodeMap.get(edge.to);
            if (!src || !dst) return null;

            const isCross = edge.kind === "cross";
            const x1 = isCross ? src.x + src.width : src.x + src.width;
            const y1 = src.y + 27;
            const x2 = isCross ? dst.x + dst.width : dst.x;
            const y2 = dst.y + 27;

            let d: string;
            if (isCross && src.col === dst.col) {
              // Smooth right-side arc between siblings in column 2
              const arc = Math.min(180, 56 + Math.abs(y2 - y1) * 0.22);
              d = `M ${x1} ${y1} C ${x1 + arc} ${y1}, ${x2 + arc} ${y2}, ${x2} ${y2}`;
            } else {
              const dx = Math.max(52, Math.abs(x2 - x1) * 0.48);
              d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
            }

            const isHighlighted =
              !focusId ||
              edge.from === focusId ||
              edge.to === focusId;

            const strokeColor = isCross
              ? CATEGORY_META[dst.category]?.color ?? "var(--primary)"
              : isHighlighted && focusId
                ? CATEGORY_META[dst.category]?.color ?? "var(--primary)"
                : "var(--muted-foreground)";

            return (
              <path
                key={edge.id}
                d={d}
                fill="none"
                stroke={strokeColor}
                strokeWidth={
                  focusId && isHighlighted
                    ? isCross
                      ? 2.2
                      : 2.2
                    : isCross
                      ? 1.5
                      : 1.4
                }
                strokeDasharray={isCross ? "5 4" : undefined}
                strokeOpacity={
                  focusId ? (isHighlighted ? 0.92 : 0.14) : isCross ? 0.55 : 0.35
                }
                className="transition-all duration-200"
              />
            );
          })}
        </svg>

        {/* Graph Nodes */}
        {nodes.map((node) => {
          const meta = CATEGORY_META[node.category] ?? CATEGORY_META.folder;
          const isSelected = selectedId === node.id;
          const isDimmed = Boolean(connectedIds && !connectedIds.has(node.id));
          const isSearchMatch =
            Boolean(q) &&
            (node.label + " " + (node.subtitle ?? "") + " " + (node.path ?? ""))
              .toLowerCase()
              .includes(q);

          return (
            <div
              key={node.id}
              onMouseEnter={() => setHoveredId(node.id)}
              onMouseLeave={() =>
                setHoveredId((prev) => (prev === node.id ? null : prev))
              }
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                setSelectedId(node.id);
                setDragState({
                  id: node.id,
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  origX: node.x,
                  origY: node.y,
                });
              }}
              style={{
                left: node.x,
                top: node.y,
                width: node.width,
                borderColor:
                  isSelected || isSearchMatch ? meta.color : meta.border,
              }}
              className={`absolute rounded-xl bg-[var(--card)] border px-3 py-2.5 shadow-sm transition-all duration-200 cursor-pointer ${
                isDimmed ? "opacity-25 scale-[0.985]" : "opacity-100"
              } ${
                isSelected
                  ? "ring-2 ring-[var(--primary)] shadow-lg z-20"
                  : isSearchMatch
                    ? "ring-2 ring-amber-400/70 z-10"
                    : "hover:shadow-md hover:-translate-y-0.5 z-10"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: meta.bg, color: meta.color }}
                >
                  <NodeIcon category={node.category} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[var(--foreground)] truncate">
                    {node.label}
                  </div>
                  {node.subtitle && (
                    <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                      {node.subtitle}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Node Floating Inspector */}
      {selectedNode && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="animate-modal-pop absolute bottom-4 right-4 z-30 w-80 max-w-[calc(100%-2rem)] rounded-xl bg-[var(--card)]/95 backdrop-blur-md border border-[var(--border)] shadow-2xl p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <span
                className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: CATEGORY_META[selectedNode.category].bg,
                  color: CATEGORY_META[selectedNode.category].color,
                }}
              >
                {CATEGORY_META[selectedNode.category].label}
              </span>
              <div className="text-sm font-semibold text-[var(--foreground)] leading-snug">
                {selectedNode.label}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="p-1 rounded-md hover:bg-[var(--secondary)] text-[var(--muted-foreground)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {selectedNode.path && (
            <div className="text-[11px] font-mono text-[var(--muted-foreground)] bg-[var(--background)] px-2.5 py-1.5 rounded-lg border border-[var(--border)] truncate">
              {selectedNode.path}
            </div>
          )}

          {selectedNode.summary && (
            <p className="text-xs text-[var(--muted-foreground)] leading-relaxed line-clamp-3">
              {selectedNode.summary}
            </p>
          )}

          {selectedConnections.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-[var(--muted-foreground)]">
                Connected ({selectedConnections.length})
              </div>
              <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto scroll-thin">
                {selectedConnections.slice(0, 8).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className="px-2 py-0.5 rounded-md bg-[var(--secondary)] hover:bg-[var(--primary)]/20 text-[11px] text-[var(--foreground)] truncate max-w-[140px] cursor-pointer"
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            {selectedNode.notePath && onOpenNote && (
              <button
                type="button"
                onClick={() => onOpenNote(selectedNode.notePath!)}
                className="btn-pop flex-1 h-8 px-3 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Note</span>
              </button>
            )}
            {selectedNode.gameId && onOpenGame && (
              <button
                type="button"
                onClick={() => onOpenGame(selectedNode.gameId!)}
                className="btn-pop flex-1 h-8 px-3 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>Open Game Card</span>
              </button>
            )}
            {selectedNode.card && onOpenCard && (
              <button
                type="button"
                onClick={() => onOpenCard(selectedNode.card!)}
                className="btn-pop flex-1 h-8 px-3 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Kanban className="w-3.5 h-3.5" />
                <span>Open Task Card</span>
              </button>
            )}
            {selectedNode.openCanvas && onOpenCanvas && (
              <button
                type="button"
                onClick={onOpenCanvas}
                className="btn-pop flex-1 h-8 px-3 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Open Canvas</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom-Left Zoom & Reset Controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-4 left-4 z-20 flex items-center gap-1 px-1.5 py-1 rounded-xl bg-[var(--card)]/95 backdrop-blur-md border border-[var(--border)] shadow-lg text-xs"
      >
        <button
          type="button"
          onClick={() => setZoomCentered(viewport.zoom - 0.15)}
          title="Zoom out"
          className="w-7 h-7 rounded-lg hover:bg-[var(--secondary)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoomCentered(1)}
          title="Reset zoom to 100%"
          className="px-2 h-7 rounded-lg hover:bg-[var(--secondary)] text-[var(--foreground)] font-medium min-w-[46px] cursor-pointer"
        >
          {Math.round(viewport.zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => setZoomCentered(viewport.zoom + 0.15)}
          title="Zoom in"
          className="w-7 h-7 rounded-lg hover:bg-[var(--secondary)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <div className="h-4 w-px bg-[var(--border)] mx-0.5" />
        <button
          type="button"
          onClick={() => fitGraph(nodes)}
          title="Fit graph into view"
          className="px-2 h-7 rounded-lg hover:bg-[var(--secondary)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
        >
          Fit
        </button>
        {Object.keys(customPos).length > 0 && (
          <button
            type="button"
            onClick={() => {
              setCustomPos({});
              fitGraph(baseNodes);
            }}
            title="Reset hierarchy layout"
            className="w-7 h-7 rounded-lg hover:bg-[var(--secondary)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
