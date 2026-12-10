"use client";

import { useState } from "react";
import { MoreHorizontal, Menu, Copy, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { api } from "@/convex/_generated/api";
import { useApiMutation } from "@/hooks/use-api-mutation";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { Id } from "@/convex/_generated/dataModel";

interface BoardCardActionsProps {
  boardId: Id<"boards">;
  title: string;
  triggerIcon?: "more" | "menu";
  boardStyle?: boolean;
  onDeleted?: () => void;
}

export function BoardCardActions({
  boardId,
  title,
  triggerIcon = "more",
  boardStyle = false,
  onDeleted,
}: BoardCardActionsProps) {
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [newTitle, setNewTitle] = useState(title);
  const { mutate: renameBoard, pending: renaming } = useApiMutation(api.board.rename);
  const { mutate: removeBoard, pending: removing } = useApiMutation(api.board.remove);

  const copyLink = async () => {
    const toastId = toast.loading("Copying board link…");
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/board/${boardId}`);
      toast.success("Board link copied", { id: toastId });
    } catch {
      toast.error("Could not copy board link", { id: toastId });
    }
  };

  const handleRename = async () => {
    const toastId = toast.loading("Renaming board…");
    try {
      await renameBoard({ boardId, title: newTitle });
      toast.success("Board renamed", { id: toastId });
      setRenameOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not rename board", { id: toastId });
    }
  };

  const handleRemove = async () => {
    const toastId = toast.loading("Deleting board…");
    try {
      await removeBoard({ boardId });
      toast.success("Board deleted", { id: toastId });
      setDeleteOpen(false);
      onDeleted?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete board", { id: toastId });
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant={boardStyle ? "ghost" : "secondary"}
              size={boardStyle ? "icon-sm" : "icon"}
              aria-label={`Actions for ${title}`}
              title={boardStyle ? "Board options" : undefined}
              className={boardStyle ? "rounded-lg text-slate-700 hover:bg-amber-50 dark:text-slate-700 dark:hover:bg-amber-50" : "size-8 rounded-full bg-background/95 text-foreground shadow-sm hover:bg-background"}
              onClick={(event) => event.stopPropagation()}
            />
          }
        >
          {triggerIcon === "menu" ? (
            <Menu className="size-4" aria-hidden="true" />
          ) : (
            <MoreHorizontal className="size-4" aria-hidden="true" />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="bottom" className="w-44">
          <DropdownMenuItem onClick={copyLink}>
            <Copy />
            Copy link
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              setNewTitle(title);
              setRenameOpen(true);
            }}
          >
            <Pencil />
            Rename
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 />
            Delete board
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename board</DialogTitle>
            <DialogDescription>Choose a name for this board.</DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            maxLength={80}
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !renaming) void handleRename();
            }}
            aria-label="Board name"
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRenameOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={renaming || !newTitle.trim()} onClick={handleRename}>
              {renaming ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the board. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={removing}
              onClick={(event) => {
                event.preventDefault();
                void handleRemove();
              }}
            >
              {removing ? "Deleting…" : "Delete board"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
