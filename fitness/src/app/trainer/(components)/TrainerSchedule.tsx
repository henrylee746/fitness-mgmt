"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  Panel,
  PanelBody,
  PanelHeader,
} from "@/components/dashboard/DashboardPrimitives";
import { TrainerScheduleSession } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LocalDate } from "@/components/dashboard/LocalDate";

export const TrainerSchedule = ({
  sessions,
}: {
  sessions: TrainerScheduleSession[];
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  const toggleSession = (sessionId: number) => {
    setExpandedIds((prev) => ({
      ...prev,
      [sessionId]: !prev[sessionId],
    }));
  };

  return (
    <Panel id="my-schedule" className="h-full flex flex-col">
      <PanelHeader
        title="My schedule"
        description="Select a session to view booked attendees"
        action={
          <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)]">
            {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
          </span>
        }
      />
      <PanelBody>
        {sessions.length === 0 ? (
          <p className="text-[13px] text-[var(--dash-text-muted)] py-2">
            No upcoming sessions assigned to you.
          </p>
        ) : (
          <ul className="space-y-3">
            {sessions.map((session) => {
              const isExpanded = Boolean(expandedIds[session.id]);
              const bookedCount = session.bookings.length;
              return (
                <li
                  key={session.id}
                  className="rounded-[10px] border border-[var(--dash-hairline)] bg-[var(--dash-bg)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleSession(session.id)}
                    aria-expanded={isExpanded}
                    className="w-full text-left px-4 py-3 flex items-center justify-between gap-4 hover:bg-[var(--dash-raised)]/50 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-accent)]"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[var(--dash-text-primary)] truncate">
                        {session.name}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--dash-text-secondary)]">
                        <span className="font-mono tabular-nums">
                          <LocalDate
                            value={session.dateTime}
                            format="dateTime"
                          />
                          {" · "}
                          {session.durationMinutes}m
                        </span>
                        <span
                          aria-hidden="true"
                          className="text-[var(--dash-text-muted)]"
                        >
                          ·
                        </span>
                        <span className="truncate">{session.room.name}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={cn(
                          "text-[12px] font-mono font-medium tabular-nums",
                          bookedCount > 0
                            ? "text-[var(--dash-accent-ink)]"
                            : "text-[var(--dash-text-muted)]",
                        )}
                      >
                        {bookedCount} / {session.capacity} booked
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        strokeWidth={1.5}
                        className={cn(
                          "size-4 text-[var(--dash-text-muted)] transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
                          isExpanded && "rotate-180",
                        )}
                      />
                    </div>
                  </button>
                  {isExpanded ? (
                    <div className="px-4 py-3 border-t border-[var(--dash-hairline)] bg-[var(--dash-raised)]/40">
                      {bookedCount === 0 ? (
                        <p className="text-[12px] text-[var(--dash-text-muted)]">
                          No attendees booked yet
                        </p>
                      ) : (
                        <ul className="divide-y divide-[var(--dash-hairline)]">
                          {session.bookings.map((booking) => (
                            <li
                              key={booking.id}
                              className="py-2 first:pt-0 last:pb-0 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  aria-hidden="true"
                                  className="size-1.5 bg-[var(--dash-accent)] shrink-0"
                                />
                                <p className="text-[13px] font-medium text-[var(--dash-text-primary)] truncate">
                                  {booking.member.firstName}{" "}
                                  {booking.member.lastName}
                                </p>
                              </div>
                              <p className="text-[12px] font-mono tabular-nums text-[var(--dash-text-muted)] break-all">
                                {booking.member.email}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
};
