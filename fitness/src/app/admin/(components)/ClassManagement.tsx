"use client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { IconCirclePlusFilled } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ClassManagementCalendar } from "@/components/ClassManagementCalendar";
import { createSession } from "@/lib/actions";
import { Room, TrainerSlim } from "@/lib/types";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";
import { Loader } from "@/components/ui/loader";
import { toast } from "sonner";
import { useState } from "react";

const formSchema = z
  .object({
    sessionName: z.string().min(1, { message: "Session name is required" }),
    capacity: z.number().min(1, { message: "Capacity is required" }).max(20, {
      message:
        "Our largest room capacity is 20. Please enter a capacity of 20 or less.",
    }),
    trainer: z.string().min(1, { message: "Trainer is required" }),
    date: z.string().min(1, { message: "Date is required" }),
    //YYYY-MM-DD format e.g. "2026-02-10"
    time: z.string().min(1, { message: "Time is required" }),
    //8 characters is the format of the time e.g. "10:30:00"
    roomId: z.string().min(1, { message: "Room is required" }),
  })
  .refine(
    (data) => {
      if (!data.date || !data.time) return true;
      const datetime = new Date(`${data.date}T${data.time}`);
      return !Number.isNaN(datetime.getTime()) && datetime > new Date();
    },
    {
      message: "Session date and time must be in the future",
      path: ["time"],
    },
  );

type FormData = z.infer<typeof formSchema>;

export const ClassManagement = ({
  trainers,
  rooms,
}: {
  trainers: TrainerSlim[];
  rooms: Room[];
}) => {
  const [calendarKey, setCalendarKey] = useState(0);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      sessionName: "",
      capacity: 0,
      trainer: "",
      date: "",
      time: "",
      roomId: "",
    },
    mode: "onBlur",
  });

  const onSubmit = async (data: FormData) => {
    form.clearErrors();

    const formData = new FormData();
    formData.append("sessionName", data.sessionName);
    formData.append("capacity", data.capacity.toString());
    formData.append("trainer", data.trainer);
    formData.append("date", data.date);
    formData.append("time", data.time);
    formData.append("roomId", data.roomId);

    try {
      const result = await createSession(formData);
      if (!result.success && result.error) {
        form.setError("root.serverError", { message: result.error });
        toast.error(result.error);
        return;
      }
      toast.success("Session created successfully");
      form.reset();
      setCalendarKey((prev) => prev + 1);
    } catch {
      form.setError("root.serverError", {
        message: "Failed to create session",
      });
      toast.error("Failed to create session");
    }
  };

  return (
    <Card className="w-full xl:max-w-xl sm:max-w-lg max-w-xs">
      <CardHeader>
        <CardTitle className="flex gap-2 items-center">
          <span
            style={{ fontFamily: "var(--font-display)" }}
            className="font-black uppercase tracking-wide text-2xl leading-none"
          >
            Class Management
          </span>
          <IconCirclePlusFilled className="text-primary" />
        </CardTitle>
        {form.formState.errors.root?.serverError && (
          <p className="text-xs text-red-500">
            {form.formState.errors.root.serverError.message}
          </p>
        )}
        <CardDescription className="text-xs tracking-wider uppercase">
          Create new sessions here - all fields required.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex w-full items-center  gap-2">
          <form
            className="w-full"
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
          >
            <div className="flex flex-col gap-4 justify-stretch">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-bold tracking-wider text-primary/60">
                    01
                  </span>
                  <div className="h-px flex-1 bg-border/60" />
                </div>
                <CardDescription className="text-xs font-bold tracking-widest uppercase">
                  Basic Details
                </CardDescription>
              </div>
              <Input
                {...form.register("sessionName")}
                id="sessionName"
                type="text"
                placeholder="Session Name"
                name="sessionName"
                required={true}
              />
              {form.formState.errors.sessionName && (
                <p className="text-xs text-red-500">
                  {form.formState.errors.sessionName.message}
                </p>
              )}
              <Input
                {...form.register("capacity", { valueAsNumber: true })}
                id="capacity"
                type="number"
                placeholder="Capacity"
                name="capacity"
                required={true}
              />
              {form.formState.errors.capacity && (
                <p className="text-xs text-red-500">
                  {form.formState.errors.capacity.message}
                </p>
              )}

              <Controller
                control={form.control}
                name="trainer"
                render={({ field }) => (
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    name="trainer"
                  >
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Select a trainer" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Trainers</SelectLabel>
                        {trainers.map((trainer: TrainerSlim) => (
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
              {form.formState.errors.trainer && (
                <p className="text-xs text-red-500">
                  {form.formState.errors.trainer.message}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-4 mt-6">
              <ClassManagementCalendar
                key={calendarKey}
                onDateChange={(date) =>
                  form.setValue("date", date, { shouldValidate: true })
                }
                onTimeChange={(time) =>
                  form.setValue("time", time, { shouldValidate: true })
                }
              />
              {form.formState.errors.date && (
                <p className="text-xs text-red-500">
                  {form.formState.errors.date.message}
                </p>
              )}
              {form.formState.errors.time && (
                <p className="text-xs text-red-500">
                  {form.formState.errors.time.message}
                </p>
              )}
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-bold tracking-wider text-primary/60">
                    02
                  </span>
                  <div className="h-px flex-1 bg-border/60" />
                </div>
                <CardDescription className="text-xs font-bold tracking-widest uppercase">
                  Room
                </CardDescription>
              </div>
              {rooms.length > 0 && (
                <Controller
                  control={form.control}
                  name="roomId"
                  render={({ field }) => (
                    <RadioGroup
                      onValueChange={field.onChange}
                      value={field.value}
                      name="roomId"
                      defaultValue={rooms[0].id.toString()}
                      required={true}
                    >
                      {rooms.map((room: Room) => (
                        <div className="flex items-center gap-3" key={room.id}>
                          <RadioGroupItem
                            value={room.id.toString()}
                            id={room.id.toString()}
                          />
                          <Label htmlFor={room.id.toString()}>
                            {room.name} (Capacity: {room.capacity})
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  )}
                />
              )}
              {form.formState.errors.roomId && (
                <p className="text-xs text-red-500">
                  {form.formState.errors.roomId.message}
                </p>
              )}
              <Button
                type="submit"
                variant="secondary"
                disabled={form.formState.isSubmitting}
                className="rounded-none font-bold tracking-widest uppercase cursor-pointer"
              >
                Create
                {form.formState.isSubmitting ? <Loader /> : null}
              </Button>
            </div>
          </form>
        </div>
      </CardContent>
    </Card>
  );
};
