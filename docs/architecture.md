# Architecture

## Application layers

- **Next.js** serves the dashboard, board route, and server endpoints.
- **Clerk** provides sign-in, user identity, and organization context.
- **Convex** stores board metadata and favorites, and runs queries and mutations.
- **Liveblocks** stores each board's collaborative canvas state and participant presence.

## Board lifecycle

1. A signed-in user selects an organization and creates a board. Convex stores its title, organization, creator, thumbnail, and activity timestamp.
2. The board route opens a Liveblocks room whose ID is the Convex board ID.
3. Canvas layers are stored in Liveblocks and update for connected participants in real time.
4. `/api/liveblocks-auth` checks the Clerk session and verifies that the requested board belongs to the active organization before authorizing room access.
5. Convex tracks board activity when a board is opened, edited, or renamed. The dashboard sorts by that timestamp and falls back to creation time for older records.

## Authentication configuration

Convex trusts the Clerk Frontend API URL configured as `CLERK_FRONTEND_API_URL` on the Convex deployment. The Clerk JWT template used by Convex must have the application ID `convex`. Server-only credentials stay out of browser-prefixed variables.
