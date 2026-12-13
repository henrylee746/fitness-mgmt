"use client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { IconDoor } from "@tabler/icons-react";
import { useMemo } from "react";
import { createSessionColumns } from "./columns";
import { ClassSessionWithRoomAndTrainer, Room } from "@/lib/types";
import { DataTable } from "./data-table";

export const RoomBooking = ({
  sessions,
  rooms,
}: {
  sessions: ClassSessionWithRoomAndTrainer[];
  rooms: Room[];
}) => {
  const columns = useMemo(() => createSessionColumns(rooms), [rooms]);

  return (
    <Card className="w-full xl:max-w-xl sm:max-w-lg max-w-xs">
      <CardHeader>
        <CardTitle className="flex gap-2 items-center">
          <span
            style={{ fontFamily: "var(--font-display)" }}
            className="font-black uppercase tracking-wide text-2xl leading-none"
          >
            Room Booking
          </span>
          <IconDoor className="text-primary" />
        </CardTitle>
        <CardDescription className="text-xs tracking-wider uppercase">
          Book different rooms for the following class sessions
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable columns={columns} data={sessions} />
      </CardContent>
    </Card>
  );
};
