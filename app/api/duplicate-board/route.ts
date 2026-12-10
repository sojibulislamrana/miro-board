import { auth } from "@clerk/nextjs/server";
import { Liveblocks } from "@liveblocks/node";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const liveblocks = new Liveblocks({ secret: process.env.LIVEBLOCKS_SECRET_KEY! });

export async function POST(request: Request) {
  try {
    const { userId, orgId, getToken } = await auth();
    if (!userId || !orgId) return new Response("Unauthorized", { status: 401 });
    const body = (await request.json()) as { sourceBoardId?: string; targetBoardId?: string };
    if (!body.sourceBoardId || !body.targetBoardId) return new Response("Board IDs are required", { status: 400 });

    const token = await getToken({ template: "convex" });
    const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
    if (!token || !convexUrl) return new Response("Server configuration error", { status: 500 });
    const convex = new ConvexHttpClient(convexUrl);
    convex.setAuth(token);
    const [source, target] = await Promise.all([
      convex.query(api.boards.getById, { boardId: body.sourceBoardId as Id<"boards"> }),
      convex.query(api.boards.getById, { boardId: body.targetBoardId as Id<"boards"> }),
    ]);
    if (!source || !target || source.authorId !== userId || target.authorId !== userId || source.orgId !== orgId || target.orgId !== orgId) {
      return new Response("Forbidden", { status: 403 });
    }

    const document = await liveblocks.getStorageDocument(body.sourceBoardId);
    await liveblocks.getOrCreateRoom(body.targetBoardId, { defaultAccesses: [] });
    await liveblocks.initializeStorageDocument(body.targetBoardId, document);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Board duplication failed", error);
    return new Response("Could not duplicate board contents", { status: 500 });
  }
}
