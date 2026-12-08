"use client";

import { ClerkProvider, SignInButton, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { LiveblocksProvider } from "@liveblocks/react/suspense";
import {
  AuthLoading,
  Authenticated,
  Unauthenticated,
  ConvexReactClient,
} from "convex/react";

import { Loading } from "@/components/auth/loading";
import { Button } from "@/components/ui/button";

interface ConvexClientProviderProps {
  children: React.ReactNode;
}

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL!;

const convex = new ConvexReactClient(convexUrl);

export const ConvexClientProvider = ({
  children,
}: ConvexClientProviderProps) => {
  return (
    <ClerkProvider>
      <ConvexProviderWithClerk useAuth={useAuth} client={convex}>
        <Authenticated>
          <LiveblocksProvider
            publicApiKey={process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY!}
          >
            {children}
          </LiveblocksProvider>
        </Authenticated>

        <Unauthenticated>
          <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
            <h1 className="text-2xl font-semibold">Sign in to continue</h1>
            <p className="text-muted-foreground">
              Sign in or create an account to access this board.
            </p>
            <SignInButton mode="modal">
              <Button size="lg">Sign in</Button>
            </SignInButton>
          </main>
        </Unauthenticated>

        <AuthLoading>
          <Loading />
        </AuthLoading>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
};
