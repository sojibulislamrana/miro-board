"use client";

import { use } from "react";
import { useOrganization } from "@clerk/nextjs";
import { EmptyOrg } from "./empty-org";
import { BoardList } from "./board-list";

interface DashboardPageContentProps {
  searchParams: Promise<{
    search?: string;
    favorites?: string;
  }>;
}

export function DashboardPageContent({ searchParams }: DashboardPageContentProps) {
  const { organization } = useOrganization();
  const query = use(searchParams);

  return (
    <div className="min-h-[calc(100dvh-80px)] p-4 sm:p-6">
      {!organization ? (
        <EmptyOrg />
      ) : (
        <BoardList orgId={organization.id} query={query} />
      )}
    </div>
  );
}
