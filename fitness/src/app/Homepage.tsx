"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { getActiveMemberRole } from "@/lib/actions";
import { HeroSection } from "@/components/landing/HeroSection";
import { RoleShowcase } from "@/components/landing/RoleShowcase";
import { CapabilitiesGrid } from "@/components/landing/CapabilitiesGrid";
import { LandingFooter } from "@/components/landing/LandingFooter";

export const Homepage = () => {
  const { data: session, isPending } = authClient.useSession();
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadRole = async () => {
      if (!session) {
        if (active) setRole(null);
        return;
      }
      try {
        const activeRole = await getActiveMemberRole();
        if (active) setRole(activeRole ?? null);
      } catch {
        if (active) setRole(null);
      }
    };
    loadRole();
    return () => {
      active = false;
    };
  }, [session]);

  const handleSignOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          setRole(null);
          toast.success("Signed out successfully");
        },
        onError: (error) => {
          toast.error(`Failed to sign out: ${error.error.message}`);
        },
      },
    });
  };

  const isAuthenticated = Boolean(session);

  return (
    <div className="w-full bg-[var(--dash-bg)] text-[var(--dash-text-primary)]">
      <HeroSection
        isAuthenticated={isAuthenticated}
        isAuthPending={isPending}
        userName={session?.user?.name}
        role={role}
        onSignOut={handleSignOut}
      />
      <RoleShowcase isAuthenticated={isAuthenticated} />
      <CapabilitiesGrid />
      <LandingFooter isAuthenticated={isAuthenticated} role={role} />
    </div>
  );
};
