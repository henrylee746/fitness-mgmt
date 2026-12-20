"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  authClient,
  getSigningOut,
  setSigningOut,
  useSigningOut,
  useStableSession,
} from "@/lib/auth-client";
import { getActiveMemberRole } from "@/lib/actions";
import { HeroSection } from "@/components/landing/HeroSection";
import { RoleShowcase } from "@/components/landing/RoleShowcase";
import { CapabilitiesGrid } from "@/components/landing/CapabilitiesGrid";
import { LandingFooter } from "@/components/landing/LandingFooter";

export const Homepage = ({ demoMode = false }: { demoMode?: boolean }) => {
  const { data: session, isPending } = useStableSession();
  const isSigningOut = useSigningOut();
  const userId = session?.user?.id;
  const [roleState, setRoleState] = useState<
    { userId: string; role: string | null } | undefined
  >(undefined);

  useEffect(() => {
    if (!userId || getSigningOut()) {
      return;
    }

    let active = true;
    const loadRole = async () => {
      try {
        const activeRole = await getActiveMemberRole();
        if (active && !getSigningOut()) {
          setRoleState({ userId, role: activeRole ?? null });
        }
      } catch {
        if (active && !getSigningOut()) {
          setRoleState({ userId, role: null });
        }
      }
    };
    void loadRole();
    return () => {
      active = false;
    };
  }, [userId]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await authClient.signOut({
        fetchOptions: {
          onSuccess: () => {
            setRoleState(undefined);
            toast.success("Signed out successfully");
          },
          onError: (error) => {
            setSigningOut(false);
            toast.error(`Failed to sign out: ${error.error.message}`);
          },
        },
      });
    } catch {
      setSigningOut(false);
    }
  };

  const isAuthenticated = Boolean(session) && !isSigningOut;
  const role =
    isAuthenticated && userId && roleState?.userId === userId
      ? roleState.role
      : null;

  return (
    <div className="w-full bg-[var(--dash-bg)] text-[var(--dash-text-primary)]">
      <HeroSection
        isAuthenticated={isAuthenticated}
        isAuthPending={isPending}
        userName={session?.user?.name}
        role={role}
        onSignOut={handleSignOut}
        demoMode={demoMode}
      />
      <RoleShowcase isAuthenticated={isAuthenticated} demoMode={demoMode} />
      <CapabilitiesGrid demoMode={demoMode} />
      <LandingFooter
        isAuthenticated={isAuthenticated}
        role={role}
        demoMode={demoMode}
      />
    </div>
  );
};
