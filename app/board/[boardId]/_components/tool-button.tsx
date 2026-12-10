"use client";

import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Hint } from "@/components/hint";

interface ToolButtonProps {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  selected?: boolean;
  disabled?: boolean;
  shortcut?: string;
}

export function ToolButton({
  label,
  icon: Icon,
  onClick,
  selected = false,
  disabled = false,
  shortcut,
}: ToolButtonProps) {
  return (
    <Hint label={shortcut ? `${label} · ${shortcut}` : label} side="right" sideOffset={8}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={label}
        aria-pressed={selected}
        disabled={disabled}
        onClick={onClick}
        className={`size-10 rounded-lg transition-colors ${selected ? "bg-sky-100 text-sky-700 hover:bg-sky-100 dark:bg-sky-900/50 dark:text-sky-200 dark:hover:bg-sky-900/70" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"}`}
      >
        <Icon className="size-5" aria-hidden="true" />
      </Button>
    </Hint>
  );
}
