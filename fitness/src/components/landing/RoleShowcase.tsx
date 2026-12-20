"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  ArrowRight,
  Building2,
  Check,
  Dumbbell,
  Search,
} from "lucide-react";

type RoleId = "member" | "trainer" | "admin";

interface RoleConfig {
  id: RoleId;
  label: string;
  portalName: string;
  headline: string;
  summary: string;
  href: string;
  ctaLabel: string;
  highlights: Array<{ title: string; detail: string }>;
}

const ROLES: RoleConfig[] = [
  {
    id: "member",
    label: "Members",
    portalName: "Member hub",
    headline: "Your training schedule and weight trajectory in one view",
    summary:
      "Members update personal details, record timestamped weight entries against target goals, and register for upcoming group sessions.",
    href: "/member",
    ctaLabel: "Member hub",
    highlights: [
      {
        title: "Weight trajectory chart",
        detail:
          "Track logged weigh-ins over time against your target line.",
      },
      {
        title: "Group class registration",
        detail:
          "Browse upcoming classes with duplicate-booking protection at the database layer.",
      },
      {
        title: "Profile and goal updates",
        detail:
          "Update your contact details and target weight directly from your workspace.",
      },
    ],
  },
  {
    id: "trainer",
    label: "Trainers",
    portalName: "Trainer roster",
    headline: "Inspect member metrics and filter upcoming classes",
    summary:
      "Trainers filter the studio schedule by instructor and look up any club member by name to check recent weight and target goals.",
    href: "/trainer",
    ctaLabel: "Trainer roster",
    highlights: [
      {
        title: "Member lookup by name",
        detail:
          "View a member's latest logged weight, goal weight, and remaining delta.",
      },
      {
        title: "Instructor schedule filter",
        detail:
          "Filter upcoming group sessions by trainer with live booked seat counts.",
      },
      {
        title: "Role-scoped workspace",
        detail:
          "Server and API route guards restrict trainer views to trainer accounts.",
      },
    ],
  },
  {
    id: "admin",
    label: "Admins",
    portalName: "Admin schedule",
    headline: "Coordinate studio rooms, trainers, and class capacity",
    summary:
      "Admins create group classes, assign rooms and trainers, and reassign rooms across scheduled sessions while enforcing room capacity.",
    href: "/admin",
    ctaLabel: "Admin schedule",
    highlights: [
      {
        title: "Room capacity enforcement",
        detail:
          "Reassign rooms inline while blocking rooms smaller than the class capacity.",
      },
      {
        title: "Class and trainer scheduling",
        detail:
          "Create sessions with date, time, seat limit, trainer, and assigned studio.",
      },
      {
        title: "Studio utilization overview",
        detail:
          "Review scheduled session count and filled seats per studio room.",
      },
    ],
  },
];

const INITIAL_CLASSES = [
  {
    id: "c1",
    name: "Morning Vinyasa Flow",
    trainer: "Elena Cruz",
    room: "Studio B",
    time: "07:00 AM",
    booked: 12,
    capacity: 15,
    isJoined: true,
  },
  {
    id: "c2",
    name: "Strength Foundations",
    trainer: "John Peterson",
    room: "Studio A",
    time: "09:30 AM",
    booked: 15,
    capacity: 20,
    isJoined: false,
  },
  {
    id: "c3",
    name: "Endurance Rhythm Ride",
    trainer: "Lisa Roberts",
    room: "Cycling Room",
    time: "05:30 PM",
    booked: 10,
    capacity: 12,
    isJoined: false,
  },
];

function MemberPreview() {
  const [classes, setClasses] = useState(INITIAL_CLASSES);

  const toggleJoin = (id: string) => {
    setClasses((prev) =>
      prev.map((cls) => {
        if (cls.id !== id) return cls;
        const nextJoined = !cls.isJoined;
        return {
          ...cls,
          isJoined: nextJoined,
          booked: nextJoined ? cls.booked + 1 : cls.booked - 1,
        };
      }),
    );
  };

  return (
    <div className="space-y-4">
      <div className="rounded-[12px] border border-[var(--dash-hairline)] bg-[var(--dash-bg)] p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[12px] text-[var(--dash-text-muted)]">
              Weight trajectory · 6 entries
            </p>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="text-[26px] leading-none font-medium tabular-nums text-[var(--dash-text-primary)]">
                171 lbs
              </span>
              <span className="font-mono text-[12px] tabular-nums text-[var(--dash-positive)]">
                -5 lbs toward 165 lb target
              </span>
            </div>
          </div>
          <span className="font-mono text-[12px] tabular-nums text-[var(--dash-accent-ink)]">
            Target 165 lbs
          </span>
        </div>

        <div className="h-24 w-full">
          <svg
            viewBox="0 0 420 90"
            className="h-full w-full overflow-visible"
            fill="none"
            aria-label="Sample weight progress chart"
          >
            <defs>
              <linearGradient id="showcaseChartFill" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--dash-accent)"
                  stopOpacity="0.16"
                />
                <stop
                  offset="100%"
                  stopColor="var(--dash-accent)"
                  stopOpacity="0"
                />
              </linearGradient>
            </defs>

            {[16, 44, 72].map((y) => (
              <line
                key={y}
                x1="0"
                y1={y}
                x2="420"
                y2={y}
                stroke="var(--dash-hairline)"
                strokeWidth="1"
              />
            ))}

            <line
              x1="0"
              y1="72"
              x2="420"
              y2="72"
              stroke="var(--dash-accent)"
              strokeOpacity="0.55"
              strokeDasharray="4 4"
              strokeWidth="1.25"
            />

            <path
              d="M0 18 C 35 22, 50 25, 70 26 C 100 28, 120 30, 140 31 C 170 35, 190 40, 210 42 C 240 44, 260 45, 280 46 C 310 50, 330 53, 350 55 C 380 57, 400 59, 420 60 L 420 90 L 0 90 Z"
              fill="url(#showcaseChartFill)"
            />
            <path
              d="M0 18 C 35 22, 50 25, 70 26 C 100 28, 120 30, 140 31 C 170 35, 190 40, 210 42 C 240 44, 260 45, 280 46 C 310 50, 330 53, 350 55 C 380 57, 400 59, 420 60"
              stroke="var(--dash-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {[
              [0, 18],
              [70, 26],
              [140, 31],
              [210, 42],
              [280, 46],
              [350, 55],
              [420, 60],
            ].map(([cx, cy], idx) => (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r={idx === 6 ? 4 : 2.5}
                fill={idx === 6 ? "var(--dash-accent)" : "var(--dash-bg)"}
                stroke="var(--dash-accent)"
                strokeWidth="2"
              />
            ))}
          </svg>
        </div>
      </div>

      <div className="rounded-[12px] border border-[var(--dash-hairline)] bg-[var(--dash-bg)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--dash-hairline)] px-4 py-3">
          <span className="text-[13px] font-medium text-[var(--dash-text-primary)]">
            Available group classes
          </span>
          <span className="font-mono text-[12px] text-[var(--dash-text-muted)]">
            Click to toggle booking
          </span>
        </div>
        <div className="divide-y divide-[var(--dash-hairline)]">
          {classes.map((cls) => {
            const fillPct = Math.round((cls.booked / cls.capacity) * 100);
            return (
              <div
                key={cls.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[var(--dash-text-primary)] truncate">
                    {cls.name}
                  </p>
                  <p className="text-[12px] text-[var(--dash-text-secondary)] truncate">
                    {cls.time} · {cls.room} · {cls.trainer}
                  </p>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-secondary)]">
                      {cls.booked} / {cls.capacity}
                    </span>
                    <div className="h-1 w-9 rounded-full bg-[var(--dash-raised)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${fillPct}%`,
                          backgroundColor:
                            fillPct >= 75
                              ? "var(--dash-accent)"
                              : "var(--dash-text-muted)",
                        }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleJoin(cls.id)}
                    className={`cursor-pointer inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-medium transition-colors duration-150 ${
                      cls.isJoined
                        ? "bg-[#171717] text-[#fafafa] dark:bg-[#ededed] dark:text-[#141415]"
                        : "border border-[var(--dash-hairline)] bg-[var(--dash-card)] text-[var(--dash-text-primary)] hover:border-[var(--dash-hairline-strong)]"
                    }`}
                  >
                    {cls.isJoined ? (
                      <>
                        <Check className="size-3.5" strokeWidth={1.5} />
                        <span>Booked</span>
                      </>
                    ) : (
                      <span>Book spot</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const SAMPLE_MEMBERS = [
  {
    id: "m1",
    name: "Henry Lee",
    email: "henry@example.com",
    weight: 180,
    goal: 175,
    nextClass: "Lifting with John",
  },
  {
    id: "m2",
    name: "Sarah Kim",
    email: "sarah@example.com",
    weight: 148,
    goal: 145,
    nextClass: "Endurance Rhythm Ride",
  },
  {
    id: "m3",
    name: "Jordan Patel",
    email: "jordan.patel@example.com",
    weight: 192,
    goal: 185,
    nextClass: "Strength Foundations",
  },
  {
    id: "m4",
    name: "Samira Brooks",
    email: "samira.brooks@example.com",
    weight: 145,
    goal: 145,
    nextClass: "Morning Vinyasa Flow",
  },
];

function TrainerPreview() {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("m1");

  const filtered = SAMPLE_MEMBERS.filter((m) =>
    m.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const activeMember =
    filtered.find((m) => m.id === selectedId) ??
    filtered[0] ??
    SAMPLE_MEMBERS[0];

  const delta = activeMember.goal - activeMember.weight;

  return (
    <div className="space-y-4">
      <div className="rounded-[12px] border border-[var(--dash-hairline)] bg-[var(--dash-bg)] overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-[var(--dash-hairline)] px-4 py-3">
          <Search
            className="size-4 text-[var(--dash-text-muted)] shrink-0"
            strokeWidth={1.5}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by first or last name"
            aria-label="Search sample members"
            className="w-full bg-transparent text-[14px] text-[var(--dash-text-primary)] placeholder:text-[var(--dash-text-muted)] focus:outline-none"
          />
          <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)] shrink-0">
            {filtered.length} {filtered.length === 1 ? "match" : "matches"}
          </span>
        </div>

        <div className="divide-y divide-[var(--dash-hairline)]">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-[var(--dash-text-muted)]">
              No matching members found
            </div>
          ) : (
            filtered.map((member) => {
              const isSelected = member.id === activeMember.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedId(member.id)}
                  className={`cursor-pointer w-full text-left flex items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 ${
                    isSelected
                      ? "bg-[var(--dash-raised)]"
                      : "hover:bg-[var(--dash-raised)]/50 bg-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`size-1.5 shrink-0 ${
                        isSelected
                          ? "bg-[var(--dash-accent)]"
                          : "bg-[var(--dash-hairline-strong)]"
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[var(--dash-text-primary)] truncate">
                        {member.name}
                      </p>
                      <p className="text-[12px] text-[var(--dash-text-secondary)] truncate">
                        {member.nextClass}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <p className="text-[13px] font-medium text-[var(--dash-text-primary)]">
                      {member.weight} lbs
                    </p>
                    <p className="text-[11px] text-[var(--dash-text-muted)]">
                      Target {member.goal} lbs
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 rounded-[12px] border border-[var(--dash-hairline)] bg-[var(--dash-bg)] divide-x divide-[var(--dash-hairline)]">
        <div className="p-4">
          <p className="text-[12px] text-[var(--dash-text-muted)]">
            Last measured
          </p>
          <p className="mt-1 text-[20px] font-medium tabular-nums text-[var(--dash-text-primary)]">
            {activeMember.weight} lbs
          </p>
        </div>
        <div className="p-4">
          <p className="text-[12px] text-[var(--dash-text-muted)]">
            Target goal
          </p>
          <p className="mt-1 text-[20px] font-medium tabular-nums text-[var(--dash-text-primary)]">
            {activeMember.goal} lbs
          </p>
        </div>
        <div className="p-4">
          <p className="text-[12px] text-[var(--dash-text-muted)]">
            Remaining
          </p>
          <p
            className="mt-1 text-[20px] font-medium tabular-nums"
            style={{
              color:
                delta === 0
                  ? "var(--dash-positive)"
                  : "var(--dash-accent-ink)",
            }}
          >
            {delta === 0
              ? "On target"
              : `${delta > 0 ? "+" : ""}${delta} lbs`}
          </p>
        </div>
      </div>
    </div>
  );
}

const ROOMS = [
  {
    id: "studio-a",
    name: "Studio A",
    capacity: 20,
    bookedSeats: 20,
    totalSeats: 30,
    sessions: [
      {
        time: "10:00 AM",
        title: "Lifting with John",
        trainer: "John Peterson",
        seats: "16 / 20",
      },
      {
        time: "09:00 AM",
        title: "Deep meditation with Lisa",
        trainer: "Lisa Roberts",
        seats: "4 / 10",
      },
    ],
  },
  {
    id: "studio-b",
    name: "Studio B",
    capacity: 15,
    bookedSeats: 9,
    totalSeats: 15,
    sessions: [
      {
        time: "02:00 PM",
        title: "Yoga with John",
        trainer: "John Peterson",
        seats: "9 / 15",
      },
    ],
  },
  {
    id: "cycling-room",
    name: "Cycling Room",
    capacity: 12,
    bookedSeats: 11,
    totalSeats: 12,
    sessions: [
      {
        time: "06:00 PM",
        title: "Calisthenics with Lisa",
        trainer: "Lisa Roberts",
        seats: "11 / 12",
      },
    ],
  },
];

function AdminPreview() {
  const [activeRoomId, setActiveRoomId] = useState(ROOMS[0].id);
  const activeRoom = ROOMS.find((r) => r.id === activeRoomId) ?? ROOMS[0];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {ROOMS.map((room) => {
          const isSelected = room.id === activeRoom.id;
          const pct = Math.round((room.bookedSeats / room.totalSeats) * 100);
          return (
            <button
              key={room.id}
              type="button"
              onClick={() => setActiveRoomId(room.id)}
              className={`cursor-pointer text-left rounded-[12px] border p-4 transition-colors duration-150 ${
                isSelected
                  ? "border-[var(--dash-hairline-strong)] bg-[var(--dash-raised)]"
                  : "border-[var(--dash-hairline)] bg-[var(--dash-bg)] hover:border-[var(--dash-hairline-strong)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-medium text-[var(--dash-text-primary)] truncate">
                  {room.name}
                </span>
                <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)] shrink-0">
                  Max {room.capacity}
                </span>
              </div>
              <div className="mt-3 h-1 w-full rounded-full bg-[var(--dash-card)] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor:
                      pct >= 75
                        ? "var(--dash-accent)"
                        : "var(--dash-text-muted)",
                  }}
                />
              </div>
              <p className="mt-2 font-mono text-[12px] tabular-nums text-[var(--dash-text-secondary)]">
                {room.sessions.length}{" "}
                {room.sessions.length === 1 ? "session" : "sessions"} ·{" "}
                {room.bookedSeats}/{room.totalSeats} seats
              </p>
            </button>
          );
        })}
      </div>

      <div className="rounded-[12px] border border-[var(--dash-hairline)] bg-[var(--dash-bg)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--dash-hairline)] px-4 py-3">
          <span className="text-[13px] font-medium text-[var(--dash-text-primary)]">
            {activeRoom.name} schedule
          </span>
          <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)]">
            {activeRoom.sessions.length}{" "}
            {activeRoom.sessions.length === 1 ? "session" : "sessions"}
          </span>
        </div>
        <div className="divide-y divide-[var(--dash-hairline)]">
          {activeRoom.sessions.map((session) => (
            <div
              key={`${activeRoom.id}-${session.time}`}
              className="flex items-center justify-between gap-4 px-4 py-3.5"
            >
              <div className="flex items-center gap-4 min-w-0">
                <span className="font-mono text-[12px] tabular-nums text-[var(--dash-accent-ink)] w-16 shrink-0">
                  {session.time}
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[var(--dash-text-primary)] truncate">
                    {session.title}
                  </p>
                  <p className="text-[12px] text-[var(--dash-text-secondary)] truncate">
                    {session.trainer}
                  </p>
                </div>
              </div>
              <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-secondary)] shrink-0">
                {session.seats}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const ROLE_ICONS: Record<RoleId, typeof Activity> = {
  member: Activity,
  trainer: Dumbbell,
  admin: Building2,
};

export function RoleShowcase({
  isAuthenticated,
  demoMode = false,
}: {
  isAuthenticated: boolean;
  demoMode?: boolean;
}) {
  const [activeRole, setActiveRole] = useState<RoleId>("member");
  const current = ROLES.find((r) => r.id === activeRole) ?? ROLES[0];

  return (
    <section
      id="portals"
      className="w-full border-b border-[var(--dash-hairline)] bg-[var(--dash-bg)] py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="text-[28px] sm:text-[34px] leading-[1.15] tracking-[-0.02em] font-medium text-[var(--dash-text-primary)]">
              One workspace for every role
            </h2>
            <p className="mt-2 max-w-xl text-[15px] leading-[24px] text-[var(--dash-text-secondary)]">
              Each role opens a focused view backed by the same live club
              database
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Platform role workspaces"
            className="inline-grid grid-cols-3 gap-1 rounded-[10px] border border-[var(--dash-hairline)] bg-[var(--dash-raised)] p-1 self-start lg:self-auto"
          >
            {ROLES.map((role) => {
              const Icon = ROLE_ICONS[role.id];
              const isSelected = activeRole === role.id;
              return (
                <button
                  key={role.id}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => setActiveRole(role.id)}
                  className={`cursor-pointer h-9 px-3.5 rounded-[8px] flex items-center justify-center gap-2 text-[13px] transition-colors duration-150 ${
                    isSelected
                      ? "bg-[var(--dash-card)] text-[var(--dash-text-primary)] font-medium shadow-[var(--dash-shadow-sm)]"
                      : "text-[var(--dash-text-secondary)] hover:text-[var(--dash-text-primary)]"
                  }`}
                >
                  <Icon className="size-4 shrink-0" strokeWidth={1.5} />
                  <span>{role.label}</span>
                  {isSelected ? (
                    <span
                      aria-hidden="true"
                      className="size-1.5 bg-[var(--dash-accent)] shrink-0"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-[14px] border border-[var(--dash-hairline)] bg-[var(--dash-card)] shadow-[var(--dash-shadow-sm)] p-6 sm:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start"
            >
              <div className="lg:col-span-5 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[12px] text-[var(--dash-accent-ink)]">
                    {current.portalName}
                  </span>
                  <h3 className="mt-2 text-[24px] sm:text-[28px] leading-[1.15] tracking-[-0.015em] font-medium text-[var(--dash-text-primary)]">
                    {current.headline}
                  </h3>
                  <p className="mt-3 text-[15px] leading-[24px] text-[var(--dash-text-secondary)]">
                    {current.summary}
                  </p>

                  <div className="mt-6 space-y-4 border-t border-[var(--dash-hairline)] pt-6">
                    {current.highlights.map((item) => (
                      <div key={item.title} className="space-y-0.5">
                        <p className="text-[14px] font-medium text-[var(--dash-text-primary)]">
                          {item.title}
                        </p>
                        <p className="text-[13px] leading-[20px] text-[var(--dash-text-secondary)]">
                          {item.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8">
                  <Link
                    href={
                      isAuthenticated
                        ? current.href
                        : demoMode
                          ? "/signin"
                          : "/signup"
                    }
                    className="inline-flex h-10 items-center gap-2 rounded-[8px] px-4 text-[13px] font-medium bg-[#171717] text-[#fafafa] hover:bg-[#2a2a2a] dark:bg-[#ededed] dark:text-[#141415] dark:hover:bg-white transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]"
                  >
                    <span>
                      {isAuthenticated
                        ? `Open ${current.ctaLabel.toLowerCase()}`
                        : demoMode
                          ? `Try ${current.ctaLabel.toLowerCase()}`
                          : `Start with ${current.ctaLabel.toLowerCase()}`}
                    </span>
                    <ArrowRight className="size-4" strokeWidth={1.5} />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 min-w-0">
                {current.id === "member" ? (
                  <MemberPreview />
                ) : current.id === "trainer" ? (
                  <TrainerPreview />
                ) : (
                  <AdminPreview />
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
