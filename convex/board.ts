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

    const randomImage = images[Math.floor(Math.random() * images.length)];

    const board = await ctx.db.insert("boards", {
      title: args.title,
      orgId: args.orgId,
      authorId: identity.subject,
      authorName: identity.name!,
      imageUrl: randomImage,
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

    await ctx.db.patch(boardId, { title: trimmedTitle });
  },
});

export const remove = mutation({
  args: {
    boardId: v.id("boards"),
  },
  handler: async (ctx, { boardId }) => {
    await getEditableBoard(ctx, boardId);
    await ctx.db.delete(boardId);
  },
});
