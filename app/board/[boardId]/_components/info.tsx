"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, type RefObject } from "react";
import { toast } from "sonner";

import { Hint } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useApiMutation } from "@/hooks/use-api-mutation";
import { BoardCardActions } from "../../../(dashboard)/_components/board-card/actions";

interface InfoProps {
  boardId: Id<"boards">;
  boardTitle: string;
  orgId: string;
  svgRef: RefObject<SVGSVGElement | null>;
}

export function Info({ boardId, boardTitle, orgId, svgRef }: InfoProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(boardTitle);
  const skipBlurSave = useRef(false);
  const { mutate: renameBoard, pending } = useApiMutation(api.board.rename);

  const saveTitle = async () => {
    const nextTitle = draftTitle.trim();
    setEditing(false);

    if (!nextTitle) {
      setDraftTitle(boardTitle);
      toast.error("Board name cannot be empty");
      return;
    }
    if (nextTitle === boardTitle) return;

    const toastId = toast.loading("Renaming board…");
    try {
      await renameBoard({ boardId, title: nextTitle });
      toast.success("Board renamed", { id: toastId });
    } catch (error) {
      setDraftTitle(boardTitle);
      toast.error(error instanceof Error ? error.message : "Could not rename board", {
        id: toastId,
      });
    }
  };

  const cancelEdit = (input: HTMLInputElement) => {
    skipBlurSave.current = true;
    setDraftTitle(boardTitle);
    setEditing(false);
    input.blur();
    queueMicrotask(() => {
      skipBlurSave.current = false;
    });
  };

  return (
    <div className="absolute left-2 top-2 z-20 flex h-14 max-w-[calc(100%-4.5rem)] items-center gap-1.5 rounded-xl border border-white/80 bg-white/95 p-1.5 shadow-lg shadow-slate-900/10 backdrop-blur-md sm:left-3 sm:max-w-[calc(100%-7rem)] dark:border-white/80 dark:bg-white/95">
      <Hint label="Go to your boards">
        <Button
          type="button"
          variant="ghost"
          onClick={() => router.push("/")}
          aria-label="Go to your boards"
          className="h-12 shrink-0 gap-2 border-0 bg-transparent px-2 text-slate-800 shadow-none hover:bg-amber-50 dark:text-slate-800 dark:hover:bg-amber-50 sm:gap-3 sm:px-3"
        >
          <Image
            src="/logo.svg"
            alt=""
            width={62}
            height={40}
            className="shrink-0"
            priority
          />
          <span className="text-xl font-bold tracking-tight">Board</span>
        </Button>
      </Hint>

      <span className="shrink-0 text-lg text-slate-300 dark:text-slate-600" aria-hidden="true">
        |
      </span>

      <div className="min-w-0 flex-1 sm:flex-none">
        {editing ? (
          <Input
            autoFocus
            maxLength={80}
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            onBlur={() => {
              if (skipBlurSave.current) {
                skipBlurSave.current = false;
                return;
              }
              setEditing(false);
              if (!pending) void saveTitle();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              if (event.key === "Escape") {
                event.preventDefault();
                cancelEdit(event.currentTarget);
              }
            }}
            aria-label="Board name"
            className="h-auto min-w-0 max-w-[min(60vw,32rem)] border-transparent bg-transparent px-1.5 py-2 text-base leading-normal font-normal text-slate-700 shadow-none focus-visible:border-amber-300 focus-visible:ring-1 focus-visible:ring-amber-200"
            style={{
              width: `min(calc(${Math.max(1, draftTitle.length)}ch + 1.5rem), 60vw, 32rem)`,
            }}
          />
        ) : (
          <Hint label="Click to rename board">
            <button
              type="button"
              onClick={() => {
                setDraftTitle(boardTitle);
                setEditing(true);
              }}
              aria-label={`Rename board: ${boardTitle}`}
              className="block max-w-full truncate rounded-md px-1.5 py-2 text-left text-base font-normal text-slate-700 outline-none transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              {boardTitle}
            </button>
          </Hint>
        )}
      </div>

      <BoardCardActions
        boardId={boardId}
        title={boardTitle}
        orgId={orgId}
        svgRef={svgRef}
        triggerIcon="menu"
        boardStyle
        onDeleted={() => router.push("/")}
      />
    </div>
  );
}

Info.Skeleton = function InfoSkeleton() {
  return (
    <div className="absolute left-2 top-2 z-20 flex h-12 items-center gap-2 rounded-xl border border-white/80 bg-white/95 px-2.5 shadow-md sm:left-3">
      <Skeleton className="size-10 rounded-full" />
      <Skeleton className="h-5 w-16" />
      <Skeleton className="h-5 w-28" />
    </div>
  );
};
