"use client";

import { useMemo, type ReactNode } from "react";
import { useUser } from "@clerk/nextjs";
import { LiveList, type LiveObject } from "@liveblocks/client";
import { ClientSideSuspense, RoomProvider } from "@liveblocks/react/suspense";
import { getUserColor } from "@/lib/canvas";
import type { CanvasLayer } from "@/lib/canvas";

interface RoomProps {
  children: ReactNode;
  roomId: string;
  fallback: NonNullable<ReactNode> | null;
}

export const Room = ({ children, roomId, fallback }: RoomProps) => {
  const { user } = useUser();
  const initialStorage = useMemo(
    () => ({ layers: new LiveList<LiveObject<CanvasLayer>>([]) }),
    [],
  );
  const initialPresence = useMemo(
    () => ({ cursor: null, color: getUserColor(user?.id ?? "anonymous") }),
    [user?.id],
  );

  return (
    <RoomProvider
      id={roomId}
      initialPresence={initialPresence}
      initialStorage={initialStorage}
    >
      <ClientSideSuspense fallback={fallback}>
        {() => children}
      </ClientSideSuspense>
    </RoomProvider>
  );
};
