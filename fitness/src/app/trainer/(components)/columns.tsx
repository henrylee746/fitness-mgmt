"use client";

import { ColumnDef } from "@tanstack/react-table";
import { ClassSessionWithRoomAndTrainer } from "@/lib/types";
import { CapacityCell } from "@/components/dashboard/DashboardPrimitives";
import { LocalDate } from "@/components/dashboard/LocalDate";

export const sessionColumns: ColumnDef<ClassSessionWithRoomAndTrainer>[] = [
  {
    accessorKey: "name",
    header: "Session",
    cell: ({ row }) => (
      <span className="font-medium text-[var(--dash-text-primary)]">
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
    accessorKey: "room.name",
    header: "Room",
    cell: ({ row }) => (
      <span className="text-[var(--dash-text-secondary)]">
        {row.original.room.name}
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
];
