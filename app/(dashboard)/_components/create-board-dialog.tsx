"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { api } from "@/convex/_generated/api";
import { useApiMutation } from "@/hooks/use-api-mutation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface CreateBoardDialogProps {
  orgId: string;
  className?: string;
  variant?: "default" | "outline";
  children: ReactNode;
}

export function CreateBoardDialog({
  orgId,
  className,
  variant = "outline",
  children,
}: CreateBoardDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("Untitled");
  const { mutate, pending } = useApiMutation(api.board.create);

  const handleCreate = async () => {
    const toastId = toast.loading("Creating board…");
    try {
      const boardId = await mutate({
        orgId,
        title: title.trim() || "Untitled",
      });
      toast.success("Board created", { id: toastId });
      setOpen(false);
      setTitle("Untitled");
      router.push(`/board/${boardId}`);
    } catch {
      toast.error("Could not create board", { id: toastId });
    }
  };

  return (
    <>
      <Button
        type="button"
        variant={variant}
        className={className}
        onClick={() => setOpen(true)}
      >
        {children}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          setTitle("Untitled");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Name your board</DialogTitle>
            <DialogDescription>
              Edit the suggested name or keep it to create an untitled board.
            </DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            maxLength={80}
            placeholder="Enter board name"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !pending) void handleCreate();
            }}
            aria-label="Board name"
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" disabled={pending} onClick={handleCreate}>
              {pending ? "Creating…" : "Create board"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
