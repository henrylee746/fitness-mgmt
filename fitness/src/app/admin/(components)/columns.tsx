"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ClassSessionWithRoomAndTrainer, Room } from "@/lib/types";
import { updateSessionRoom } from "@/lib/actions";
import {
  CapacityCell,
  dashPrimaryBtn,
  dashSecondaryBtn,
} from "@/components/dashboard/DashboardPrimitives";
import { LocalDate } from "@/components/dashboard/LocalDate";

const formSchema = z.object({
  sessionId: z.string().min(1, { message: "Session is required" }),
  roomId: z.string().min(1, { message: "Room is required" }),
});

type FormData = z.infer<typeof formSchema>;

const SessionRow = ({
  session,
  rooms,
}: {
  session: ClassSessionWithRoomAndTrainer;
  rooms: Room[];
}) => {
  const [open, setOpen] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      sessionId: session.id.toString(),
      roomId: session.roomId.toString(),
    },
  });

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      form.reset({
        sessionId: session.id.toString(),
        roomId: session.roomId.toString(),
      });
    }
  };

  const onSubmit = async (data: FormData) => {
    form.clearErrors();
    try {
      const formData = new FormData();
      formData.append("sessionId", data.sessionId);
      formData.append("roomId", data.roomId);
      const result = await updateSessionRoom(formData);
      if (!result.success && result.error) {
        form.setError("root.serverError", { message: result.error });
        toast.error(result.error);
        return;
      }
      toast.success("Session room updated");
      setOpen(false);
    } catch {
      form.setError("root.serverError", {
        message: "Failed to update session room",
      });
      toast.error("Failed to update session room");
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="h-8 px-2 rounded-[6px] text-[13px] font-medium whitespace-nowrap text-[var(--dash-text-secondary)] hover:bg-[var(--dash-raised)] hover:text-[var(--dash-text-primary)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]"
        >
          Edit room
        </button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[440px] rounded-[14px]">
        <DialogHeader>
          <DialogTitle className="text-[16px] font-medium">
            Change room for {session.name}
          </DialogTitle>
          <DialogDescription className="text-[13px]">
            Session requires {session.capacity} seats
          </DialogDescription>
        </DialogHeader>

        {form.formState.errors.roomId ? (
          <p className="text-[12px] text-destructive">
            {form.formState.errors.roomId.message}
          </p>
        ) : null}
        {form.formState.errors.sessionId ? (
          <p className="text-[12px] text-destructive">
            {form.formState.errors.sessionId.message}
          </p>
        ) : null}
        {form.formState.errors.root?.serverError ? (
          <p className="text-[12px] text-destructive">
            {form.formState.errors.root.serverError.message}
          </p>
        ) : null}

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
          {rooms.length > 0 ? (
            <Controller
              control={form.control}
              name="roomId"
              render={({ field }) => (
                <RadioGroup
                  onValueChange={field.onChange}
                  value={field.value}
                  name="roomId"
                  className="space-y-2"
                >
                  {rooms.map((room) => {
                    const tooSmall = room.capacity < session.capacity;
                    const isCurrent = room.id === session.roomId;
                    const inputId = `edit-room-${session.id}-${room.id}`;

                    return (
                      <label
                        key={room.id}
                        htmlFor={inputId}
                        className={`flex items-center justify-between gap-3 rounded-[8px] border px-3 py-2.5 text-[14px] ${
                          tooSmall
                            ? "opacity-50 cursor-not-allowed border-border"
                            : "cursor-pointer border-border hover:bg-muted/50"
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <RadioGroupItem
                            value={room.id.toString()}
                            id={inputId}
                            disabled={tooSmall}
                          />
                          <Label
                            htmlFor={inputId}
                            className={
                              tooSmall ? "cursor-not-allowed" : "cursor-pointer"
                            }
                          >
                            {room.name}
                          </Label>
                        </span>
                        <span className="font-mono text-[12px] tabular-nums text-muted-foreground shrink-0">
                          {tooSmall
                            ? `Too small (${room.capacity})`
                            : isCurrent
                              ? `Current · ${room.capacity} seats`
                              : `Max ${room.capacity} seats`}
                        </span>
                      </label>
                    );
                  })}
                </RadioGroup>
              )}
            />
          ) : (
            <p className="text-[13px] text-muted-foreground">
              No rooms available
            </p>
          )}

          <DialogFooter className="gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={dashSecondaryBtn}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className={dashPrimaryBtn}
            >
              {form.formState.isSubmitting ? <Loader /> : "Save changes"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export function createSessionColumns(
  rooms: Room[],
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
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Action</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <SessionRow session={row.original} rooms={rooms} />
        </div>
      ),
    },
  ];
}
