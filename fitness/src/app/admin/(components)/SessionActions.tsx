"use client";

import { useRef, useState } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { MoreHorizontal } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import {
  ClassSessionWithRoomAndTrainer,
  Room,
  TrainerSlim,
} from "@/lib/types";
import {
  deleteSession,
  updateSession,
  updateSessionRoom,
} from "@/lib/actions";
import {
  dashInputClass,
  dashPrimaryBtn,
  dashSecondaryBtn,
} from "@/components/dashboard/DashboardPrimitives";

const formSchema = z.object({
  sessionId: z.string().min(1, { message: "Session is required" }),
  roomId: z.string().min(1, { message: "Room is required" }),
});

type FormData = z.infer<typeof formSchema>;

function RoomDialog({
  session,
  rooms,
  open,
  onClose,
}: {
  session: ClassSessionWithRoomAndTrainer;
  rooms: Room[];
  open: boolean;
  onClose: () => void;
}) {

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
      toast.success("Session room updated");
      onClose();
    } catch {
      form.setError("root.serverError", {
        message: "Failed to update session room",
      });
      toast.error("Failed to update session room");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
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
              onClick={onClose}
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
}

const editSchema = z.object({
  sessionName: z.string().trim().min(1, { message: "Session name is required" }),
  capacity: z
    .number({ message: "Capacity is required" })
    .int({ message: "Capacity must be a whole number" })
    .min(1, { message: "Capacity must be at least 1" }),
  durationMinutes: z
    .number({ message: "Duration is required" })
    .int({ message: "Duration must be a whole number" })
    .min(1, { message: "Duration must be at least 1 minute" })
    .max(480, { message: "Duration must be 480 minutes or less" }),
  trainerId: z.string().min(1, { message: "Trainer is required" }),
  roomId: z.string().min(1, { message: "Room is required" }),
  date: z.string().min(1, { message: "Date is required" }),
  time: z.string().min(1, { message: "Time is required" }),
});

type EditData = z.infer<typeof editSchema>;

const pad = (n: number) => String(n).padStart(2, "0");

/* Form values in the admin's own time zone */
function editDefaults(session: ClassSessionWithRoomAndTrainer): EditData {
  const d = new Date(session.dateTime);
  return {
    sessionName: session.name,
    capacity: session.capacity,
    durationMinutes: session.durationMinutes ?? 60,
    trainerId: String(session.trainerId),
    roomId: String(session.roomId),
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

const fieldLabel = "text-[13px] font-normal text-[var(--dash-text-secondary)]";

function EditDialog({
  session,
  rooms,
  trainers,
  onClose,
}: {
  session: ClassSessionWithRoomAndTrainer;
  rooms: Room[];
  trainers: TrainerSlim[];
  onClose: () => void;
}) {
  // Mounted only while open, so the defaults are always current
  const form = useForm<EditData>({
    resolver: zodResolver(editSchema),
    defaultValues: editDefaults(session),
  });
  const { errors, isSubmitting } = form.formState;
  const id = (name: string) => `edit-${name}-${session.id}`;
  const booked = session._count?.bookings ?? 0;

  const onSubmit = async (data: EditData) => {
    form.clearErrors();
    const when = new Date(`${data.date}T${data.time}`);
    const formData = new FormData();
    formData.append("sessionId", String(session.id));
    formData.append("sessionName", data.sessionName);
    formData.append("capacity", String(data.capacity));
    formData.append("durationMinutes", String(data.durationMinutes));
    formData.append("trainerId", data.trainerId);
    formData.append("roomId", data.roomId);
    formData.append("date", data.date);
    formData.append("time", data.time);
    if (!Number.isNaN(when.getTime())) {
      formData.append("dateTimeIso", when.toISOString());
    }

    try {
      const result = await updateSession(formData);
      if (!result.success) {
        const message = result.error ?? "Failed to update session";
        form.setError("root.serverError", { message });
        toast.error(message);
        return;
      }
      toast.success("Session updated");
      onClose();
    } catch {
      form.setError("root.serverError", {
        message: "Failed to update session",
      });
      toast.error("Failed to update session");
    }
  };

  const fieldError = (name: keyof EditData) =>
    errors[name] ? (
      <p className="text-[12px] text-destructive">{errors[name].message}</p>
    ) : null;

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-[460px] rounded-[14px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-[16px] font-medium">
            Edit {session.name}
          </DialogTitle>
          <DialogDescription className="text-[13px]">
            {booked} {booked === 1 ? "seat" : "seats"} booked
          </DialogDescription>
        </DialogHeader>

        {errors.root?.serverError ? (
          <p className="text-[12px] text-destructive">
            {errors.root.serverError.message}
          </p>
        ) : null}

        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor={id("name")} className={fieldLabel}>
              Session name
            </Label>
            <Input
              {...form.register("sessionName")}
              id={id("name")}
              className={dashInputClass}
            />
            {fieldError("sessionName")}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={id("capacity")} className={fieldLabel}>
                Capacity
              </Label>
              <Input
                {...form.register("capacity", { valueAsNumber: true })}
                id={id("capacity")}
                type="number"
                min={1}
                className={dashInputClass}
              />
              {fieldError("capacity")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={id("duration")} className={fieldLabel}>
                Duration (min)
              </Label>
              <Input
                {...form.register("durationMinutes", { valueAsNumber: true })}
                id={id("duration")}
                type="number"
                min={1}
                max={480}
                className={dashInputClass}
              />
              {fieldError("durationMinutes")}
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label htmlFor={id("trainer")} className={fieldLabel}>
                Trainer
              </Label>
              <select
                {...form.register("trainerId")}
                id={id("trainer")}
                className={dashInputClass}
              >
                {trainers.map((trainer) => (
                  <option key={trainer.id} value={trainer.id}>
                    {trainer.name}
                  </option>
                ))}
              </select>
              {fieldError("trainerId")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={id("date")} className={fieldLabel}>
                Date
              </Label>
              <Input
                {...form.register("date")}
                id={id("date")}
                type="date"
                className={dashInputClass}
              />
              {fieldError("date")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={id("time")} className={fieldLabel}>
                Time
              </Label>
              <Input
                {...form.register("time")}
                id={id("time")}
                type="time"
                className={dashInputClass}
              />
              {fieldError("time")}
            </div>
          </div>

          <div className="space-y-2">
            <p className={fieldLabel}>Studio room</p>
            <Controller
              control={form.control}
              name="roomId"
              render={({ field }) => (
                <RadioGroup
                  onValueChange={field.onChange}
                  value={field.value}
                  className="space-y-2"
                >
                  {rooms.map((room) => (
                    <label
                      key={room.id}
                      htmlFor={id(`room-${room.id}`)}
                      className="flex items-center justify-between gap-3 rounded-[8px] border border-border px-3 py-2.5 text-[14px] cursor-pointer hover:bg-muted/50"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <RadioGroupItem
                          value={String(room.id)}
                          id={id(`room-${room.id}`)}
                        />
                        {room.name}
                      </span>
                      <span className="font-mono text-[12px] tabular-nums text-muted-foreground shrink-0">
                        Max {room.capacity} seats
                      </span>
                    </label>
                  ))}
                </RadioGroup>
              )}
            />
            {fieldError("roomId")}
          </div>

          <DialogFooter className="gap-2">
            <button type="button" onClick={onClose} className={dashSecondaryBtn}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={dashPrimaryBtn}
            >
              {isSubmitting ? <Loader /> : "Save session"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({
  session,
  onClose,
}: {
  session: ClassSessionWithRoomAndTrainer;
  onClose: () => void;
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const booked = session._count?.bookings ?? 0;

  const onConfirm = async () => {
    setError(null);
    setIsDeleting(true);
    try {
      const formData = new FormData();
      formData.append("sessionId", String(session.id));
      const result = await deleteSession(formData);
      if (!result.success) {
        const message = result.error ?? "Failed to delete session";
        setError(message);
        toast.error(message);
        return;
      }
      toast.success("Session deleted");
      onClose();
    } catch {
      setError("Failed to delete session");
      toast.error("Failed to delete session");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && !isDeleting && onClose()}>
      <DialogContent className="sm:max-w-[420px] rounded-[14px]">
        <DialogHeader>
          <DialogTitle className="text-[16px] font-medium">
            Delete {session.name}?
          </DialogTitle>
          <DialogDescription className="text-[13px]">
            This also cancels {booked}{" "}
            {booked === 1 ? "booking" : "bookings"} and cannot be undone.
          </DialogDescription>
        </DialogHeader>

        {error ? <p className="text-[12px] text-destructive">{error}</p> : null}

        <DialogFooter className="gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className={dashSecondaryBtn}
          >
            Keep session
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className={`${dashPrimaryBtn} !bg-destructive !text-white`}
          >
            {isDeleting ? <Loader /> : "Delete session"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SessionActions({
  session,
  rooms,
  trainers,
}: {
  session: ClassSessionWithRoomAndTrainer;
  rooms: Room[];
  trainers: TrainerSlim[];
}) {
  const [dialog, setDialog] = useState<"room" | "edit" | "delete" | null>(null);
  // Stops the closing menu from pulling focus back out of the new dialog
  const openingDialog = useRef(false);
  const open = (next: "room" | "edit" | "delete") => {
    openingDialog.current = true;
    setDialog(next);
  };
  const close = () => setDialog(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Actions for ${session.name}`}
            className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[var(--dash-text-secondary)] hover:bg-[var(--dash-raised)] hover:text-[var(--dash-text-primary)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-accent)]"
          >
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={(event) => {
            if (openingDialog.current) {
              event.preventDefault();
              openingDialog.current = false;
            }
          }}
        >
          <DropdownMenuItem onSelect={() => open("edit")}>
            Edit session
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => open("room")}>
            Edit room
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => open("delete")}>
            Delete session
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {dialog === "room" ? (
        <RoomDialog session={session} rooms={rooms} open onClose={close} />
      ) : null}
      {dialog === "edit" ? (
        <EditDialog
          session={session}
          rooms={rooms}
          trainers={trainers}
          onClose={close}
        />
      ) : null}
      {dialog === "delete" ? (
        <DeleteDialog session={session} onClose={close} />
      ) : null}
    </>
  );
}
