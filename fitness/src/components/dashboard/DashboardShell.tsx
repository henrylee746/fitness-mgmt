"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  Activity,
  Building2,
  Dumbbell,
  Home,
  LogOut,
  Menu,
  Moon,
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";
import { authClient, setSigningOut } from "@/lib/auth-client";
import { SessionGuard } from "@/components/SessionGuard";
import { canAccessAdminPortal, canAccessTrainerPortal } from "@/lib/roles";
import { cn } from "@/lib/utils";

export type DashboardRoute = "member" | "trainer" | "admin";

export interface DashboardSectionLink {
  href: string;
  label: string;
}

interface DashboardUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

interface DashboardShellProps {
  activeRoute: DashboardRoute;
  role?: string | null;
  user: DashboardUser;
  title: string;
  contextMeta?: string;
  sectionLinks?: DashboardSectionLink[];
  skipSessionGuard?: boolean;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<string, string> = {
  member: "Member account",
  trainer: "Trainer account",
  admin: "Admin account",
};

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function DashboardShell({
  activeRoute,
  role,
  user,
  title,
  contextMeta,
  sectionLinks,
  skipSessionGuard = false,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const normalizedRole = role?.toLowerCase() ?? "member";
  const isDark = mounted && resolvedTheme === "dark";

  const workspaceItems: Array<{
    id: DashboardRoute;
    label: string;
    href: string;
    icon: typeof Activity;
  }> = [{ id: "member", label: "Member", href: "/member", icon: Activity }];

  if (canAccessTrainerPortal(normalizedRole)) {
    workspaceItems.push({
      id: "trainer",
      label: "Trainer",
      href: "/trainer",
      icon: Dumbbell,
    });
  }

  if (canAccessAdminPortal(normalizedRole)) {
    workspaceItems.push({
      id: "admin",
      label: "Admin",
      href: "/admin",
      icon: Building2,
    });
  }

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await authClient.signOut({
        fetchOptions: {
          onSuccess: () => {
            router.push("/");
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

  const renderSidebarBody = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="h-14 px-4 border-b border-[var(--dash-hairline)] flex items-center justify-between gap-2 shrink-0">
        <Link
          href="/"
          onClick={onNavigate}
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
        {onNavigate ? (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation"
            className="size-8 rounded-[8px] flex items-center justify-center text-[var(--dash-text-secondary)] hover:bg-[var(--dash-raised)] hover:text-[var(--dash-text-primary)] transition-colors duration-150 cursor-pointer lg:hidden"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        ) : null}
      </div>

      <nav
        aria-label="Dashboard navigation"
        className="flex-1 overflow-y-auto px-3 py-4"
      >
        <p className="px-2.5 mb-2 text-[12px] leading-4 text-[var(--dash-text-muted)]">
          Workspaces
        </p>
        <ul className="space-y-1">
          {workspaceItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeRoute;
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "h-9 px-2.5 rounded-[8px] flex items-center justify-between gap-2 text-[14px] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]",
                    isActive
                      ? "bg-[var(--dash-raised)] text-[var(--dash-text-primary)] font-medium border border-[var(--dash-hairline)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "border border-transparent text-[var(--dash-text-secondary)] hover:bg-[var(--dash-raised)]/60 hover:text-[var(--dash-text-primary)]",
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-4 flex items-center justify-center shrink-0">
                      <Icon className="size-4" strokeWidth={1.5} />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="size-1.5 bg-[var(--dash-accent)] shrink-0"
                    />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>

        {sectionLinks && sectionLinks.length > 0 ? (
          <>
            <p className="px-2.5 mt-6 mb-2 text-[12px] leading-4 text-[var(--dash-text-muted)]">
              Sections
            </p>
            <ul className="space-y-1">
              {sectionLinks.map((section) => (
                <li key={section.href}>
                  <a
                    href={section.href}
                    onClick={onNavigate}
                    className="h-8 px-2.5 rounded-[8px] flex items-center text-[13px] text-[var(--dash-text-secondary)] hover:bg-[var(--dash-raised)]/60 hover:text-[var(--dash-text-primary)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]"
                  >
                    {section.label}
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <p className="px-2.5 mt-6 mb-2 text-[12px] leading-4 text-[var(--dash-text-muted)]">
          General
        </p>
        <ul className="space-y-1">
          <li>
            <Link
              href="/"
              onClick={onNavigate}
              className="h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-[14px] text-[var(--dash-text-secondary)] hover:bg-[var(--dash-raised)]/60 hover:text-[var(--dash-text-primary)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]"
            >
              <span className="w-4 flex items-center justify-center shrink-0">
                <Home className="size-4" strokeWidth={1.5} />
              </span>
              <span>Home</span>
            </Link>
          </li>
          <li>
            <Link
              href="/account"
              onClick={onNavigate}
              className="h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-[14px] text-[var(--dash-text-secondary)] hover:bg-[var(--dash-raised)]/60 hover:text-[var(--dash-text-primary)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]"
            >
              <span className="w-4 flex items-center justify-center shrink-0">
                <UserIcon className="size-4" strokeWidth={1.5} />
              </span>
              <span>Account</span>
            </Link>
          </li>
        </ul>
      </nav>

      <div className="p-3 border-t border-[var(--dash-hairline)] space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          className="h-8 w-full px-2.5 rounded-[8px] flex items-center justify-between text-[13px] text-[var(--dash-text-secondary)] hover:bg-[var(--dash-raised)] hover:text-[var(--dash-text-primary)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]"
        >
          <span className="flex items-center gap-2.5">
            <span className="w-4 flex items-center justify-center shrink-0">
              {isDark ? (
                <Sun className="size-4" strokeWidth={1.5} />
              ) : (
                <Moon className="size-4" strokeWidth={1.5} />
              )}
            </span>
            <span>Theme</span>
          </span>
          <span className="font-mono text-[12px] text-[var(--dash-text-muted)]">
            {mounted ? (isDark ? "Dark" : "Light") : "System"}
          </span>
        </button>

        <div className="px-2 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-8 rounded-[8px] bg-[var(--dash-raised)] border border-[var(--dash-hairline)] overflow-hidden flex items-center justify-center text-[12px] font-medium text-[var(--dash-text-primary)] shrink-0">
              {user.image ? (
                <Image
                  src={user.image}
                  alt={user.name ?? "Account avatar"}
                  width={32}
                  height={32}
                  className="size-full object-cover"
                />
              ) : (
                getInitials(user.name, user.email)
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[var(--dash-text-primary)] truncate leading-tight">
                {user.name || user.email || "Signed in"}
              </p>
              <p className="text-[12px] font-mono text-[var(--dash-text-muted)] truncate leading-tight capitalize">
                {normalizedRole}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="size-8 rounded-[8px] flex items-center justify-center text-[var(--dash-text-muted)] hover:bg-[var(--dash-raised)] hover:text-[var(--dash-text-primary)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]"
          >
            <LogOut className="size-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="dashboard-shell min-h-screen flex flex-col lg:flex-row font-sans">
      {!skipSessionGuard ? <SessionGuard /> : null}

      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:w-[248px] bg-[var(--dash-sidebar)] border-r border-[var(--dash-hairline)]">
        {renderSidebarBody()}
      </aside>

      <header className="lg:hidden h-14 px-4 border-b border-[var(--dash-hairline)] bg-[var(--dash-sidebar)] flex items-center justify-between gap-3 sticky top-0 z-30">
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
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
          className="h-9 px-3 rounded-[8px] border border-[var(--dash-hairline)] bg-[var(--dash-card)] flex items-center gap-2 text-[13px] font-medium text-[var(--dash-text-primary)] cursor-pointer"
        >
          <Menu className="size-4" strokeWidth={1.5} />
          <span>Menu</span>
        </button>
      </header>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/50"
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full bg-[var(--dash-sidebar)] border-r border-[var(--dash-hairline)]">
            {renderSidebarBody(() => setMobileOpen(false))}
          </aside>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col lg:pl-[248px]">
        <div className="h-14 px-4 sm:px-6 lg:px-8 border-b border-[var(--dash-hairline)] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-baseline gap-3 min-w-0">
            <h1 className="text-[18px] font-medium text-[var(--dash-text-primary)] truncate">
              {title}
            </h1>
            {contextMeta ? (
              <span className="hidden sm:inline font-mono text-[12px] text-[var(--dash-text-muted)] tabular-nums truncate">
                {contextMeta}
              </span>
            ) : null}
          </div>
          <span className="font-mono text-[12px] text-[var(--dash-text-muted)] shrink-0">
            {ROLE_LABELS[normalizedRole] ?? "Member account"}
          </span>
        </div>

        <div className="flex-1 min-w-0 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
          {children}
        </div>
      </div>
    </div>
  );
}
