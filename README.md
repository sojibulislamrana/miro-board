# MIRO BOARD

A miro clone build in `nextjs`

> `ON DEVELOPMENT`

<Img src="/public/cover2.png">
<Img src="/public/cover.png">

## Local and Vercel environments

- `.env.local` contains local Development credentials and is ignored by Git.
- `.env.deploy` is a separate, ignored environment file for importing into Vercel. Replace its Clerk and Liveblocks placeholders first. It intentionally uses Development service keys and the Development Convex URL.
- `NEXT_PUBLIC_CONVEX_URL` is a browser-visible URL, so keep its `NEXT_PUBLIC_` prefix. It is not a secret.
- `CLERK_FRONTEND_API_URL` belongs in the Convex deployment environment, not Vercel. For this Development setup, set it on the `befitting-jaguar-842` Convex deployment to the Clerk Development Frontend API URL.
- Vercel builds the Next.js app only. Deploy Convex functions separately with `npx convex dev` while developing locally; Vercel does not need `CONVEX_DEPLOY_KEY` to build this app.

For local development, run `npx convex dev` in one terminal and `npm run dev` in another.
