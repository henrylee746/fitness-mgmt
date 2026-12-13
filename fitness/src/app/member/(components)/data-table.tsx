"use client";

import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  dashTableCellClass,
  dashTableContainerClass,
  dashTableHeadClass,
  dashTableHeadRowClass,
  dashTableRowClass,
} from "@/components/dashboard/DashboardPrimitives";

import React, { useEffect } from "react";

interface DataTableProps<TData extends { id: number }, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  onSelectionChange: (selected: string[]) => void;
}

export function DataTable<TData extends { id: number }, TValue>({
  columns,
  data,
  onSelectionChange,
}: DataTableProps<TData, TValue>) {
  const [rowSelection, setRowSelection] = React.useState({});

  const table = useReactTable({
    data,
    columns,
    getRowId: (row) => String(row.id),
    getCoreRowModel: getCoreRowModel(),
    onRowSelectionChange: setRowSelection,
    state: {
      rowSelection,
    },
  });

  useEffect(() => {
    onSelectionChange(
      table
        .getFilteredSelectedRowModel()
        .rows.map((row) => String(row.original.id)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowSelection, data, onSelectionChange]);

  return (
    <div className={dashTableContainerClass}>
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className={dashTableHeadRowClass}>
              {headerGroup.headers.map((header) => (
                <TableHead key={header.id} className={dashTableHeadClass}>
                  {header.isPlaceholder
                    ? null
                    : flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows?.length ? (
            table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() ? "selected" : undefined}
                className={dashTableRowClass}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className={dashTableCellClass}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={columns.length}
                className="h-24 text-center text-[14px] text-[var(--dash-text-muted)]"
              >
                No available classes to register
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
