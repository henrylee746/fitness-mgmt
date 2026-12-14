export const DEFAULT_SESSION_DURATION_MINUTES = 60;
export const MIN_SESSION_DURATION_MINUTES = 1;
export const MAX_SESSION_DURATION_MINUTES = 480;

const PG_INT4_MIN = -2147483648;
const PG_INT4_MAX = 2147483647;

export type TimeInterval = {
  start: Date;
  end: Date;
};

export function isValidPgInt4(value: number): boolean {
  return Number.isInteger(value) && value >= PG_INT4_MIN && value <= PG_INT4_MAX;
}

export function parsePositiveInt(
  value: FormDataEntryValue | string | number | null | undefined,
): number | null {
  if (typeof value === "number") {
    return isValidPgInt4(value) && value >= 1 ? value : null;
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return isValidPgInt4(parsed) && parsed >= 1 ? parsed : null;
}

export function parseDurationMinutes(
  value: FormDataEntryValue | null,
  defaultValue?: number,
): number | null {
  if (value === null || (typeof value === "string" && value.trim() === "")) {
    return defaultValue ?? null;
  }
  const parsed = parsePositiveInt(value);
  if (
    parsed === null ||
    parsed < MIN_SESSION_DURATION_MINUTES ||
    parsed > MAX_SESSION_DURATION_MINUTES
  ) {
    return null;
  }
  return parsed;
}

export function getSessionInterval(
  dateTime: Date,
  durationMinutes: number,
): TimeInterval {
  return {
    start: dateTime,
    end: new Date(dateTime.getTime() + durationMinutes * 60_000),
  };
}

export function intervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  return a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime();
}

export function findOverlappingPair<
  T extends { dateTime: Date; durationMinutes: number },
>(sessions: readonly T[]): [T, T] | null {
  for (let i = 0; i < sessions.length; i++) {
    const a = getSessionInterval(
      sessions[i].dateTime,
      sessions[i].durationMinutes,
    );
    for (let j = i + 1; j < sessions.length; j++) {
      const b = getSessionInterval(
        sessions[j].dateTime,
        sessions[j].durationMinutes,
      );
      if (intervalsOverlap(a, b)) {
        return [sessions[i], sessions[j]];
      }
    }
  }
  return null;
}
