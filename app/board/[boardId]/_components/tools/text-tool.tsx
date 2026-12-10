"use client";

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { Lson } from "@liveblocks/client";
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

export type RichTextRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  fontSize?: number;
  fontFamily?: string;
  textColor?: string;
  highlightColor?: string;
};

function readRichText(layer: { richText?: unknown; value?: unknown }): RichTextRun[] {
  if (Array.isArray(layer.richText)) {
    return layer.richText.filter((run): run is RichTextRun => Boolean(run && typeof run === "object" && typeof (run as RichTextRun).text === "string"));
  }
  const text = String(layer.value ?? "");
  return text ? [{ text }] : [];
}

function runsPlainText(runs: RichTextRun[]) {
  return runs.map((run) => run.text).join("");
}

function editorRuns(editor: HTMLElement, scale: number): RichTextRun[] {
  const runs: RichTextRun[] = [];
  const append = (text: string, style: Partial<RichTextRun>) => {
    if (!text) return;
    const previous = runs[runs.length - 1];
    if (previous && Object.keys(style).every((key) => previous[key as keyof RichTextRun] === style[key as keyof RichTextRun]) && Object.keys(previous).every((key) => key === "text" || previous[key as keyof RichTextRun] === style[key as keyof RichTextRun])) previous.text += text;
    else runs.push({ text, ...style });
  };
  const visit = (node: Node, inherited: Partial<RichTextRun> = {}) => {
    if (node.nodeType === Node.TEXT_NODE) {
      append(node.textContent ?? "", inherited);
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    const style: Partial<RichTextRun> = { ...inherited };
    const computed = node.style;
    if (node.tagName === "B" || node.tagName === "STRONG" || computed.fontWeight === "bold" || Number(computed.fontWeight) >= 600) style.bold = true;
    else if (computed.fontWeight === "normal") style.bold = false;
    if (node.tagName === "I" || node.tagName === "EM" || computed.fontStyle === "italic") style.italic = true;
    else if (computed.fontStyle === "normal") style.italic = false;
    if (node.tagName === "U" || computed.textDecoration.includes("underline")) style.underline = true;
    if (node.dataset.richFontSize) style.fontSize = Number(node.dataset.richFontSize);
    else if (computed.fontSize) style.fontSize = Number.parseFloat(computed.fontSize) / scale;
    if (computed.fontFamily) style.fontFamily = computed.fontFamily;
    if (computed.color && computed.color !== "rgb(30, 41, 59)") style.textColor = computed.color;
    if (computed.backgroundColor && computed.backgroundColor !== "rgba(0, 0, 0, 0)" && computed.backgroundColor !== "transparent") style.highlightColor = computed.backgroundColor;
    if (node.tagName === "BR") {
      if (node.parentElement !== editor && node.parentElement?.childNodes.length === 1) return;
      append("\n", inherited);
      return;
    }
    const block = node.tagName === "DIV" || node.tagName === "P";
    if (block && runs.length && !runs[runs.length - 1].text.endsWith("\n")) append("\n", inherited);
    node.childNodes.forEach((child) => visit(child, style));
  };
  editor.childNodes.forEach((node) => visit(node));
  return runs;
}

function initializeEditor(editor: HTMLElement, runs: RichTextRun[], scale: number) {
  editor.replaceChildren();
  for (const run of runs) {
    const chunks = run.text.split("\n");
    chunks.forEach((chunk, index) => {
      if (chunk) {
        const span = document.createElement("span");
        if (run.bold !== undefined) span.style.fontWeight = run.bold ? "bold" : "normal";
        if (run.italic !== undefined) span.style.fontStyle = run.italic ? "italic" : "normal";
        if (run.underline) span.style.textDecoration = "underline";
        if (run.fontSize) {
          span.dataset.richFontSize = String(run.fontSize);
          span.style.fontSize = `${run.fontSize * scale}px`;
        }
        if (run.fontFamily) span.style.fontFamily = run.fontFamily;
        if (run.textColor) span.style.color = run.textColor;
        if (run.highlightColor) span.style.backgroundColor = run.highlightColor;
        span.textContent = chunk;
        editor.append(span);
      }
      if (index < chunks.length - 1) editor.append(document.createElement("br"));
    });
  }
}

function removeOverriddenFormatting(fragment: DocumentFragment, style: CSSProperties) {
  const elements = [...fragment.children, ...fragment.querySelectorAll("*")];
  for (const element of elements) {
    if (!(element instanceof HTMLElement)) continue;
    if (style.fontWeight !== undefined) element.style.removeProperty("font-weight");
    if (style.fontStyle !== undefined) element.style.removeProperty("font-style");
    if (style.fontSize !== undefined) {
      element.style.removeProperty("font-size");
      delete element.dataset.richFontSize;
    }
    if (style.fontFamily !== undefined) element.style.removeProperty("font-family");
    if (style.color !== undefined) element.style.removeProperty("color");
    if (style.backgroundColor !== undefined) element.style.removeProperty("background-color");
    if (style.textDecoration !== undefined) element.style.removeProperty("text-decoration");
    const semanticTag = (style.fontWeight !== undefined && ["B", "STRONG"].includes(element.tagName)) ||
      (style.fontStyle !== undefined && ["I", "EM"].includes(element.tagName)) ||
      (style.textDecoration !== undefined && element.tagName === "U");
    if (semanticTag) {
      const replacement = document.createElement("span");
      replacement.style.cssText = element.style.cssText;
      while (element.firstChild) replacement.append(element.firstChild);
      element.replaceWith(replacement);
    }
  }
}

export function RichTextContent({ layer }: { layer: EditableLayer }) {
  const runs = readRichText(layer);
  if (!runs.length) return <>{layer.value ?? "Type something"}</>;
  return <>{runs.map((run, index) => (
    <span
      key={`${index}-${run.text}`}
      style={{
        fontWeight: run.bold === undefined ? undefined : run.bold ? "bold" : "normal",
        fontStyle: run.italic === undefined ? undefined : run.italic ? "italic" : "normal",
        textDecoration: run.underline ? "underline" : undefined,
        fontSize: run.fontSize,
        fontFamily: run.fontFamily,
        color: run.textColor,
        backgroundColor: run.highlightColor,
        boxDecorationBreak: "clone",
        WebkitBoxDecorationBreak: "clone",
      }}
    >{run.text}</span>
  ))}</>;
}

type TextMutation = (id: string, updates: Partial<CanvasLayer>) => void;
type TextDelete = (ids: string[]) => void;

export function useTextTool(
  layers: readonly { id: string; type: LayerType; value?: string; richText?: unknown }[],
  updateLayer: TextMutation,
  deleteLayers: TextDelete,
  selectLayer: (id: string) => void,
  scale = 1,
) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [draftRichText, setDraftRichText] = useState<RichTextRun[]>([]);
  const editorRef = useRef<HTMLDivElement>(null);
  const selectionRef = useRef<Range | null>(null);

  const beginEditing = (layer: { id: string; value?: string; richText?: unknown }) => {
    selectionRef.current = null;
    selectLayer(layer.id);
    setEditingId(layer.id);
    setDraftText(layer.value === "Type something" ? "" : (layer.value ?? ""));
    setDraftRichText(layer.value === "Type something" ? [] : readRichText(layer));
  };

  const beginNew = (id: string) => {
    selectionRef.current = null;
    selectLayer(id);
    setEditingId(id);
    setDraftText("");
    setDraftRichText([]);
  };

  const finishEditing = (cancel = false) => {
    if (!editingId) return;
    const layer = layers.find((item) => item.id === editingId);
    const value = draftText.trim();
    if (layer) {
      if (!cancel && value) updateLayer(layer.id, { value, richText: draftRichText as unknown as Lson });
      else if (
        !cancel &&
        !value &&
        layer.type === "text" &&
        layer.value === "Type something"
      ) deleteLayers([layer.id]);
    }
    setEditingId(null);
  };

  const handleEditorInput = () => {
    const editor = editorRef.current;
    if (!editor) return;
    const runs = editorRuns(editor, scale);
    setDraftRichText(runs);
    setDraftText(runsPlainText(runs));
  };

  const captureSelection = () => {
    const selection = window.getSelection();
    const editor = editorRef.current;
    if (selection?.rangeCount && editor?.contains(selection.anchorNode)) selectionRef.current = selection.getRangeAt(0).cloneRange();
  };

  const applyInlineFormat = (style: CSSProperties, fallback: Partial<CanvasLayer>) => {
    const editor = editorRef.current;
    const saved = selectionRef.current;
    if (editor && saved && !saved.collapsed && editor.contains(saved.commonAncestorContainer)) {
      const wrapper = document.createElement("span");
      const inlineStyle = { ...style };
      const parent = saved.startContainer instanceof Element ? saved.startContainer : saved.startContainer.parentElement;
      if (inlineStyle.fontWeight === "bold" && parent && (parent.closest("b,strong") || Number.parseInt(getComputedStyle(parent).fontWeight, 10) >= 600)) inlineStyle.fontWeight = "normal";
      if (inlineStyle.fontStyle === "italic" && parent && (parent.closest("i,em") || getComputedStyle(parent).fontStyle === "italic")) inlineStyle.fontStyle = "normal";
      Object.assign(wrapper.style, inlineStyle);
      if (typeof style.fontSize === "string") wrapper.dataset.richFontSize = String(Number.parseFloat(style.fontSize) / scale);
      const contents = saved.extractContents();
      removeOverriddenFormatting(contents, inlineStyle);
      wrapper.append(contents);
      saved.insertNode(wrapper);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      const next = document.createRange();
      next.selectNodeContents(wrapper);
      selection?.addRange(next);
      selectionRef.current = next.cloneRange();
      handleEditorInput();
      const formattedRuns = editorRuns(editor, scale);
      if (editingId) {
        updateLayer(editingId, {
          value: runsPlainText(formattedRuns),
          richText: formattedRuns as unknown as Lson,
        });
      }
      return;
    }
    if (editingId) updateLayer(editingId, fallback);
  };

  return {
    editingId,
    draftText,
    setDraftText,
    draftRichText,
    editorRef,
    handleEditorInput,
    captureSelection,
    applyInlineFormat,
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
          color: String(layer.textColor ?? "#1e293b"),
          opacity: editing ? 0 : 1,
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
          <RichTextContent layer={layer} />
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
        <RichTextContent layer={layer} />
      </div>
    </foreignObject>
  );
}

export function TextEditorOverlay({
  layer,
  camera,
  richText,
  editorRef,
  onEditorInput,
  onCaptureSelection,
  onBlur,
  onKeyDown,
  onHeightChange,
}: {
  layer: EditableLayer;
  camera: Camera;
  richText: RichTextRun[];
  editorRef: RefObject<HTMLDivElement | null>;
  onEditorInput: () => void;
  onCaptureSelection: () => void;
  onBlur: (event: React.FocusEvent<HTMLDivElement>) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void;
  onHeightChange: (height: number) => void;
}) {
  const isShape = layer.type === "rectangle" || layer.type === "ellipse";
  const inset = layer.type === "note" ? 12 : 0;
  const fontSize = Number(layer.fontSize ?? (layer.type === "note" ? 16 : isShape ? 20 : 22));

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    initializeEditor(editor, richText, camera.scale);
    editor.focus();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    onCaptureSelection();
  // Initialize once when a different layer enters edit mode.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer.id]);

  useEffect(() => {
    editorRef.current?.querySelectorAll<HTMLElement>("[data-rich-font-size]").forEach((span) => {
      span.style.fontSize = `${Number(span.dataset.richFontSize) * camera.scale}px`;
    });
  }, [camera.scale, editorRef]);

  return (
    <div
      ref={editorRef}
      contentEditable
      suppressContentEditableWarning
      autoFocus
      aria-label="Edit canvas text"
      data-placeholder="Type something"
      onInput={(event) => {
        onEditorInput();
        const input = event.currentTarget;
        input.style.height = "auto";
        const height = Math.max(
          layer.height,
          input.scrollHeight / camera.scale + (layer.type === "note" ? 24 : 4),
        );
        input.style.height = `${height * camera.scale}px`;
        onHeightChange(height);
        onCaptureSelection();
      }}
      onKeyUp={onCaptureSelection}
      onMouseUp={onCaptureSelection}
      onTouchEnd={onCaptureSelection}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      className="absolute z-30 overflow-hidden whitespace-pre-wrap rounded-none border-0 bg-transparent p-0 text-slate-900 shadow-none outline-none ring-0 empty:before:content-[attr(data-placeholder)] empty:before:text-slate-500 focus:ring-0"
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
  applyInlineFormat,
  onCaptureSelection,
  onBringToFront,
  onSendToBack,
  onDelete,
}: {
  layer: EditableLayer;
  camera: Camera;
  updateLayer: TextMutation;
  applyInlineFormat?: (style: CSSProperties, fallback: Partial<CanvasLayer>) => void;
  onCaptureSelection?: () => void;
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
  const [fontFamilyValue, setFontFamilyValue] = useState(String(layer.fontFamily ?? "Inter, sans-serif"));
  const [fontSizeValue, setFontSizeValue] = useState(Math.round(Number(layer.fontSize ?? (layer.type === "note" ? 16 : 22))));
  const [textColorValue, setTextColorValue] = useState(String(layer.textColor ?? "#1e293b"));
  const [highlightColorValue, setHighlightColorValue] = useState(String(layer.highlightColor ?? "#fff176"));
  useEffect(() => {
    setFontFamilyValue(String(layer.fontFamily ?? "Inter, sans-serif"));
    setFontSizeValue(Math.round(Number(layer.fontSize ?? (layer.type === "note" ? 16 : 22))));
    setTextColorValue(String(layer.textColor ?? "#1e293b"));
    setHighlightColorValue(String(layer.highlightColor ?? "#fff176"));
  }, [layer.id, layer.fontFamily, layer.fontSize, layer.textColor, layer.highlightColor, layer.type]);
  const applyFormat = (style: CSSProperties, fallback: Partial<CanvasLayer>) => {
    if (applyInlineFormat) applyInlineFormat(style, fallback);
    else updateLayer(layer.id, fallback);
  };

  return (
    <div
      ref={ref}
      className={`absolute z-30 flex max-w-[calc(100vw-24px)] flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-xl shadow-slate-900/10 backdrop-blur ${layer.type === "note" ? "w-max flex-col items-stretch" : ""}`}
      style={position}
      onPointerDown={(event) => {
        onCaptureSelection?.();
        event.stopPropagation();
      }}
      data-text-toolbar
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
            <input aria-label="Text color" className="absolute inset-0 size-full cursor-pointer opacity-0" type="color" value={textColorValue} onChange={(event) => { setTextColorValue(event.target.value); applyFormat({ color: event.target.value }, { textColor: event.target.value }); }} />
            <Type size={17} aria-hidden="true" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1 h-1 w-4 rounded-full" style={{ backgroundColor: textColorValue }} />
          </label>
          <label className="relative grid size-8 cursor-pointer place-items-center rounded-lg text-amber-700 hover:bg-amber-50" title="Text highlight color">
            <span className="sr-only">Text highlight color</span>
            <input aria-label="Text highlight color" className="absolute inset-0 size-full cursor-pointer opacity-0" type="color" value={highlightColorValue} onChange={(event) => { setHighlightColorValue(event.target.value); applyFormat({ backgroundColor: event.target.value }, { highlightColor: event.target.value }); }} />
            <Highlighter size={17} aria-hidden="true" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1 h-1 w-4 rounded-full" style={{ backgroundColor: highlightColorValue }} />
          </label>
        </div>
      )}
      <div className={layer.type === "note" ? "flex w-full items-center gap-1.5" : "contents"}>
      <div className="flex items-center gap-1.5 rounded-xl border-r border-slate-200 pr-2" role="group" aria-label="Text style">
        <select
          aria-label="Font family"
          className="h-8 w-40 rounded-lg border border-slate-200 px-2 text-xs"
          value={fontFamilyValue}
          onChange={(event) => { setFontFamilyValue(event.target.value); applyFormat({ fontFamily: event.target.value }, { fontFamily: event.target.value }); }}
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
          value={fontSizeValue}
          onChange={(event) => {
            const fontSize = Math.max(8, Number(event.target.value));
            setFontSizeValue(fontSize);
            applyFormat({ fontSize: `${fontSize * camera.scale}px` }, { fontSize });
          }}
        />
      </div>
      {layer.type !== "note" && (
        <div className="flex items-center gap-1 rounded-xl border-r border-slate-200 pr-2" role="group" aria-label="Text colors">
          <label className="relative grid size-8 cursor-pointer place-items-center rounded-lg text-slate-700 hover:bg-slate-100" title="Text color">
            <span className="sr-only">Text color</span>
            <input aria-label="Text color" className="absolute inset-0 size-full cursor-pointer opacity-0" type="color" value={textColorValue} onChange={(event) => { setTextColorValue(event.target.value); applyFormat({ color: event.target.value }, { textColor: event.target.value }); }} />
            <Type size={17} aria-hidden="true" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1 h-1 w-4 rounded-full" style={{ backgroundColor: textColorValue }} />
          </label>
          <label className="relative grid size-8 cursor-pointer place-items-center rounded-lg text-amber-700 hover:bg-amber-50" title="Text highlight color">
            <span className="sr-only">Text highlight color</span>
            <input aria-label="Text highlight color" className="absolute inset-0 size-full cursor-pointer opacity-0" type="color" value={highlightColorValue} onChange={(event) => { setHighlightColorValue(event.target.value); applyFormat({ backgroundColor: event.target.value }, { highlightColor: event.target.value }); }} />
            <Highlighter size={17} aria-hidden="true" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1 h-1 w-4 rounded-full" style={{ backgroundColor: highlightColorValue }} />
          </label>
        </div>
      )}
      <div className="flex items-center gap-1" role="group" aria-label="Text formatting">
      <button aria-label="Bold" className="rounded p-1.5 hover:bg-slate-100" onClick={() => applyFormat({ fontWeight: layer.bold ? "normal" : "bold" }, { bold: !layer.bold })}><Bold size={16} /></button>
      <button aria-label="Italic" className="rounded p-1.5 hover:bg-slate-100" onClick={() => applyFormat({ fontStyle: layer.italic ? "normal" : "italic" }, { italic: !layer.italic })}><Italic size={16} /></button>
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
