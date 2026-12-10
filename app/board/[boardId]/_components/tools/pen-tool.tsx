"use client";

import { useState } from "react";
import type { CanvasLayer, Point } from "@/lib/canvas";
import { rgbToCss } from "@/lib/canvas";

export function usePenTool() {
  const [color, setColor] = useState("#2563eb");
  const [width, setWidth] = useState(4);
  const [points, setPoints] = useState<Point[] | null>(null);

  const beginStroke = (point: Point) => setPoints([point]);
  const addPoint = (point: Point, minDistance: number) => {
    setPoints((current) => {
      if (!current?.length) return current;
      const last = current[current.length - 1];
      return Math.hypot(point.x - last.x, point.y - last.y) > minDistance
        ? [...current, point]
        : current;
    });
  };
  const finishStroke = () => {
    const finished = points;
    setPoints(null);
    return finished;
  };

  return { color, setColor, width, setWidth, points, beginStroke, addPoint, finishStroke };
}

export function createPenLayer(id: string, points: Point[], color: string, width: number): CanvasLayer {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const rgb: [number, number, number] = [1, 3, 5].map((index) =>
    Number.parseInt(color.slice(index, index + 2), 16),
  ) as [number, number, number];
  return {
    id,
    type: "path",
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(1, Math.max(...xs) - Math.min(...xs)),
    height: Math.max(1, Math.max(...ys) - Math.min(...ys)),
    fill: rgb,
    points: points.map(({ x, y }) => [x, y]),
    strokeWidth: width,
  };
}

export function PenStrokeLayer({
  points,
  color,
  width,
  id,
}: {
  points: readonly (readonly number[])[];
  color: string;
  width: number;
  id?: string;
}) {
  return (
    <polyline
      data-layer-id={id}
      points={points.map(([x, y]) => `${x},${y}`).join(" ")}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ filter: "drop-shadow(0 1.5px 1.5px rgb(15 23 42 / 0.2))" }}
    />
  );
}

export function PenStrokeFromLayer({
  layer,
}: {
  layer: { id: string; points?: readonly (readonly number[])[]; fill: readonly [number, number, number]; strokeWidth?: unknown };
}) {
  return (
    <PenStrokeLayer
      id={layer.id}
      points={layer.points ?? []}
      color={rgbToCss(layer.fill)}
      width={Number(layer.strokeWidth ?? 4)}
    />
  );
}

export function PenOptionsPanel({
  color,
  width,
  onColorChange,
  onWidthChange,
}: {
  color: string;
  width: number;
  onColorChange: (color: string) => void;
  onWidthChange: (width: number) => void;
}) {
  return (
    <div className="absolute left-full top-48 ml-2 flex w-48 flex-col gap-3 rounded-xl border bg-white p-3 text-xs shadow-xl dark:border-slate-700 dark:bg-slate-900">
      <label className="flex items-center justify-between">
        Stroke color
        <input aria-label="Stroke color" type="color" value={color} onChange={(event) => onColorChange(event.target.value)} />
      </label>
      <label className="flex flex-col gap-2">
        Thickness: {width}px
        <input aria-label="Pen thickness" type="range" min={1} max={24} value={width} onChange={(event) => onWidthChange(Number(event.target.value))} />
      </label>
    </div>
  );
}

export function EraserCursor({ position }: { position: Point }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-40 rounded-full border-2 border-slate-700 bg-white/25 shadow-sm"
      style={{ left: position.x - 14, top: position.y - 14, width: 28, height: 28 }}
    />
  );
}
