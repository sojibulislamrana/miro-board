import { Room } from "@/components/room";
import { Canvas } from "./canvas";
import { Loading } from "./_components/loading";

interface CanvasProps {
  params: Promise<{ boardId: string }>;
}

export default async function BoardPage({ params }: CanvasProps) {
  const { boardId } = await params;
  return (
    <Room roomId={boardId} fallback={<Loading />}>
      <Canvas boardId={boardId} />
    </Room>
  );
}
