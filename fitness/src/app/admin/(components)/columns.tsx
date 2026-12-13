"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal } from "lucide-react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  deleteSession,
  updateSession,
  updateSessionRoom,
} from "@/lib/actions";
import {
  ClassSessionWithRoomAndTrainer,
  Room,
  TrainerSlim,
} from "@/lib/types";

const roomFormSchema = z.object({
  sessionId: z.string().min(1, { message: "Session is required" }),
  roomId: z.string().min(1, { message: "Room is required" }),
});

type RoomFormData = z.infer<typeof roomFormSchema>;

const editSessionSchema = z.object({
  sessionId: z.string().min(1, { message: "Session is required" }),
  sessionName: z
    .string()
    .trim()
    .min(1, { message: "Session name is required" }),
  capacity: z
    .number({ message: "Capacity must be a valid number" })
    .int({ message: "Capacity must be a whole number" })
    .min(1, { message: "Capacity must be at least 1" }),
  trainerId: z.string().min(1, { message: "Trainer is required" }),
  roomId: z.string().min(1, { message: "Room is required" }),
  date: z.string().min(1, { message: "Date is required" }),
  time: z.string().min(1, { message: "Time is required" }),
});

type EditSessionFormData = z.infer<typeof editSessionSchema>;

type ActiveDialog = "room" | "edit" | "delete" | null;

function toLocalDateInputValue(value: Date | string): string {
  const d = new Date(value);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toLocalTimeInputValue(value: Date | string): string {
  const d = new Date(value);
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function RoomRadioGroup({
  rooms,
  value,
  onChange,
  idPrefix,
}: {
  rooms: Room[];
  value: string;
  onChange: (value: string) => void;
  idPrefix: string;
}) {
  if (rooms.length === 0) {
    return (
      <p className="text-sm text-muted-foreground mt-2">No rooms available.</p>
    );
  }

  return (
    <RadioGroup
      onValueChange={onChange}
      value={value}
      name="roomId"
      className="mt-2"
    >
      {rooms.map((room) => {
        const inputId = `${idPrefix}-${room.id}`;
        return (
          <div className="flex items-center gap-3" key={room.id}>
            <RadioGroupItem value={room.id.toString()} id={inputId} />
            <Label htmlFor={inputId}>
              {room.name} (Capacity: {room.capacity})
            </Label>
          </div>
        );
      })}
    </RadioGroup>
  );
}

const SessionRow = ({
  session,
  rooms,
  trainers,
}: {
  session: ClassSessionWithRoomAndTrainer;
  rooms: Room[];
  trainers: TrainerSlim[];
}) => {
  const router = useRouter();
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const openingDialogRef = useRef(false);

  const bookingCount = session._count?.bookings ?? 0;

  const roomForm = useForm<RoomFormData>({
    resolver: zodResolver(roomFormSchema),
    defaultValues: {
      sessionId: session.id.toString(),
      roomId: session.roomId.toString(),
    },
  });

  const editForm = useForm<EditSessionFormData>({
    resolver: zodResolver(editSessionSchema),
    defaultValues: {
      sessionId: session.id.toString(),
      sessionName: session.name,
      capacity: session.capacity,
      trainerId: session.trainerId.toString(),
      roomId: session.roomId.toString(),
      date: toLocalDateInputValue(session.dateTime),
      time: toLocalTimeInputValue(session.dateTime),
    },
  });

  const openRoomDialog = () => {
    openingDialogRef.current = true;
    roomForm.reset({
      sessionId: session.id.toString(),
      roomId: session.roomId.toString(),
    });
    setActiveDialog("room");
  };

  const openEditDialog = () => {
    openingDialogRef.current = true;
    editForm.reset({
      sessionId: session.id.toString(),
      sessionName: session.name,
      capacity: session.capacity,
      trainerId: session.trainerId.toString(),
      roomId: session.roomId.toString(),
      date: toLocalDateInputValue(session.dateTime),
      time: toLocalTimeInputValue(session.dateTime),
    });
    setActiveDialog("edit");
  };

  const openDeleteDialog = () => {
    openingDialogRef.current = true;
    setDeleteError(null);
    setActiveDialog("delete");
  };

  const onRoomSubmit = async (data: RoomFormData) => {
    roomForm.clearErrors();
    try {
      const formData = new FormData();
      formData.append("sessionId", data.sessionId);
      formData.append("roomId", data.roomId);
      const result = await updateSessionRoom(formData);
      if (!result.success) {
        const message = result.error ?? "Failed to update session room";
        roomForm.setError("root.serverError", { message });
        toast.error(message);
        return;
      }
      toast.success("Session room updated successfully");
      setActiveDialog(null);
      router.refresh();
    } catch {
      roomForm.setError("root.serverError", {
        message: "Failed to update session room",
      });
      toast.error("Failed to update session room");
    }
  };

  const onEditSubmit = async (data: EditSessionFormData) => {
    editForm.clearErrors();
    const localDateTime = new Date(`${data.date}T${data.time}`);
    if (Number.isNaN(localDateTime.getTime())) {
      editForm.setError("root.serverError", {
        message: "Invalid session date and time",
      });
      return;
    }

    try {
      const formData = new FormData();
      formData.append("sessionId", data.sessionId);
      formData.append("sessionName", data.sessionName.trim());
      formData.append("capacity", data.capacity.toString());
      formData.append("trainerId", data.trainerId);
      formData.append("roomId", data.roomId);
      formData.append("date", data.date);
      formData.append("time", data.time);
      formData.append("dateTimeIso", localDateTime.toISOString());

      const result = await updateSession(formData);
      if (!result.success) {
        const message = result.error ?? "Failed to update session";
        editForm.setError("root.serverError", { message });
        toast.error(message);
        return;
      }
      toast.success("Session updated successfully");
      setActiveDialog(null);
      router.refresh();
    } catch {
      editForm.setError("root.serverError", {
        message: "Failed to update session",
      });
      toast.error("Failed to update session");
    }
  };

  const onDeleteConfirm = async () => {
    setDeleteError(null);
    setIsDeleting(true);
    try {
      const formData = new FormData();
      formData.append("sessionId", session.id.toString());
      const result = await deleteSession(formData);
      if (!result.success) {
        const message = result.error ?? "Failed to delete session";
        setDeleteError(message);
        toast.error(message);
        return;
      }
      toast.success("Session deleted successfully");
      setActiveDialog(null);
      router.refresh();
    } catch {
      setDeleteError("Failed to delete session");
      toast.error("Failed to delete session");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="h-8 w-8 p-0"
            aria-label={`Actions for ${session.name}`}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={(event) => {
            if (openingDialogRef.current) {
              event.preventDefault();
              openingDialogRef.current = false;
            }
          }}
        >
          <DropdownMenuItem onSelect={openRoomDialog}>
            Edit Room
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={openEditDialog}>
            Edit Session
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={openDeleteDialog}>
            Delete Session
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog
        open={activeDialog === "room"}
        onOpenChange={(open) => {
          if (!open && !roomForm.formState.isSubmitting) {
            setActiveDialog(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Room</DialogTitle>
            <DialogDescription>Choose your new room here.</DialogDescription>
          </DialogHeader>
          {roomForm.formState.errors.roomId && (
            <p className="text-xs text-red-500">
              {roomForm.formState.errors.roomId.message}
            </p>
          )}
          {roomForm.formState.errors.sessionId && (
            <p className="text-xs text-red-500">
              {roomForm.formState.errors.sessionId.message}
            </p>
          )}
          {roomForm.formState.errors.root?.serverError && (
            <p className="text-xs text-red-500">
              {roomForm.formState.errors.root.serverError.message}
            </p>
          )}
          <form onSubmit={roomForm.handleSubmit(onRoomSubmit)} noValidate>
            <Controller
              control={roomForm.control}
              name="roomId"
              render={({ field }) => (
                <RoomRadioGroup
                  rooms={rooms}
                  value={field.value}
                  onChange={field.onChange}
                  idPrefix={`edit-room-${session.id}`}
                />
              )}
            />
            <DialogFooter>
              <Button
                className="mt-4"
                type="submit"
                disabled={roomForm.formState.isSubmitting}
              >
                {roomForm.formState.isSubmitting ? <Loader /> : null}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={activeDialog === "edit"}
        onOpenChange={(open) => {
          if (!open && !editForm.formState.isSubmitting) {
            setActiveDialog(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>Edit Session</DialogTitle>
            <DialogDescription>
              Update session details, trainer, room, capacity, or schedule.
            </DialogDescription>
          </DialogHeader>
          {editForm.formState.errors.root?.serverError && (
            <p className="text-xs text-red-500">
              {editForm.formState.errors.root.serverError.message}
            </p>
          )}
          <form
            onSubmit={editForm.handleSubmit(onEditSubmit)}
            className="flex flex-col gap-4"
            noValidate
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`edit-session-name-${session.id}`}>
                Session Name
              </Label>
              <Input
                id={`edit-session-name-${session.id}`}
                type="text"
                placeholder="Session Name"
                {...editForm.register("sessionName")}
              />
              {editForm.formState.errors.sessionName && (
                <p className="text-xs text-red-500">
                  {editForm.formState.errors.sessionName.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`edit-session-capacity-${session.id}`}>
                Capacity (Booked: {bookingCount})
              </Label>
              <Input
                id={`edit-session-capacity-${session.id}`}
                type="number"
                min={1}
                placeholder="Capacity"
                {...editForm.register("capacity", { valueAsNumber: true })}
              />
              {editForm.formState.errors.capacity && (
                <p className="text-xs text-red-500">
                  {editForm.formState.errors.capacity.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`edit-session-trainer-${session.id}`}>
                Trainer
              </Label>
              <Controller
                control={editForm.control}
                name="trainerId"
                render={({ field }) => (
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger
                      id={`edit-session-trainer-${session.id}`}
                      className="w-full"
                    >
                      <SelectValue placeholder="Select a trainer" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Trainers</SelectLabel>
                        {trainers.map((trainer) => (
                          <SelectItem
                            key={trainer.id}
                            value={String(trainer.id)}
                          >
                            {trainer.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                )}
              />
              {editForm.formState.errors.trainerId && (
                <p className="text-xs text-red-500">
                  {editForm.formState.errors.trainerId.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`edit-session-date-${session.id}`}>Date</Label>
                <Input
                  id={`edit-session-date-${session.id}`}
                  type="date"
                  {...editForm.register("date")}
                />
                {editForm.formState.errors.date && (
                  <p className="text-xs text-red-500">
                    {editForm.formState.errors.date.message}
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`edit-session-time-${session.id}`}>Time</Label>
                <Input
                  id={`edit-session-time-${session.id}`}
                  type="time"
                  {...editForm.register("time")}
                />
                {editForm.formState.errors.time && (
                  <p className="text-xs text-red-500">
                    {editForm.formState.errors.time.message}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Room</Label>
              <Controller
                control={editForm.control}
                name="roomId"
                render={({ field }) => (
                  <RoomRadioGroup
                    rooms={rooms}
                    value={field.value}
                    onChange={field.onChange}
                    idPrefix={`edit-session-room-${session.id}`}
                  />
                )}
              />
              {editForm.formState.errors.roomId && (
                <p className="text-xs text-red-500">
                  {editForm.formState.errors.roomId.message}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveDialog(null)}
                disabled={editForm.formState.isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={editForm.formState.isSubmitting}>
                {editForm.formState.isSubmitting ? <Loader /> : null}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={activeDialog === "delete"}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setActiveDialog(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Delete Session</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{session.name}&rdquo;?{" "}
              {bookingCount > 0
                ? `This will cancel ${bookingCount} existing ${bookingCount === 1 ? "booking" : "bookings"}. This action cannot be undone.`
                : "This session has 0 existing bookings. This action cannot be undone."}
            </DialogDescription>
          </DialogHeader>
          {deleteError && <p className="text-xs text-red-500">{deleteError}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveDialog(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={onDeleteConfirm}
              disabled={isDeleting}
            >
              {isDeleting ? <Loader /> : null}
              Delete Session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export function createSessionColumns(
  rooms: Room[],
  trainers: TrainerSlim[],
): ColumnDef<ClassSessionWithRoomAndTrainer>[] {
  return [
    {
      id: "actions",
      cell: ({ row }) => (
        <SessionRow
          session={row.original}
          rooms={rooms}
          trainers={trainers}
        />
      ),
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
        return (
          date.toLocaleDateString("en-CA") +
          " " +
          date.toLocaleTimeString("en-CA", {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
      },
    },
  ];
}
