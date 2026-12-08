"use client";

import { Plus } from "lucide-react";
import { CreateBoardDialog } from "../create-board-dialog";

interface NewBoardButtonProps {
  orgId: string;
}

export const NewBoardButton = ({ orgId }: NewBoardButtonProps) => {
  return (
    <CreateBoardDialog
      orgId={orgId}
      className="flex h-full min-h-48 flex-col gap-3 rounded-lg border-dashed border-amber-200 bg-amber-50 text-amber-950 shadow-sm transition-colors hover:border-amber-300 hover:bg-amber-100 hover:text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100 dark:hover:border-amber-800 dark:hover:bg-amber-950/50 dark:hover:text-amber-100"
    >
      <Plus className="size-8 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <span>Create new board</span>
    </CreateBoardDialog>
  );
};
