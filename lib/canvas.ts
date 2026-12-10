import type { Lson } from "@liveblocks/client";

export type RgbColor = [number, number, number];

export type Point = {
  x: number;
  y: number;
};

export type Camera = {
  x: number;
  y: number;
  scale: number;
};

export type Tool = "select" | "text" | "note" | "rectangle" | "ellipse" | "pen" | "eraser";

export type LayerType = "rectangle" | "ellipse" | "path" | "text" | "note";

export type CanvasLayer = {
  id: string;
  type: LayerType;
  x: number;
  y: number;
  width: number;
  height: number;
  fill: RgbColor;
  value?: string;
  points?: number[][];
} & Record<string, Lson | undefined>;

export type CanvasMode =
  | { mode: "None" }
  | { mode: "Pressing"; origin: Point }
  | { mode: "TextPress"; origin: Point; layerId: string; initial: Point }
  | { mode: "SelectionNet"; origin: Point; current: Point }
  | {
      mode: "Translating";
      origin: Point;
      layerIds: string[];
      initialPositions: { id: string; x: number; y: number }[];
    }
  | {
      mode: "Inserting";
      origin: Point;
      current: Point;
      layerType: LayerType;
    }
  | {
      mode: "Resizing";
      origin: Point;
      layerId: string;
      corner?: string;
      initial: { x: number; y: number; width: number; height: number; fontSize: number };
    }
  | { mode: "Panning"; origin: Point; camera: Camera };

export function getUserColor(id: string): RgbColor {
  let hash = 2166136261;
  for (const character of id) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }

  const hue = (hash >>> 0) % 360;
  const saturation = 0.72;
  const lightness = 0.52;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const hueSegment = hue / 60;
  const second = chroma * (1 - Math.abs((hueSegment % 2) - 1));
  const match = lightness - chroma / 2;

  let rgb: [number, number, number];
  if (hueSegment < 1) rgb = [chroma, second, 0];
  else if (hueSegment < 2) rgb = [second, chroma, 0];
  else if (hueSegment < 3) rgb = [0, chroma, second];
  else if (hueSegment < 4) rgb = [0, second, chroma];
  else if (hueSegment < 5) rgb = [second, 0, chroma];
  else rgb = [chroma, 0, second];

  return rgb.map((channel) => Math.round((channel + match) * 255)) as RgbColor;
}

export function rgbToCss([red, green, blue]: readonly [number, number, number]) {
  return `rgb(${red} ${green} ${blue})`;
}

export function rgbToHex([red, green, blue]: readonly [number, number, number]) {
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export function hexToRgb(hex: string): RgbColor {
  return [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16)) as RgbColor;
}
