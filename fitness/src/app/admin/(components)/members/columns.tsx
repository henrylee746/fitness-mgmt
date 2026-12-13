"use client";

import { Column, ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { AdminMemberSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

function SortableHeader({
  column,
  label,
}: {
  column: Column<AdminMemberSummary, unknown>;
  label: string;
}) {
  "use no memo";
  const sorted = column.getIsSorted();
  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      className="-ml-2 inline-flex h-7 items-center gap-1.5 rounded-[6px] px-2 text-[12px] font-normal text-[var(--dash-text-muted)] hover:bg-[var(--dash-raised)] hover:text-[var(--dash-text-primary)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]"
    >
      <span>{label}</span>
      {sorted === "asc" ? (
        <ArrowUp
          className="size-3.5 text-[var(--dash-accent-ink)]"
          strokeWidth={1.5}
        />
      ) : sorted === "desc" ? (
        <ArrowDown
          className="size-3.5 text-[var(--dash-accent-ink)]"
          strokeWidth={1.5}
        />
      ) : (
        <ArrowUpDown className="size-3.5 opacity-60" strokeWidth={1.5} />
      )}
    </button>
  );
}

export const memberColumns: ColumnDef<AdminMemberSummary>[] = [
  {
    id: "fullName",
    accessorFn: (row) => `${row.firstName} ${row.lastName}`,
    header: ({ column }) => <SortableHeader column={column} label="Name" />,
    cell: ({ row }) => (
      <span className="font-medium text-[var(--dash-text-primary)]">
        {row.getValue<string>("fullName")}
      </span>
    ),
  },
  {
    accessorKey: "email",
    header: "Email",
    cell: ({ row }) => (
      <span className="text-[var(--dash-text-secondary)]">
        {row.getValue<string>("email")}
      </span>
    ),
  },
  {
    accessorKey: "role",
    header: ({ column }) => <SortableHeader column={column} label="Role" />,
    cell: ({ row }) => {
      const role = row.getValue<string>("role");
      return (
        <span
          className={cn(
            "inline-flex items-center rounded-[6px] border px-2 py-0.5 font-mono text-[12px] capitalize",
            role === "admin"
              ? "border-transparent bg-[var(--dash-accent-soft)] text-[var(--dash-accent-ink)]"
              : "border-[var(--dash-hairline)] bg-[var(--dash-raised)] text-[var(--dash-text-secondary)]",
          )}
        >
          {role}
        </span>
      );
    },
  },
  {
    id: "bookings",
    accessorFn: (row) => row._count.bookings,
    header: ({ column }) => (
      <SortableHeader column={column} label="Bookings" />
    ),
    cell: ({ row }) => (
      <span className="font-mono text-[13px] tabular-nums text-[var(--dash-text-primary)]">
        {row.getValue<number>("bookings")}
      </span>
    ),
  },
  {
    accessorKey: "createdAt",
    header: ({ column }) => <SortableHeader column={column} label="Joined" />,
    cell: ({ row }) => {
      const value = row.getValue<Date>("createdAt");
      const date = value instanceof Date ? value : new Date(value);
      return (
        <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-secondary)]">
          {Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-CA")}
        </span>
      );
    },
  },
];
