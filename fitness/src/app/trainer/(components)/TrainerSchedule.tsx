"use client";

import { useState } from "react";
import { IconCalendarEvent } from "@tabler/icons-react";
import { ChevronDownIcon } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TrainerScheduleSession } from "@/lib/types";
import { cn } from "@/lib/utils";

function formatSessionDateTime(value: Date | string): string {
  const date = new Date(value);
  return (
    date.toLocaleDateString("en-CA") +
    " " +
    date.toLocaleTimeString("en-CA", {
      hour: "2-digit",
      minute: "2-digit",
    })
  );
}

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
    <Card className="w-full xl:max-w-xl md:max-w-lg max-w-xs">
      <CardHeader>
        <CardTitle className="flex gap-2 items-center">
          <span
            style={{ fontFamily: "var(--font-display)" }}
            className="font-black uppercase tracking-wide text-2xl leading-none"
          >
            My Schedule
          </span>
          <IconCalendarEvent className="text-primary" />
        </CardTitle>
        <CardDescription className="text-xs tracking-wider uppercase">
          Select a session to view booked attendees
        </CardDescription>
      </CardHeader>
      <CardContent>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No upcoming sessions assigned to you.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {sessions.map((session) => {
              const isExpanded = Boolean(expandedIds[session.id]);
              return (
                <li
                  key={session.id}
                  className="rounded-md border border-border overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleSession(session.id)}
                    aria-expanded={isExpanded}
                    className="w-full text-left p-3 flex items-start justify-between gap-3 hover:bg-primary/5 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="font-semibold text-sm text-foreground">
                        {session.name}
                      </span>
                      <span className="text-xs font-mono text-muted-foreground">
                        {formatSessionDateTime(session.dateTime)} ·{" "}
                        {session.room.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono font-semibold text-primary">
                        {session.bookings.length} / {session.capacity} booked
                      </span>
                      <ChevronDownIcon
                        className={cn(
                          "size-4 text-muted-foreground transition-transform",
                          isExpanded && "rotate-180",
                        )}
                      />
                    </div>
                  </button>
                  {isExpanded && (
                    <div className="px-3 pb-3 pt-2 border-t border-border bg-primary/5">
                      {session.bookings.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          No attendees booked yet
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-2">
                          {session.bookings.map((booking) => (
                            <li
                              key={booking.id}
                              className="border-l-2 border-primary/50 pl-3 py-0.5"
                            >
                              <p className="text-sm font-medium text-foreground">
                                {booking.member.firstName}{" "}
                                {booking.member.lastName}
                              </p>
                              <p className="text-xs font-mono text-muted-foreground break-all">
                                {booking.member.email}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};
