"use client";

import {
  formatSessionDateTime,
  formatShortDate,
} from "@/components/dashboard/format";
import { useHydrated } from "@/components/dashboard/use-hydrated";

const FORMATS = {
  dateTime: formatSessionDateTime,
  shortDate: formatShortDate,
  isoDate: (value: Date) => value.toLocaleDateString("en-CA"),
};

/*
 * Shows a date in the viewer's time zone. The server does not know that zone,
 * so it renders a placeholder and the browser fills it in after hydration.
 */
export function LocalDate({
  value,
  format,
}: {
  value: Date | string;
  format: keyof typeof FORMATS;
}) {
  const hydrated = useHydrated();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return (
    <time dateTime={date.toISOString()}>
      {hydrated ? FORMATS[format](date) : "…"}
    </time>
  );
}
