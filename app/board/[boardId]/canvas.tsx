"use client";

import { LiveObject } from "@liveblocks/client";
import {
  useCanRedo,
  useCanUndo,
  useHistory,
  useMutation,
  useOthers,
  useRedo,
  useStorage,
  useUndo,
  useUpdateMyPresence,
} from "@liveblocks/react/suspense";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Link2,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from "lucide-react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useQuery } from "convex/react";
import {
  rgbToCss,
  type Camera,
  type CanvasLayer,
  type CanvasMode,
  type LayerType,
  type Point,
  type Tool,
} from "@/lib/canvas";
import { Info } from "./_components/info";
import { Participants } from "./_components/participant";
import { Toolbar } from "./_components/toolbar";

interface CanvasProps {
  boardId: string;
}

const DEFAULT_FILL: [number, number, number] = [96, 165, 250];
const NOTE_FILL: [number, number, number] = [254, 240, 138];
const MIN_ZOOM = 0.3;
const MAX_ZOOM = 3;

function normalizedBox(first: Point, second: Point) {
  return {
    x: Math.min(first.x, second.x),
    y: Math.min(first.y, second.y),
    width: Math.abs(second.x - first.x),
    height: Math.abs(second.y - first.y),
  };
}

function layerBounds(layer: {
  type: LayerType;
  x: number;
  y: number;
  width: number;
  height: number;
  points?: readonly (readonly number[])[];
}) {
  if (layer.type !== "path" || !layer.points?.length) {
    return { x: layer.x, y: layer.y, width: layer.width, height: layer.height };
  }
  const xs = layer.points.map(([x]) => x);
  const ys = layer.points.map(([, y]) => y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x,
    y,
    width: Math.max(1, Math.max(...xs) - x),
    height: Math.max(1, Math.max(...ys) - y),
  };
}

function fitTextFontSize(
  layer: { type: LayerType; fontFamily?: unknown; bold?: unknown; value?: unknown },
  width: number,
  height: number,
) {
  const context = document.createElement("canvas").getContext("2d");
  const fontFamily = String(layer.fontFamily ?? "Inter, sans-serif");
  const fontWeight = layer.bold ? "bold" : "normal";
  const lines = String(layer.value ?? "Type something").split("\n");
  const maxLineWidth = Math.max(
    1,
    ...lines.map((line) => {
      if (!context) return line.length * 0.6;
      context.font = `${fontWeight} 1px ${fontFamily}`;
      return context.measureText(line).width;
    }),
  );
  const innerWidth = Math.max(1, width - (layer.type === "note" ? 24 : 4));
  const innerHeight = Math.max(1, height - (layer.type === "note" ? 24 : 4));
  return Math.max(
    8,
    Math.min(
      160,
      innerWidth / maxLineWidth,
      innerHeight / (lines.length * 1.25),
    ),
  );
}

function rgbToHex([red, green, blue]: readonly [number, number, number]) {
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function hexToRgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((index) =>
    Number.parseInt(hex.slice(index, index + 2), 16),
  ) as [number, number, number];
}

function pointToSegmentDistance(point: Point, start: Point, end: Point) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return Math.hypot(point.x - start.x, point.y - start.y);
  const t = Math.max(
    0,
    Math.min(
      1,
      ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared,
    ),
  );
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
}

function intersects(
  a: ReturnType<typeof normalizedBox>,
  b: ReturnType<typeof normalizedBox>,
) {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

function constrain(origin: Point, current: Point, square: boolean): Point {
  if (!square) return current;
  const dx = current.x - origin.x;
  const dy = current.y - origin.y;
  const size = Math.max(Math.abs(dx), Math.abs(dy));
  return {
    x: origin.x + (Math.sign(dx) || 1) * size,
    y: origin.y + (Math.sign(dy) || 1) * size,
  };
}

export function Canvas({ boardId }: CanvasProps) {
  const board = useQuery(api.boards.getById, {
    boardId: boardId as Id<"boards">,
  });
  const svgRef = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [mode, setMode] = useState<CanvasMode>({ mode: "None" });
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 1 });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [spacePressed, setSpacePressed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [penColor, setPenColor] = useState("#2563eb");
  const [penWidth, setPenWidth] = useState(4);
  const [eraserPosition, setEraserPosition] = useState<Point | null>(null);
  const spacePressedRef = useRef(false);
  const cursorFrame = useRef<number | null>(null);
  const pendingCursor = useRef<Point | null>(null);

  const layers = useStorage((root) => root.layers);
  const others = useOthers();
  const updateMyPresence = useUpdateMyPresence();
  const { pause, resume } = useHistory();
  const undo = useUndo();
  const redo = useRedo();
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();

  const addLayer = useMutation(({ storage }, layer: CanvasLayer) => {
    storage.get("layers").push(new LiveObject(layer));
  }, []);

  const updateLayer = useMutation(
    ({ storage }, layerId: string, updates: Partial<CanvasLayer>) => {
      const liveLayers = storage.get("layers");
      for (let index = 0; index < liveLayers.length; index++) {
        const target = liveLayers.get(index);
        if (!target || target.get("id") !== layerId) continue;
        const oldType = target.get("type");
        const oldPoints = target.get("points") as number[][] | undefined;
        const geometry = ["x", "y", "width", "height"].some(
          (key) => key in updates,
        );
        if (oldType === "path" && oldPoints?.length && geometry) {
          const xs = oldPoints.map(([x]) => x);
          const ys = oldPoints.map(([, y]) => y);
          const b = {
            x: Math.min(...xs),
            y: Math.min(...ys),
            width: Math.max(1, Math.max(...xs) - Math.min(...xs)),
            height: Math.max(1, Math.max(...ys) - Math.min(...ys)),
          };
          const x = Number(updates.x ?? b.x);
          const y = Number(updates.y ?? b.y);
          const sx =
            updates.width === undefined ? 1 : Number(updates.width) / b.width;
          const sy =
            updates.height === undefined
              ? 1
              : Number(updates.height) / b.height;
          target.update({
            ...updates,
            points: oldPoints.map(
              ([px, py]) =>
                [x + (px - b.x) * sx, y + (py - b.y) * sy] as [number, number],
            ),
          });
        } else target.update(updates);
        return;
      }
    },
    [],
  );

  const deleteLayers = useMutation(({ storage }, ids: string[]) => {
    const liveLayers = storage.get("layers");
    for (let index = liveLayers.length - 1; index >= 0; index--) {
      if (ids.includes(String(liveLayers.get(index)?.get("id"))))
        liveLayers.delete(index);
    }
  }, []);

  const eraseAt = (point: Point, radius: number) => {
    const hit = [...layers].reverse().find((layer) => {
      if (layer.type === "path" && layer.points?.length) {
        const points = layer.points.map(([x, y]) => ({ x, y }));
        return points
          .slice(1)
          .some(
            (end, index) =>
              pointToSegmentDistance(point, points[index], end) <=
              radius + Number(layer.strokeWidth ?? 4) / 2,
          );
      }
      const bounds = layerBounds(layer);
      const nearestX = Math.max(
        bounds.x,
        Math.min(point.x, bounds.x + bounds.width),
      );
      const nearestY = Math.max(
        bounds.y,
        Math.min(point.y, bounds.y + bounds.height),
      );
      return Math.hypot(point.x - nearestX, point.y - nearestY) <= radius;
    });
    if (hit) deleteLayers([hit.id]);
  };

  const screenToWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - camera.x) / camera.scale,
        y: (clientY - rect.top - camera.y) / camera.scale,
      };
    },
    [camera],
  );

  const updateCursor = (point: Point | null) => {
    pendingCursor.current = point;
    if (cursorFrame.current !== null) return;
    cursorFrame.current = window.requestAnimationFrame(() => {
      updateMyPresence({ cursor: pendingCursor.current });
      cursorFrame.current = null;
    });
  };

  const createLayer = (layer: Omit<CanvasLayer, "id">) => {
    const id = crypto.randomUUID();
    addLayer({ ...layer, id } as CanvasLayer);
    setSelectedIds([id]);
    return id;
  };

  const beginEditing = (layer: { id: string; value?: string }) => {
    setSelectedIds([layer.id]);
    setEditingId(layer.id);
    setDraftText(layer.value === "Type something" ? "" : (layer.value ?? ""));
  };

  const finishEditing = (cancel = false) => {
    if (!editingId) return;
    const layer = layers.find((item) => item.id === editingId);
    const value = draftText.trim();
    if (layer) {
      if (cancel || !value) {
        if (!value && layer.type === "text" && layer.value === "Type something")
          deleteLayers([layer.id]);
      } else updateLayer(layer.id, { value });
    }
    setEditingId(null);
  };

  const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0 && event.button !== 1) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);

    const origin = screenToWorld(event.clientX, event.clientY);
    const target = event.target as Element;
    const layerId =
      target.closest("[data-layer-id]")?.getAttribute("data-layer-id") ?? null;
    const resizeId =
      target.closest("[data-resize-id]")?.getAttribute("data-resize-id") ??
      null;
    const resizeCorner =
      target.closest("[data-resize-id]")?.getAttribute("data-resize-corner") ??
      "se";
    setMode({ mode: "Pressing", origin });

    if (editingId) {
      finishEditing();
      if (!resizeId) {
        setMode({ mode: "None" });
        return;
      }
    }

    if (spacePressedRef.current || event.button === 1) {
      setMode({
        mode: "Panning",
        origin: { x: event.clientX, y: event.clientY },
        camera: { ...camera },
      });
      return;
    }

    if (resizeId) {
      const layer = layers.find((item) => item.id === resizeId);
      if (!layer) return;
      pause();
      setMode({
        mode: "Resizing",
        origin: {
          x: resizeCorner.includes("e") ? layer.x + layer.width : layer.x,
          y: resizeCorner.includes("s") ? layer.y + layer.height : layer.y,
        },
        layerId: resizeId,
        corner: resizeCorner,
        initial: {
          x: layer.x,
          y: layer.y,
          width: layer.width,
          height: layer.height,
          fontSize: Number(layer.fontSize ?? (layer.type === "note" ? 16 : 22)),
        },
      });
      return;
    }

    if (tool === "eraser") {
      setEraserPosition({ x: event.clientX, y: event.clientY });
      pause();
      eraseAt(origin, 14 / camera.scale);
      setMode({ mode: "None" });
      return;
    }

    if (tool === "select" && layerId && event.shiftKey) {
      setSelectedIds((ids) =>
        ids.includes(layerId)
          ? ids.filter((id) => id !== layerId)
          : [...ids, layerId],
      );
      setMode({ mode: "None" });
      return;
    }

    const inGroup =
      layerId !== null &&
      selectedIds.length > 1 &&
      selectedIds.includes(layerId);
    if (layerId && !inGroup && ["select", "text", "note"].includes(tool)) {
      const clicked = layers.find((item) => item.id === layerId);
      if (clicked && (clicked.type === "text" || clicked.type === "note")) {
        setSelectedIds([layerId]);
        setMode({
          mode: "TextPress",
          origin,
          layerId,
          initial: { x: clicked.x, y: clicked.y },
        });
        return;
      }
    }

    if (tool === "select" && layerId) {
      const ids = selectedIds.includes(layerId) ? selectedIds : [layerId];
      setSelectedIds(ids);
      pause();
      setMode({
        mode: "Translating",
        origin,
        layerIds: ids,
        initialPositions: ids.flatMap((id) => {
          const layer = layers.find((item) => item.id === id);
          return layer ? [{ id, x: layer.x, y: layer.y }] : [];
        }),
      });
      return;
    }

    if (tool === "select") {
      setSelectedIds([]);
      setMode({ mode: "SelectionNet", origin, current: origin });
      return;
    }

    if (tool === "pen") {
      setMode({ mode: "Pencil", points: [origin] });
      return;
    }

    if (tool === "text" || tool === "note") {
      const isNote = tool === "note";
      const id = createLayer({
        type: isNote ? "note" : "text",
        x: origin.x,
        y: origin.y,
        width: isNote ? 180 : 220,
        height: isNote ? 140 : 48,
        fill: isNote ? NOTE_FILL : [255, 255, 255],
        value: "Type something",
      });
      setEditingId(id);
      setDraftText("");
      setTool("select");
      setMode({ mode: "None" });
      return;
    }

    const layerType: LayerType = tool === "rectangle" ? "rectangle" : "ellipse";
    setMode({ mode: "Inserting", origin, current: origin, layerType });
  };

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const current = screenToWorld(event.clientX, event.clientY);
    updateCursor(current);

    if (tool === "eraser" && mode.mode !== "Panning") {
      setEraserPosition({ x: event.clientX, y: event.clientY });
      if (event.buttons & 1) eraseAt(current, 14 / camera.scale);
    }

    if (mode.mode === "TextPress") {
      if (
        Math.hypot(current.x - mode.origin.x, current.y - mode.origin.y) >
        3 / camera.scale
      ) {
        const initial = { id: mode.layerId, ...mode.initial };
        pause();
        setMode({
          mode: "Translating",
          origin: mode.origin,
          layerIds: [mode.layerId],
          initialPositions: [initial],
        });
        updateLayer(mode.layerId, {
          x: mode.initial.x + current.x - mode.origin.x,
          y: mode.initial.y + current.y - mode.origin.y,
        });
      }
      return;
    }

    if (mode.mode === "None" || mode.mode === "Pressing") return;

    if (mode.mode === "Panning") {
      setCamera({
        ...mode.camera,
        x: mode.camera.x + event.clientX - mode.origin.x,
        y: mode.camera.y + event.clientY - mode.origin.y,
      });
    } else if (mode.mode === "SelectionNet") {
      setMode({ ...mode, current });
    } else if (mode.mode === "Inserting") {
      setMode({
        ...mode,
        current: constrain(mode.origin, current, event.shiftKey),
      });
    } else if (mode.mode === "Translating") {
      const dx = current.x - mode.origin.x;
      const dy = current.y - mode.origin.y;
      for (const initial of mode.initialPositions) {
        updateLayer(initial.id, { x: initial.x + dx, y: initial.y + dy });
      }
    } else if (mode.mode === "Resizing") {
      const dx = current.x - mode.origin.x;
      const dy = current.y - mode.origin.y;
      const horizontal = mode.corner?.includes("w") ? -dx : dx;
      const vertical = mode.corner?.includes("n") ? -dy : dy;
      const resizingLayer = layers.find((item) => item.id === mode.layerId);
      const width = Math.max(24, mode.initial.width + horizontal);
      const height = Math.max(24, mode.initial.height + vertical);
      const fontScale = Math.max(
        0.35,
        1 +
          (horizontal + vertical) / (mode.initial.width + mode.initial.height),
      );
      updateLayer(mode.layerId, {
        x: mode.corner?.includes("w")
          ? mode.initial.x + mode.initial.width - width
          : mode.initial.x,
        y: mode.corner?.includes("n")
          ? mode.initial.y + mode.initial.height - height
          : mode.initial.y,
        width,
        height,
        ...(resizingLayer?.type === "text" || resizingLayer?.type === "note"
          ? {
              fontSize: Math.max(
                8,
                Math.min(
                  mode.initial.fontSize * fontScale,
                  fitTextFontSize(resizingLayer, width, height),
                ),
              ),
            }
          : {}),
      });
    } else if (mode.mode === "Pencil") {
      const last = mode.points[mode.points.length - 1];
      if (
        last &&
        Math.hypot(current.x - last.x, current.y - last.y) > 2 / camera.scale
      ) {
        setMode({ mode: "Pencil", points: [...mode.points, current] });
      }
    }
  };

  const finishPointer = (event: React.PointerEvent<SVGSVGElement>) => {
    const current = screenToWorld(event.clientX, event.clientY);

    if (mode.mode === "TextPress") {
      const layer = layers.find((item) => item.id === mode.layerId);
      if (layer) beginEditing(layer);
    } else if (mode.mode === "Inserting") {
      const box = normalizedBox(
        mode.origin,
        constrain(mode.origin, current, event.shiftKey),
      );
      const isClick = box.width < 8 && box.height < 8;
      createLayer({
        type: mode.layerType,
        x: isClick ? mode.origin.x : box.x,
        y: isClick ? mode.origin.y : box.y,
        width: isClick ? 140 : Math.max(24, box.width),
        height: isClick ? 90 : Math.max(24, box.height),
        fill: DEFAULT_FILL,
      });
      setTool("select");
    } else if (mode.mode === "Pencil" && mode.points.length > 1) {
      const xs = mode.points.map(({ x }) => x);
      const ys = mode.points.map(({ y }) => y);
      createLayer({
        type: "path",
        x: Math.min(...xs),
        y: Math.min(...ys),
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
        fill: hexToRgb(penColor),
        points: mode.points.map(({ x, y }) => [x, y]),
        strokeWidth: penWidth,
      });
      setSelectedIds([]);
    } else if (mode.mode === "SelectionNet") {
      const box = normalizedBox(mode.origin, current);
      setSelectedIds(
        layers
          .filter((layer) => intersects(box, layerBounds(layer)))
          .map((layer) => layer.id),
      );
    } else if (mode.mode === "Translating" || mode.mode === "Resizing") {
      resume();
    }

    if (tool === "eraser") resume();
    setMode({ mode: "None" });
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const changeTool = (nextTool: Tool) => {
    if (editingId) finishEditing();
    setTool(nextTool);
    setMode({ mode: "None" });
    setEraserPosition(null);
  };

  useEffect(
    () => () => {
      if (cursorFrame.current !== null)
        window.cancelAnimationFrame(cursorFrame.current);
      cursorFrame.current = null;
    },
    [],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const el = event.target;
      if (
        el instanceof HTMLElement &&
        (el.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))
      )
        return;
      const key = event.key.toLowerCase();
      const selected = layers.filter((layer) => selectedIds.includes(layer.id));

      if (event.code === "Space") {
        event.preventDefault();
        spacePressedRef.current = true;
        setSpacePressed(true);
      } else if (event.ctrlKey || event.metaKey) {
        if (!["z", "y", "a", "d"].includes(key)) return;
        event.preventDefault();
        if (key === "z") (event.shiftKey ? redo : undo)();
        if (key === "y") redo();
        if (key === "a") {
          changeTool("select");
          setSelectedIds(layers.map((layer) => layer.id));
        }
        if (key === "d") {
          pause();
          const copies = selected.map((layer) => {
            const id = crypto.randomUUID();
            addLayer({
              ...layer,
              id,
              x: layer.x + 20,
              y: layer.y + 20,
              ...(layer.points
                ? {
                    points: layer.points.map(
                      ([x, y]) => [x + 20, y + 20] as [number, number],
                    ),
                  }
                : {}),
            } as CanvasLayer);
            return id;
          });
          resume();
          setSelectedIds(copies);
        }
      } else if (key === "escape") {
        setSelectedIds([]);
        changeTool("select");
      } else if (key === "delete" || key === "backspace") {
        event.preventDefault();
        deleteLayers(selectedIds);
        setSelectedIds([]);
      } else if (key.startsWith("arrow")) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const dx =
          key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
        const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
        pause();
        selected.forEach((layer) => {
          const b = layerBounds(layer);
          updateLayer(layer.id, { x: b.x + dx, y: b.y + dy });
        });
        resume();
      } else {
        const shortcuts: Record<string, Tool> = {
          v: "select",
          t: "text",
          n: "note",
          r: "rectangle",
          o: "ellipse",
          p: "pen",
          e: "eraser",
        };
        if (shortcuts[key]) changeTool(shortcuts[key]);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      spacePressedRef.current = false;
      setSpacePressed(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  });

  const ready = Boolean(board);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      setCamera((c) => {
        if (!event.ctrlKey && !event.metaKey)
          return { ...c, x: c.x - event.deltaX, y: c.y - event.deltaY };
        const scale = Math.max(
          MIN_ZOOM,
          Math.min(MAX_ZOOM, c.scale * Math.exp(-event.deltaY * 0.005)),
        );
        const ratio = scale / c.scale;
        return {
          scale,
          x: px - (px - c.x) * ratio,
          y: py - (py - c.y) * ratio,
        };
      });
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [ready]);

  if (board === undefined) {
    return (
      <main className="p-5 text-sm text-muted-foreground">Loading board…</main>
    );
  }

  if (!board) {
    return (
      <main className="p-5 text-sm text-muted-foreground">
        Board not found.
      </main>
    );
  }

  const selectedLayers = layers.filter((layer) =>
    selectedIds.includes(layer.id),
  );
  const box =
    mode.mode === "SelectionNet" || mode.mode === "Inserting"
      ? normalizedBox(mode.origin, mode.current)
      : null;
  const cursor = spacePressed
    ? mode.mode === "Panning"
      ? "grabbing"
      : "grab"
    : tool === "eraser"
      ? "none"
      : tool === "select"
        ? "default"
        : "crosshair";

  return (
    <main
      className="fixed inset-0 overflow-hidden bg-[#fbfaf6] touch-none dark:bg-[#111827]"
      style={{
        backgroundImage:
          "radial-gradient(circle, rgba(100, 116, 139, 0.28) 1px, transparent 1.25px)",
        backgroundPosition: `${camera.x}px ${camera.y}px`,
        backgroundSize: `${24 * camera.scale}px ${24 * camera.scale}px`,
      }}
    >
      <Info boardId={board._id} boardTitle={board.title} />
      <Participants />
      <Toolbar
        activeTool={tool}
        onToolChange={changeTool}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        onEraser={() => changeTool("eraser")}
        penColor={penColor}
        penWidth={penWidth}
        onPenColorChange={setPenColor}
        onPenWidthChange={setPenWidth}
      />

      {selectedLayers.length === 1 &&
        (selectedLayers[0].type === "text" ||
          selectedLayers[0].type === "note") && (
          <div
            className="absolute z-30 flex items-center gap-1 rounded-lg border bg-white p-1.5 shadow-xl"
            style={{
              left: camera.x + selectedLayers[0].x * camera.scale,
              top: camera.y + selectedLayers[0].y * camera.scale - 50,
            }}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <select
              aria-label="Font family"
              className="h-8 rounded border px-2 text-xs"
              value={String(
                selectedLayers[0].fontFamily ?? "Inter, sans-serif",
              )}
              onChange={(event) =>
                updateLayer(selectedLayers[0].id, {
                  fontFamily: event.target.value,
                })
              }
            >
              <option>Inter, sans-serif</option>
              <option>Arial, sans-serif</option>
              <option>Georgia, serif</option>
              <option>monospace</option>
            </select>
            <input
              aria-label="Font size"
              className="h-8 w-14 rounded border px-2 text-xs"
              type="number"
              min={8}
              max={160}
              value={Number(
                selectedLayers[0].fontSize ??
                  (selectedLayers[0].type === "note" ? 16 : 22),
              )}
              onChange={(event) =>
                updateLayer(selectedLayers[0].id, {
                  fontSize: Math.max(8, Number(event.target.value)),
                })
              }
            />
            <input
              aria-label="Font color"
              className="size-8 cursor-pointer"
              type="color"
              value={String(selectedLayers[0].textColor ?? "#1e293b")}
              onChange={(event) =>
                updateLayer(selectedLayers[0].id, {
                  textColor: event.target.value,
                })
              }
            />
            <button
              aria-label="Bold"
              className="rounded p-1.5 hover:bg-slate-100"
              onClick={() =>
                updateLayer(selectedLayers[0].id, {
                  bold: !selectedLayers[0].bold,
                })
              }
            >
              <Bold size={16} />
            </button>
            <button
              aria-label="Italic"
              className="rounded p-1.5 hover:bg-slate-100"
              onClick={() =>
                updateLayer(selectedLayers[0].id, {
                  italic: !selectedLayers[0].italic,
                })
              }
            >
              <Italic size={16} />
            </button>
            <button
              aria-label="Add link"
              className="rounded p-1.5 hover:bg-slate-100"
              onClick={() => {
                const link = window.prompt(
                  "Link URL",
                  String(selectedLayers[0].link ?? "https://"),
                );
                if (link !== null) updateLayer(selectedLayers[0].id, { link });
              }}
            >
              <Link2 size={16} />
            </button>
            <button
              aria-label="Align left"
              className="rounded p-1.5 hover:bg-slate-100"
              onClick={() =>
                updateLayer(selectedLayers[0].id, { align: "left" })
              }
            >
              <AlignLeft size={16} />
            </button>
            <button
              aria-label="Align center"
              className="rounded p-1.5 hover:bg-slate-100"
              onClick={() =>
                updateLayer(selectedLayers[0].id, { align: "center" })
              }
            >
              <AlignCenter size={16} />
            </button>
            <button
              aria-label="Align right"
              className="rounded p-1.5 hover:bg-slate-100"
              onClick={() =>
                updateLayer(selectedLayers[0].id, { align: "right" })
              }
            >
              <AlignRight size={16} />
            </button>
          </div>
        )}

      {selectedLayers.length === 1 &&
        (selectedLayers[0].type === "rectangle" ||
          selectedLayers[0].type === "ellipse") && (
          <div
            className="absolute z-30 flex items-center gap-2 rounded-lg border bg-white px-2 py-1 text-xs shadow-xl"
            style={{
              left: camera.x + selectedLayers[0].x * camera.scale,
              top: camera.y + selectedLayers[0].y * camera.scale - 46,
            }}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <label className="flex items-center gap-1">
              Fill
              <input
                aria-label="Shape fill color"
                className="size-7"
                type="color"
                value={rgbToHex(selectedLayers[0].fill)}
                onChange={(event) =>
                  updateLayer(selectedLayers[0].id, {
                    fill: hexToRgb(event.target.value),
                  })
                }
              />
            </label>
            <label className="flex items-center gap-1">
              Border
              <input
                aria-label="Shape border color"
                className="size-7"
                type="color"
                value={String(
                  selectedLayers[0].strokeColor ??
                    rgbToHex(selectedLayers[0].fill),
                )}
                onChange={(event) =>
                  updateLayer(selectedLayers[0].id, {
                    strokeColor: event.target.value,
                  })
                }
              />
            </label>
            <label className="flex items-center gap-1">
              Width
              <input
                aria-label="Shape border width"
                className="w-16"
                type="range"
                min={0}
                max={12}
                value={Number(selectedLayers[0].strokeWidth ?? 2)}
                onChange={(event) =>
                  updateLayer(selectedLayers[0].id, {
                    strokeWidth: Number(event.target.value),
                  })
                }
              />
            </label>
            <label className="flex items-center gap-1">
              Opacity
              <input
                aria-label="Shape fill opacity"
                className="w-16"
                type="range"
                min={0}
                max={100}
                value={Number(selectedLayers[0].fillOpacity ?? 0.28) * 100}
                onChange={(event) =>
                  updateLayer(selectedLayers[0].id, {
                    fillOpacity: Number(event.target.value) / 100,
                  })
                }
              />
            </label>
          </div>
        )}

      {editingId &&
        (() => {
          const layer = layers.find((item) => item.id === editingId);
          if (!layer) return null;
          const inset = layer.type === "note" ? 12 : 0;
          const fontSize = Number(
            layer.fontSize ?? (layer.type === "note" ? 16 : 22),
          );
          return (
            <textarea
              autoFocus
              aria-label="Edit canvas text"
              value={draftText}
              placeholder="Type something"
              onChange={(event) => {
                setDraftText(event.target.value);
                const input = event.currentTarget;
                input.style.height = "auto";
                const nextHeight = Math.max(
                  layer.height,
                  input.scrollHeight / camera.scale +
                    (layer.type === "note" ? 24 : 4),
                );
                input.style.height = `${nextHeight * camera.scale}px`;
                if (nextHeight !== layer.height)
                  updateLayer(layer.id, { height: nextHeight });
              }}
              onBlur={() => finishEditing()}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  finishEditing(true);
                }
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey))
                  finishEditing();
              }}
              className="absolute z-30 resize-none overflow-hidden rounded border border-blue-500 bg-transparent p-1 text-slate-900 shadow-none outline-none placeholder:text-slate-500"
              style={{
                left: camera.x + (layer.x + inset) * camera.scale,
                top:
                  camera.y +
                  (layer.y + (layer.type === "text" ? 2 : inset)) *
                    camera.scale,
                width: (layer.width - inset * 2) * camera.scale,
                height: (layer.height - inset * 2) * camera.scale,
                fontSize: fontSize * camera.scale,
                fontFamily: String(layer.fontFamily ?? "Inter, sans-serif"),
                fontWeight: layer.bold ? "bold" : "normal",
                fontStyle: layer.italic ? "italic" : "normal",
                textAlign:
                  layer.align === "center" || layer.align === "right"
                    ? layer.align
                    : "left",
                color: String(layer.textColor ?? "#1e293b"),
              }}
            />
          );
        })()}

      <svg
        ref={svgRef}
        className="absolute inset-0 size-full touch-none"
        style={{ cursor }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onPointerLeave={() => {
          updateCursor(null);
          setEraserPosition(null);
        }}
        onDoubleClick={(event) => {
          const layerId = (event.target as Element)
            .closest("[data-layer-id]")
            ?.getAttribute("data-layer-id");
          const layer = layers.find((item) => item.id === layerId);
          if (layer && (layer.type === "text" || layer.type === "note")) {
            beginEditing(layer);
          }
        }}
      >
        <g
          transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`}
        >
          {layers.map((layer) => {
            const fill = rgbToCss(layer.fill);
            const textColor = "#1e293b";
            if (layer.type === "ellipse") {
              return (
                <ellipse
                  key={layer.id}
                  data-layer-id={layer.id}
                  cx={layer.x + layer.width / 2}
                  cy={layer.y + layer.height / 2}
                  rx={Math.abs(layer.width / 2)}
                  ry={Math.abs(layer.height / 2)}
                  fill={fill}
                  fillOpacity={Number(layer.fillOpacity ?? 0.28)}
                  stroke={String(layer.strokeColor ?? fill)}
                  strokeWidth={Number(layer.strokeWidth ?? 2)}
                />
              );
            }
            if (layer.type === "path") {
              return (
                <polyline
                  key={layer.id}
                  data-layer-id={layer.id}
                  points={(layer.points ?? [])
                    .map(([x, y]) => `${x},${y}`)
                    .join(" ")}
                  fill="none"
                  stroke={fill}
                  strokeWidth={Number(layer.strokeWidth ?? 4)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            }
            if (layer.type === "text") {
              return (
                <foreignObject
                  key={layer.id}
                  data-layer-id={layer.id}
                  x={layer.x}
                  y={layer.y}
                  width={layer.width}
                  height={layer.height}
                  style={{ overflow: "visible", cursor: "text" }}
                >
                  <div
                    style={{
                      color:
                        editingId === layer.id
                          ? "transparent"
                          : String(layer.textColor ?? textColor),
                      fontSize: Number(layer.fontSize ?? 22),
                      fontFamily: String(
                        layer.fontFamily ?? "Inter, sans-serif",
                      ),
                      fontWeight: layer.bold ? "bold" : "normal",
                      fontStyle: layer.italic ? "italic" : "normal",
                      textAlign:
                        layer.align === "center" || layer.align === "right"
                          ? layer.align
                          : "left",
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      pointerEvents: "none",
                    }}
                  >
                    {layer.value ?? "Type something"}
                  </div>
                </foreignObject>
              );
            }
            if (layer.type === "note") {
              return (
                <g key={layer.id} data-layer-id={layer.id}>
                  <rect
                    x={layer.x}
                    y={layer.y}
                    width={layer.width}
                    height={layer.height}
                    rx={4}
                    fill={fill}
                    stroke="rgb(234 179 8 / 0.55)"
                    strokeWidth={1}
                  />
                  <foreignObject
                    x={layer.x + 12}
                    y={layer.y + 12}
                    width={layer.width - 24}
                    height={layer.height - 24}
                    style={{ pointerEvents: "none" }}
                  >
                    <div
                      style={{
                        color:
                          editingId === layer.id
                            ? "transparent"
                            : String(layer.textColor ?? textColor),
                        fontSize: Number(layer.fontSize ?? 16),
                        fontFamily: String(
                          layer.fontFamily ?? "Inter, sans-serif",
                        ),
                        fontWeight: layer.bold ? "bold" : "normal",
                        fontStyle: layer.italic ? "italic" : "normal",
                        textAlign:
                          layer.align === "center" || layer.align === "right"
                            ? layer.align
                            : "left",
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {layer.value ?? "Type something"}
                    </div>
                  </foreignObject>
                  {/* text remains part of the note hit target */}
                  <text
                    x={layer.x + 12}
                    y={layer.y + 26}
                    fill="transparent"
                    fontSize={16}
                  >
                    {layer.value ?? "Type something"}
                  </text>
                </g>
              );
            }
            return (
              <rect
                key={layer.id}
                data-layer-id={layer.id}
                x={layer.x}
                y={layer.y}
                width={layer.width}
                height={layer.height}
                rx={4}
                fill={fill}
                fillOpacity={Number(layer.fillOpacity ?? 0.28)}
                stroke={String(layer.strokeColor ?? fill)}
                strokeWidth={Number(layer.strokeWidth ?? 2)}
              />
            );
          })}

          {selectedLayers.map((layer) => {
            const bounds = layerBounds(layer);
            return (
              <g key={`selection-${layer.id}`}>
                <rect
                  x={bounds.x - 4 / camera.scale}
                  y={bounds.y - 4 / camera.scale}
                  width={bounds.width + 8 / camera.scale}
                  height={bounds.height + 8 / camera.scale}
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth={1.5 / camera.scale}
                  strokeDasharray={`${4 / camera.scale} ${3 / camera.scale}`}
                  pointerEvents="none"
                />
                {selectedIds.length === 1 &&
                  (["nw", "ne", "sw", "se"] as const).map((corner) => (
                    <rect
                      key={corner}
                      data-resize-id={layer.id}
                      data-resize-corner={corner}
                      x={
                        bounds.x +
                        (corner.includes("e")
                          ? bounds.width
                          : -10 / camera.scale)
                      }
                      y={
                        bounds.y +
                        (corner.includes("s")
                          ? bounds.height
                          : -10 / camera.scale)
                      }
                      width={10 / camera.scale}
                      height={10 / camera.scale}
                      rx={2 / camera.scale}
                      fill="white"
                      stroke="#3b82f6"
                      strokeWidth={1.5 / camera.scale}
                      className="cursor-nwse-resize"
                    />
                  ))}
              </g>
            );
          })}

          {mode.mode === "SelectionNet" && (
            <rect
              x={box?.x}
              y={box?.y}
              width={box?.width}
              height={box?.height}
              fill="rgb(59 130 246 / 0.1)"
              stroke="#3b82f6"
              strokeWidth={1 / camera.scale}
              strokeDasharray={`${4 / camera.scale} ${3 / camera.scale}`}
              pointerEvents="none"
            />
          )}

          {mode.mode === "Inserting" &&
            box &&
            (mode.layerType === "ellipse" ? (
              <ellipse
                cx={box.x + box.width / 2}
                cy={box.y + box.height / 2}
                rx={Math.max(12, box.width / 2)}
                ry={Math.max(12, box.height / 2)}
                fill="rgb(96 165 250 / 0.2)"
                stroke="#3b82f6"
                strokeWidth={1.5 / camera.scale}
                pointerEvents="none"
              />
            ) : (
              <rect
                x={box.x}
                y={box.y}
                width={Math.max(24, box.width)}
                height={Math.max(24, box.height)}
                rx={4}
                fill="rgb(96 165 250 / 0.2)"
                stroke="#3b82f6"
                strokeWidth={1.5 / camera.scale}
                pointerEvents="none"
              />
            ))}

          {mode.mode === "Pencil" && mode.points.length > 1 && (
            <polyline
              points={mode.points.map(({ x, y }) => `${x},${y}`).join(" ")}
              fill="none"
              stroke={penColor}
              strokeWidth={penWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}
        </g>
      </svg>

      {tool === "eraser" && eraserPosition && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-40 rounded-full border-2 border-slate-700 bg-white/25 shadow-sm"
          style={{
            left: eraserPosition.x - 14,
            top: eraserPosition.y - 14,
            width: 28,
            height: 28,
          }}
        />
      )}

      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {others.map((other) => {
          const point = other.presence.cursor;
          if (!point) return null;
          const color = rgbToCss(other.presence.color);
          return (
            <div
              key={other.connectionId}
              className="absolute flex items-start gap-1.5 transition-[left,top] duration-75"
              style={{
                left: camera.x + point.x * camera.scale,
                top: camera.y + point.y * camera.scale,
                color,
              }}
            >
              <svg
                width="18"
                height="22"
                viewBox="0 0 18 22"
                aria-hidden="true"
              >
                <path
                  d="M1 1v17l4.4-4.2 3.1 6.2 2.3-1.2-3.1-6.1H14L1 1Z"
                  fill={color}
                  stroke="white"
                  strokeWidth="1.2"
                />
              </svg>
              <span
                className="mt-4 rounded-full px-2 py-0.5 text-[11px] font-medium text-white shadow-sm"
                style={{ backgroundColor: color }}
              >
                {other.info.name || "Teammate"}
              </span>
            </div>
          );
        })}
      </div>
    </main>
  );
}
