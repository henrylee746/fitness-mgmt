"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { LogOut, Menu, Moon, Sun, User, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  authClient,
  getSigningOut,
  setSigningOut,
  useSigningOut,
  useStableSession,
} from "@/lib/auth-client";
import { getActiveMemberRole } from "@/lib/actions";
import { canAccessAdminPortal, canAccessTrainerPortal } from "@/lib/roles";
import { Loader } from "./ui/loader";

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export const Header = ({ demoMode = false }: { demoMode?: boolean }) => {
  const router = useRouter();
  const pathname = usePathname();
  const isDashboardRoute =
    pathname === "/member" ||
    pathname.startsWith("/member/") ||
    pathname === "/trainer" ||
    pathname.startsWith("/trainer/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/");

  const { data: session, isPending } = useStableSession();
  const isSigningOut = useSigningOut();
  const userId = session?.user?.id;
  const [roleState, setRoleState] = useState<
    { userId: string; role: string | null } | undefined
  >(undefined);
  const signingOutRef = useRef(false);
  const lastUserIdRef = useRef<string | undefined>(undefined);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    if (lastUserIdRef.current !== userId) {
      lastUserIdRef.current = userId;
      signingOutRef.current = false;
      setSigningOut(false);
    }

    if (!userId) {
      signingOutRef.current = false;
      setSigningOut(false);
      return;
    }

    if (signingOutRef.current || getSigningOut() || isDashboardRoute) {
      return;
    }

    let cancelled = false;

    const fetchRole = async () => {
      try {
        const activeRole = await getActiveMemberRole();
        if (!cancelled && !signingOutRef.current && !getSigningOut()) {
          setRoleState({ userId, role: activeRole });
        }
      } catch {
        if (!cancelled && !signingOutRef.current && !getSigningOut()) {
          toast.error("Failed to fetch role: Unknown error");
          setRoleState((prev) =>
            prev?.userId === userId ? prev : { userId, role: null },
          );
        }
      }
    };

    void fetchRole();

    return () => {
      cancelled = true;
    };
  }, [userId, isDashboardRoute]);

  const handleSignOut = async () => {
    signingOutRef.current = true;
    setSigningOut(true);
    try {
      await authClient.signOut({
        fetchOptions: {
          onSuccess: () => {
            setRoleState(undefined);
            setMobileOpen(false);
            router.push("/");
            toast.success("Signed out successfully");
          },
          onError: (error) => {
            signingOutRef.current = false;
            setSigningOut(false);
            toast.error(`Failed to sign out: ${error.error.message}`);
          },
        },
      });
    } catch {
      signingOutRef.current = false;
      setSigningOut(false);
    }
  };

  if (isDashboardRoute) return null;

  const activeSession = isSigningOut ? null : session;
  const activeUserId = activeSession?.user?.id;
  const role =
    activeUserId && roleState?.userId === activeUserId
      ? roleState.role
      : undefined;
  const rolesLoading = Boolean(
    activeUserId && roleState?.userId !== activeUserId,
  );

  const isAuthRoute = pathname === "/signin" || pathname === "/signup";
  const isDark = mounted && resolvedTheme === "dark";
  const normalizedRole = role?.toLowerCase() ?? null;

  const navLinks: Array<{ href: string; label: string }> = activeSession
    ? [
        { href: "/", label: "Home" },
        { href: "/member", label: "Member" },
        ...(canAccessTrainerPortal(normalizedRole)
          ? [{ href: "/trainer", label: "Trainer" }]
          : []),
        ...(canAccessAdminPortal(normalizedRole)
          ? [{ href: "/admin", label: "Admin" }]
          : []),
      ]
    : [
        { href: "/#portals", label: "Portals" },
        { href: "/#capabilities", label: "Capabilities" },
        { href: "/#how-it-works", label: "How it works" },
      ];

  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--dash-bg)]/90 backdrop-blur-sm border-b border-[var(--dash-hairline)]">
      <div className="mx-auto max-w-[1280px] h-14 flex items-center justify-between gap-4 px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 rounded-[6px] px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]"
        >
          <span
            aria-hidden="true"
            className="size-1.5 bg-[var(--dash-accent)] shrink-0"
          />
          <span className="text-[15px] font-semibold text-[var(--dash-text-primary)] leading-none">
            Fitness Mgmt
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-[14px]"
        >
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-[var(--dash-text-secondary)] hover:text-[var(--dash-text-primary)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            className="size-8 rounded-[8px] flex items-center justify-center text-[var(--dash-text-secondary)] hover:bg-[var(--dash-raised)] hover:text-[var(--dash-text-primary)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]"
          >
            {isDark ? (
              <Sun className="size-4" strokeWidth={1.5} />
            ) : (
              <Moon className="size-4" strokeWidth={1.5} />
            )}
          </button>

          {rolesLoading && activeSession ? (
            <Loader />
          ) : !isPending && activeSession ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="cursor-pointer size-8 rounded-[8px] border border-[var(--dash-hairline)] overflow-hidden flex items-center justify-center bg-[var(--dash-raised)] text-[var(--dash-text-primary)] text-[12px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]"
                >
                  {activeSession.user?.image ? (
                    <Image
                      src={activeSession.user.image}
                      alt={activeSession.user?.name ?? "Account avatar"}
                      className="size-full object-cover"
                      width={32}
                      height={32}
                    />
                  ) : (
                    getInitials(activeSession.user?.name, activeSession.user?.email)
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-52 rounded-[10px]" align="end">
                <DropdownMenuItem asChild>
                  <Link href="/account" className="flex items-center gap-2">
                    <User className="size-4" strokeWidth={1.5} />
                    <span>Account</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleSignOut}
                  className="flex items-center gap-2"
                >
                  <LogOut className="size-4" strokeWidth={1.5} />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : !isPending && !isAuthRoute ? (
            <div className="hidden sm:flex items-center gap-4">
              {demoMode ? (
                <Link
                  href="/signin"
                  className="inline-flex h-9 items-center justify-center rounded-[8px] px-4 text-[13px] font-medium bg-[#171717] text-[#fafafa] hover:bg-[#2a2a2a] dark:bg-[#ededed] dark:text-[#141415] dark:hover:bg-white transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]"
                >
                  Try demo
                </Link>
              ) : (
                <>
                  <Link
                    href="/signin"
                    className="text-[14px] text-[var(--dash-text-secondary)] hover:text-[var(--dash-text-primary)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/signup"
                    className="inline-flex h-9 items-center justify-center rounded-[8px] px-4 text-[13px] font-medium bg-[#171717] text-[#fafafa] hover:bg-[#2a2a2a] dark:bg-[#ededed] dark:text-[#141415] dark:hover:bg-white transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]"
                  >
                    Get started
                  </Link>
                </>
              )}
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="md:hidden size-8 rounded-[8px] border border-[var(--dash-hairline)] bg-[var(--dash-card)] flex items-center justify-center text-[var(--dash-text-primary)] cursor-pointer"
          >
            {mobileOpen ? (
              <X className="size-4" strokeWidth={1.5} />
            ) : (
              <Menu className="size-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="md:hidden border-t border-[var(--dash-hairline)] bg-[var(--dash-bg)] px-6 py-4 space-y-3">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="h-9 px-2 rounded-[8px] flex items-center text-[14px] text-[var(--dash-text-secondary)] hover:bg-[var(--dash-raised)] hover:text-[var(--dash-text-primary)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          {!isPending && !activeSession && !isAuthRoute ? (
            <div className="pt-3 border-t border-[var(--dash-hairline)] flex items-center gap-3">
              {demoMode ? (
                <Link
                  href="/signin"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 h-9 rounded-[8px] bg-[#171717] text-[#fafafa] dark:bg-[#ededed] dark:text-[#141415] flex items-center justify-center text-[13px] font-medium"
                >
                  Try demo
                </Link>
              ) : (
                <>
                  <Link
                    href="/signin"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 h-9 rounded-[8px] border border-[var(--dash-hairline)] bg-[var(--dash-card)] flex items-center justify-center text-[13px] font-medium text-[var(--dash-text-primary)]"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 h-9 rounded-[8px] bg-[#171717] text-[#fafafa] dark:bg-[#ededed] dark:text-[#141415] flex items-center justify-center text-[13px] font-medium"
                  >
                    Get started
                  </Link>
                </>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </header>
  );
};
