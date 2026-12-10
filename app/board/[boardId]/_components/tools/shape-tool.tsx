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

export function PresetColorPicker({
  value,
  onChange,
  label = "Fill color",
}: {
  value: string;
  onChange: (color: string) => void;
  label?: string;
}) {
  return (
    <div className="flex items-center gap-1" aria-label={label}>
      {PRESET_COLORS.map((color, index) => (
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
}: {
  onBringToFront: () => void;
  onSendToBack: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-0.5 border-l border-slate-200 pl-1.5">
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
      className="absolute z-30 flex w-max max-w-[580px] flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2.5 shadow-xl shadow-slate-900/10 backdrop-blur"
      style={{ ...position, maxWidth: "min(580px, calc(100vw - 16px))" }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-medium text-slate-500">Fill</span>
        <PresetColorPicker value={fill} onChange={(color) => updateLayer(layer.id, { fill: hexToRgb(color) })} />
      </div>
      <label className="flex flex-col gap-1 text-[10px] font-medium text-slate-500">
        Border
        <input aria-label="Shape border color" className="h-6 w-20 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5" type="color" value={String(layer.strokeColor ?? fill)} onChange={(event) => updateLayer(layer.id, { strokeColor: event.target.value })} />
      </label>
      <ModernSlider label="Width" value={Number(layer.strokeWidth ?? 2)} min={0} max={12} onChange={(value) => updateLayer(layer.id, { strokeWidth: value })} />
      <ModernSlider label="Opacity" value={Number(layer.fillOpacity ?? 1) * 100} min={0} max={100} onChange={(value) => updateLayer(layer.id, { fillOpacity: value / 100 })} />
      <LayerOrderActions onBringToFront={onBringToFront} onSendToBack={onSendToBack} onDelete={onDelete} />
    </div>
  );
}
