# Board

A real-time collaborative whiteboard for teams. Create boards, sketch ideas, organize work on an infinite canvas, and collaborate in the same room.

> `Live Link`: [https://miro-board-nu.vercel.app/](https://miro-board-nu.vercel.app/)
<img src="/public/cover2.png"/>
<img src="/public/cover.png"/>

## Features

- Organization-based teams and board lists
- Shared canvas with live participant presence
- Text, rich text, sticky notes, rectangles, ellipses, freehand drawing, and erasing
- Selection, moving, resizing, layering, undo, and redo
- Favorites and board ordering by recent activity or creation date
- Board export to supported image and document formats

## Stack

- [Next.js](https://nextjs.org/) and React with TypeScript
- [Clerk](https://clerk.com/) for authentication and organizations
- [Convex](https://convex.dev/) for board metadata and application functions
- [Liveblocks](https://liveblocks.io/) for shared canvas state and presence
- Tailwind CSS for styling

## Run locally

### Requirements

- Node.js and npm
- A Clerk Development instance
- A Convex Development deployment
- A Liveblocks project

### Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the Clerk, Convex, and Liveblocks values.

3. Configure `CLERK_FRONTEND_API_URL` on the Convex Development deployment to the Frontend API URL shown in the Clerk Development dashboard. The Convex auth provider expects a Clerk JWT template with the application ID `convex`.

4. Start Convex in one terminal:

   ```bash
   npx convex dev
   ```

5. Start Next.js in another terminal:

   ```bash
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable | Used by | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Browser | Clerk Development publishable key (`pk_test_…`). |
| `CLERK_SECRET_KEY` | Server | Clerk Development secret key (`sk_test_…`). |
| `NEXT_PUBLIC_CONVEX_URL` | Browser and server | Convex Development deployment URL (`https://….convex.cloud`). This URL is public by design. |
| `LIVEBLOCKS_SECRET_KEY` | Server | Liveblocks server secret for the project used by the app. |

`CLERK_FRONTEND_API_URL` is a Convex deployment variable, not an application environment variable. The Convex CLI manages `CONVEX_DEPLOYMENT` for local development. Never commit `.env.local` or real credentials.

## Deploy to Vercel

The repository build command is `npm run build`. Convex functions are deployed separately; Vercel does not need `CONVEX_DEPLOY_KEY` to build this app.

For a Vercel test deployment that uses Development services, configure the four variables above with Development credentials and the Development Convex URL. Deploy the Convex functions first with `npx convex dev`.

Clerk’s Development keys display a warning and have strict usage limits. This configuration is for testing, not a public production service. A production release needs a Clerk Production instance, production OAuth credentials, and a domain configured for Clerk.

## Project documentation

- [Architecture](docs/architecture.md)
- [Contributing](CONTRIBUTING.md)

## Checks

```bash
npm run lint
npm run build
```

There is no automated test script configured yet.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
