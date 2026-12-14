"use client";

import { ColumnDef } from "@tanstack/react-table";
import {
  ClassSessionWithRoomAndTrainer,
  Room,
  TrainerSlim,
} from "@/lib/types";
import { CapacityCell } from "@/components/dashboard/DashboardPrimitives";
import { LocalDate } from "@/components/dashboard/LocalDate";
import { SessionActions } from "./SessionActions";

export function createSessionColumns(
  rooms: Room[],
  trainers: TrainerSlim[],
): ColumnDef<ClassSessionWithRoomAndTrainer>[] {
  return [
    {
      accessorKey: "room.name",
      header: "Room",
      cell: ({ row }) => (
        <span className="font-medium text-[var(--dash-text-primary)]">
          {row.original.room.name}
        </span>
      ),
    },
    {
      accessorKey: "name",
      header: "Session",
      cell: ({ row }) => (
        <span className="text-[var(--dash-text-primary)] whitespace-normal">
          {row.getValue<string>("name")}
        </span>
      ),
    },
    {
      accessorKey: "trainer.name",
      header: "Trainer",
      cell: ({ row }) => (
        <span className="text-[var(--dash-text-secondary)]">
          {row.original.trainer.name}
        </span>
      ),
    },
    {
      accessorKey: "capacity",
      header: "Seats",
      cell: ({ row }) => (
        <CapacityCell
          booked={row.original._count?.bookings}
          capacity={row.original.capacity}
        />
      ),
    },
    {
      accessorKey: "dateTime",
      header: "Date & time",
      cell: ({ row }) => (
        <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-secondary)]">
          <LocalDate value={row.getValue<Date>("dateTime")} format="dateTime" />
          {" · "}
          {row.original.durationMinutes}m
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Action</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <SessionActions
            session={row.original}
            rooms={rooms}
            trainers={trainers}
          />
        </div>
      ),
    },
  ];
}
