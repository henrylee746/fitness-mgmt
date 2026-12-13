function toValidDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatSessionDate(value: Date | string | null | undefined): string {
  const date = toValidDate(value);
  if (!date) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatSessionTime(value: Date | string | null | undefined): string {
  const date = toValidDate(value);
  if (!date) return "—";
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatSessionDateTime(value: Date | string | null | undefined): string {
  const date = toValidDate(value);
  if (!date) return "—";
  const monthDay = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  return `${monthDay} · ${formatSessionTime(date)}`;
}

export function formatShortDate(value: Date | string | null | undefined): string {
  const date = toValidDate(value);
  if (!date) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function formatWeight(lbs: number | null | undefined): string {
  if (lbs === null || lbs === undefined) return "—";
  return `${lbs} lbs`;
}

export function formatSeatCount(
  booked: number | undefined,
  capacity: number,
): string {
  if (booked === undefined) return `${capacity} seats`;
  return `${booked} / ${capacity}`;
}
