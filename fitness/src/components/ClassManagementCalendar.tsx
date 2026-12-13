"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { dashInputClass } from "@/components/dashboard/DashboardPrimitives";

interface ClassManagementCalendarProps {
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
}

function toLocalISODate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const ClassManagementCalendar = ({
  onDateChange,
  onTimeChange,
}: ClassManagementCalendarProps) => {
  const [open, setOpen] = React.useState(false);
  const [date, setDate] = React.useState<Date | undefined>();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1.5">
        <Label
          htmlFor="date-picker"
          className="text-[13px] font-normal text-[var(--dash-text-secondary)]"
        >
          Date
        </Label>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              id="date-picker"
              className="h-9 w-full rounded-[8px] border border-[var(--dash-hairline-strong)] bg-[var(--dash-bg)] px-3 flex items-center justify-between gap-2 text-[14px] font-normal text-[var(--dash-text-primary)] cursor-pointer transition-[border-color,box-shadow] duration-150 focus-visible:border-[var(--dash-accent)] focus-visible:ring-2 focus-visible:ring-[var(--dash-accent-soft)] focus-visible:outline-none"
            >
              <span
                className={
                  date
                    ? "font-mono text-[13px] tabular-nums text-[var(--dash-text-primary)]"
                    : "text-[var(--dash-text-muted)]"
                }
              >
                {date
                  ? date.toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : "Select date"}
              </span>
              <ChevronDown
                aria-hidden="true"
                className="size-4 text-[var(--dash-text-muted)] shrink-0"
                strokeWidth={1.5}
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            className="w-auto overflow-hidden p-0"
            align="start"
          >
            <Calendar
              mode="single"
              selected={date}
              captionLayout="dropdown"
              disabled={{ before: startOfToday }}
              onSelect={(value: Date | undefined) => {
                setDate(value);
                setOpen(false);
                onDateChange(value ? toLocalISODate(value) : "");
              }}
            />
          </PopoverContent>
        </Popover>
      </div>

      <div className="space-y-1.5">
        <Label
          htmlFor="time-picker"
          className="text-[13px] font-normal text-[var(--dash-text-secondary)]"
        >
          Time
        </Label>
        <Input
          type="time"
          id="time-picker"
          name="time"
          step="1"
          required
          className={`${dashInputClass} font-mono text-[13px] tabular-nums appearance-none [&::-webkit-calendar-picker-indicator]:hidden`}
          onChange={(e) => onTimeChange(e.target.value)}
        />
      </div>
    </div>
  );
};
