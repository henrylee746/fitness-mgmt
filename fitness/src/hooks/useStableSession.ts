"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export const useStableSession = () => {
  const session = authClient.useSession();
  const [hasResolved, setHasResolved] = useState(!session.isPending);

  if (!session.isPending && !hasResolved) {
    setHasResolved(true);
  }

  return {
    ...session,
    isPending: !hasResolved && session.isPending,
  };
};
