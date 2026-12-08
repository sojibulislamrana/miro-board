"use client";

import Image from "next/image";
import { useOrganization } from "@clerk/nextjs";
import { CreateBoardDialog } from "./create-board-dialog";

export const EmptyBoard = () => {
  const { organization } = useOrganization();
  return (
    <div className="flex h-full flex-col items-center justify-center px-4 text-center">
      <Image src="/note.svg" height={140} width={140} alt="empty-search" />
      <h2 className="text-2xl font-semibold mt-6">No board found!</h2>
      <p className="text-muted-foreground text-sm mt-2">
        Try creating your first board
      </p>
      {organization && (
        <div className="mt-6">
          <CreateBoardDialog orgId={organization.id} variant="default" className="h-10 px-5">
            Create board
          </CreateBoardDialog>
        </div>
      )}
    </div>
  );
};
