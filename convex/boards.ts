import { v } from "convex/values";
import { query } from "./_generated/server";

export const get = query({
  args: {
    orgId: v.string(),
    favoritesOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized!");
    }

    const boards = await ctx.db
      .query("boards")
      .withIndex("by_org", (q) => q.eq("orgId", args.orgId))
      .order("desc")
      .collect();

    const favorites = await ctx.db
      .query("userFavorites")
      .withIndex("by_user_org", (q) =>
        q.eq("userId", identity.subject).eq("orgId", args.orgId),
      )
      .collect();
    const favoriteBoardIds = new Set(favorites.map(({ boardId }) => boardId));

    return boards
      .filter((board) => !args.favoritesOnly || favoriteBoardIds.has(board._id))
      .map((board) => ({
        ...board,
        isFavorite: favoriteBoardIds.has(board._id),
      }));
  },
});

export const getById = query({
  args: {
    boardId: v.id("boards"),
  },
  handler: async (ctx, { boardId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    return await ctx.db.get(boardId);
  },
});
