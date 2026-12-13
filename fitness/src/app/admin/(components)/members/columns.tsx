"use client";

import { Column, ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminMemberSummary } from "@/lib/types";

function SortableHeader({
  column,
  label,
}: {
  column: Column<AdminMemberSummary, unknown>;
  label: string;
}) {
  return (
    <Button
      variant="ghost"
      onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      className="-ml-3 cursor-pointer"
    >
      {label}
      <ArrowUpDown className="ml-2 h-4 w-4" />
    </Button>
  );
}

export const memberColumns: ColumnDef<AdminMemberSummary>[] = [
  {
    id: "fullName",
    accessorFn: (row) => `${row.firstName} ${row.lastName}`,
    header: ({ column }) => <SortableHeader column={column} label="Name" />,
  },
  {
    accessorKey: "email",
    header: "Email",
  },
  {
    accessorKey: "role",
    header: ({ column }) => <SortableHeader column={column} label="Role" />,
  },
  {
    id: "bookings",
    accessorFn: (row) => row._count.bookings,
    header: ({ column }) => <SortableHeader column={column} label="Bookings" />,
  },
  {
    accessorKey: "createdAt",
    header: ({ column }) => <SortableHeader column={column} label="Joined" />,
    cell: ({ row }) => {
      const value = row.getValue<Date>("createdAt");
      return new Date(value).toLocaleDateString("en-CA");
    },
  },
];
