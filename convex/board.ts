import { v } from "convex/values";
import { mutation, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

async function getEditableBoard(ctx: MutationCtx, boardId: Id<"boards">) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthorized");

  const board = await ctx.db.get(boardId);
  if (!board) throw new Error("Board not found");
  if (board.authorId !== identity.subject) {
    throw new Error("Only the board creator can change this board");
  }

  return board;
}

const images = [
  "/placeholders/1.svg",
  "/placeholders/2.svg",
  "/placeholders/3.svg",
  "/placeholders/4.svg",
  "/placeholders/5.svg",
  "/placeholders/6.svg",
  "/placeholders/7.svg",
  "/placeholders/8.svg",
  "/placeholders/9.svg",
  "/placeholders/10.svg",
];

export const create = mutation({
  args: {
    orgId: v.string(),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    let title = args.title.trim() || "Untitled";
    if (title.toLowerCase() === "untitled") {
      const boards = await ctx.db
        .query("boards")
        .withIndex("by_org", (q) => q.eq("orgId", args.orgId))
        .collect();
      const existingNames = new Set(
        boards
          .map((board) => board.title.trim().toLowerCase())
          .filter((name) => /^untitled(?:\s*\(\d+\))?$/.test(name)),
      );

      title = "Untitled";
      let suffix = 2;
      while (existingNames.has(title.toLowerCase())) {
        title = `Untitled (${suffix})`;
        suffix += 1;
      }
    }

    const randomImage = images[Math.floor(Math.random() * images.length)];

    const board = await ctx.db.insert("boards", {
      title,
      orgId: args.orgId,
      authorId: identity.subject,
      authorName: identity.name ?? identity.givenName ?? identity.email ?? "User",
      imageUrl: randomImage,
      lastActivityAt: Date.now(),
    });

    return board;
  },
});

export const rename = mutation({
  args: {
    boardId: v.id("boards"),
    title: v.string(),
  },
  handler: async (ctx, { boardId, title }) => {
    await getEditableBoard(ctx, boardId);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) throw new Error("Board name cannot be empty");
    if (trimmedTitle.length > 80) {
      throw new Error("Board name must be 80 characters or fewer");
    }

    await ctx.db.patch(boardId, {
      title: trimmedTitle,
      lastActivityAt: Date.now(),
    });
  },
});

export const recordActivity = mutation({
  args: {
    boardId: v.id("boards"),
  },
  handler: async (ctx, { boardId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const board = await ctx.db.get(boardId);
    if (!board) throw new Error("Board not found");

    await ctx.db.patch(boardId, { lastActivityAt: Date.now() });
  },
});

export const remove = mutation({
  args: {
    boardId: v.id("boards"),
  },
  handler: async (ctx, { boardId }) => {
    await getEditableBoard(ctx, boardId);

    const favorites = await ctx.db
      .query("userFavorites")
      .withIndex("by_board", (q) => q.eq("boardId", boardId))
      .collect();
    await Promise.all(favorites.map((favorite) => ctx.db.delete(favorite._id)));

    await ctx.db.delete(boardId);
  },
});

export const favourite = mutation({
  args: {
    boardId: v.id("boards"),
  },
  handler: async (ctx, { boardId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const board = await ctx.db.get(boardId);
    if (!board) throw new Error("Board not found");

    const existingFavorite = await ctx.db
      .query("userFavorites")
      .withIndex("by_user_board_org", (q) =>
        q
          .eq("userId", identity.subject)
          .eq("boardId", boardId)
          .eq("orgId", board.orgId),
      )
      .unique();

    if (existingFavorite) return existingFavorite._id;

    return await ctx.db.insert("userFavorites", {
      userId: identity.subject,
      boardId,
      orgId: board.orgId,
    });
  },
});

export const unfavourite = mutation({
  args: {
    boardId: v.id("boards"),
  },
  handler: async (ctx, { boardId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const board = await ctx.db.get(boardId);
    if (!board) throw new Error("Board not found");

    const existingFavorite = await ctx.db
      .query("userFavorites")
      .withIndex("by_user_board_org", (q) =>
        q
          .eq("userId", identity.subject)
          .eq("boardId", boardId)
          .eq("orgId", board.orgId),
      )
      .unique();

    if (existingFavorite) await ctx.db.delete(existingFavorite._id);
  },
});
