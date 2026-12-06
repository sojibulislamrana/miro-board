"use client";

import { EmptyBoard } from "./empty-board";
import { EmptyFavorites } from "./empty-favorites";
import { EmptySearch } from "./empty-search";

interface BoardListProps {
  orgId: string;
  query: {
    search?: string;
    favorites?: string;
  };
}

export const BoardList = ({ orgId, query }: BoardListProps) => {
  // Board data will be supplied by the board query once that data source exists.
  const data: unknown[] = [];

  if (!data.length && query.search?.trim()) {
    return <EmptySearch />;
  }
  if (!data.length && query.favorites === "true") {
    return <EmptyFavorites />;
  }

  if (!data?.length) {
    return <EmptyBoard />;
  }

  return <div>{JSON.stringify(query)}</div>;
};
