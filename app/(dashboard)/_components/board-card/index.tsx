"use client";

import Image from "next/image";
import Link from "next/link";
import { Overlay } from "./overlay";

interface BoardCardProps {
  id: string;
  title: string;
  authorName: string;
  createdAt: number;
  imageUrl: string;
}
export const BoardCard = ({
  id,
  title,
  authorName,
  createdAt,
  imageUrl,
}: BoardCardProps) => {
  return (
    <Link
      href={`/board/${id}`}
      className="group block overflow-hidden rounded-lg border"
    >
      <div className="relative aspect-100/127 bg-amber-50">
        <Image
          src={imageUrl}
          alt={`${title} board`}
          fill
          className="object-cover"
        />
        <Overlay />
      </div>
      <div className="space-y-1 p-3">
        <h3 className="truncate font-semibold">{title}</h3>
        <p className="truncate text-sm text-muted-foreground">
          By {authorName} · {new Date(createdAt).toLocaleDateString()}
        </p>
      </div>
    </Link>
  );
};
