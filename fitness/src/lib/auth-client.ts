import { useSyncExternalStore } from "react";
import { createAuthClient } from "better-auth/react";
import { nextCookies } from "better-auth/next-js";
import { ac, member, trainer, admin } from "./permissions";
import { organizationClient } from "better-auth/client/plugins";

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

export const authClient = createAuthClient({
  //NEXT_PUBLIC_BETTER_AUTH_URL should be used in prod
  baseURL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL || "http://localhost:3000",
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
