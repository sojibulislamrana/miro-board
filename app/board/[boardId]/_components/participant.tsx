"use client";

import Image from "next/image";
import { useOthers, useSelf } from "@liveblocks/react/suspense";

import { Skeleton } from "@/components/ui/skeleton";

interface Participant {
  id: string;
  name: string;
  picture: string;
}

function getHue(id: string, usedHues: Set<number>) {
  let hue = Array.from(id).reduce(
    (value, character) => (value * 31 + character.charCodeAt(0)) % 360,
    7,
  );

  while (usedHues.has(hue)) hue = (hue + 47) % 360;
  usedHues.add(hue);
  return hue;
}

function Avatar({
  participant,
  hue,
  moreCount,
}: {
  participant: Participant;
  hue: number;
  moreCount?: number;
}) {
  const ring = `linear-gradient(135deg, hsl(${hue} 88% 58%), hsl(${(hue + 48) % 360} 85% 46%))`;

  return (
    <div
      className="relative size-9 shrink-0 rounded-full p-[2px] shadow-sm ring-2 ring-background"
      style={{ background: ring }}
      title={moreCount ? `${participant.name} and ${moreCount - 1} more` : participant.name}
      aria-label={moreCount ? `${moreCount} more active participants` : participant.name}
    >
      <div className="relative size-full overflow-hidden rounded-full bg-muted">
        <Image
          src={participant.picture}
          alt={participant.name}
          fill
          sizes="36px"
          unoptimized
          className="object-cover"
        />
        {moreCount !== undefined && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-[11px] font-semibold text-white">
            +{moreCount}
          </span>
        )}
      </div>
    </div>
  );
}

export function Participants() {
  const self = useSelf();
  const others = useOthers();
  const activeParticipants: Participant[] = [];
  const seenIds = new Set<string>();

  const connectedUsers = [
    ...(self ? [self] : []),
    ...others,
  ];

  for (const user of connectedUsers) {
    if (seenIds.has(user.id)) continue;
    seenIds.add(user.id);
    activeParticipants.push({
      id: user.id,
      name: user.info.name || "Teammate",
      picture: user.info.picture,
    });
  }

  const usedHues = new Set<number>();
  const hues = activeParticipants.map((participant) =>
    getHue(participant.id, usedHues),
  );
  const overflow = activeParticipants.length > 3;
  const visibleParticipants = overflow
    ? activeParticipants.slice(0, 3)
    : activeParticipants;

  return (
    <div
      role="group"
      aria-label={`${activeParticipants.length} active ${activeParticipants.length === 1 ? "participant" : "participants"}`}
      className="absolute right-2 top-2 z-20 flex h-12 items-center gap-2 rounded-xl border border-white/70 bg-white/90 px-2.5 shadow-md shadow-slate-900/5 backdrop-blur-md sm:right-3 dark:border-slate-700 dark:bg-slate-900/90"
    >
      <div className="flex items-center -space-x-2">
        {visibleParticipants.map((participant, index) => (
          <Avatar
            key={participant.id}
            participant={participant}
            hue={hues[index]}
            moreCount={overflow && index === 2 ? activeParticipants.length - 2 : undefined}
          />
        ))}
        {activeParticipants.length === 0 && (
          <Skeleton className="size-9 rounded-full" />
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {activeParticipants.length} active participants
      </span>
    </div>
  );
}

Participants.Skeleton = function ParticipantSkeleton() {
  return (
    <div className="absolute right-2 top-2 z-20 flex h-12 items-center gap-2 rounded-xl border bg-background/90 px-2.5 shadow-md sm:right-3">
      <Skeleton className="size-9 rounded-full" />
      <Skeleton className="size-9 rounded-full" />
      <Skeleton className="size-9 rounded-full" />
    </div>
  );
};
