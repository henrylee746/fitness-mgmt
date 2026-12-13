"use client";

import { useMemo } from "react";
import { createSessionColumns } from "./columns";
import {
  ClassSessionWithRoomAndTrainer,
  Room,
  TrainerSlim,
} from "@/lib/types";
import { DataTable } from "./data-table";
import {
  Panel,
  PanelBody,
  PanelHeader,
} from "@/components/dashboard/DashboardPrimitives";

export const RoomBooking = ({
  sessions,
  rooms,
  trainers,
}: {
  sessions: ClassSessionWithRoomAndTrainer[];
  rooms: Room[];
  trainers: TrainerSlim[];
}) => {
  const columns = useMemo(
    () => createSessionColumns(rooms, trainers),
    [rooms, trainers],
  );

  return (
    <Panel id="room-booking">
      <PanelHeader
        title="Room schedule"
        description="Edit, move, or cancel upcoming class sessions"
        action={
          <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)]">
            {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
          </span>
        }
      />
      <PanelBody className="space-y-5">
        {rooms.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {rooms.map((room) => {
              const roomSessions = sessions.filter((s) => s.roomId === room.id);
              const bookedInRoom = roomSessions.reduce(
                (sum, s) => sum + (s._count?.bookings ?? 0),
                0,
              );
              const capacityInRoom = roomSessions.reduce(
                (sum, s) => sum + s.capacity,
                0,
              );
              const fillRatio =
                capacityInRoom > 0
                  ? Math.min(1, bookedInRoom / capacityInRoom)
                  : 0;

              return (
                <div
                  key={room.id}
                  className="rounded-[10px] border border-[var(--dash-hairline)] bg-[var(--dash-bg)] p-4 space-y-2.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[14px] font-medium text-[var(--dash-text-primary)] truncate">
                      {room.name}
                    </p>
                    <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)] shrink-0">
                      Max {room.capacity}
                    </span>
                  </div>

                  <div className="h-1 w-full rounded-full bg-[var(--dash-raised)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.round(fillRatio * 100)}%`,
                        backgroundColor:
                          fillRatio >= 0.75
                            ? "var(--dash-accent)"
                            : "var(--dash-text-muted)",
                      }}
                    />
                  </div>

                  <p className="font-mono text-[12px] tabular-nums text-[var(--dash-text-secondary)]">
                    {roomSessions.length}{" "}
                    {roomSessions.length === 1 ? "session" : "sessions"} ·{" "}
                    {bookedInRoom}/{capacityInRoom || 0} seats
                  </p>
                </div>
              );
            })}
          </div>
        ) : null}

        <DataTable columns={columns} data={sessions} />
      </PanelBody>
    </Panel>
  );
};
