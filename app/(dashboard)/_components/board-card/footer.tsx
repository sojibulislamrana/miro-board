import Link from "next/link";
import { Star } from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel";

interface BoardCardFooterProps {
  id: Id<"boards">;
  title: string;
  authorName: string;
  isCurrentUser: boolean;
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
        <Star className="pointer-events-none absolute right-0 top-0.5 size-4 translate-y-1 fill-amber-400 text-amber-500 opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100" aria-hidden="true" />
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
