import { auth, currentUser } from "@clerk/nextjs/server";
import { Liveblocks } from "@liveblocks/node";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const liveblocks = new Liveblocks({
  secret: process.env.LIVEBLOCKS_SECRET_KEY!,
});

export async function POST(request: Request) {
  try {
    const { userId, orgId, getToken } = await auth();
    if (!userId) {
      return new Response("Unauthorized", { status: 401 });
    }

    const user = await currentUser();
    if (!user) {
      return new Response("Unauthorized", { status: 401 });
    }

    const { room } = (await request.json()) as { room?: unknown };
    if (typeof room !== "string" || !room) {
      return new Response("A room ID is required", { status: 400 });
    }

    const convexToken = await getToken({ template: "convex" });
    if (!convexToken) {
      return new Response("Authentication token unavailable", { status: 401 });
    }

    const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
    if (!convexUrl) {
      return new Response("Server configuration error", { status: 500 });
    }

    const convex = new ConvexHttpClient(convexUrl);
    convex.setAuth(convexToken);
    const board = await convex.query(api.boards.getById, {
      boardId: room as Id<"boards">,
    });

    if (!board || !orgId || board.orgId !== orgId) {
      return new Response("Forbidden", { status: 403 });
    }

    const session = liveblocks.prepareSession(user.id, {
      userInfo: {
        name: user.fullName || user.firstName || "Teammate",
        picture: user.imageUrl,
      },
    });
    session.allow(room, session.FULL_ACCESS);

    const { status, body } = await session.authorize();
    return new Response(body, { status });
  } catch {
    return new Response("Liveblocks authorization failed", { status: 500 });
  }
}
