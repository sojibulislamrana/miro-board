import type { CanvasLayer, Point } from "@/lib/canvas";
import type { EditableLayer } from "./text-tool";
import { rgbToCss } from "@/lib/canvas";

const NOTE_FILL: [number, number, number] = [254, 240, 138];

export function createStickyNoteLayer(id: string, point: Point): CanvasLayer {
  return {
    id,
    type: "note",
    x: point.x,
    y: point.y,
    width: 180,
    height: 140,
    fill: NOTE_FILL,
    value: "Type something",
  };
}

export function StickyNoteLayerView({
  layer,
  editing,
}: {
  layer: EditableLayer;
  editing: boolean;
}) {
  const fill = rgbToCss(layer.fill);
  return (
    <g data-layer-id={layer.id}>
      <rect
        x={layer.x}
        y={layer.y}
        width={layer.width}
        height={layer.height}
        rx={4}
        fill={fill}
        stroke="rgb(234 179 8 / 0.55)"
        strokeWidth={1}
        style={{ filter: "drop-shadow(0 2px 2px rgb(15 23 42 / 0.18))" }}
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
            color: editing ? "transparent" : String(layer.textColor ?? "#1e293b"),
            fontSize: Number(layer.fontSize ?? 16),
            fontFamily: String(layer.fontFamily ?? "Inter, sans-serif"),
            fontWeight: layer.bold ? "bold" : "normal",
            fontStyle: layer.italic ? "italic" : "normal",
            textAlign: layer.align === "center" || layer.align === "right" ? layer.align : "left",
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
            {layer.value ?? "Type something"}
          </span>
        </div>
      </foreignObject>
      <text x={layer.x + 12} y={layer.y + 26} fill="transparent" fontSize={16}>
        {layer.value ?? "Type something"}
      </text>
    </g>
  );
}
