"use client";

import {
  Circle,
  Eraser,
  MousePointer2,
  Pencil,
  Redo2,
  Square,
  StickyNote,
  Type,
  Undo2,
} from "lucide-react";

import type { Tool } from "@/lib/canvas";
import { ToolButton } from "./tool-button";
import { Skeleton } from "@/components/ui/skeleton";

interface ToolbarProps {
  activeTool: Tool;
  onToolChange: (tool: Tool) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onEraser: () => void;
  penColor: string;
  penWidth: number;
  onPenColorChange: (color: string) => void;
  onPenWidthChange: (width: number) => void;
}

const tools: {
  tool: Tool;
  label: string;
  icon: typeof MousePointer2;
  shortcut: string;
}[] = [
  { tool: "select", label: "Select", icon: MousePointer2, shortcut: "V" },
  { tool: "text", label: "Text", icon: Type, shortcut: "T" },
  { tool: "note", label: "Sticky note", icon: StickyNote, shortcut: "N" },
  { tool: "rectangle", label: "Rectangle", icon: Square, shortcut: "R" },
  { tool: "ellipse", label: "Circle", icon: Circle, shortcut: "O" },
  { tool: "pen", label: "Pen", icon: Pencil, shortcut: "P" },
  { tool: "eraser", label: "Eraser", icon: Eraser, shortcut: "E" },
];

export function Toolbar({
  activeTool,
  onToolChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onEraser,
  penColor,
  penWidth,
  onPenColorChange,
  onPenWidthChange,
}: ToolbarProps) {
  return (
    <aside
      aria-label="Canvas tools"
      className="absolute left-2 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-1 rounded-xl border bg-white/95 p-1.5 shadow-lg backdrop-blur-md sm:left-3 dark:border-slate-700 dark:bg-slate-900/95"
    >
      {tools.map(({ tool, label, icon, shortcut }) => (
        <ToolButton
          key={tool}
          label={label}
          icon={icon}
          shortcut={shortcut}
          selected={activeTool === tool}
          onClick={() => (tool === "eraser" ? onEraser() : onToolChange(tool))}
        />
      ))}

      {activeTool === "pen" && (
        <div className="absolute left-full top-48 ml-2 flex w-48 flex-col gap-3 rounded-xl border bg-white p-3 text-xs shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <label className="flex items-center justify-between">
            Stroke color
            <input
              type="color"
              value={penColor}
              onChange={(e) => onPenColorChange(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-2">
            Thickness: {penWidth}px
            <input
              type="range"
              min={1}
              max={24}
              value={penWidth}
              onChange={(e) => onPenWidthChange(Number(e.target.value))}
            />
          </label>
        </div>
      )}

      <div className="mx-1 my-1 h-px bg-slate-200 dark:bg-slate-700" />
      <ToolButton
        label="Undo"
        icon={Undo2}
        shortcut="Ctrl/⌘ Z"
        disabled={!canUndo}
        onClick={onUndo}
      />
      <ToolButton
        label="Redo"
        icon={Redo2}
        shortcut="Ctrl/⌘ Shift Z"
        disabled={!canRedo}
        onClick={onRedo}
      />
    </aside>
  );
}

Toolbar.Skeleton = function ToolbarSkeleton() {
  return (
    <div className="absolute left-2 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-1 rounded-xl border bg-background/90 p-1.5 shadow-md sm:left-3">
      {Array.from({ length: 9 }, (_, index) => (
        <Skeleton key={index} className="size-10 rounded-lg" />
      ))}
    </div>
  );
};
