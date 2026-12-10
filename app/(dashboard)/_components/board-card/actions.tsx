"use client";

import { useState, type RefObject } from "react";
import { MoreHorizontal, Menu, Copy, Pencil, Trash2, Download, FileImage, FileText, Plus, CopyPlus } from "lucide-react";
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
import { useRouter } from "next/navigation";

interface BoardCardActionsProps {
  boardId: Id<"boards">;
  title: string;
  triggerIcon?: "more" | "menu";
  boardStyle?: boolean;
  onDeleted?: () => void;
  orgId?: string;
  svgRef?: RefObject<SVGSVGElement | null>;
}

export function BoardCardActions({
  boardId,
  title,
  triggerIcon = "more",
  boardStyle = false,
  onDeleted,
  orgId,
  svgRef,
}: BoardCardActionsProps) {
  const router = useRouter();
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [newTitle, setNewTitle] = useState(title);
  const { mutate: renameBoard, pending: renaming } = useApiMutation(api.board.rename);
  const { mutate: removeBoard, pending: removing } = useApiMutation(api.board.remove);
  const { mutate: createBoard, pending: creating } = useApiMutation(api.board.create);

  const downloadSvg = () => {
    const source = svgRef?.current;
    if (!source) {
      toast.error("Board canvas is not ready");
      return undefined;
    }
    const clone = source.cloneNode(true) as SVGSVGElement;
    const contentGroup = clone.querySelector(":scope > g");
    contentGroup?.querySelectorAll(":scope > *").forEach((node) => {
      if (!node.hasAttribute("data-layer-id")) node.remove();
    });
    clone.querySelectorAll("[data-resize-id]").forEach((node) => node.remove());
    const bounds = source.getBoundingClientRect();
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(Math.max(1, Math.round(bounds.width))));
    clone.setAttribute("height", String(Math.max(1, Math.round(bounds.height))));
    clone.setAttribute("viewBox", `0 0 ${Math.max(1, bounds.width)} ${Math.max(1, bounds.height)}`);
    return new XMLSerializer().serializeToString(clone);
  };

  const downloadFile = (blob: Blob, extension: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${title.replace(/[\\/:*?"<>|]/g, "-") || "board"}.${extension}`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const exportSvg = () => {
    const svg = downloadSvg();
    if (svg) downloadFile(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), "svg");
  };

  const exportPng = async () => {
    const svg = downloadSvg();
    if (!svg) return;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth * 2;
      canvas.height = image.naturalHeight * 2;
      const context = canvas.getContext("2d");
      if (!context) return toast.error("Could not export PNG");
      context.fillStyle = "#fbfaf6";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((png) => png ? downloadFile(png, "png") : toast.error("Could not export PNG"), "image/png");
      URL.revokeObjectURL(url);
    };
    image.onerror = () => { URL.revokeObjectURL(url); toast.error("Could not export PNG"); };
    image.src = url;
  };

  const exportPdf = () => {
    const svg = downloadSvg();
    if (!svg) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return toast.error("Allow pop-ups to export PDF");
    printWindow.document.write(`<!doctype html><html><head><title>${title.replace(/[<>]/g, "")}</title><style>@page{margin:0}html,body{margin:0;width:100%;height:100%;display:grid;place-items:center}svg{max-width:100vw;max-height:100vh;width:100%;height:100%;object-fit:contain}</style></head><body>${svg}<script>window.onload=()=>window.print()</script></body></html>`);
    printWindow.document.close();
  };

  const createNewBoard = async () => {
    if (!orgId) return toast.error("Organization information is unavailable");
    try {
      const id = await createBoard({ orgId, title: "Untitled" });
      router.push(`/board/${id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create board");
    }
  };

  const duplicateBoard = async () => {
    if (!orgId) return toast.error("Organization information is unavailable");
    const toastId = toast.loading("Duplicating board…");
    let duplicateId: Id<"boards"> | undefined;
    try {
      duplicateId = await createBoard({ orgId, title: `${title} copy`.slice(0, 80) });
      const response = await fetch("/api/duplicate-board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceBoardId: boardId, targetBoardId: duplicateId }),
      });
      if (!response.ok) throw new Error("Could not copy board contents");
      toast.success("Board duplicated", { id: toastId });
      router.push(`/board/${duplicateId}`);
    } catch (error) {
      if (duplicateId) await removeBoard({ boardId: duplicateId }).catch(() => undefined);
      toast.error(error instanceof Error ? error.message : "Could not duplicate board", { id: toastId });
    }
  };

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
        <DropdownMenuContent align="start" side={boardStyle ? "right" : "bottom"} className="w-48">
          <DropdownMenuItem onClick={copyLink}>
            <Copy />
            Copy link
          </DropdownMenuItem>
          {boardStyle && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={exportPdf}><FileText />Export PDF</DropdownMenuItem>
              <DropdownMenuItem onClick={() => void exportPng()}><FileImage />Export PNG</DropdownMenuItem>
              <DropdownMenuItem onClick={exportSvg}><Download />Export SVG</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled={creating} onClick={() => void duplicateBoard()}><CopyPlus />Duplicate board</DropdownMenuItem>
              <DropdownMenuItem disabled={creating} onClick={() => void createNewBoard()}><Plus />Create new board</DropdownMenuItem>
            </>
          )}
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
