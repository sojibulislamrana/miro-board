"use client";

import { useQuery } from "convex/react";
import { EmptyBoard } from "./empty-board";
import { EmptyFavorites } from "./empty-favorites";
import { EmptySearch } from "./empty-search";
import { api } from "@/convex/_generated/api";
import { BoardCard } from "./board-card";
import { NewBoardButton } from "./board-card/new-board-button";
import { useUser } from "@clerk/nextjs";

interface BoardListProps {
  orgId: string;
  query: {
    search?: string;
    favorites?: string;
  };
}

export const BoardList = ({ orgId, query }: BoardListProps) => {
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
      <h2 className="text-3xl">
        {query.favorites ? "Favorites Boards" : "Team Boards"}
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-5 mt-8 pb-10">
        {query.favorites !== "true" && <NewBoardButton orgId={orgId} />}
        {data?.map((board, index) => (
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
