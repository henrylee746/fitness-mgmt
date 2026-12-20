"use client";

import { Activity, CalendarRange, KeyRound, Shield } from "lucide-react";

function getCapabilities(demoMode: boolean) {
  return [
    {
      icon: Shield,
      title: "Role-based access",
      description:
        "Server and API route guards separate member, trainer, and admin views across your club organization.",
      spec: "Better Auth · Role guards",
    },
    {
      icon: CalendarRange,
      title: "Room and seat limits",
      description:
        "Schedule classes with assigned trainers and rooms while enforcing room capacity and unique bookings in PostgreSQL.",
      spec: "PostgreSQL · Prisma",
    },
    {
      icon: Activity,
      title: "Weight history logs",
      description:
        "Store timestamped weight entries and target goals so members and trainers share an accurate baseline.",
      spec: "Timestamped entries",
    },
    demoMode
      ? {
          icon: KeyRound,
          title: "Demo access",
          description:
            "Explore all three portals immediately using pre-seeded member, trainer, and admin accounts. Email verification and Google OAuth are disabled in demo mode.",
          spec: "Pre-seeded demo roles",
        }
      : {
          icon: KeyRound,
          title: "Account onboarding",
          description:
            "Support verified email credentials, password resets, and Google sign-in with role selection on onboarding.",
          spec: "Email verify · Google OAuth",
        },
  ];
}

function getWorkflowSteps(demoMode: boolean) {
  return [
    demoMode
      ? {
          step: "01",
          title: "Pick a demo account",
          detail:
            "Sign in with a pre-seeded member, trainer, or admin account on the sign-in page.",
        }
      : {
          step: "01",
          title: "Create an account",
          detail:
            "Sign up with verified email or Google and choose your club role during onboarding.",
        },
    {
      step: "02",
      title: "Set targets or studios",
      detail:
        "Members log an initial weight target while admins configure rooms, trainers, and class times.",
    },
    {
      step: "03",
      title: "Run the daily schedule",
      detail:
        "Members reserve seats in upcoming classes, trainers look up member progress, and admins update studio assignments.",
    },
  ];
}

export function CapabilitiesGrid({ demoMode = false }: { demoMode?: boolean }) {
  const capabilities = getCapabilities(demoMode);
  const workflowSteps = getWorkflowSteps(demoMode);
  return (
    <section
      id="capabilities"
      className="w-full border-b border-[var(--dash-hairline)] bg-[var(--dash-bg)] py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-[28px] sm:text-[34px] leading-[1.15] tracking-[-0.02em] font-medium text-[var(--dash-text-primary)]">
            Built for daily club operations
          </h2>
          <p className="mt-2 text-[15px] leading-[24px] text-[var(--dash-text-secondary)]">
            Permissions, room capacity, and health logs enforced at the server
            and database layers
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10 border-t border-[var(--dash-hairline)] pt-10">
          {capabilities.map((cap) => {
            const Icon = cap.icon;
            return (
              <div key={cap.title} className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <Icon
                    className="size-4 text-[var(--dash-text-muted)] shrink-0"
                    strokeWidth={1.5}
                  />
                  <h3 className="text-[16px] font-medium text-[var(--dash-text-primary)]">
                    {cap.title}
                  </h3>
                </div>
                <p className="text-[14px] leading-[22px] text-[var(--dash-text-secondary)]">
                  {cap.description}
                </p>
                <p className="font-mono text-[12px] text-[var(--dash-text-muted)]">
                  {cap.spec}
                </p>
              </div>
            );
          })}
        </div>

        <div
          id="how-it-works"
          className="mt-20 pt-12 border-t border-[var(--dash-hairline)]"
        >
          <h2 className="text-[22px] sm:text-[26px] leading-[1.2] tracking-[-0.015em] font-medium text-[var(--dash-text-primary)]">
            How it works
          </h2>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
            {workflowSteps.map((item) => (
              <div key={item.step} className="space-y-2">
                <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)]">
                  {item.step}
                </span>
                <h3 className="text-[15px] font-medium text-[var(--dash-text-primary)]">
                  {item.title}
                </h3>
                <p className="text-[14px] leading-[22px] text-[var(--dash-text-secondary)]">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
