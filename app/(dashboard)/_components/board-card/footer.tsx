import Link from "next/link";
import { Star } from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";

interface BoardCardFooterProps {
  id: Id<"boards">;
  title: string;
  authorName: string;
  isCurrentUser: boolean;
  isFavorite: boolean;
  favoritePending: boolean;
  onToggleFavorite: () => void;
  createdAt: number;
}

function formatRelativeTime(timestamp: number) {
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? "day" : "days"} ago`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months} ${months === 1 ? "month" : "months"} ago`;

  const years = Math.floor(days / 365);
  return `${years} ${years === 1 ? "year" : "years"} ago`;
}

export function BoardCardFooter({
  id,
  title,
  authorName,
  isCurrentUser,
  isFavorite,
  favoritePending,
  onToggleFavorite,
  createdAt,
}: BoardCardFooterProps) {
  const normalAuthor = isCurrentUser ? "You" : authorName;

  return (
    <footer className="space-y-1 p-3">
      <div className="relative">
        <h3 className="truncate pr-7 font-semibold">
          <Link href={`/board/${id}`} className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {title}
          </Link>
        </h3>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={isFavorite}
          disabled={favoritePending}
          onClick={onToggleFavorite}
          className={`absolute -right-1 -top-1 size-7 rounded-full text-muted-foreground transition duration-300 hover:bg-amber-100 hover:text-amber-600 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 ${isFavorite ? "opacity-100" : "opacity-70"}`}
        >
          <Star
            className={`size-4 transition-transform duration-300 ${isFavorite ? "fill-amber-400 text-amber-500" : ""}`}
            aria-hidden="true"
          />
        </Button>
      </div>
      <div className="relative h-5 overflow-hidden text-sm text-muted-foreground">
        <p className="truncate transition-opacity duration-300 ease-out group-hover:opacity-0 group-focus-visible:opacity-0 motion-reduce:transition-none">
          By {normalAuthor} · {new Date(createdAt).toLocaleDateString()}
        </p>
        <p className="absolute inset-0 truncate opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none">
          {normalAuthor} · {formatRelativeTime(createdAt)}
        </p>
      </div>
    </footer>
  );
}
