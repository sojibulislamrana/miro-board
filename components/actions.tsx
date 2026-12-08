"use client";

import { DropdownMenuContentProps } from "@radix-ui/react-dropdown-menu";
import { title } from "process";
interface ActionsProps {
  children: React.ReactNode;
  side?: DropdownMenuContentProps["side"];
  sideOffset?: DropdownMenuContentProps["sideOffset"];
  id: string;
  title: string;
}

export const Actions = ({
  children,
  side,
  sideOffset,
  id,
  title,
}: ActionsProps) => {
  return <div>action</div>;
};
