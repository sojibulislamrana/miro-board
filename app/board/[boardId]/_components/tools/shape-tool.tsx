"use client";

import { BringToFront, SendToBack, Trash2 } from "lucide-react";
import type { CanvasLayer, Camera } from "@/lib/canvas";
import { hexToRgb, rgbToHex } from "@/lib/canvas";
import { useFloatingToolbarPosition } from "./use-floating-toolbar-position";

export const PRESET_COLORS = [
  "#fde68a",
  "#fed7aa",
  "#fecaca",
  "#fbcfe8",
  "#ddd6fe",
  "#bfdbfe",
  "#a5f3fc",
  "#a7f3d0",
  "#d9f99d",
  "#ffffff",
];

const BORDER_PRESET_COLORS = [
  "#000000",
  "#374151",
  "#6b7280",
  "#1e3a8a",
  "#166534",
  "#7f1d1d",
  "#581c87",
  "#78350f",
  "#334155",
  "#52525b",
];

export function PresetColorPicker({
  value,
  onChange,
  label = "Fill color",
  colors = PRESET_COLORS,
}: {
  value: string;
  onChange: (color: string) => void;
  label?: string;
  colors?: readonly string[];
}) {
  return (
    <div className="flex items-center gap-1" aria-label={label}>
      {colors.map((color, index) => (
        <button
          key={color}
          type="button"
          aria-label={`${label} preset ${index + 1}`}
          title={`${label} preset ${index + 1}`}
          aria-pressed={value.toLowerCase() === color}
          className={`size-5 shrink-0 rounded-full border border-slate-300 transition-transform hover:scale-110 ${value.toLowerCase() === color ? "ring-2 ring-sky-500 ring-offset-1" : ""}`}
          style={{ backgroundColor: color }}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  );
}

export function LayerOrderActions({
  onBringToFront,
  onSendToBack,
  onDelete,
  orientation = "horizontal",
}: {
  onBringToFront: () => void;
  onSendToBack: () => void;
  onDelete: () => void;
  orientation?: "horizontal" | "vertical";
}) {
  return (
    <div className={`flex items-center gap-0.5 border-l border-slate-200 pl-1.5 ${orientation === "vertical" ? "h-full flex-col justify-center pl-2" : ""}`}>
      <button type="button" aria-label="Bring to front" title="Bring to front" className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100" onClick={onBringToFront}><BringToFront size={16} /></button>
      <button type="button" aria-label="Send to back" title="Send to back" className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100" onClick={onSendToBack}><SendToBack size={16} /></button>
      <button type="button" aria-label="Delete item" title="Delete item" className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50" onClick={onDelete}><Trash2 size={16} /></button>
    </div>
  );
}

function ModernSlider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const percent = ((value - min) / (max - min)) * 100;
  return (
    <label className="flex flex-col gap-1 text-[10px] font-medium text-slate-500">
      <span>{label} <span className="text-slate-700">{Math.round(value)}{label === "Opacity" ? "%" : "px"}</span></span>
      <input
        aria-label={label}
        className="board-style-slider"
        type="range"
        min={min}
        max={max}
        value={value}
        style={{ background: `linear-gradient(to right, #0ea5e9 ${percent}%, #e2e8f0 ${percent}%)` }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

export function ShapeFloatingToolbar({
  layer,
  camera,
  updateLayer,
  onBringToFront,
  onSendToBack,
  onDelete,
}: {
  layer: { id: string; x: number; y: number; width: number; height: number; fill: readonly [number, number, number]; strokeColor?: unknown; strokeWidth?: unknown; fillOpacity?: unknown };
  camera: Camera;
  updateLayer: (id: string, updates: Partial<CanvasLayer>) => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onDelete: () => void;
}) {
  const fill = rgbToHex(layer.fill);
  const anchorTop = camera.y + layer.y * camera.scale;
  const anchor = {
    left: camera.x + layer.x * camera.scale,
    top: anchorTop,
    bottom: anchorTop + layer.height * camera.scale,
  };
  const { ref, position } = useFloatingToolbarPosition(anchor, 8);
  return (
    <div
      ref={ref}
      className="absolute z-30 grid w-max max-w-[calc(100vw-16px)] grid-cols-[max-content_110px_auto] items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl shadow-slate-900/10 backdrop-blur"
      style={{ ...position, maxWidth: "min(580px, calc(100vw - 16px))" }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="w-11 text-[10px] font-semibold text-slate-500">Fill</span>
          <PresetColorPicker value={fill} label="Shape fill" onChange={(color) => updateLayer(layer.id, { fill: hexToRgb(color) })} />
          <input aria-label="Custom shape fill color" title="Custom fill color" className="size-6 shrink-0 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5" type="color" value={fill} onChange={(event) => updateLayer(layer.id, { fill: hexToRgb(event.target.value) })} />
        </div>
        <div className="flex items-center gap-2">
          <span className="w-11 text-[10px] font-semibold text-slate-500">Border</span>
          <PresetColorPicker value={String(layer.strokeColor ?? fill)} label="Shape border" colors={BORDER_PRESET_COLORS} onChange={(color) => updateLayer(layer.id, { strokeColor: color })} />
          <input aria-label="Custom shape border color" title="Custom border color" className="size-6 shrink-0 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5" type="color" value={String(layer.strokeColor ?? fill)} onChange={(event) => updateLayer(layer.id, { strokeColor: event.target.value })} />
        </div>
      </div>
      <div className="flex h-full flex-col justify-center gap-3 border-l border-slate-200 pl-3">
        <ModernSlider label="Width" value={Number(layer.strokeWidth ?? 2)} min={0} max={12} onChange={(value) => updateLayer(layer.id, { strokeWidth: value })} />
        <ModernSlider label="Opacity" value={Number(layer.fillOpacity ?? 1) * 100} min={0} max={100} onChange={(value) => updateLayer(layer.id, { fillOpacity: value / 100 })} />
      </div>
      <LayerOrderActions orientation="vertical" onBringToFront={onBringToFront} onSendToBack={onSendToBack} onDelete={onDelete} />
    </div>
  );
}
