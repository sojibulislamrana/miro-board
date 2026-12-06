import { Button } from "@/components/ui/button";
import Image from "next/image";

export const EmptyBoard = () => {
  return (
    <div className=" h-full flex flex-col justify-center items-center">
      <Image src="/note.svg" height={140} width={140} alt="empty-search" />
      <h2 className="text-2xl font-semibold mt-6">No board found!</h2>
      <p className="text-muted-foreground text-sm mt-2">
        Try creating your first board
      </p>
      <Button size="lg" className="p-4 mt-6">Create Board</Button>
    </div>
  );
};
