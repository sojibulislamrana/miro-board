"use client";

import { Button } from "@/components/ui/button";
import Image from "next/image";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useOrganization } from "@clerk/nextjs";
import { useApiMutation } from "@/hooks/use-api-mutation";
import { toast } from "sonner";

export const EmptyBoard = () => {
  const { organization } = useOrganization();
  const { mutate, pending } = useApiMutation(api.board.create);

  const onClick = () => {
    if (!organization) return;
    mutate({
      orgId: organization.id,
      title: "Untitled",
    })
      .then((id) => {
        toast.success("New board created!");
      })
      .catch(() => {
        toast.error("Failed to create board");
      });
  };
  return (
    <div className=" h-full flex flex-col justify-center items-center">
      <Image src="/note.svg" height={140} width={140} alt="empty-search" />
      <h2 className="text-2xl font-semibold mt-6">No board found!</h2>
      <p className="text-muted-foreground text-sm mt-2">
        Try creating your first board
      </p>
      <div className="mt-6">
        <Button disabled={pending} size="lg" onClick={onClick}>
          Create Board
        </Button>
      </div>
    </div>
  );
};
