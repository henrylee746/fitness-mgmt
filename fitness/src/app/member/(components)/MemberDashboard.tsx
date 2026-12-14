"use client";

import React, { useState } from "react";
import { MemberWithBookingsAndMetrics } from "@/lib/types";
import {
  Panel,
  PanelHeader,
} from "@/components/dashboard/DashboardPrimitives";
import { cn } from "@/lib/utils";
import { LocalDate } from "@/components/dashboard/LocalDate";
import { CancelBookingButton } from "./CancelBookingButton";

export const MemberDashboard = ({
  member,
}: {
  member: MemberWithBookingsAndMetrics | null;
}) => {
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");

  const now = new Date();
  const bookings = member?.bookings ?? [];

  const upcomingBookings = bookings
    .filter((booking) => new Date(booking.classSession.dateTime) >= now)
    .sort(
      (a, b) =>
        new Date(a.classSession.dateTime).getTime() -
        new Date(b.classSession.dateTime).getTime(),
    );

  const pastBookings = bookings
    .filter((booking) => new Date(booking.classSession.dateTime) < now)
    .sort(
      (a, b) =>
        new Date(b.classSession.dateTime).getTime() -
        new Date(a.classSession.dateTime).getTime(),
    );

  const activeBookings = tab === "upcoming" ? upcomingBookings : pastBookings;

  return (
    <Panel id="schedule" className="h-full flex flex-col">
      <PanelHeader
        title="Booked sessions"
        description="Your class schedule"
        action={
          <div
            role="tablist"
            aria-label="Class schedule filter"
            className="inline-flex rounded-[8px] bg-[var(--dash-raised)] p-0.5 border border-[var(--dash-hairline)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "upcoming"}
              onClick={() => setTab("upcoming")}
              className={cn(
                "h-7 px-2.5 rounded-[6px] text-[12px] font-medium transition-colors duration-150 cursor-pointer",
                tab === "upcoming"
                  ? "bg-[var(--dash-card)] text-[var(--dash-text-primary)] shadow-[var(--dash-shadow-sm)]"
                  : "text-[var(--dash-text-secondary)] hover:text-[var(--dash-text-primary)]",
              )}
            >
              Upcoming ({upcomingBookings.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "past"}
              onClick={() => setTab("past")}
              className={cn(
                "h-7 px-2.5 rounded-[6px] text-[12px] font-medium transition-colors duration-150 cursor-pointer",
                tab === "past"
                  ? "bg-[var(--dash-card)] text-[var(--dash-text-primary)] shadow-[var(--dash-shadow-sm)]"
                  : "text-[var(--dash-text-secondary)] hover:text-[var(--dash-text-primary)]",
              )}
            >
              Past ({pastBookings.length})
            </button>
          </div>
        }
      />

      {activeBookings.length > 0 ? (
        <ul className="divide-y divide-[var(--dash-hairline)]">
          {activeBookings.map((booking) => {
            const roomName = booking.classSession.room?.name;
            const trainerName = booking.classSession.trainer?.name;
            const meta = [roomName, trainerName].filter(Boolean).join(" · ");

            return (
              <li
                key={booking.id}
                className="px-6 py-3.5 flex items-start justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[var(--dash-text-primary)] truncate">
                    {booking.classSession.name}
                  </p>
                  <p className="text-[12px] text-[var(--dash-text-secondary)] mt-0.5 truncate">
                    {meta || "Scheduled class"}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)] text-right whitespace-nowrap shrink-0 pt-0.5">
                    <LocalDate
                      value={booking.classSession.dateTime}
                      format="dateTime"
                    />
                    {" · "}
                    {booking.classSession.durationMinutes}m
                  </span>
                  {tab === "upcoming" && member ? (
                    <CancelBookingButton
                      memberId={member.id}
                      classSessionId={booking.classSessionId}
                      sessionName={booking.classSession.name}
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center gap-1.5">
          <p className="text-[14px] text-[var(--dash-text-secondary)]">
            {tab === "upcoming"
              ? "No upcoming classes booked"
              : "No past classes yet"}
          </p>
          {tab === "upcoming" ? (
            <a
              href="#classes"
              className="text-[13px] font-medium text-[var(--dash-accent-ink)] hover:underline"
            >
              Browse open classes
            </a>
          ) : null}
        </div>
      )}
    </Panel>
  );
};
