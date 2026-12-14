"use client";

import { useState } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ClassManagementCalendar } from "@/components/ClassManagementCalendar";
import { createSession } from "@/lib/actions";
import { Room, TrainerSlim } from "@/lib/types";
import {
  Panel,
  PanelBody,
  PanelHeader,
  dashInputClass,
  dashPrimaryBtn,
} from "@/components/dashboard/DashboardPrimitives";

const formSchema = z
  .object({
    sessionName: z.string().trim().min(1, { message: "Session name is required" }),
    capacity: z
      .number({ message: "Capacity is required" })
      .int({ message: "Capacity must be a whole number" })
      .min(1, { message: "Capacity is required" }),
    durationMinutes: z
      .number({ message: "Duration is required" })
      .int({ message: "Duration must be a whole number" })
      .min(1, { message: "Duration must be at least 1 minute" })
      .max(480, { message: "Duration must be 480 minutes or less" }),
    trainer: z.string().min(1, { message: "Trainer is required" }),
    date: z.string().min(1, { message: "Date is required" }),
    time: z.string().min(1, { message: "Time is required" }),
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
      durationMinutes: 60,
      trainer: "",
      date: "",
      time: "",
      roomId: "",
    },
    mode: "onTouched",
  });

  const onSubmit = async (data: FormData) => {
    form.clearErrors();

    const formData = new FormData();
    formData.append("sessionName", data.sessionName);
    formData.append("capacity", data.capacity.toString());
    formData.append("durationMinutes", data.durationMinutes.toString());
    formData.append("trainer", data.trainer);
    formData.append("date", data.date);
    formData.append("time", data.time);
    formData.append("roomId", data.roomId);

    const localDateTime = new Date(`${data.date}T${data.time}`);
    if (!Number.isNaN(localDateTime.getTime())) {
      formData.append("dateTimeIso", localDateTime.toISOString());
    }

    try {
      const result = await createSession(formData);
      if (!result.success && result.error) {
        form.setError("root.serverError", { message: result.error });
        toast.error(result.error);
        return;
      }
      toast.success("Session created");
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
    <Panel id="create-session">
      <PanelHeader
        title="Schedule class"
        description="Assign a trainer, time slot, and studio"
      />
      <PanelBody>
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
        >
          {form.formState.errors.root?.serverError ? (
            <p className="text-[13px] text-[var(--dash-negative)]">
              {form.formState.errors.root.serverError.message}
            </p>
          ) : null}

          <div className="space-y-1.5">
            <Label
              htmlFor="sessionName"
              className="text-[13px] font-normal text-[var(--dash-text-secondary)]"
            >
              Session name
            </Label>
            <Input
              {...form.register("sessionName")}
              id="sessionName"
              type="text"
              placeholder="Strength conditioning"
              name="sessionName"
              required
              className={dashInputClass}
            />
            {form.formState.errors.sessionName ? (
              <p className="text-[12px] text-[var(--dash-negative)]">
                {form.formState.errors.sessionName.message}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label
                htmlFor="capacity"
                className="text-[13px] font-normal text-[var(--dash-text-secondary)]"
              >
                Capacity
              </Label>
              <Input
                {...form.register("capacity", { valueAsNumber: true })}
                id="capacity"
                type="number"
                inputMode="numeric"
                min={1}
                placeholder="15"
                name="capacity"
                required
                className={`${dashInputClass} font-mono tabular-nums`}
              />
              {form.formState.errors.capacity ? (
                <p className="text-[12px] text-[var(--dash-negative)]">
                  {form.formState.errors.capacity.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="durationMinutes"
                className="text-[13px] font-normal text-[var(--dash-text-secondary)]"
              >
                Duration (min)
              </Label>
              <Input
                {...form.register("durationMinutes", { valueAsNumber: true })}
                id="durationMinutes"
                type="number"
                inputMode="numeric"
                min={1}
                max={480}
                placeholder="60"
                name="durationMinutes"
                required
                className={`${dashInputClass} font-mono tabular-nums`}
              />
              {form.formState.errors.durationMinutes ? (
                <p className="text-[12px] text-[var(--dash-negative)]">
                  {form.formState.errors.durationMinutes.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="trainer-select"
              className="text-[13px] font-normal text-[var(--dash-text-secondary)]"
            >
              Trainer
            </Label>
            <Controller
              control={form.control}
              name="trainer"
              render={({ field }) => (
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                  name="trainer"
                >
                  <SelectTrigger
                    id="trainer-select"
                    className="w-full h-9 rounded-[8px] border-[var(--dash-hairline-strong)] bg-[var(--dash-bg)] text-[14px] text-[var(--dash-text-primary)] shadow-none"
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
            {form.formState.errors.trainer ? (
              <p className="text-[12px] text-[var(--dash-negative)]">
                {form.formState.errors.trainer.message}
              </p>
            ) : null}
          </div>

          <ClassManagementCalendar
            key={calendarKey}
            onDateChange={(date) =>
              form.setValue("date", date, { shouldValidate: true })
            }
            onTimeChange={(time) =>
              form.setValue("time", time, { shouldValidate: true })
            }
          />
          {form.formState.errors.date ? (
            <p className="text-[12px] text-[var(--dash-negative)]">
              {form.formState.errors.date.message}
            </p>
          ) : null}
          {form.formState.errors.time ? (
            <p className="text-[12px] text-[var(--dash-negative)]">
              {form.formState.errors.time.message}
            </p>
          ) : null}

          <div className="space-y-2 pt-1">
            <p className="text-[13px] text-[var(--dash-text-secondary)]">
              Studio room
            </p>
            {rooms.length > 0 ? (
              <Controller
                control={form.control}
                name="roomId"
                render={({ field }) => (
                  <RadioGroup
                    onValueChange={field.onChange}
                    value={field.value}
                    name="roomId"
                    required
                    className="space-y-2"
                  >
                    {rooms.map((room) => {
                      const inputId = `create-room-${room.id}`;
                      return (
                        <label
                          key={room.id}
                          htmlFor={inputId}
                          className="rounded-[8px] border border-[var(--dash-hairline)] bg-[var(--dash-bg)] px-3 py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:border-[var(--dash-hairline-strong)] transition-colors duration-150"
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <RadioGroupItem
                              value={room.id.toString()}
                              id={inputId}
                            />
                            <span className="text-[14px] text-[var(--dash-text-primary)] truncate">
                              {room.name}
                            </span>
                          </span>
                          <span className="font-mono text-[12px] tabular-nums text-[var(--dash-text-muted)] shrink-0">
                            Cap {room.capacity}
                          </span>
                        </label>
                      );
                    })}
                  </RadioGroup>
                )}
              />
            ) : null}
            {form.formState.errors.roomId ? (
              <p className="text-[12px] text-[var(--dash-negative)]">
                {form.formState.errors.roomId.message}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={form.formState.isSubmitting}
            className={`${dashPrimaryBtn} w-full mt-2`}
          >
            {form.formState.isSubmitting ? <Loader /> : "Create session"}
          </button>
        </form>
      </PanelBody>
    </Panel>
  );
};
