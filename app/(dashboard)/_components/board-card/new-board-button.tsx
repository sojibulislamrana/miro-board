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
      className="flex h-full min-h-48 flex-col gap-3 rounded-lg border-dashed"
      disabled={pending}
      onClick={handleCreate}
    >
      <Plus className="size-8" aria-hidden="true" />
      <span>{pending ? "Creating board…" : "Create new board"}</span>
    </Button>
  );
};
