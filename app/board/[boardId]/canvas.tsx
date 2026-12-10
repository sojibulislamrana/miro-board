"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useQuery } from "convex/react";
import { Info } from "./_components/info";
import { Participants } from "./_components/participant";
import { Toolbar } from "./_components/toolbar";

interface CanvasProps {
  boardId: string;
}

export function Canvas({ boardId }: CanvasProps) {
  const board = useQuery(api.boards.getById, {
    boardId: boardId as Id<"boards">,
  });

  if (board === undefined) {
    return (
      <main className="p-5 text-sm text-muted-foreground">Loading board…</main>
    );
  }

  if (!board) {
    return (
      <main className="p-5 text-sm text-muted-foreground">
        Board not found.
      </main>
    );
  }

  return (
    <main className="min-h-dvh p-5 sm:p-8 bg-neutral-100 touch-none">
      <Info boardId={board._id} boardTitle={board.title} />
      <Participants />
      <Toolbar />
    </main>
  );
}
