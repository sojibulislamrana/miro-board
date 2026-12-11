"use client";

import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useApiMutation } from "@/hooks/use-api-mutation";
import { Overlay } from "./overlay";
import { BoardCardFooter } from "./footer";
import { BoardCardActions } from "./actions";
import { Skeleton } from "@/components/ui/skeleton";

interface BoardCardProps {
  id: Id<"boards">;
  title: string;
  authorName: string;
  authorId: string;
  currentUserId?: string;
  isFavorite: boolean;
  createdAt: number;
  imageUrl: string;
  eagerImage?: boolean;
}
export const BoardCard = ({
  id,
  title,
  authorName,
  authorId,
  currentUserId,
  isFavorite,
  createdAt,
  imageUrl,
  eagerImage = false,
}: BoardCardProps) => {
  const { mutate: favourite, pending: favouriting } = useApiMutation(api.board.favourite);
  const { mutate: unfavourite, pending: unfavouriting } = useApiMutation(api.board.unfavourite);

  const toggleFavourite = async () => {
    const toastId = toast.loading(isFavorite ? "Removing from favorites…" : "Adding to favorites…");
    try {
      if (isFavorite) {
        await unfavourite({ boardId: id });
        toast.success("Removed from favorites", { id: toastId });
      } else {
        await favourite({ boardId: id });
        toast.success("Added to favorites", { id: toastId });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update favorites", { id: toastId });
    }
  };

  return (
    <article className="group overflow-hidden rounded-lg border transition-[border-color,box-shadow] duration-500 ease-out group-hover:border-amber-200 group-hover:shadow-xl group-hover:shadow-amber-950/5 motion-reduce:transition-none">
      <div className="relative aspect-100/127 bg-amber-50">
        <Link href={`/board/${id}`} aria-label={`Open ${title}`} className="absolute inset-0">
          <Image
            src={imageUrl}
            alt={`${title} board`}
            fill
            loading={eagerImage ? "eager" : "lazy"}
            fetchPriority={eagerImage ? "high" : "auto"}
            sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1280px) 25vw, (max-width: 1536px) 20vw, 16.7vw"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035] motion-reduce:transition-none"
          />
          <Overlay />
        </Link>
        <div className="absolute right-3 top-3 z-10 opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 motion-reduce:transition-none">
          <BoardCardActions boardId={id} title={title} />
        </div>
      </div>
      <BoardCardFooter
        id={id}
        title={title}
        authorName={authorName}
        isCurrentUser={authorId === currentUserId}
        isFavorite={isFavorite}
        favoritePending={favouriting || unfavouriting}
        onToggleFavorite={toggleFavourite}
        createdAt={createdAt}
      />
    </article>
  );
};

BoardCard.Skeleton = function BoardCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-lg border bg-card"
    >
      <div className="relative aspect-100/127 overflow-hidden bg-muted/30 p-3">
        <Skeleton className="absolute inset-0 rounded-none" />
        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-center justify-between">
            <Skeleton className="size-7 rounded-full bg-background/70" />
            <Skeleton className="size-7 rounded-full bg-background/70" />
          </div>
          <Skeleton className="h-7 w-2/3 rounded-md bg-background/70" />
        </div>
      </div>
      <div className="space-y-2 p-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>
  );
};
