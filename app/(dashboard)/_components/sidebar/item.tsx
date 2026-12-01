"use client";

import Image from "next/image";
import { useOrganization, useOrganizationList } from "@clerk/nextjs";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/hint";

interface ItemProps {
  id: string;
  name: string;
  imageUrl: string;
}

export const Item = ({ id, name, imageUrl }: ItemProps) => {
  const { organization } = useOrganization();
  const { setActive } = useOrganizationList();

  const isActive = organization?.id === id;

  const onClick = () => {
    if (!setActive) return;
    setActive({ organization: id });
  };
  return (
    <Hint label={name} side="right" align="start" sideOffset={18}>
      <button
        type="button"
        onClick={onClick}
        aria-label={`Switch to ${name}`}
        className="relative size-9 shrink-0 overflow-hidden rounded-md border-0 bg-transparent p-0"
      >
        <Image
          fill
          sizes="36px"
          alt={name}
          src={imageUrl}
          className={cn(
            "rounded-md cursor-pointer object-cover opacity-75 transition hover:opacity-100",
            isActive && "opacity-100",
          )}
        />
      </button>
    </Hint>
  );
};
