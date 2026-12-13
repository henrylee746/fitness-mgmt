"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Loader, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { ClassSessionWithRoomAndTrainer, Room } from "@/lib/types";
import { updateSessionRoom } from "@/lib/actions";
import { toast } from "sonner";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";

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
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      sessionId: session.id.toString(),
      roomId: session.roomId.toString(),
    },
  });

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
      toast.success("Session room updated successfully");
      form.reset({
        sessionId: session.id.toString(),
        roomId: data.roomId,
      });
    } catch {
      form.setError("root.serverError", {
        message: "Failed to update session room",
      });
      toast.error("Failed to update session room");
    }
  };

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) {
          form.reset({
            sessionId: session.id.toString(),
            roomId: session.roomId.toString(),
          });
        }
      }}
    >
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DialogTrigger asChild>
            <DropdownMenuItem>Edit Room</DropdownMenuItem>
          </DialogTrigger>
        </DropdownMenuContent>
      </DropdownMenu>

      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Edit Room</DialogTitle>
        </DialogHeader>
        <DialogDescription>Choose your new room here.</DialogDescription>
        {form.formState.errors.roomId && (
          <p className="text-xs text-red-500">
            {form.formState.errors.roomId.message}
          </p>
        )}
        {form.formState.errors.sessionId && (
          <p className="text-xs text-red-500">
            {form.formState.errors.sessionId.message}
          </p>
        )}
        {form.formState.errors.root?.serverError && (
          <p className="text-xs text-red-500">
            {form.formState.errors.root.serverError.message}
          </p>
        )}
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          {rooms.length > 0 ? (
            <Controller
              control={form.control}
              name="roomId"
              render={({ field }) => (
                <RadioGroup
                  onValueChange={field.onChange}
                  value={field.value}
                  name="roomId"
                  required={true}
                  className="mt-4"
                >
                  {rooms.map((room) => {
                    const radioId = `edit-room-${session.id}-${room.id}`;
                    return (
                      <div className="flex items-center gap-3" key={room.id}>
                        <RadioGroupItem
                          value={room.id.toString()}
                          id={radioId}
                        />
                        <Label htmlFor={radioId}>
                          {room.name} (Capacity: {room.capacity})
                        </Label>
                      </div>
                    );
                  })}
                </RadioGroup>
              )}
            />
          ) : (
            <p className="text-sm text-muted-foreground mt-4">
              No rooms available.
            </p>
          )}
          <DialogFooter>
            <Button
              className="mt-4"
              type="submit"
              disabled={form.formState.isSubmitting || rooms.length === 0}
            >
              {form.formState.isSubmitting ? <Loader /> : null}
              Save changes
            </Button>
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
      id: "actions",
      cell: ({ row }) => <SessionRow session={row.original} rooms={rooms} />,
    },
    {
      accessorKey: "room.name",
      header: "Room",
    },
    {
      accessorKey: "name",
      header: "Session",
    },
    {
      accessorKey: "capacity",
      header: "Spots",
    },
    {
      accessorKey: "trainer.name",
      header: "Trainer",
    },
    {
      accessorKey: "dateTime",
      header: "Date",
      cell: ({ row }) => {
        const value = row.getValue<Date>("dateTime");

        const date = new Date(value);
        const formatted =
          date.toLocaleDateString("en-CA") +
          " " +
          date.toLocaleTimeString("en-CA", {
            hour: "2-digit",
            minute: "2-digit",
          });

        return formatted;
      },
    },
  ];
}
