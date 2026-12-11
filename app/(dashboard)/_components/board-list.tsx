"use client";

import { useQuery } from "convex/react";
import { EmptyBoard } from "./empty-board";
import { EmptyFavorites } from "./empty-favorites";
import { EmptySearch } from "./empty-search";
import { api } from "@/convex/_generated/api";
import { BoardCard } from "./board-card";
import { NewBoardButton } from "./board-card/new-board-button";
import { useUser } from "@clerk/nextjs";
import { useState } from "react";
import { ArrowDownWideNarrow, ArrowUpWideNarrow } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BoardListProps {
  orgId: string;
  query: {
    search?: string;
    favorites?: string;
  };
}

export const BoardList = ({ orgId, query }: BoardListProps) => {
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const data = useQuery(api.boards.get, {
    orgId,
    favoritesOnly: query.favorites === "true",
  });
  const { user } = useUser();

  if (data === undefined) {
    return (
      <section aria-label="Loading boards" aria-busy="true">
        <h2 className="text-3xl">
          {query.favorites ? "Favorites Boards" : "Team Boards"}
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-5 pb-10 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {Array.from({ length: 8 }, (_, index) => (
            <BoardCard.Skeleton key={index} />
          ))}
        </div>
      </section>
    );
  }

  const sortedBoards = [...data].sort((first, second) => {
    const firstActivity = first.lastActivityAt ?? first._creationTime;
    const secondActivity = second.lastActivityAt ?? second._creationTime;
    return sortOrder === "newest"
      ? secondActivity - firstActivity
      : firstActivity - secondActivity;
  });

  if (!data.length && query.search?.trim()) {
    return <EmptySearch />;
  }
  if (!data.length && query.favorites === "true") {
    return <EmptyFavorites />;
  }

  if (!data?.length) {
    return <EmptyBoard />;
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl">
          {query.favorites ? "Favorites Boards" : "Team Boards"}
        </h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setSortOrder((current) =>
              current === "newest" ? "oldest" : "newest",
            )
          }
          aria-label={`Change sort order to ${sortOrder === "newest" ? "oldest to newest" : "newest to oldest"}`}
          title={`Current order: ${sortOrder === "newest" ? "newest to oldest" : "oldest to newest"}`}
        >
          {sortOrder === "newest" ? (
            <ArrowDownWideNarrow aria-hidden="true" />
          ) : (
            <ArrowUpWideNarrow aria-hidden="true" />
          )}
          {sortOrder === "newest" ? "Newest to oldest" : "Oldest to newest"}
        </Button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-5 mt-8 pb-10">
        {query.favorites !== "true" && <NewBoardButton orgId={orgId} />}
        {sortedBoards.map((board, index) => (
          <BoardCard
            key={board._id}
            id={board._id}
            title={board.title}
            imageUrl={board.imageUrl}
            eagerImage={index === 0}
            authorName={board.authorName}
            authorId={board.authorId}
            currentUserId={user?.id}
            isFavorite={board.isFavorite}
            createdAt={board._creationTime}
          />
        ))}
      </div>
    </div>
  );
};
