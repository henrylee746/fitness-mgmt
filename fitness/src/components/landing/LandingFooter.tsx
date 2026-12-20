"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getRoleHomePath } from "@/lib/roles";

interface LandingFooterProps {
  isAuthenticated: boolean;
  role?: string | null;
  demoMode?: boolean;
}

export function LandingFooter({
  isAuthenticated,
  role,
  demoMode = false,
}: LandingFooterProps) {
  const portalHref = getRoleHomePath(role);

  return (
    <footer className="w-full bg-[var(--dash-bg)]">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8 py-16 lg:py-20">
        <div className="rounded-[16px] border border-[var(--dash-hairline)] bg-[var(--dash-card)] p-8 sm:p-12 shadow-[var(--dash-shadow-sm)] flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-xl">
            <h2 className="text-[26px] sm:text-[32px] leading-[1.15] tracking-[-0.02em] font-medium text-[var(--dash-text-primary)]">
              Start managing classes and member progress
            </h2>
            <p className="mt-3 text-[15px] leading-[24px] text-[var(--dash-text-secondary)]">
              {demoMode
                ? "Sign in with a pre-seeded member, trainer, or admin account to explore the workspaces"
                : "Create an account to explore the member, trainer, and admin workspaces"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            {isAuthenticated ? (
              <Link
                href={portalHref}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[8px] px-5 text-[13px] font-medium bg-[#171717] text-[#fafafa] hover:bg-[#2a2a2a] dark:bg-[#ededed] dark:text-[#141415] dark:hover:bg-white transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]"
              >
                <span>Open your hub</span>
                <ArrowRight className="size-4" strokeWidth={1.5} />
              </Link>
            ) : demoMode ? (
              <Link
                href="/signin"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[8px] px-5 text-[13px] font-medium bg-[#171717] text-[#fafafa] hover:bg-[#2a2a2a] dark:bg-[#ededed] dark:text-[#141415] dark:hover:bg-white transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]"
              >
                <span>Try demo</span>
                <ArrowRight className="size-4" strokeWidth={1.5} />
              </Link>
            ) : (
              <>
                <Link
                  href="/signup"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-[8px] px-5 text-[13px] font-medium bg-[#171717] text-[#fafafa] hover:bg-[#2a2a2a] dark:bg-[#ededed] dark:text-[#141415] dark:hover:bg-white transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]"
                >
                  <span>Create account</span>
                  <ArrowRight className="size-4" strokeWidth={1.5} />
                </Link>
                <Link
                  href="/signin"
                  className="text-[14px] text-[var(--dash-text-secondary)] hover:text-[var(--dash-text-primary)] transition-colors duration-150 px-2"
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--dash-hairline)]">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="size-1.5 bg-[var(--dash-accent)] shrink-0"
              />
              <span className="text-[15px] font-semibold text-[var(--dash-text-primary)] leading-none">
                Fitness Mgmt
              </span>
            </div>
            <p className="font-mono text-[12px] text-[var(--dash-text-muted)]">
              Next.js · Prisma · PostgreSQL · Better Auth
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-[var(--dash-text-secondary)]"
          >
            <Link
              href="/member"
              className="hover:text-[var(--dash-text-primary)] transition-colors duration-150"
            >
              Member
            </Link>
            <Link
              href="/trainer"
              className="hover:text-[var(--dash-text-primary)] transition-colors duration-150"
            >
              Trainer
            </Link>
            <Link
              href="/admin"
              className="hover:text-[var(--dash-text-primary)] transition-colors duration-150"
            >
              Admin
            </Link>
            <Link
              href="/account"
              className="hover:text-[var(--dash-text-primary)] transition-colors duration-150"
            >
              Account
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
