import { useEffect, useSyncExternalStore } from "react";
import { createAuthClient } from "better-auth/react";
import { nextCookies } from "better-auth/next-js";
import { ac, member, trainer, admin } from "./permissions";
import { organizationClient } from "better-auth/client/plugins";
import { useHydrated } from "./use-hydrated";

let signingOut = false;
const signOutListeners = new Set<() => void>();

export function getSigningOut(): boolean {
  return signingOut;
}

export function setSigningOut(next: boolean): void {
  if (signingOut === next) return;
  signingOut = next;
  signOutListeners.forEach((listener) => listener());
}

export function useSigningOut(): boolean {
  return useSyncExternalStore(
    (listener) => {
      signOutListeners.add(listener);
      return () => {
        signOutListeners.delete(listener);
      };
    },
    () => signingOut,
    () => false,
  );
}

let sessionResolved = false;
const sessionResolvedListeners = new Set<() => void>();

function getSessionResolved(): boolean {
  return sessionResolved;
}

function subscribeSessionResolved(listener: () => void): () => void {
  sessionResolvedListeners.add(listener);
  return () => {
    sessionResolvedListeners.delete(listener);
  };
}

function markSessionResolved(): void {
  if (sessionResolved) return;
  sessionResolved = true;
  sessionResolvedListeners.forEach((listener) => listener());
}

export const authClient = createAuthClient({
  // The page's own origin, so a preview deployment never calls production.
  baseURL: typeof window === "undefined" ? undefined : window.location.origin,
  plugins: [
    organizationClient({
      ac,
      roles: {
        member,
        trainer,
        admin,
      },
    }),
    nextCookies(),
  ],
  fetchOptions: {
    onError: async (context) => {
      const { response } = context;
      if (response.status === 429) {
        const retryAfter = response.headers.get("X-Retry-After");
        console.log(`Rate limit exceeded. Retry after ${retryAfter} seconds`);
      }
    },
  },
});

if (typeof window !== "undefined") {
  const sessionAtom = authClient.$store?.atoms?.session;
  if (sessionAtom) {
    const initial = sessionAtom.get() as { isPending?: boolean } | undefined;
    if (initial && !initial.isPending) {
      sessionResolved = true;
    }
    sessionAtom.listen((value) => {
      const next = value as { isPending?: boolean } | undefined;
      if (next && !next.isPending) {
        markSessionResolved();
      }
    });
  }
}

export function useStableSession() {
  const session = authClient.useSession();
  const hydrated = useHydrated();
  const hasResolved = useSyncExternalStore(
    subscribeSessionResolved,
    getSessionResolved,
    () => false,
  );

  useEffect(() => {
    if (!session.isPending) {
      markSessionResolved();
    }
  }, [session.isPending]);

  // The server has no client session, so hydration must render the pending state
  // even when the client already has an answer.
  return {
    ...session,
    data: hydrated ? session.data : null,
    isPending: !hydrated || (!hasResolved && session.isPending),
  };
}
