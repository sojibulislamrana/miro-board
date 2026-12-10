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

function layerBounds(layer: CanvasLayer) {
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

function intersects(a: ReturnType<typeof normalizedBox>, b: ReturnType<typeof normalizedBox>) {
  return a.x <= b.x + b.width && a.x + a.width >= b.x &&
    a.y <= b.y + b.height && a.y + a.height >= b.y;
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
      let index = -1;
      for (let currentIndex = 0; currentIndex < liveLayers.length; currentIndex++) {
        if (liveLayers.get(currentIndex)?.get("id") === layerId) {
          index = currentIndex;
          break;
        }
      }
      if (index >= 0) liveLayers.get(index)?.update(updates);
    },
    [],
  );

  const deleteLayers = useMutation(({ storage }, ids: string[]) => {
    const liveLayers = storage.get("layers");
    for (const id of ids) {
      let index = -1;
      for (let currentIndex = 0; currentIndex < liveLayers.length; currentIndex++) {
        if (liveLayers.get(currentIndex)?.get("id") === id) {
          index = currentIndex;
          break;
        }
      }
      if (index >= 0) liveLayers.delete(index);
    }
  }, []);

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
    addLayer({ ...layer, id });
    setSelectedIds([id]);
  };

  const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);

    const origin = screenToWorld(event.clientX, event.clientY);
    const target = event.target as Element;
    const layerId = target.closest("[data-layer-id]")?.getAttribute("data-layer-id") ?? null;
    const resizeId = target.closest("[data-resize-id]")?.getAttribute("data-resize-id") ?? null;
    setMode({ mode: "Pressing", origin });

    if (spacePressedRef.current) {
      setMode({
        mode: "Panning",
        origin: { x: event.clientX, y: event.clientY },
        camera: { ...camera },
      });
      return;
    }

    if (tool === "select" && resizeId) {
      const layer = layers.find((item) => item.id === resizeId);
      if (!layer) return;
      pause();
      setMode({
        mode: "Resizing",
        origin,
        layerId: resizeId,
        initial: { width: layer.width, height: layer.height },
      });
      return;
    }

    if (tool === "select" && layerId) {
      const clickedLayer = layers.find((item) => item.id === layerId);
      if (!clickedLayer) return;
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
      createLayer({
        type: isNote ? "note" : "text",
        x: origin.x,
        y: origin.y,
        width: isNote ? 180 : 220,
        height: isNote ? 140 : 48,
        fill: isNote ? NOTE_FILL : [255, 255, 255],
        value: isNote ? "Note" : "Text",
      });
      setMode({ mode: "None" });
      return;
    }

    const layerType: LayerType = tool === "rectangle" ? "rectangle" : "ellipse";
    setMode({ mode: "Inserting", origin, current: origin, layerType });
  };

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const current = screenToWorld(event.clientX, event.clientY);
    updateCursor(current);

    if (mode.mode === "None" || mode.mode === "Pressing") return;

    if (mode.mode === "Panning") {
      setCamera({
        ...mode.camera,
        x: mode.camera.x + event.clientX - mode.origin.x,
        y: mode.camera.y + event.clientY - mode.origin.y,
      });
    } else if (mode.mode === "SelectionNet" || mode.mode === "Inserting") {
      setMode({ ...mode, current });
    } else if (mode.mode === "Translating") {
      const delta = { x: current.x - mode.origin.x, y: current.y - mode.origin.y };
      for (const initial of mode.initialPositions) {
        updateLayer(initial.id, {
          x: initial.x + delta.x,
          y: initial.y + delta.y,
        });
      }
    } else if (mode.mode === "Resizing") {
      updateLayer(mode.layerId, {
        width: Math.max(24, mode.initial.width + current.x - mode.origin.x),
        height: Math.max(24, mode.initial.height + current.y - mode.origin.y),
      });
    } else if (mode.mode === "Pencil") {
      const last = mode.points[mode.points.length - 1];
      if (last && Math.hypot(current.x - last.x, current.y - last.y) > 2 / camera.scale) {
        setMode({ mode: "Pencil", points: [...mode.points, current] });
      }
    }
  };

  const finishPointer = (event: React.PointerEvent<SVGSVGElement>) => {
    const current = screenToWorld(event.clientX, event.clientY);

    if (mode.mode === "Inserting") {
      const box = normalizedBox(mode.origin, current);
      const isClick = box.width < 8 && box.height < 8;
      const width = isClick ? 140 : Math.max(24, box.width);
      const height = isClick ? 90 : Math.max(24, box.height);
      createLayer({
        type: mode.layerType,
        x: isClick ? mode.origin.x : box.x,
        y: isClick ? mode.origin.y : box.y,
        width,
        height,
        fill: DEFAULT_FILL,
      });
    } else if (mode.mode === "Pencil" && mode.points.length > 1) {
      const xs = mode.points.map(({ x }) => x);
      const ys = mode.points.map(({ y }) => y);
      createLayer({
        type: "path",
        x: Math.min(...xs),
        y: Math.min(...ys),
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
        fill: DEFAULT_FILL,
        points: mode.points.map(({ x, y }) => [x, y]),
      });
    } else if (mode.mode === "SelectionNet") {
      const box = normalizedBox(mode.origin, current);
      const selected = layers
        .filter((layer) => intersects(box, layerBounds(layer)))
        .map((layer) => layer.id);
      setSelectedIds(selected);
    } else if (mode.mode === "Translating" || mode.mode === "Resizing") {
      resume();
    }

    setMode({ mode: "None" });
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleWheel = (event: React.WheelEvent<SVGSVGElement>) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const pointerX = event.clientX - rect.left;
    const pointerY = event.clientY - rect.top;
    const scale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, camera.scale * Math.exp(-event.deltaY * 0.001)));
    const worldX = (pointerX - camera.x) / camera.scale;
    const worldY = (pointerY - camera.y) / camera.scale;

    setCamera({
      scale,
      x: pointerX - worldX * scale,
      y: pointerY - worldY * scale,
    });
  };

  const changeTool = (nextTool: Tool) => {
    setTool(nextTool);
    setMode({ mode: "None" });
  };

  useEffect(() => {
    const isTyping = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      (target.isContentEditable || ["INPUT", "TEXTAREA"].includes(target.tagName));

    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;

      if (event.code === "Space") {
        event.preventDefault();
        spacePressedRef.current = true;
        setSpacePressed(true);
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        if (selectedIds.length) {
          event.preventDefault();
          deleteLayers(selectedIds);
          setSelectedIds([]);
        }
        return;
      }

      const shortcuts: Record<string, Tool> = {
        v: "select",
        t: "text",
        n: "note",
        r: "rectangle",
        o: "ellipse",
        p: "pen",
      };
      const nextTool = shortcuts[event.key.toLowerCase()];
      if (nextTool) changeTool(nextTool);
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        spacePressedRef.current = false;
        setSpacePressed(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      if (cursorFrame.current !== null) window.cancelAnimationFrame(cursorFrame.current);
    };
  }, [deleteLayers, redo, selectedIds, undo]);

  if (board === undefined) {
    return <main className="p-5 text-sm text-muted-foreground">Loading board…</main>;
  }

  if (!board) {
    return <main className="p-5 text-sm text-muted-foreground">Board not found.</main>;
  }

  const selectedLayers = layers.filter((layer) => selectedIds.includes(layer.id));
  const box = mode.mode === "SelectionNet" || mode.mode === "Inserting"
    ? normalizedBox(mode.origin, mode.current)
    : null;
  const cursor = spacePressed
    ? mode.mode === "Panning" ? "grabbing" : "grab"
    : tool === "select" ? "default" : "crosshair";

  return (
    <main
      className="fixed inset-0 overflow-hidden bg-[#fbfaf6] touch-none dark:bg-[#111827]"
      style={{
        backgroundImage: "radial-gradient(circle, rgba(100, 116, 139, 0.28) 1px, transparent 1.25px)",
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
      />

      <svg
        ref={svgRef}
        className="absolute inset-0 size-full touch-none"
        style={{ cursor }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onPointerLeave={() => updateCursor(null)}
        onWheel={handleWheel}
        onDoubleClick={(event) => {
          const layerId = (event.target as Element).closest("[data-layer-id]")?.getAttribute("data-layer-id");
          const layer = layers.find((item) => item.id === layerId);
          if (layer && (layer.type === "text" || layer.type === "note")) {
            const value = window.prompt("Edit text", layer.value ?? "");
            if (value !== null) updateLayer(layer.id, { value });
          }
        }}
      >
        <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`}>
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
                  fillOpacity={0.28}
                  stroke={fill}
                  strokeWidth={2}
                />
              );
            }
            if (layer.type === "path") {
              return (
                <polyline
                  key={layer.id}
                  data-layer-id={layer.id}
                  points={(layer.points ?? []).map(([x, y]) => `${x},${y}`).join(" ")}
                  fill="none"
                  stroke={fill}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            }
            if (layer.type === "text") {
              return (
                <text
                  key={layer.id}
                  data-layer-id={layer.id}
                  x={layer.x}
                  y={layer.y + 28}
                  fill={textColor}
                  fontSize={22}
                  fontFamily="Inter, sans-serif"
                >
                  {layer.value ?? "Text"}
                </text>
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
                  <text x={layer.x + 12} y={layer.y + 26} fill={textColor} fontSize={16}>
                    {layer.value ?? "Note"}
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
                fillOpacity={0.28}
                stroke={fill}
                strokeWidth={2}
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
                {selectedIds.length === 1 && (
                  <rect
                    data-resize-id={layer.id}
                    x={bounds.x + bounds.width - 5 / camera.scale}
                    y={bounds.y + bounds.height - 5 / camera.scale}
                    width={10 / camera.scale}
                    height={10 / camera.scale}
                    rx={2 / camera.scale}
                    fill="white"
                    stroke="#3b82f6"
                    strokeWidth={1.5 / camera.scale}
                    className="cursor-nwse-resize"
                  />
                )}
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

          {mode.mode === "Inserting" && box && (
            mode.layerType === "ellipse" ? (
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
            )
          )}

          {mode.mode === "Pencil" && mode.points.length > 1 && (
            <polyline
              points={mode.points.map(({ x, y }) => `${x},${y}`).join(" ")}
              fill="none"
              stroke="#2563eb"
              strokeWidth={4 / camera.scale}
              strokeLinecap="round"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}
        </g>
      </svg>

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
              <svg width="18" height="22" viewBox="0 0 18 22" aria-hidden="true">
                <path d="M1 1v17l4.4-4.2 3.1 6.2 2.3-1.2-3.1-6.1H14L1 1Z" fill={color} stroke="white" strokeWidth="1.2" />
              </svg>
              <span className="mt-4 rounded-full px-2 py-0.5 text-[11px] font-medium text-white shadow-sm" style={{ backgroundColor: color }}>
                {other.info.name || "Teammate"}
              </span>
            </div>
          );
        })}
      </div>
    </main>
  );
}
