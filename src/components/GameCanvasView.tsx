import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Copy,
  Frame,
  ImagePlus,
  Maximize2,
  Minus,
  Plus,
  Sparkles,
  StickyNote,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import * as api from "../api/vault";
import type {
  CanvasEdge,
  CanvasNode,
  CanvasNodeColor,
  CanvasNodeKind,
  GameBoard,
  GameCanvas,
} from "../types";
import { ContextMenu, type ContextMenuEntry } from "./ContextMenu";

interface GameCanvasViewProps {
  game: GameBoard;
  canvas: GameCanvas;
  onChangeCanvas: (next: GameCanvas) => void;
  onNotify?: (msg: string, isError?: boolean) => void;
}

const COLOR_STYLES: Record<
  CanvasNodeColor,
  { border: string; badge: string; dot: string; frameBg: string }
> = {
  neutral: {
    border: "border-[var(--card-border)]",
    badge: "bg-[var(--secondary)] text-[var(--muted-foreground)]",
    dot: "#9499a6",
    frameBg: "rgba(148, 153, 166, 0.06)",
  },
  blue: {
    border: "border-blue-500/45",
    badge: "bg-blue-500/15 text-blue-400",
    dot: "#3b82f6",
    frameBg: "rgba(59, 130, 246, 0.07)",
  },
  emerald: {
    border: "border-emerald-500/45",
    badge: "bg-emerald-500/15 text-emerald-400",
    dot: "#22c55e",
    frameBg: "rgba(34, 197, 94, 0.07)",
  },
  amber: {
    border: "border-amber-500/45",
    badge: "bg-amber-500/15 text-amber-400",
    dot: "#f59e0b",
    frameBg: "rgba(245, 158, 11, 0.07)",
  },
  purple: {
    border: "border-purple-500/45",
    badge: "bg-purple-500/15 text-purple-400",
    dot: "#a855f7",
    frameBg: "rgba(168, 85, 247, 0.07)",
  },
  rose: {
    border: "border-rose-500/45",
    badge: "bg-rose-500/15 text-rose-400",
    dot: "#f43f5e",
    frameBg: "rgba(244, 63, 94, 0.07)",
  },
};

const COLOR_LIST: CanvasNodeColor[] = [
  "neutral",
  "blue",
  "emerald",
  "amber",
  "purple",
  "rose",
];

function kindLabel(kind: CanvasNodeKind): string {
  switch (kind) {
    case "reference":
      return "Reference";
    case "output":
      return "Output Spec";
    case "frame":
      return "Section Frame";
    default:
      return "Note";
  }
}

function defaultColorForKind(kind: CanvasNodeKind): CanvasNodeColor {
  switch (kind) {
    case "reference":
      return "blue";
    case "output":
      return "emerald";
    case "frame":
      return "neutral";
    default:
      return "amber";
  }
}

function estimateNodeHeight(node: CanvasNode): number {
  if (node.kind === "frame") return node.height ?? 320;
  if (node.kind === "reference") return node.imagePath ? 305 : 230;
  return 155;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

export function GameCanvasView({
  game,
  canvas,
  onChangeCanvas,
  onNotify,
}: GameCanvasViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetNodeRef = useRef<string | null>(null);
  const lastMouseRef = useRef<{ x: number; y: number } | null>(null);
  const loadedPathsRef = useRef<Set<string>>(new Set());

  const canvasRef = useRef(canvas);
  canvasRef.current = canvas;
  const onChangeCanvasRef = useRef(onChangeCanvas);
  onChangeCanvasRef.current = onChangeCanvas;

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [editingTitleNodeId, setEditingTitleNodeId] = useState<string | null>(null);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [isDraggingFileOver, setIsDraggingFileOver] = useState(false);
  const [contextMenu, setContextMenu] = useState<
    | { kind: "canvas"; clientX: number; clientY: number; worldX: number; worldY: number }
    | { kind: "node"; clientX: number; clientY: number; nodeId: string }
    | null
  >(null);

  // Active pointer interaction states (listeners bind once per gesture)
  const [panState, setPanState] = useState<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [dragNodeState, setDragNodeState] = useState<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    zoom: number;
    clickedTitle?: boolean;
    clickedImageSrc?: string;
  } | null>(null);

  const [resizeNodeState, setResizeNodeState] = useState<{
    nodeId: string;
    isFrame: boolean;
    startClientX: number;
    startClientY: number;
    origW: number;
    origH: number;
    zoom: number;
  } | null>(null);

  const [connecting, setConnecting] = useState<{
    fromId: string;
    cursorX: number;
    cursorY: number;
  } | null>(null);

  // High-FPS rAF transient transforms (committed once to onChangeCanvas on pointerup)
  const [livePan, setLivePan] = useState<{ x: number; y: number } | null>(null);
  const [liveDrag, setLiveDrag] = useState<{
    nodeId: string;
    x: number;
    y: number;
  } | null>(null);
  const [liveResize, setLiveResize] = useState<{
    nodeId: string;
    width: number;
    height: number;
  } | null>(null);

  const baseViewport = canvas.viewport ?? { x: 0, y: 0, zoom: 1 };
  const viewport = livePan
    ? { ...baseViewport, x: livePan.x, y: livePan.y }
    : baseViewport;

  // Load any referenced vault images into data URLs (without re-running during drag)
  useEffect(() => {
    let cancelled = false;
    const paths = Array.from(
      new Set(
        canvas.nodes
          .map((n) => n.imagePath)
          .filter((p): p is string => Boolean(p))
      )
    );

    for (const relPath of paths) {
      if (loadedPathsRef.current.has(relPath)) continue;
      loadedPathsRef.current.add(relPath);
      api
        .readVaultImage(relPath)
        .then((dataUrl) => {
          if (!cancelled && dataUrl) {
            setImageUrls((prev) => ({ ...prev, [relPath]: dataUrl }));
          }
        })
        .catch(() => {
          loadedPathsRef.current.delete(relPath);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [canvas.nodes]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 100, y: 100 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - viewport.x) / viewport.zoom,
        y: (sy - viewport.y) / viewport.zoom,
      };
    },
    [viewport.x, viewport.y, viewport.zoom]
  );

  const getViewportCenterWorld = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 140, y: 120 };
    return {
      x: (rect.width / 2 - viewport.x) / viewport.zoom,
      y: (rect.height / 2 - viewport.y) / viewport.zoom,
    };
  }, [viewport.x, viewport.y, viewport.zoom]);

  const updateNodes = useCallback(
    (updater: (nodes: CanvasNode[]) => CanvasNode[]) => {
      onChangeCanvas({ ...canvas, nodes: updater(canvas.nodes) });
    },
    [canvas, onChangeCanvas]
  );

  const updateEdges = useCallback(
    (updater: (edges: CanvasEdge[]) => CanvasEdge[]) => {
      onChangeCanvas({ ...canvas, edges: updater(canvas.edges) });
    },
    [canvas, onChangeCanvas]
  );

  const addNode = useCallback(
    (
      kind: CanvasNodeKind,
      opts?: {
        x?: number;
        y?: number;
        title?: string;
        text?: string;
        imagePath?: string | null;
      }
    ) => {
      const center = getViewportCenterWorld();
      const offset = (canvas.nodes.length % 5) * 24;
      const width = kind === "frame" ? 560 : 280;
      const node: CanvasNode = {
        id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind,
        title:
          opts?.title ??
          (kind === "reference"
            ? "Visual Reference"
            : kind === "output"
              ? "Target Output"
              : kind === "frame"
                ? "System Section"
                : "Design Note"),
        text: opts?.text ?? "",
        imagePath: opts?.imagePath ?? null,
        x: Math.round((opts?.x ?? center.x - width / 2 + offset) / 8) * 8,
        y: Math.round((opts?.y ?? center.y - 110 + offset) / 8) * 8,
        width,
        height: kind === "frame" ? 360 : null,
        color: defaultColorForKind(kind),
      };
      onChangeCanvas({
        ...canvas,
        nodes: [...canvas.nodes, node],
      });
      setSelectedNodeId(node.id);
      setSelectedEdgeId(null);
      return node;
    },
    [canvas, getViewportCenterWorld, onChangeCanvas]
  );

  const handleImageFileUpload = useCallback(
    async (file: File, targetNodeId?: string | null, dropWorld?: { x: number; y: number }) => {
      if (!file.type.startsWith("image/")) {
        onNotify?.("Please drop or paste an image file (PNG, JPG, WebP, GIF).", true);
        return;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const relPath = await api.saveCanvasImage(
          game.id,
          file.name || "reference.png",
          dataUrl
        );
        setImageUrls((prev) => ({ ...prev, [relPath]: dataUrl }));

        if (targetNodeId) {
          updateNodes((nodes) =>
            nodes.map((n) =>
              n.id === targetNodeId ? { ...n, kind: "reference", imagePath: relPath } : n
            )
          );
          onNotify?.("Updated reference image in vault assets/");
        } else {
          const niceTitle =
            file.name
              .replace(/\.[^.]+$/, "")
              .replace(/[-_]+/g, " ")
              .trim() || "Visual Reference";
          addNode("reference", {
            x: dropWorld ? dropWorld.x - 140 : undefined,
            y: dropWorld ? dropWorld.y - 120 : undefined,
            title: niceTitle,
            imagePath: relPath,
          });
          onNotify?.(`Saved reference image to ${relPath}`);
        }
      } catch (err) {
        onNotify?.(String(err), true);
      }
    },
    [addNode, game.id, onNotify, updateNodes]
  );

  // Support Ctrl+V pasting screenshots directly onto the canvas!
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const active = document.activeElement;
      if (
        active &&
        (active.tagName === "INPUT" || active.tagName === "TEXTAREA")
      ) {
        // Still allow pasting images if clipboard has an image file
        const hasImage = Array.from(e.clipboardData?.items ?? []).some((i) =>
          i.type.startsWith("image/")
        );
        if (!hasImage) return;
      }
      const items = Array.from(e.clipboardData?.items ?? []);
      const imgItem = items.find((item) => item.type.startsWith("image/"));
      if (!imgItem) return;
      const file = imgItem.getAsFile();
      if (!file) return;
      e.preventDefault();
      handleImageFileUpload(file, null);
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleImageFileUpload]);

  // Global high-FPS rAF pointer move / up for panning, dragging nodes, 2D resizing, connecting edges
  const isConnecting = connecting !== null;
  useEffect(() => {
    if (!panState && !dragNodeState && !resizeNodeState && !isConnecting) return;

    let rafId: number | null = null;
    let latestClientX = 0;
    let latestClientY = 0;
    let hasMovedPastThreshold = !(
      dragNodeState?.clickedTitle || dragNodeState?.clickedImageSrc
    );
    let lastPan: { x: number; y: number } | null = null;
    let lastDrag: { nodeId: string; x: number; y: number } | null = null;
    let lastResize: { nodeId: string; width: number; height: number } | null = null;

    const flush = () => {
      rafId = null;
      if (panState) {
        const nextPan = {
          x: panState.origX + (latestClientX - panState.startX),
          y: panState.origY + (latestClientY - panState.startY),
        };
        lastPan = nextPan;
        setLivePan(nextPan);
      } else if (dragNodeState && hasMovedPastThreshold) {
        const dx = (latestClientX - dragNodeState.startClientX) / dragNodeState.zoom;
        const dy = (latestClientY - dragNodeState.startClientY) / dragNodeState.zoom;
        const nextPos = {
          nodeId: dragNodeState.nodeId,
          x: Math.round(dragNodeState.origX + dx),
          y: Math.round(dragNodeState.origY + dy),
        };
        lastDrag = nextPos;
        setLiveDrag(nextPos);
      } else if (resizeNodeState) {
        const dx = (latestClientX - resizeNodeState.startClientX) / resizeNodeState.zoom;
        const dy = (latestClientY - resizeNodeState.startClientY) / resizeNodeState.zoom;
        const minW = resizeNodeState.isFrame ? 260 : 220;
        const minH = resizeNodeState.isFrame ? 160 : 140;
        const nextSize = {
          nodeId: resizeNodeState.nodeId,
          width: Math.max(minW, Math.round(resizeNodeState.origW + dx)),
          height: Math.max(minH, Math.round(resizeNodeState.origH + dy)),
        };
        lastResize = nextSize;
        setLiveResize(nextSize);
      } else if (isConnecting) {
        const rect = containerRef.current?.getBoundingClientRect();
        const curVp = canvasRef.current.viewport ?? { x: 0, y: 0, zoom: 1 };
        if (rect) {
          const wx = (latestClientX - rect.left - curVp.x) / curVp.zoom;
          const wy = (latestClientY - rect.top - curVp.y) / curVp.zoom;
          setConnecting((prev) =>
            prev ? { ...prev, cursorX: wx, cursorY: wy } : null
          );
        }
      }
    };

    const onMove = (e: PointerEvent) => {
      latestClientX = e.clientX;
      latestClientY = e.clientY;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };

      if (dragNodeState && !hasMovedPastThreshold) {
        const dist = Math.hypot(
          e.clientX - dragNodeState.startClientX,
          e.clientY - dragNodeState.startClientY
        );
        if (dist < 4) return;
        hasMovedPastThreshold = true;
      }

      if (rafId === null) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    const onUp = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }

      const curCanvas = canvasRef.current;

      if (panState && lastPan) {
        onChangeCanvasRef.current({
          ...curCanvas,
          viewport: {
            ...(curCanvas.viewport ?? { x: 0, y: 0, zoom: 1 }),
            x: lastPan.x,
            y: lastPan.y,
          },
        });
      } else if (dragNodeState) {
        if (!hasMovedPastThreshold) {
          if (dragNodeState.clickedTitle) {
            setEditingTitleNodeId(dragNodeState.nodeId);
          } else if (dragNodeState.clickedImageSrc) {
            setLightboxUrl(dragNodeState.clickedImageSrc);
          }
        } else if (lastDrag) {
          const finalDrag = lastDrag;
          onChangeCanvasRef.current({
            ...curCanvas,
            nodes: curCanvas.nodes.map((n) =>
              n.id === finalDrag.nodeId
                ? { ...n, x: finalDrag.x, y: finalDrag.y }
                : n
            ),
          });
        }
      } else if (resizeNodeState && lastResize) {
        const finalResize = lastResize;
        onChangeCanvasRef.current({
          ...curCanvas,
          nodes: curCanvas.nodes.map((n) =>
            n.id === finalResize.nodeId
              ? { ...n, width: finalResize.width, height: finalResize.height }
              : n
          ),
        });
      }

      setLivePan(null);
      setLiveDrag(null);
      setLiveResize(null);
      setPanState(null);
      setDragNodeState(null);
      setResizeNodeState(null);
      setConnecting(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragNodeState, isConnecting, panState, resizeNodeState]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.min(2, Math.max(0.35, Number((viewport.zoom * factor).toFixed(3))));
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const worldX = (mouseX - viewport.x) / viewport.zoom;
    const worldY = (mouseY - viewport.y) / viewport.zoom;

    onChangeCanvas({
      ...canvas,
      viewport: {
        x: mouseX - worldX * nextZoom,
        y: mouseY - worldY * nextZoom,
        zoom: nextZoom,
      },
    });
  };

  const setZoomCentered = useCallback(
    (nextZoom: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const clamped = Math.min(2, Math.max(0.35, Number(nextZoom.toFixed(2))));
      if (!rect) {
        onChangeCanvas({ ...canvas, viewport: { ...viewport, zoom: clamped } });
        return;
      }
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const wx = (cx - viewport.x) / viewport.zoom;
      const wy = (cy - viewport.y) / viewport.zoom;
      onChangeCanvas({
        ...canvas,
        viewport: {
          x: cx - wx * clamped,
          y: cy - wy * clamped,
          zoom: clamped,
        },
      });
    },
    [canvas, onChangeCanvas, viewport]
  );

  const handleFitView = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || canvas.nodes.length === 0) {
      onChangeCanvas({ ...canvas, viewport: { x: 40, y: 40, zoom: 1 } });
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of canvas.nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + estimateNodeHeight(n));
    }
    const pad = 80;
    const bw = Math.max(200, maxX - minX);
    const bh = Math.max(200, maxY - minY);
    const zoom = Math.min(
      1.1,
      Math.max(0.4, Math.min((rect.width - pad * 2) / bw, (rect.height - pad * 2) / bh))
    );
    const x = rect.width / 2 - ((minX + maxX) / 2) * zoom;
    const y = rect.height / 2 - ((minY + maxY) / 2) * zoom;
    onChangeCanvas({ ...canvas, viewport: { x, y, zoom } });
  }, [canvas, onChangeCanvas]);

  const completeConnection = (targetNodeId: string) => {
    if (!connecting || connecting.fromId === targetNodeId) {
      setConnecting(null);
      return;
    }
    const exists = canvas.edges.some(
      (e) => e.from === connecting.fromId && e.to === targetNodeId
    );
    if (!exists) {
      const edge: CanvasEdge = {
        id: `edge-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        from: connecting.fromId,
        to: targetNodeId,
        label: "",
      };
      updateEdges((edges) => [...edges, edge]);
      setSelectedEdgeId(edge.id);
      setSelectedNodeId(null);
    }
    setConnecting(null);
  };

  const deleteNode = useCallback(
    (nodeId: string) => {
      onChangeCanvas({
        ...canvas,
        nodes: canvas.nodes.filter((n) => n.id !== nodeId),
        edges: canvas.edges.filter((e) => e.from !== nodeId && e.to !== nodeId),
      });
      if (selectedNodeId === nodeId) setSelectedNodeId(null);
    },
    [canvas, onChangeCanvas, selectedNodeId]
  );

  const duplicateNode = useCallback(
    (node: CanvasNode) => {
      const copy: CanvasNode = {
        ...node,
        id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: node.x + 32,
        y: node.y + 32,
      };
      onChangeCanvas({ ...canvas, nodes: [...canvas.nodes, copy] });
      setSelectedNodeId(copy.id);
    },
    [canvas, onChangeCanvas]
  );

  const effectiveNodes = useMemo(() => {
    if (!liveDrag && !liveResize) return canvas.nodes;
    return canvas.nodes.map((n) => {
      if (liveDrag && n.id === liveDrag.nodeId) {
        return { ...n, x: liveDrag.x, y: liveDrag.y };
      }
      if (liveResize && n.id === liveResize.nodeId) {
        return { ...n, width: liveResize.width, height: liveResize.height };
      }
      return n;
    });
  }, [canvas.nodes, liveDrag, liveResize]);

  const nodeMap = useMemo(
    () => new Map(effectiveNodes.map((n) => [n.id, n])),
    [effectiveNodes]
  );

  // Canvas keyboard shortcuts (Delete, Shift+A / Ctrl+A Add menu, Ctrl+D duplicate, F fit, +/-/0 zoom)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = Boolean(
        target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.isContentEditable)
      );
      if (inInput) return;

      if (e.key === "Escape") {
        setContextMenu(null);
        setLightboxUrl(null);
        setEditingTitleNodeId(null);
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
        return;
      }

      // Delete selected node or edge
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedNodeId) {
          e.preventDefault();
          deleteNode(selectedNodeId);
        } else if (selectedEdgeId) {
          e.preventDefault();
          updateEdges((edges) => edges.filter((ed) => ed.id !== selectedEdgeId));
          setSelectedEdgeId(null);
        }
        return;
      }

      // Blender-style Add Node menu: Shift+A or Ctrl+A / Cmd+A
      if (
        e.key.toLowerCase() === "a" &&
        (e.shiftKey || e.ctrlKey || e.metaKey)
      ) {
        e.preventDefault();
        const rect = containerRef.current?.getBoundingClientRect();
        const cx =
          lastMouseRef.current?.x ??
          (rect ? rect.left + rect.width / 2 : window.innerWidth / 2);
        const cy =
          lastMouseRef.current?.y ??
          (rect ? rect.top + rect.height / 2 : window.innerHeight / 2);
        const world = screenToWorld(cx, cy);
        setContextMenu({
          kind: "canvas",
          clientX: cx,
          clientY: cy,
          worldX: world.x,
          worldY: world.y,
        });
        return;
      }

      // Duplicate selected node: Ctrl+D / Cmd+D
      if (e.key.toLowerCase() === "d" && (e.ctrlKey || e.metaKey)) {
        if (selectedNodeId) {
          const node = nodeMap.get(selectedNodeId);
          if (node) {
            e.preventDefault();
            duplicateNode(node);
          }
        }
        return;
      }

      // Fit view: F
      if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleFitView();
        return;
      }

      // Zoom shortcuts: + / =, -, 0
      if (e.key === "=" || e.key === "+") {
        e.preventDefault();
        setZoomCentered(viewport.zoom + 0.15);
      } else if (e.key === "-") {
        e.preventDefault();
        setZoomCentered(viewport.zoom - 0.15);
      } else if (e.key === "0") {
        e.preventDefault();
        setZoomCentered(1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    deleteNode,
    duplicateNode,
    handleFitView,
    nodeMap,
    screenToWorld,
    selectedEdgeId,
    selectedNodeId,
    setZoomCentered,
    updateEdges,
    viewport.zoom,
  ]);

  // Render frames first so cards sit cleanly above them
  const orderedNodes = useMemo(() => {
    const frames = effectiveNodes.filter((n) => n.kind === "frame");
    const cards = effectiveNodes.filter((n) => n.kind !== "frame");
    return [...frames, ...cards];
  }, [effectiveNodes]);

  const selectedEdge = canvas.edges.find((e) => e.id === selectedEdgeId) || null;

  // Exact dead-center of the 20x20 port button positioned at top-[52px] inside 1px bordered card (52 + 10 + 1 = 63)
  const getPortCoords = (node: CanvasNode, side: "left" | "right") => {
    return {
      x: side === "right" ? node.x + node.width : node.x,
      y: node.y + 63,
    };
  };

  const buildBezierPath = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = Math.max(60, Math.abs(x2 - x1) * 0.45);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  };

  const gridSize = 24 * viewport.zoom;

  const contextMenuEntries = useMemo<ContextMenuEntry[]>(() => {
    if (!contextMenu) return [];
    if (contextMenu.kind === "canvas") {
      const wx = contextMenu.worldX;
      const wy = contextMenu.worldY;
      return [
        { type: "header", label: "Add to Canvas" },
        {
          type: "item",
          label: "Reference Card",
          icon: <ImagePlus className="w-3.5 h-3.5 text-blue-400" />,
          onSelect: () => addNode("reference", { x: wx - 140, y: wy - 40 }),
        },
        {
          type: "item",
          label: "Note Node",
          icon: <StickyNote className="w-3.5 h-3.5 text-amber-400" />,
          onSelect: () => addNode("note", { x: wx - 140, y: wy - 40 }),
        },
        {
          type: "item",
          label: "Output Spec",
          icon: <Sparkles className="w-3.5 h-3.5 text-emerald-400" />,
          onSelect: () => addNode("output", { x: wx - 140, y: wy - 40 }),
        },
        {
          type: "item",
          label: "Section Frame",
          icon: <Frame className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />,
          onSelect: () => addNode("frame", { x: wx - 280, y: wy - 80 }),
        },
        { type: "divider" },
        {
          type: "item",
          label: "Upload Image…",
          icon: <Upload className="w-3.5 h-3.5 text-[var(--primary)]" />,
          shortcut: "Ctrl+V",
          onSelect: () => {
            uploadTargetNodeRef.current = null;
            fileInputRef.current?.click();
          },
        },
        {
          type: "item",
          label: "Fit View",
          icon: <Maximize2 className="w-3.5 h-3.5" />,
          shortcut: "F",
          onSelect: handleFitView,
        },
      ];
    }

    const node = nodeMap.get(contextMenu.nodeId);
    if (!node) return [];
    const isFrame = node.kind === "frame";

    return [
      { type: "header", label: node.title || kindLabel(node.kind) },
      ...(!isFrame
        ? [
            {
              type: "item" as const,
              label: node.imagePath ? "Replace Image…" : "Add Image…",
              icon: <ImagePlus className="w-3.5 h-3.5 text-blue-400" />,
              onSelect: () => {
                uploadTargetNodeRef.current = node.id;
                fileInputRef.current?.click();
              },
            },
          ]
        : []),
      {
        type: "item",
        label: "Duplicate",
        icon: <Copy className="w-3.5 h-3.5" />,
        shortcut: "Ctrl+D",
        onSelect: () => duplicateNode(node),
      },
      { type: "divider" },
      {
        type: "custom",
        key: "colors",
        render: () => (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--muted-foreground)]">
              Accent
            </span>
            <div className="flex items-center gap-1.5">
              {COLOR_LIST.map((c) => (
                <button
                  key={c}
                  type="button"
                  title={`Color: ${c}`}
                  onClick={() => {
                    updateNodes((nodes) =>
                      nodes.map((n) =>
                        n.id === node.id ? { ...n, color: c } : n
                      )
                    );
                    setContextMenu(null);
                  }}
                  className={`w-3 h-3 rounded-full transition-transform cursor-pointer ${
                    node.color === c
                      ? "scale-110 ring-1 ring-offset-1 ring-offset-[var(--card)] ring-[var(--foreground)]/75"
                      : "hover:scale-110"
                  }`}
                  style={{ backgroundColor: COLOR_STYLES[c].dot }}
                />
              ))}
            </div>
          </div>
        ),
      },
      { type: "divider" },
      {
        type: "item",
        label: "Delete Node",
        icon: <Trash2 className="w-3.5 h-3.5" />,
        shortcut: "Del",
        danger: true,
        onSelect: () => deleteNode(node.id),
      },
    ];
  }, [addNode, contextMenu, deleteNode, duplicateNode, handleFitView, nodeMap, updateNodes]);

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerMove={(e) => {
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        if (
          e.target === e.currentTarget ||
          (e.target as HTMLElement).dataset.canvasBg === "true"
        ) {
          const world = screenToWorld(e.clientX, e.clientY);
          setContextMenu({
            kind: "canvas",
            clientX: e.clientX,
            clientY: e.clientY,
            worldX: world.x,
            worldY: world.y,
          });
        }
      }}
      onDragOver={(e) => {
        if (Array.from(e.dataTransfer.types).includes("Files")) {
          e.preventDefault();
          setIsDraggingFileOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsDraggingFileOver(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFileOver(false);
        const files = Array.from(e.dataTransfer.files).filter((f) =>
          f.type.startsWith("image/")
        );
        if (files.length === 0) return;
        const dropWorld = screenToWorld(e.clientX, e.clientY);
        files.forEach((file, idx) => {
          handleImageFileUpload(file, null, {
            x: dropWorld.x + idx * 36,
            y: dropWorld.y + idx * 36,
          });
        });
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.button !== 1) return;
        setContextMenu(null);
        if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg === "true") {
          setEditingTitleNodeId(null);
          setSelectedNodeId(null);
          setSelectedEdgeId(null);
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
          "radial-gradient(circle, color-mix(in srgb, var(--muted-foreground) 26%, transparent) 1.25px, transparent 1.25px)",
        backgroundSize: `${gridSize}px ${gridSize}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
      }}
    >
      {/* Hidden file input for uploading images to reference nodes */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          handleImageFileUpload(file, uploadTargetNodeRef.current);
          uploadTargetNodeRef.current = null;
        }}
      />

      {/* Floating Top-Center Creation Toolbar */}
      <div className="absolute top-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[var(--card)]/95 backdrop-blur-md border border-[var(--border)] shadow-lg whitespace-nowrap">
        <button
          type="button"
          onClick={() => {
            uploadTargetNodeRef.current = null;
            addNode("reference");
          }}
          className="btn-subtle h-7 px-2.5 rounded-lg hover:bg-[var(--secondary)] text-xs font-medium text-[var(--foreground)] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          title="Add an image reference card with notes"
        >
          <ImagePlus className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span>Reference</span>
        </button>

        <button
          type="button"
          onClick={() => addNode("note")}
          className="btn-subtle h-7 px-2.5 rounded-lg hover:bg-[var(--secondary)] text-xs font-medium text-[var(--foreground)] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          title="Add a text/spec note node"
        >
          <StickyNote className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Note</span>
        </button>

        <button
          type="button"
          onClick={() => addNode("output")}
          className="btn-subtle h-7 px-2.5 rounded-lg hover:bg-[var(--secondary)] text-xs font-medium text-[var(--foreground)] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          title="Add a target output spec node for AI / MCP"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Output</span>
        </button>

        <button
          type="button"
          onClick={() => addNode("frame")}
          className="btn-subtle h-7 px-2.5 rounded-lg hover:bg-[var(--secondary)] text-xs font-medium text-[var(--foreground)] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          title="Add a section frame behind related nodes"
        >
          <Frame className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0" />
          <span>Frame</span>
        </button>

        <div className="h-4 w-px bg-[var(--border)] mx-0.5 hidden sm:block shrink-0" />

        <button
          type="button"
          onClick={() => {
            uploadTargetNodeRef.current = null;
            fileInputRef.current?.click();
          }}
          className="btn-pop h-7 px-2.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium hidden sm:flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          title="Upload image file directly as a new Reference node (or press Ctrl+V anywhere)"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" />
          <span>Upload Image</span>
        </button>
      </div>

      {/* Top-Right AI / MCP Path Badge */}
      <div className="absolute top-3.5 right-4 z-20 hidden xl:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--card)]/90 backdrop-blur-sm border border-[var(--border)] text-[11px] text-[var(--muted-foreground)]">
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)]" />
        <span className="font-mono">games/{game.id}/canvas.json</span>
      </div>

      {/* Drag-File Drop Overlay */}
      {isDraggingFileOver && (
        <div className="absolute inset-4 z-30 rounded-2xl border-2 border-dashed border-[var(--primary)] bg-[var(--primary)]/10 backdrop-blur-[2px] flex items-center justify-center pointer-events-none animate-backdrop-fade">
          <div className="px-5 py-3 rounded-xl bg-[var(--card)] border border-[var(--primary)] text-xs font-semibold text-[var(--primary)] shadow-xl flex items-center gap-2">
            <Upload className="w-4 h-4" />
            <span>Release to add reference image to {game.name} canvas</span>
          </div>
        </div>
      )}

      {/* World Transform Layer */}
      <div
        data-canvas-bg="true"
        className="absolute inset-0 origin-top-left will-change-transform"
        style={{
          transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
        }}
      >
        {/* SVG Edges Layer */}
        <svg
          className="absolute overflow-visible pointer-events-none"
          style={{ left: 0, top: 0, width: 1, height: 1 }}
        >
          <defs>
            <marker
              id="canvas-arrow"
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--primary)" />
            </marker>
            <marker
              id="canvas-arrow-muted"
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--muted-foreground)" />
            </marker>
          </defs>

          {canvas.edges.map((edge) => {
            const fromNode = nodeMap.get(edge.from);
            const toNode = nodeMap.get(edge.to);
            if (!fromNode || !toNode) return null;

            const start = getPortCoords(fromNode, "right");
            const end = getPortCoords(toNode, "left");
            const d = buildBezierPath(start.x, start.y, end.x, end.y);
            const isSelected = selectedEdgeId === edge.id;
            const midX = (start.x + end.x) / 2;
            const midY = (start.y + end.y) / 2;

            return (
              <g key={edge.id} className="pointer-events-auto">
                {/* Invisible wide hit path */}
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEdgeId(edge.id);
                    setSelectedNodeId(null);
                  }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={isSelected ? "var(--primary)" : "var(--muted-foreground)"}
                  strokeOpacity={isSelected ? 1 : 0.65}
                  strokeWidth={isSelected ? 2.5 : 1.8}
                  markerEnd={
                    isSelected ? "url(#canvas-arrow)" : "url(#canvas-arrow-muted)"
                  }
                  className="transition-colors pointer-events-none"
                />
                {edge.label && (
                  <foreignObject
                    x={midX - 75}
                    y={midY - 14}
                    width={150}
                    height={28}
                    className="overflow-visible pointer-events-auto"
                  >
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEdgeId(edge.id);
                          setSelectedNodeId(null);
                        }}
                        className={`px-2 py-0.5 rounded-full text-[11px] border shadow-sm truncate max-w-[140px] cursor-pointer ${
                          isSelected
                            ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]"
                            : "bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:border-[var(--primary)]"
                        }`}
                      >
                        {edge.label}
                      </button>
                    </div>
                  </foreignObject>
                )}
              </g>
            );
          })}

          {/* Active live-dragging connection preview */}
          {connecting &&
            (() => {
              const fromNode = nodeMap.get(connecting.fromId);
              if (!fromNode) return null;
              const start = getPortCoords(fromNode, "right");
              const d = buildBezierPath(
                start.x,
                start.y,
                connecting.cursorX,
                connecting.cursorY
              );
              return (
                <path
                  d={d}
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth={2.2}
                  strokeDasharray="6 4"
                  markerEnd="url(#canvas-arrow)"
                />
              );
            })()}
        </svg>

        {/* Nodes Layer */}
        {orderedNodes.map((node) => {
          const isSelected = selectedNodeId === node.id;
          const isDraggingThis = liveDrag?.nodeId === node.id;
          const isResizingThis = liveResize?.nodeId === node.id;
          const isEditingTitle = editingTitleNodeId === node.id;
          const style = COLOR_STYLES[node.color] ?? COLOR_STYLES.neutral;
          const imgSrc = node.imagePath ? imageUrls[node.imagePath] : null;
          const isFrame = node.kind === "frame";

          return (
            <div
              key={node.id}
              data-canvas-node={node.id}
              onContextMenu={(e) => {
                const t = e.target as HTMLElement;
                if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") return;
                e.preventDefault();
                e.stopPropagation();
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);
                setContextMenu({
                  kind: "node",
                  clientX: e.clientX,
                  clientY: e.clientY,
                  nodeId: node.id,
                });
              }}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                setContextMenu(null);
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);

                const target = e.target as HTMLElement;
                if (
                  target.tagName === "INPUT" ||
                  target.tagName === "TEXTAREA" ||
                  target.closest("button") ||
                  target.closest("[data-no-drag='true']")
                ) {
                  return;
                }

                if (editingTitleNodeId && editingTitleNodeId !== node.id) {
                  setEditingTitleNodeId(null);
                }

                const clickedTitle = Boolean(target.closest("[data-title-text='true']"));
                const imgEl = target.closest("[data-lightbox-src]") as HTMLElement | null;
                const clickedImageSrc = imgEl?.dataset.lightboxSrc || undefined;

                setDragNodeState({
                  nodeId: node.id,
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  origX: node.x,
                  origY: node.y,
                  zoom: viewport.zoom,
                  clickedTitle,
                  clickedImageSrc,
                });
              }}
              onPointerUp={(e) => {
                if (connecting && connecting.fromId !== node.id && !isFrame) {
                  e.stopPropagation();
                  completeConnection(node.id);
                }
              }}
              onDragOver={(e) => {
                if (
                  !isFrame &&
                  Array.from(e.dataTransfer.types).includes("Files")
                ) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              onDrop={(e) => {
                if (isFrame) return;
                const file = Array.from(e.dataTransfer.files).find((f) =>
                  f.type.startsWith("image/")
                );
                if (!file) return;
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingFileOver(false);
                handleImageFileUpload(file, node.id);
              }}
              style={{
                left: 0,
                top: 0,
                transform: `translate3d(${node.x}px, ${node.y}px, 0)`,
                width: node.width,
                height: isFrame ? (node.height ?? 360) : (node.height ?? undefined),
                backgroundColor: isFrame ? style.frameBg : undefined,
              }}
              className={`absolute rounded-xl border flex flex-col cursor-grab active:cursor-grabbing ${
                isDraggingThis || isResizingThis
                  ? "will-change-transform"
                  : "transition-shadow"
              } ${
                isFrame
                  ? `${style.border} border-dashed z-0`
                  : `bg-[var(--card)] ${style.border} shadow-md z-10`
              } ${
                isSelected
                  ? "ring-2 ring-[var(--primary)] shadow-xl"
                  : connecting && connecting.fromId !== node.id && !isFrame
                    ? "hover:ring-2 hover:ring-[var(--primary)]/80"
                    : ""
              }`}
            >
              {/* Floating Selected Node Mini Action Bar */}
              {isSelected && (
                <div
                  data-no-drag="true"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="animate-modal-pop absolute -top-9 left-0 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--card)] border border-[var(--border)] shadow-lg z-30"
                >
                  <div className="flex items-center gap-1.5">
                    {COLOR_LIST.map((c) => (
                      <button
                        key={c}
                        type="button"
                        title={`Color: ${c}`}
                        onClick={() =>
                          updateNodes((nodes) =>
                            nodes.map((n) =>
                              n.id === node.id ? { ...n, color: c } : n
                            )
                          )
                        }
                        className={`w-3 h-3 rounded-full transition-transform cursor-pointer ${
                          node.color === c
                            ? "scale-110 ring-1 ring-offset-1 ring-offset-[var(--card)] ring-[var(--foreground)]/75"
                            : "hover:scale-110"
                        }`}
                        style={{ backgroundColor: COLOR_STYLES[c].dot }}
                      />
                    ))}
                  </div>

                  <div className="h-3.5 w-px bg-[var(--border)] mx-0.5" />

                  {!isFrame && (
                    <button
                      type="button"
                      title="Upload or replace image"
                      onClick={() => {
                        uploadTargetNodeRef.current = node.id;
                        fileInputRef.current?.click();
                      }}
                      className="p-1 rounded hover:bg-[var(--secondary)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    title="Duplicate node (Ctrl+D)"
                    onClick={() => duplicateNode(node)}
                    className="p-1 rounded hover:bg-[var(--secondary)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    title="Delete node (Del)"
                    onClick={() => deleteNode(node.id)}
                    className="p-1 rounded hover:bg-[var(--error)]/15 text-[var(--muted-foreground)] hover:text-[var(--error)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Header Bar (empty space drags card; only clicking directly on title text renames) */}
              <div
                className={`px-3 py-2 flex items-center justify-between gap-2 shrink-0 ${
                  isFrame
                    ? "border-b border-dashed border-[var(--border)]/70"
                    : "border-b border-[var(--border)]/80"
                }`}
              >
                <div className="flex-1 min-w-0 flex items-center">
                  {isEditingTitle ? (
                    <input
                      autoFocus
                      type="text"
                      value={node.title}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) =>
                        updateNodes((nodes) =>
                          nodes.map((n) =>
                            n.id === node.id ? { ...n, title: e.target.value } : n
                          )
                        )
                      }
                      onBlur={() => setEditingTitleNodeId(null)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === "Escape") {
                          e.stopPropagation();
                          setEditingTitleNodeId(null);
                        }
                      }}
                      placeholder="Title…"
                      className="w-full min-w-0 bg-[var(--background)]/80 border border-[var(--primary)]/60 rounded px-1.5 py-0.5 text-xs font-semibold text-[var(--foreground)] focus:outline-none select-text"
                    />
                  ) : (
                    <span
                      data-title-text="true"
                      title="Click name to rename"
                      className="inline-block max-w-full truncate text-xs font-semibold text-[var(--foreground)] hover:text-[var(--primary)] transition-colors cursor-text px-0.5 -mx-0.5 rounded"
                    >
                      {node.title || "Untitled"}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0 ${style.badge}`}
                >
                  {kindLabel(node.kind)}
                </span>
              </div>

              {/* Card Body (Non-Frame) */}
              {!isFrame && (
                <div className="flex-1 min-h-0 flex flex-col p-3 gap-2.5">
                  {(node.kind === "reference" || node.imagePath) && (
                    <div
                      className={`relative rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--background)]/80 shrink-0 ${
                        node.height ? "max-h-[55%] flex flex-col" : ""
                      }`}
                    >
                      {imgSrc ? (
                        <div className="group relative flex-1 min-h-0">
                          <img
                            src={imgSrc}
                            alt={node.title}
                            draggable={false}
                            data-lightbox-src={imgSrc}
                            className={`w-full object-cover cursor-zoom-in block ${
                              node.height ? "h-full min-h-[84px]" : "max-h-48"
                            }`}
                          />
                          <div className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setLightboxUrl(imgSrc)}
                              title="Inspect full size"
                              className="p-1 rounded-md bg-black/70 text-white hover:bg-black cursor-pointer"
                            >
                              <Maximize2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                uploadTargetNodeRef.current = node.id;
                                fileInputRef.current?.click();
                              }}
                              title="Replace image"
                              className="p-1 rounded-md bg-black/70 text-white hover:bg-black cursor-pointer"
                            >
                              <Upload className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            uploadTargetNodeRef.current = node.id;
                            fileInputRef.current?.click();
                          }}
                          className="w-full py-5 px-3 flex flex-col items-center justify-center gap-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)]/50 transition-colors cursor-pointer"
                        >
                          <ImagePlus className="w-4 h-4 opacity-70" />
                          <span className="text-[11px] font-medium leading-tight text-center">
                            Upload or drop image
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  <textarea
                    value={node.text}
                    onChange={(e) =>
                      updateNodes((nodes) =>
                        nodes.map((n) =>
                          n.id === node.id ? { ...n, text: e.target.value } : n
                        )
                      )
                    }
                    onPointerDown={(e) => e.stopPropagation()}
                    rows={node.height ? undefined : node.kind === "reference" ? 3 : 4}
                    placeholder={
                      node.kind === "reference"
                        ? "Describe what to take from this reference (studs, glow, snapping, layout)…"
                        : node.kind === "output"
                          ? "Describe the target Luau system / UI / model to build from connected references…"
                          : "Write system rules, mechanics, or placement details…"
                    }
                    className="flex-1 min-h-[72px] w-full bg-[var(--background)]/65 border border-[var(--border)]/70 rounded-lg p-2 text-xs leading-relaxed text-[var(--foreground)] placeholder:text-[var(--placeholder)] focus:outline-none focus:border-[var(--primary)] resize-none select-text scroll-thin"
                  />

                  {node.imagePath && (
                    <div className="text-[10px] font-mono text-[var(--muted-foreground)] opacity-70 truncate shrink-0">
                      {node.imagePath}
                    </div>
                  )}
                </div>
              )}

              {/* Connection Ports (Input Left / Output Right) */}
              {!isFrame && (
                <>
                  <button
                    type="button"
                    data-no-drag="true"
                    title="Connect input here"
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      completeConnection(node.id);
                    }}
                    className="absolute -left-2.5 top-[52px] w-5 h-5 rounded-full bg-[var(--card)] border-2 border-[var(--border)] hover:border-[var(--primary)] hover:scale-125 transition-all flex items-center justify-center cursor-crosshair"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--muted-foreground)]" />
                  </button>

                  <button
                    type="button"
                    data-no-drag="true"
                    title="Drag to connect to another node"
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      const pt = screenToWorld(e.clientX, e.clientY);
                      setConnecting({
                        fromId: node.id,
                        cursorX: pt.x,
                        cursorY: pt.y,
                      });
                    }}
                    className="absolute -right-2.5 top-[52px] w-5 h-5 rounded-full bg-[var(--card)] border-2 border-[var(--primary)]/80 hover:bg-[var(--primary)] hover:scale-125 transition-all flex items-center justify-center cursor-crosshair group"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] group-hover:bg-white" />
                  </button>
                </>
              )}

              {/* 2D Resize Handle (Scales horizontally AND vertically for all cards & frames) */}
              <div
                data-no-drag="true"
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  setContextMenu(null);
                  setSelectedNodeId(node.id);
                  const cardEl = e.currentTarget.closest(
                    "[data-canvas-node]"
                  ) as HTMLElement | null;
                  const measuredH =
                    cardEl?.offsetHeight ||
                    node.height ||
                    estimateNodeHeight(node);
                  setResizeNodeState({
                    nodeId: node.id,
                    isFrame,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origW: node.width,
                    origH: measuredH,
                    zoom: viewport.zoom,
                  });
                }}
                title="Drag to resize horizontally & vertically"
                className="absolute bottom-0.5 right-0.5 w-5 h-5 cursor-nwse-resize opacity-45 hover:opacity-100 flex items-end justify-end p-1 z-20"
              >
                <svg className="w-2.5 h-2.5 text-[var(--muted-foreground)]" viewBox="0 0 10 10">
                  <path
                    d="M9 1L1 9M9 5L5 9"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Edge Editor Bar */}
      {selectedEdge && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="animate-modal-pop absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--card)] border border-[var(--primary)]/60 shadow-xl text-xs"
        >
          <span className="text-[var(--muted-foreground)]">Connection label:</span>
          <input
            autoFocus
            type="text"
            value={selectedEdge.label}
            onChange={(e) =>
              updateEdges((edges) =>
                edges.map((ed) =>
                  ed.id === selectedEdge.id ? { ...ed, label: e.target.value } : ed
                )
              )
            }
            placeholder="e.g. ground grid ref"
            className="h-7 px-2.5 rounded-md bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)] w-44 select-text"
          />
          <button
            type="button"
            onClick={() => {
              updateEdges((edges) =>
                edges.filter((ed) => ed.id !== selectedEdge.id)
              );
              setSelectedEdgeId(null);
            }}
            className="btn-subtle h-7 px-2 rounded-md hover:bg-[var(--error)]/15 text-[var(--error)] flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedEdgeId(null)}
            className="p-1 rounded hover:bg-[var(--secondary)] text-[var(--muted-foreground)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom-Left Zoom Controls */}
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
          onClick={handleFitView}
          title="Fit all nodes into view"
          className="px-2 h-7 rounded-lg hover:bg-[var(--secondary)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
        >
          Fit
        </button>
      </div>

      {/* Bottom-Right Subtle Tip */}
      <div className="absolute bottom-4 right-4 z-20 hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--card)]/85 backdrop-blur-sm border border-[var(--border)] text-[11px] text-[var(--muted-foreground)] pointer-events-none">
        <span>Right-click or Shift+A to add · Del to remove · Ctrl+V paste image</span>
      </div>

      {/* Custom Canvas / Node Right-Click & Blender-Style Add Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.clientX}
          y={contextMenu.clientY}
          entries={contextMenuEntries}
          onClose={() => setContextMenu(null)}
        />
      )}

      {/* Full-Size Image Lightbox */}
      {lightboxUrl &&
        createPortal(
          <div
            onClick={() => setLightboxUrl(null)}
            className="animate-backdrop-fade fixed inset-x-0 top-12 bottom-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-6 cursor-zoom-out"
          >
            <img
              src={lightboxUrl}
              alt="Reference preview"
              className="animate-modal-pop max-w-full max-h-full rounded-xl shadow-2xl border border-white/15 object-contain"
            />
          </div>,
          document.body
        )}
    </div>
  );
}
