"use client";

import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { useApiMutation } from "@/hooks/use-api-mutation";

interface NewBoardButtonProps {
  orgId: string;
}

export const NewBoardButton = ({ orgId }: NewBoardButtonProps) => {
  const { mutate, pending } = useApiMutation(api.board.create);

  const handleCreate = async () => {
    try {
      await mutate({ orgId, title: "Untitled" });
      toast.success("New board created!");
    } catch {
      toast.error("Failed to create board");
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      className="flex h-full min-h-48 flex-col gap-3 rounded-lg border-dashed border-amber-200 bg-amber-50 text-amber-950 shadow-sm transition-colors hover:border-amber-300 hover:bg-amber-100 hover:text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100 dark:hover:border-amber-800 dark:hover:bg-amber-950/50 dark:hover:text-amber-100"
      disabled={pending}
      onClick={handleCreate}
    >
      <Plus className="size-8 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <span>{pending ? "Creating board…" : "Create new board"}</span>
    </Button>
  );
};
