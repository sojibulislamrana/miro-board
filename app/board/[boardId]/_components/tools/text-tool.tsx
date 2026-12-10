"use client";

import { useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Italic,
  Link2,
  Type,
} from "lucide-react";

import type { CanvasLayer, Camera, LayerType } from "@/lib/canvas";
import { hexToRgb, rgbToHex } from "@/lib/canvas";
import { LayerOrderActions, PresetColorPicker } from "./shape-tool";
import { useFloatingToolbarPosition } from "./use-floating-toolbar-position";

export type EditableLayer = {
  id: string;
  type: LayerType;
  x: number;
  y: number;
  width: number;
  height: number;
  value?: string;
  fontSize?: unknown;
  fontFamily?: unknown;
  textColor?: unknown;
  bold?: unknown;
  italic?: unknown;
  align?: unknown;
  link?: unknown;
  fill: readonly [number, number, number];
  [key: string]: unknown;
};

type TextMutation = (id: string, updates: Partial<CanvasLayer>) => void;
type TextDelete = (ids: string[]) => void;

export function useTextTool(
  layers: readonly { id: string; type: LayerType; value?: string }[],
  updateLayer: TextMutation,
  deleteLayers: TextDelete,
  selectLayer: (id: string) => void,
) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");

  const beginEditing = (layer: { id: string; value?: string }) => {
    selectLayer(layer.id);
    setEditingId(layer.id);
    setDraftText(layer.value === "Type something" ? "" : (layer.value ?? ""));
  };

  const beginNew = (id: string) => {
    selectLayer(id);
    setEditingId(id);
    setDraftText("");
  };

  const finishEditing = (cancel = false) => {
    if (!editingId) return;
    const layer = layers.find((item) => item.id === editingId);
    const value = draftText.trim();
    if (layer) {
      if (!cancel && value) updateLayer(layer.id, { value });
      else if (
        !cancel &&
        !value &&
        layer.type === "text" &&
        layer.value === "Type something"
      ) deleteLayers([layer.id]);
    }
    setEditingId(null);
  };

  return {
    editingId,
    draftText,
    setDraftText,
    beginEditing,
    beginNew,
    finishEditing,
  };
}

export function createTextLayer(id: string, point: { x: number; y: number }): CanvasLayer {
  return {
    id,
    type: "text",
    x: point.x,
    y: point.y,
    width: 220,
    height: 48,
    fill: [255, 255, 255],
    value: "Type something",
  };
}

export function TextLayerView({
  layer,
  editing,
}: {
  layer: EditableLayer;
  editing: boolean;
}) {
  return (
    <foreignObject
      data-layer-id={layer.id}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      style={{ overflow: "visible", cursor: "text" }}
    >
        <div
        style={{
          color: editing ? "transparent" : String(layer.textColor ?? "#1e293b"),
          fontSize: Number(layer.fontSize ?? 22),
          fontFamily: String(layer.fontFamily ?? "Inter, sans-serif"),
          fontWeight: layer.bold ? "bold" : "normal",
          fontStyle: layer.italic ? "italic" : "normal",
          textAlign: layer.align === "center" || layer.align === "right" ? layer.align : "left",
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          pointerEvents: "none",
        }}
        >
          <span
            style={{
              backgroundColor: String(layer.highlightColor ?? "transparent"),
              boxDecorationBreak: "clone",
              WebkitBoxDecorationBreak: "clone",
            }}
          >
            {layer.value ?? "Type something"}
          </span>
      </div>
    </foreignObject>
  );
}

export function ShapeTextLayerView({ layer }: { layer: EditableLayer }) {
  if (!layer.value) return null;
  return (
    <foreignObject
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      style={{ pointerEvents: "none" }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 8,
          boxSizing: "border-box",
          color: String(layer.textColor ?? "#1e293b"),
          fontSize: Number(layer.fontSize ?? 20),
          fontFamily: String(layer.fontFamily ?? "Inter, sans-serif"),
          fontWeight: layer.bold ? "bold" : "normal",
          fontStyle: layer.italic ? "italic" : "normal",
          textAlign: "center",
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
        }}
      >
        <span
          style={{
            backgroundColor: String(layer.highlightColor ?? "transparent"),
            boxDecorationBreak: "clone",
            WebkitBoxDecorationBreak: "clone",
          }}
        >
          {layer.value}
        </span>
      </div>
    </foreignObject>
  );
}

export function TextEditorOverlay({
  layer,
  camera,
  value,
  onChange,
  onBlur,
  onKeyDown,
  onHeightChange,
}: {
  layer: EditableLayer;
  camera: Camera;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onHeightChange: (height: number) => void;
}) {
  const isShape = layer.type === "rectangle" || layer.type === "ellipse";
  const inset = layer.type === "note" ? 12 : 0;
  const fontSize = Number(layer.fontSize ?? (layer.type === "note" ? 16 : isShape ? 20 : 22));

  return (
    <textarea
      autoFocus
      aria-label="Edit canvas text"
      value={value}
      placeholder="Type something"
      onChange={(event) => {
        onChange(event.target.value);
        const input = event.currentTarget;
        input.style.height = "auto";
        const height = Math.max(
          layer.height,
          input.scrollHeight / camera.scale + (layer.type === "note" ? 24 : 4),
        );
        input.style.height = `${height * camera.scale}px`;
        onHeightChange(height);
      }}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      className="absolute z-30 resize-none overflow-hidden rounded-none border-0 bg-transparent p-0 text-slate-900 shadow-none outline-none ring-0 placeholder:text-slate-500 focus:ring-0"
      style={{
        left: camera.x + (layer.x + inset) * camera.scale,
        top: camera.y + (layer.y + inset) * camera.scale,
        width: (layer.width - inset * 2) * camera.scale,
        height: (layer.height - inset * 2) * camera.scale,
        fontSize: fontSize * camera.scale,
        paddingTop: isShape
          ? Math.max(0, (layer.height - fontSize * 1.2) / 2) * camera.scale
          : undefined,
        fontFamily: String(layer.fontFamily ?? "Inter, sans-serif"),
        fontWeight: layer.bold ? "bold" : "normal",
        fontStyle: layer.italic ? "italic" : "normal",
        textAlign: isShape ? "center" : layer.align === "center" || layer.align === "right" ? layer.align : "left",
        color: String(layer.textColor ?? "#1e293b"),
        caretColor: String(layer.textColor ?? "#1e293b"),
      }}
    />
  );
}

export function TextFormattingToolbar({
  layer,
  camera,
  updateLayer,
  onBringToFront,
  onSendToBack,
  onDelete,
}: {
  layer: EditableLayer;
  camera: Camera;
  updateLayer: TextMutation;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onDelete: () => void;
}) {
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
      className={`absolute z-30 flex max-w-[calc(100vw-24px)] flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-xl shadow-slate-900/10 backdrop-blur ${layer.type === "note" ? "w-max flex-col items-stretch" : ""}`}
      style={position}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {layer.type === "note" && (
        <div className="flex w-full items-center gap-1.5 border-b border-slate-200 pb-1.5" role="group" aria-label="Sticky note and text colors">
          <PresetColorPicker
            label="Sticky note color"
            value={rgbToHex(layer.fill)}
            onChange={(color) => updateLayer(layer.id, { fill: hexToRgb(color) })}
          />
          <label className="relative grid size-8 cursor-pointer place-items-center rounded-lg text-amber-700 hover:bg-amber-50" title="Custom sticky note color">
            <span className="sr-only">Custom sticky note color</span>
            <input aria-label="Custom sticky note color" className="absolute inset-0 size-full cursor-pointer opacity-0" type="color" value={rgbToHex(layer.fill)} onChange={(event) => updateLayer(layer.id, { fill: hexToRgb(event.target.value) })} />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1 h-1 w-4 rounded-full" style={{ backgroundColor: rgbToHex(layer.fill) }} />
          </label>
          <span className="mx-1 h-6 border-l border-slate-200" />
          <label className="relative grid size-8 cursor-pointer place-items-center rounded-lg text-slate-700 hover:bg-slate-100" title="Text color">
            <span className="sr-only">Text color</span>
            <input aria-label="Text color" className="absolute inset-0 size-full cursor-pointer opacity-0" type="color" value={String(layer.textColor ?? "#1e293b")} onChange={(event) => updateLayer(layer.id, { textColor: event.target.value })} />
            <Type size={17} aria-hidden="true" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1 h-1 w-4 rounded-full" style={{ backgroundColor: String(layer.textColor ?? "#1e293b") }} />
          </label>
          <label className="relative grid size-8 cursor-pointer place-items-center rounded-lg text-amber-700 hover:bg-amber-50" title="Text highlight color">
            <span className="sr-only">Text highlight color</span>
            <input aria-label="Text highlight color" className="absolute inset-0 size-full cursor-pointer opacity-0" type="color" value={String(layer.highlightColor ?? "#fff176")} onChange={(event) => updateLayer(layer.id, { highlightColor: event.target.value })} />
            <Highlighter size={17} aria-hidden="true" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1 h-1 w-4 rounded-full" style={{ backgroundColor: String(layer.highlightColor ?? "#fff176") }} />
          </label>
        </div>
      )}
      <div className={layer.type === "note" ? "flex w-full items-center gap-1.5" : "contents"}>
      <div className="flex items-center gap-1.5 rounded-xl border-r border-slate-200 pr-2" role="group" aria-label="Text style">
        <select
          aria-label="Font family"
          className="h-8 w-40 rounded-lg border border-slate-200 px-2 text-xs"
          value={String(layer.fontFamily ?? "Inter, sans-serif")}
          onChange={(event) => updateLayer(layer.id, { fontFamily: event.target.value })}
        >
          <optgroup label="Sans serif">
            <option value="Inter, sans-serif">Inter</option>
            <option value="Arial, Helvetica, sans-serif">Arial</option>
            <option value="Verdana, sans-serif">Verdana</option>
            <option value="Tahoma, sans-serif">Tahoma</option>
            <option value="Trebuchet MS, sans-serif">Trebuchet</option>
          </optgroup>
          <optgroup label="Serif"><option value="Georgia, serif">Georgia</option><option value="Times New Roman, serif">Times New Roman</option></optgroup>
          <optgroup label="Monospace"><option value="monospace">Monospace</option><option value="Courier New, monospace">Courier New</option></optgroup>
          <optgroup label="Handwriting">
            <option value="Comic Sans MS, Segoe Print, cursive">Casual handwriting</option>
            <option value="Segoe Print, Bradley Hand, cursive">Handwritten print</option>
            <option value="Bradley Hand, Segoe Print, cursive">Handwritten</option>
            <option value="cursive">System cursive</option>
          </optgroup>
        </select>
        <input
          aria-label="Font size"
          title="Font size"
          className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs"
          type="number"
          min={8}
          max={160}
          value={Math.round(Number(layer.fontSize ?? (layer.type === "note" ? 16 : 22)))}
          onChange={(event) => updateLayer(layer.id, { fontSize: Math.max(8, Number(event.target.value)) })}
        />
      </div>
      {layer.type !== "note" && (
        <div className="flex items-center gap-1 rounded-xl border-r border-slate-200 pr-2" role="group" aria-label="Text colors">
          <label className="relative grid size-8 cursor-pointer place-items-center rounded-lg text-slate-700 hover:bg-slate-100" title="Text color">
            <span className="sr-only">Text color</span>
            <input aria-label="Text color" className="absolute inset-0 size-full cursor-pointer opacity-0" type="color" value={String(layer.textColor ?? "#1e293b")} onChange={(event) => updateLayer(layer.id, { textColor: event.target.value })} />
            <Type size={17} aria-hidden="true" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1 h-1 w-4 rounded-full" style={{ backgroundColor: String(layer.textColor ?? "#1e293b") }} />
          </label>
          <label className="relative grid size-8 cursor-pointer place-items-center rounded-lg text-amber-700 hover:bg-amber-50" title="Text highlight color">
            <span className="sr-only">Text highlight color</span>
            <input aria-label="Text highlight color" className="absolute inset-0 size-full cursor-pointer opacity-0" type="color" value={String(layer.highlightColor ?? "#fff176")} onChange={(event) => updateLayer(layer.id, { highlightColor: event.target.value })} />
            <Highlighter size={17} aria-hidden="true" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1 h-1 w-4 rounded-full" style={{ backgroundColor: String(layer.highlightColor ?? "#fff176") }} />
          </label>
        </div>
      )}
      <div className="flex items-center gap-1" role="group" aria-label="Text formatting">
      <button aria-label="Bold" className="rounded p-1.5 hover:bg-slate-100" onClick={() => updateLayer(layer.id, { bold: !layer.bold })}><Bold size={16} /></button>
      <button aria-label="Italic" className="rounded p-1.5 hover:bg-slate-100" onClick={() => updateLayer(layer.id, { italic: !layer.italic })}><Italic size={16} /></button>
      <button aria-label="Add link" className="rounded p-1.5 hover:bg-slate-100" onClick={() => { const link = window.prompt("Link URL", String(layer.link ?? "https://")); if (link !== null) updateLayer(layer.id, { link }); }}><Link2 size={16} /></button>
      <button aria-label="Align left" className="rounded p-1.5 hover:bg-slate-100" onClick={() => updateLayer(layer.id, { align: "left" })}><AlignLeft size={16} /></button>
      <button aria-label="Align center" className="rounded p-1.5 hover:bg-slate-100" onClick={() => updateLayer(layer.id, { align: "center" })}><AlignCenter size={16} /></button>
      <button aria-label="Align right" className="rounded p-1.5 hover:bg-slate-100" onClick={() => updateLayer(layer.id, { align: "right" })}><AlignRight size={16} /></button>
      </div>
      <LayerOrderActions
        onBringToFront={onBringToFront}
        onSendToBack={onSendToBack}
        onDelete={onDelete}
      />
      </div>
    </div>
  );
}
