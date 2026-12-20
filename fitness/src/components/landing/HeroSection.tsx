"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { Activity, ArrowRight, Building2, Dumbbell } from "lucide-react";
import { Loader } from "@/components/ui/loader";

interface HeroSectionProps {
  isAuthenticated: boolean;
  isAuthPending: boolean;
  userName?: string | null;
  role?: string | null;
  onSignOut: () => void;
  demoMode?: boolean;
}

const ROLE_HUB_MAP: Record<string, { label: string; href: string }> = {
  admin: { label: "Open admin portal", href: "/admin" },
  trainer: { label: "Open trainer roster", href: "/trainer" },
  member: { label: "Open member hub", href: "/member" },
};

const PREVIEW_SESSIONS = [
  {
    name: "Lifting with John",
    meta: "Studio A · John Peterson",
    time: "Dec 18 · 10:00 AM",
  },
  {
    name: "Yoga with John",
    meta: "Studio B · John Peterson",
    time: "Dec 20 · 02:00 PM",
  },
];

export function HeroSection({
  isAuthenticated,
  isAuthPending,
  role,
  onSignOut,
  demoMode = false,
}: HeroSectionProps) {
  const normalizedRole = role?.toLowerCase() ?? "member";
  const primaryHub = ROLE_HUB_MAP[normalizedRole] ?? ROLE_HUB_MAP.member;

  return (
    <section className="relative w-full overflow-hidden bg-[#141415] border-b border-[var(--dash-hairline)]">
      <div aria-hidden="true" className="absolute inset-0">
        <Image
          src="/fitness.jpg"
          alt="Athlete gripping a loaded barbell on dark gym floor tiles"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[68%_center]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#141415] via-[#141415]/85 to-[#141415]/30" />
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#141415]/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[var(--dash-bg)] via-[var(--dash-bg)]/80 to-transparent" />
      </div>

      <div className="relative z-10 mx-auto max-w-[1280px] px-6 lg:px-8 pt-14 sm:pt-20 lg:pt-24">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-2xl pb-10 sm:pb-12"
        >
          <h1 className="text-[36px] sm:text-[52px] lg:text-[60px] leading-[1.05] tracking-[-0.025em] font-medium text-[#ededed]">
            Class scheduling and member metrics for your gym
          </h1>

          <p className="mt-5 max-w-[34rem] text-[17px] sm:text-[19px] leading-[28px] font-normal text-[#a1a1a6]">
            Members log weight and book classes, trainers manage rosters, and
            admins coordinate studio rooms in one shared workspace
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {isAuthPending ? (
              <div className="inline-flex h-11 items-center gap-2.5 rounded-[8px] border border-white/15 bg-white/[0.06] px-5 text-[13px] text-[#a1a1a6]">
                <Loader className="size-4" />
                <span>Syncing session</span>
              </div>
            ) : isAuthenticated ? (
              <>
                <Link
                  href={primaryHub.href}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-[8px] bg-[#ededed] px-5 text-[14px] font-medium text-[#141415] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98]"
                >
                  <span>{primaryHub.label}</span>
                  <ArrowRight className="size-4" strokeWidth={1.5} />
                </Link>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="cursor-pointer inline-flex h-11 items-center justify-center rounded-[8px] border border-white/15 bg-white/[0.06] px-5 text-[14px] font-medium text-[#ededed] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white/[0.12] active:scale-[0.98]"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  href={demoMode ? "/signin" : "/signup"}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-[8px] bg-[#ededed] px-5 text-[14px] font-medium text-[#141415] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98]"
                >
                  <span>{demoMode ? "Try demo" : "Create account"}</span>
                  <ArrowRight className="size-4" strokeWidth={1.5} />
                </Link>
                <a
                  href="#portals"
                  className="inline-flex h-11 items-center justify-center rounded-[8px] border border-white/15 bg-white/[0.06] px-5 text-[14px] font-medium text-[#ededed] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white/[0.12] active:scale-[0.98]"
                >
                  Explore portals
                </a>
              </>
            )}
          </div>
        </motion.div>

        <div className="rounded-t-[16px] border border-b-0 border-white/10 bg-[#141415] text-[#ededed] shadow-[0_24px_64px_rgba(0,0,0,0.45)] overflow-hidden">
          <div className="flex">
            <aside
              aria-hidden="true"
              className="hidden md:flex md:flex-col md:w-[200px] md:shrink-0 bg-[#0f0f10] border-r border-white/[0.08] p-3"
            >
              <div className="h-9 px-2 flex items-center gap-2.5 border-b border-white/[0.08] pb-3 mb-3">
                <span className="size-1.5 bg-[#f97316] shrink-0" />
                <span className="text-[14px] font-semibold text-[#ededed] leading-none">
                  Fitness Mgmt
                </span>
              </div>

              <p className="px-2 mb-1.5 text-[11px] text-[#85858b]">
                Workspaces
              </p>
              <div className="space-y-1">
                <div className="h-8 px-2 rounded-[8px] bg-[#232325] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] flex items-center justify-between text-[13px] font-medium text-[#ededed]">
                  <span className="flex items-center gap-2">
                    <Activity className="size-4 text-[#ededed]" strokeWidth={1.5} />
                    <span>Member</span>
                  </span>
                  <span className="size-1.5 bg-[#f97316]" />
                </div>
                <div className="h-8 px-2 rounded-[8px] flex items-center gap-2 text-[13px] text-[#a1a1a6]">
                  <Dumbbell className="size-4" strokeWidth={1.5} />
                  <span>Trainer</span>
                </div>
                <div className="h-8 px-2 rounded-[8px] flex items-center gap-2 text-[13px] text-[#a1a1a6]">
                  <Building2 className="size-4" strokeWidth={1.5} />
                  <span>Admin</span>
                </div>
              </div>
            </aside>

            <div className="flex-1 min-w-0 p-5 sm:p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-4 border-b border-white/[0.08] pb-3">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-[16px] font-medium text-[#ededed]">
                    Member hub
                  </span>
                  <span className="font-mono text-[12px] text-[#85858b]">
                    Henry Lee
                  </span>
                </div>
                <span className="font-mono text-[12px] text-[#85858b]">
                  Member account
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-[12px] border border-white/[0.08] bg-[#19191b] p-4 space-y-2">
                  <p className="text-[12px] text-[#a1a1a6]">Current weight</p>
                  <div>
                    <p className="text-[24px] leading-none font-medium tabular-nums text-[#ededed]">
                      180{" "}
                      <span className="text-[13px] font-normal text-[#85858b]">
                        lbs
                      </span>
                    </p>
                    <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#4cc38a]">
                      -2 lbs vs previous entry
                    </p>
                  </div>
                </div>

                <div className="rounded-[12px] border border-white/[0.08] bg-[#19191b] p-4 space-y-2">
                  <p className="text-[12px] text-[#a1a1a6]">Target weight</p>
                  <div>
                    <p className="text-[24px] leading-none font-medium tabular-nums text-[#ededed]">
                      175{" "}
                      <span className="text-[13px] font-normal text-[#85858b]">
                        lbs
                      </span>
                    </p>
                    <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#f97316]">
                      5 lbs to go
                    </p>
                  </div>
                </div>

                <div className="hidden sm:block rounded-[12px] border border-white/[0.08] bg-[#19191b] p-4 space-y-2">
                  <p className="text-[12px] text-[#a1a1a6]">Upcoming classes</p>
                  <div>
                    <p className="text-[24px] leading-none font-medium tabular-nums text-[#ededed]">
                      2
                    </p>
                    <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#f97316]">
                      Next Dec 18 · 10:00 AM
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 rounded-[12px] border border-white/[0.08] bg-[#19191b] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-[14px] font-medium text-[#ededed]">
                        Weight trajectory
                      </p>
                      <p className="text-[12px] text-[#85858b]">
                        6 logged entries · Updated Dec 11
                      </p>
                    </div>
                    <span className="font-mono text-[12px] tabular-nums text-[#a1a1a6]">
                      5 lbs above 175 lb target
                    </span>
                  </div>

                  <div className="h-[150px] w-full">
                    <svg
                      viewBox="0 0 600 150"
                      className="h-full w-full overflow-visible"
                      aria-label="Sample member weight trajectory chart"
                      role="img"
                    >
                      <defs>
                        <linearGradient
                          id="heroChartArea"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#f97316"
                            stopOpacity="0.18"
                          />
                          <stop
                            offset="100%"
                            stopColor="#f97316"
                            stopOpacity="0"
                          />
                        </linearGradient>
                      </defs>

                      {[20, 55, 90, 125].map((y) => (
                        <line
                          key={y}
                          x1="36"
                          y1={y}
                          x2="588"
                          y2={y}
                          stroke="rgba(237,237,237,0.08)"
                          strokeWidth="1"
                        />
                      ))}

                      <text
                        x="28"
                        y="24"
                        textAnchor="end"
                        className="fill-[#85858b] font-mono text-[10px]"
                      >
                        192
                      </text>
                      <text
                        x="28"
                        y="59"
                        textAnchor="end"
                        className="fill-[#85858b] font-mono text-[10px]"
                      >
                        185
                      </text>
                      <text
                        x="28"
                        y="94"
                        textAnchor="end"
                        className="fill-[#85858b] font-mono text-[10px]"
                      >
                        179
                      </text>
                      <text
                        x="28"
                        y="129"
                        textAnchor="end"
                        className="fill-[#85858b] font-mono text-[10px]"
                      >
                        172
                      </text>

                      <line
                        x1="36"
                        y1="112"
                        x2="588"
                        y2="112"
                        stroke="#f97316"
                        strokeOpacity="0.55"
                        strokeDasharray="4 4"
                        strokeWidth="1.25"
                      />
                      <text
                        x="588"
                        y="106"
                        textAnchor="end"
                        className="fill-[#f97316] font-mono text-[10px]"
                      >
                        Target 175 lbs
                      </text>

                      <path
                        d="M 36 34 C 95 41, 120 45, 146 47 C 195 52, 225 54, 256 58 C 310 64, 340 67, 367 71 C 420 77, 450 80, 478 84 C 525 89, 555 92, 588 94 L 588 125 L 36 125 Z"
                        fill="url(#heroChartArea)"
                      />
                      <path
                        d="M 36 34 C 95 41, 120 45, 146 47 C 195 52, 225 54, 256 58 C 310 64, 340 67, 367 71 C 420 77, 450 80, 478 84 C 525 89, 555 92, 588 94"
                        fill="none"
                        stroke="#f97316"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />

                      {[
                        [36, 34],
                        [146, 47],
                        [256, 58],
                        [367, 71],
                        [478, 84],
                        [588, 94],
                      ].map(([cx, cy], idx) => (
                        <circle
                          key={idx}
                          cx={cx}
                          cy={cy}
                          r={idx === 5 ? 4 : 2.75}
                          fill={idx === 5 ? "#f97316" : "#19191b"}
                          stroke="#f97316"
                          strokeWidth="2"
                        />
                      ))}

                      {[
                        { x: 36, label: "Oct 18", anchor: "start" as const },
                        { x: 146, label: "Oct 28", anchor: "middle" as const },
                        { x: 256, label: "Nov 8", anchor: "middle" as const },
                        { x: 367, label: "Nov 19", anchor: "middle" as const },
                        { x: 478, label: "Nov 30", anchor: "middle" as const },
                        { x: 588, label: "Dec 11", anchor: "end" as const },
                      ].map((tick) => (
                        <text
                          key={tick.label}
                          x={tick.x}
                          y="144"
                          textAnchor={tick.anchor}
                          className="fill-[#85858b] font-mono text-[10px]"
                        >
                          {tick.label}
                        </text>
                      ))}
                    </svg>
                  </div>
                </div>

                <div className="hidden lg:flex lg:col-span-4 flex-col rounded-[12px] border border-white/[0.08] bg-[#19191b] overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
                    <span className="text-[14px] font-medium text-[#ededed]">
                      Booked sessions
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#85858b]">
                      2 upcoming
                    </span>
                  </div>
                  <ul className="divide-y divide-white/[0.08]">
                    {PREVIEW_SESSIONS.map((item) => (
                      <li key={item.name} className="px-4 py-3 space-y-1">
                        <p className="text-[13px] font-medium text-[#ededed]">
                          {item.name}
                        </p>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#85858b]">
                          <span className="truncate">{item.meta}</span>
                          <span className="font-mono tabular-nums shrink-0">
                            {item.time}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
