"use client";

import { Plus } from "lucide-react";
import { CreateOrganization } from "@clerk/nextjs";

import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export const NewButton = () => {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button className="size-9 rounded-md bg-white/25 p-0 opacity-60 transition hover:opacity-100">
            <Plus className="text-white" />
          </Button>
        }
      />
      <DialogContent className="p-0 bg-transparent border-none max-w-[480px]">
        <CreateOrganization />
      </DialogContent>
    </Dialog>
  );
};
