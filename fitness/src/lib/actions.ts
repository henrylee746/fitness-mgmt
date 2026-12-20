/*Server Actions*/
"use server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import crypto from "node:crypto";
import type { Prisma } from "../../generated/prisma/client";
import {
  DEFAULT_ORGANIZATION,
  canAccessAdminPortal,
  isAppRole,
} from "@/lib/roles";
import {
  DEFAULT_SESSION_DURATION_MINUTES,
  findOverlappingPair,
  getSessionInterval,
  intervalsOverlap,
  isValidPgInt4,
  parseDurationMinutes,
  parsePositiveInt,
} from "@/lib/schedule";
import { isDemoMode } from "@/lib/demo";
import {
  getActiveMemberRole as getActiveMemberRoleServer,
  getPostAuthRedirectPath as getPostAuthRedirectPathServer,
  getSession,
} from "@/lib/server-queries";

type ActionResult = { success: boolean; error?: string };

const COOLDOWN_SECONDS = 30;
const ADVISORY_LOCK_KEYS = {
  metrics: 1001,
  bookings: 1002,
} as const;

function getCooldownCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - COOLDOWN_SECONDS * 1000);
}

function isWithinCooldown(
  lastTimestamp: Date | null | undefined,
  cutoff: Date = getCooldownCutoff(),
): boolean {
  return lastTimestamp != null && lastTimestamp.getTime() > cutoff.getTime();
}

async function acquireMemberActionCooldown(
  tx: Prisma.TransactionClient,
  lockNamespace: number,
  memberId: number,
  getLastTimestamp: () => Promise<Date | null>,
): Promise<boolean> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(CAST(${lockNamespace} AS INTEGER), CAST(${memberId} AS INTEGER))`;
  const lastTimestamp = await getLastTimestamp();
  return isWithinCooldown(lastTimestamp);
}

type PgErrorCause = {
  kind?: string;
  originalCode?: string;
  originalMessage?: string;
  constraint?: string;
};

function getPgErrorInfo(error: unknown) {
  if (!(error instanceof Error)) {
    return { message: "", code: undefined, kind: undefined, constraint: "" };
  }
  const errObj = error as Error & { code?: string; cause?: PgErrorCause };
  const cause = errObj.cause;
  return {
    message: `${errObj.message} ${cause?.originalMessage ?? ""}`.toLowerCase(),
    code: cause?.originalCode ?? errObj.code,
    kind: cause?.kind,
    constraint: cause?.constraint?.toLowerCase() ?? "",
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  const info = getPgErrorInfo(error);
  return (
    info.code === "23505" ||
    info.code === "P2002" ||
    info.kind === "UniqueConstraintViolation" ||
    info.message.includes("unique constraint") ||
    info.message.includes("uniqueconstraintviolation")
  );
}

function isExclusionConstraintError(error: unknown): boolean {
  const info = getPgErrorInfo(error);
  return (
    info.code === "23P01" ||
    info.message.includes("exclusion constraint") ||
    info.message.includes("conflicting key value violates exclusion")
  );
}

function isCapacityTriggerError(error: unknown): boolean {
  return getPgErrorInfo(error).message.includes("cannot exceed room capacity");
}

function isCheckConstraintError(error: unknown): boolean {
  const info = getPgErrorInfo(error);
  return info.code === "23514" || info.message.includes("check constraint");
}

function mapSessionWriteError(error: unknown, fallback: string): ActionResult {
  const info = getPgErrorInfo(error);
  if (isCapacityTriggerError(error)) {
    return {
      success: false,
      error: "Session capacity cannot exceed room capacity",
    };
  }
  if (isExclusionConstraintError(error)) {
    if (
      info.constraint.includes("trainer") ||
      info.message.includes("class_session_no_trainer_overlap")
    ) {
      return {
        success: false,
        error: "Trainer is already scheduled during this time",
      };
    }
    return {
      success: false,
      error: "Room is already booked during this time",
    };
  }
  if (isCheckConstraintError(error)) {
    return { success: false, error: "Invalid session details" };
  }
  return { success: false, error: fallback };
}

async function requireAdmin(): Promise<
  { userId: string } | { error: ActionResult }
> {
  const session = await getSession();
  if (!session?.user?.id) {
    return { error: { success: false, error: "Unauthorized" } };
  }
  const role = await getActiveMemberRoleServer();
  if (!canAccessAdminPortal(role)) {
    return {
      error: { success: false, error: "Forbidden: admin access required" },
    };
  }
  return { userId: session.user.id };
}

/* Returns the distinct class session ids, or null if any entry is not a positive int4 */
function parseSessionIds(entries: FormDataEntryValue[]): number[] | null {
  const ids = entries.map((entry) => parsePositiveInt(entry) ?? NaN);
  return ids.every((id) => isValidPgInt4(id) && id > 0)
    ? [...new Set(ids)]
    : null;
}

type ConflictRow = {
  id: number;
  name: string;
};

async function findRoomConflict(
  tx: Prisma.TransactionClient,
  roomId: number,
  start: Date,
  end: Date,
  excludeSessionId?: number,
): Promise<ConflictRow | null> {
  const rows =
    excludeSessionId !== undefined
      ? await tx.$queryRaw<ConflictRow[]>`
          SELECT "id", "name"
          FROM "class_session"
          WHERE "roomId" = ${roomId}
            AND "id" <> ${excludeSessionId}
            AND class_session_time_range("dateTime", "durationMinutes")
                && tsrange(CAST(${start} AS TIMESTAMP(3)), CAST(${end} AS TIMESTAMP(3)), '[)')
          LIMIT 1
        `
      : await tx.$queryRaw<ConflictRow[]>`
          SELECT "id", "name"
          FROM "class_session"
          WHERE "roomId" = ${roomId}
            AND class_session_time_range("dateTime", "durationMinutes")
                && tsrange(CAST(${start} AS TIMESTAMP(3)), CAST(${end} AS TIMESTAMP(3)), '[)')
          LIMIT 1
        `;
  return rows[0] ?? null;
}

async function findTrainerConflict(
  tx: Prisma.TransactionClient,
  trainerId: number,
  start: Date,
  end: Date,
  excludeSessionId?: number,
): Promise<ConflictRow | null> {
  const rows =
    excludeSessionId !== undefined
      ? await tx.$queryRaw<ConflictRow[]>`
          SELECT "id", "name"
          FROM "class_session"
          WHERE "trainerId" = ${trainerId}
            AND "id" <> ${excludeSessionId}
            AND class_session_time_range("dateTime", "durationMinutes")
                && tsrange(CAST(${start} AS TIMESTAMP(3)), CAST(${end} AS TIMESTAMP(3)), '[)')
          LIMIT 1
        `
      : await tx.$queryRaw<ConflictRow[]>`
          SELECT "id", "name"
          FROM "class_session"
          WHERE "trainerId" = ${trainerId}
            AND class_session_time_range("dateTime", "durationMinutes")
                && tsrange(CAST(${start} AS TIMESTAMP(3)), CAST(${end} AS TIMESTAMP(3)), '[)')
          LIMIT 1
        `;
  return rows[0] ?? null;
}

type MemberConflictRow = {
  firstName: string;
  lastName: string;
  otherName: string;
};

async function findBookedMemberConflict(
  tx: Prisma.TransactionClient,
  sessionId: number,
  start: Date,
  end: Date,
): Promise<MemberConflictRow | null> {
  const rows = await tx.$queryRaw<MemberConflictRow[]>`
    SELECT m."firstName", m."lastName", other."name" AS "otherName"
    FROM "Booking" AS b_target
    JOIN "Booking" AS b_other
      ON b_other."memberId" = b_target."memberId"
      AND b_other."classSessionId" <> b_target."classSessionId"
    JOIN "class_session" AS other
      ON other."id" = b_other."classSessionId"
    JOIN "member" AS m
      ON m."id" = b_target."memberId"
    WHERE b_target."classSessionId" = ${sessionId}
      AND class_session_time_range(other."dateTime", other."durationMinutes")
          && tsrange(CAST(${start} AS TIMESTAMP(3)), CAST(${end} AS TIMESTAMP(3)), '[)')
    LIMIT 1
  `;
  return rows[0] ?? null;
}

async function ensureLinkedTrainer(
  tx: Prisma.TransactionClient,
  user: {
    userId: string;
    firstName: string;
    lastName: string;
    email: string;
  },
): Promise<void> {
  const byUserId = await tx.trainer.findUnique({
    where: { userId: user.userId },
    select: { id: true },
  });
  if (byUserId) return;

  const byEmail = await tx.trainer.findFirst({
    where: { email: { equals: user.email, mode: "insensitive" } },
    select: { id: true },
  });
  if (byEmail) return;

  const displayName =
    `${user.firstName} ${user.lastName}`.trim() || user.email;
  await tx.trainer.create({
    data: {
      userId: user.userId,
      name: displayName,
      email: user.email,
    },
  });
}

function revalidatePortals() {
  revalidatePath("/account");
  revalidatePath("/admin");
  revalidatePath("/trainer");
  revalidatePath("/member");
}

/*
 * @returns The active member role or null if no role is found
 */
export async function getActiveMemberRole(): Promise<string | null> {
  return getActiveMemberRoleServer();
}

export async function getPostAuthRedirectPath(): Promise<string> {
  return getPostAuthRedirectPathServer();
}

/* Roles a person may give themselves, at signup or later from /account */
function selfAssignableRoles(): string[] {
  const roles = (process.env.ALLOWED_SIGNUP_ROLES ?? "member,trainer,admin")
    .split(",")
    .map((role) => role.trim())
    .filter(Boolean);
  return roles.length > 0 ? roles : ["member"];
}

/*
 * @param role - The role to update
 * @param userId - The user id
 * @returns The success or failure of the update
 */
export async function updateRole(
  role: string,
  userId: string,
): Promise<ActionResult> {
  try {
    if (isDemoMode()) {
      return {
        success: false,
        error: "Role changes are disabled in demo mode.",
      };
    }

    const session = await getSession();
    if (!session) {
      return { success: false, error: "Unauthorized" };
    }

    if (!isAppRole(role)) {
      return { success: false, error: "Invalid role" };
    }

    if (typeof userId !== "string" || userId.trim().length === 0) {
      return { success: false, error: "Invalid user" };
    }

    const caller = await prisma.member.findUnique({
      where: { userId: session.user.id },
      select: { role: true },
    });
    if (!caller) {
      return { success: false, error: "Member not found" };
    }

    if (session.user.id !== userId) {
      if (!canAccessAdminPortal(caller.role)) {
        return {
          success: false,
          error: "Forbidden: only admins can update another user's role",
        };
      }
    } else if (
      !canAccessAdminPortal(caller.role) &&
      !selfAssignableRoles().includes(role)
    ) {
      return {
        success: false,
        error: "Forbidden: you cannot give yourself that role",
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      const targetOrg = await tx.member.findUnique({
        where: { userId },
        select: { organizationId: true },
      });
      if (!targetOrg) {
        return { success: false, error: "Member not found" };
      }

      // Serialize role changes per organization so concurrent admin demotions cannot deadlock
      await tx.$queryRaw`
        SELECT "id" FROM "organization" WHERE "id" = ${targetOrg.organizationId} FOR UPDATE
      `;

      const memberRows = await tx.$queryRaw<
        Array<{
          id: number;
          userId: string;
          firstName: string;
          lastName: string;
          email: string;
          role: string;
          organizationId: string;
        }>
      >`
        SELECT "id", "userId", "firstName", "lastName", "email", "role", "organizationId"
        FROM "member"
        WHERE "userId" = ${userId}
        FOR UPDATE
      `;
      const member = memberRows[0];
      if (!member) {
        return { success: false, error: "Member not found" };
      }

      if (member.role === "admin" && role !== "admin") {
        const admins = await tx.$queryRaw<Array<{ id: number }>>`
          SELECT "id"
          FROM "member"
          WHERE "organizationId" = ${member.organizationId}
            AND "role" = 'admin'
          ORDER BY "id"
          FOR UPDATE
        `;
        if (admins.length <= 1) {
          return {
            success: false,
            error: "Cannot remove the last admin in the organization",
          };
        }
      }

      await tx.member.update({
        where: { userId },
        data: { role },
      });

      if (role === "trainer") {
        await ensureLinkedTrainer(tx, member);
      }

      return { success: true };
    });

    if (!result.success) {
      return result;
    }

    revalidatePortals();
    return { success: true };
  } catch {
    return { success: false, error: "Failed to update role" };
  }
}

/*
 * @param formData - The form data
 * @returns The success or failure of the update
 */
export async function updateSessionRoom(
  formData: FormData,
): Promise<ActionResult> {
  const authRes = await requireAdmin();
  if ("error" in authRes) return authRes.error;

  const parsedSessionId = parsePositiveInt(formData.get("sessionId"));
  const parsedRoomId = parsePositiveInt(formData.get("roomId"));
  if (!parsedSessionId || !parsedRoomId) {
    return { success: false, error: "Invalid session or room ID" };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const roomRows = await tx.$queryRaw<Array<{ capacity: number }>>`
        SELECT "capacity"
        FROM "Room"
        WHERE "id" = ${parsedRoomId}
        FOR UPDATE
      `;
      const room = roomRows[0];
      if (!room) {
        return { success: false, error: "Room not found" };
      }

      const sessionRows = await tx.$queryRaw<
        Array<{
          id: number;
          capacity: number;
          dateTime: Date;
          durationMinutes: number;
          roomUpdatedAt: Date | null;
        }>
      >`
        SELECT "id", "capacity", "dateTime", "durationMinutes", "roomUpdatedAt"
        FROM "class_session"
        WHERE "id" = ${parsedSessionId}
        FOR UPDATE
      `;
      const classSession = sessionRows[0];
      if (!classSession) {
        return { success: false, error: "Session not found" };
      }

      // Trigger check_session_capacity on class_session also enforces this at the DB level
      if (classSession.capacity > room.capacity) {
        return {
          success: false,
          error: `Session capacity (${classSession.capacity}) cannot exceed room capacity (${room.capacity})`,
        };
      }

      const { start, end } = getSessionInterval(
        classSession.dateTime,
        classSession.durationMinutes,
      );
      const roomConflict = await findRoomConflict(
        tx,
        parsedRoomId,
        start,
        end,
        parsedSessionId,
      );
      if (roomConflict) {
        return {
          success: false,
          error: `Room is already booked for "${roomConflict.name}" during this time`,
        };
      }

      const now = new Date();
      if (isWithinCooldown(classSession.roomUpdatedAt, getCooldownCutoff(now))) {
        return {
          success: false,
          error: "You must wait 30 seconds between updating a session room",
        };
      }

      await tx.classSession.update({
        where: { id: parsedSessionId },
        data: {
          roomId: parsedRoomId,
          roomUpdatedAt: now,
        },
      });

      return { success: true };
    });

    if (!result.success) {
      return result;
    }

    revalidatePortals();
    return { success: true };
  } catch (error) {
    return mapSessionWriteError(error, "Failed to update session room");
  }
}

function parseFutureSessionDate(
  formData: FormData,
): { date: Date } | { error: string } {
  const rawIso = formData.get("dateTimeIso");
  let parsed: Date;

  if (typeof rawIso === "string" && rawIso.trim().length > 0) {
    parsed = new Date(rawIso.trim());
  } else {
    const rawDate = formData.get("date");
    const rawTime = formData.get("time");
    if (
      typeof rawDate !== "string" ||
      typeof rawTime !== "string" ||
      !rawDate.trim() ||
      !rawTime.trim()
    ) {
      return { error: "Session date and time are required" };
    }
    parsed = new Date(`${rawDate.trim()}T${rawTime.trim()}`);
  }

  if (Number.isNaN(parsed.getTime())) {
    return { error: "Invalid session date and time" };
  }

  if (parsed <= new Date()) {
    return { error: "Session date must be in the future" };
  }

  return { date: parsed };
}

/*
 * @param formData - The form data
 * @returns The success or failure of the creation
 */
export async function createSession(formData: FormData): Promise<ActionResult> {
  const authRes = await requireAdmin();
  if ("error" in authRes) return authRes.error;

  const rawName = formData.get("sessionName");
  const sessionName = typeof rawName === "string" ? rawName.trim() : "";
  if (!sessionName) {
    return { success: false, error: "Session name is required" };
  }

  const capacity = parsePositiveInt(formData.get("capacity"));
  if (!capacity) {
    return { success: false, error: "Capacity must be a positive integer" };
  }

  const trainerId = parsePositiveInt(
    formData.get("trainer") ?? formData.get("trainerId"),
  );
  if (!trainerId) {
    return { success: false, error: "Invalid trainer ID" };
  }

  const roomId = parsePositiveInt(formData.get("roomId"));
  if (!roomId) {
    return { success: false, error: "Invalid room ID" };
  }

  const durationMinutes = parseDurationMinutes(
    formData.get("durationMinutes"),
    DEFAULT_SESSION_DURATION_MINUTES,
  );
  if (!durationMinutes) {
    return {
      success: false,
      error: "Duration must be a whole number between 1 and 480 minutes",
    };
  }

  const dateResult = parseFutureSessionDate(formData);
  if ("error" in dateResult) {
    return { success: false, error: dateResult.error };
  }

  try {
    const txResult = await prisma.$transaction(async (tx) => {
      const roomRows = await tx.$queryRaw<Array<{ capacity: number }>>`
        SELECT "capacity"
        FROM "Room"
        WHERE "id" = ${roomId}
        FOR UPDATE
      `;
      const room = roomRows[0];
      if (!room) {
        return { success: false, error: "Room not found" };
      }

      const trainerRows = await tx.$queryRaw<Array<{ id: number }>>`
        SELECT "id"
        FROM "Trainer"
        WHERE "id" = ${trainerId}
        FOR UPDATE
      `;
      if (!trainerRows[0]) {
        return { success: false, error: "Trainer not found" };
      }

      // Trigger check_session_capacity on class_session also enforces this at the DB level
      if (capacity > room.capacity) {
        return {
          success: false,
          error: `Session capacity (${capacity}) cannot exceed room capacity (${room.capacity})`,
        };
      }

      const { start, end } = getSessionInterval(
        dateResult.date,
        durationMinutes,
      );
      const roomConflict = await findRoomConflict(tx, roomId, start, end);
      if (roomConflict) {
        return {
          success: false,
          error: `Room is already booked for "${roomConflict.name}" during this time`,
        };
      }

      const trainerConflict = await findTrainerConflict(
        tx,
        trainerId,
        start,
        end,
      );
      if (trainerConflict) {
        return {
          success: false,
          error: `Trainer is already scheduled for "${trainerConflict.name}" during this time`,
        };
      }

      await tx.classSession.create({
        data: {
          name: sessionName,
          capacity,
          trainerId,
          roomId,
          dateTime: dateResult.date,
          durationMinutes,
        },
      });

      return { success: true };
    });

    if (!txResult.success) {
      return txResult;
    }

    revalidatePortals();
    return { success: true };
  } catch (error) {
    return mapSessionWriteError(error, "Failed to create session");
  }
}

/*
 * Updates an existing class session's details, trainer, room, capacity, and schedule.
 * Enforces admin authorization, room capacity bounds, schedule conflicts, room cooldown, and booking counts.
 */
export async function updateSession(formData: FormData): Promise<ActionResult> {
  const authRes = await requireAdmin();
  if ("error" in authRes) return authRes.error;

  const sessionId = parsePositiveInt(formData.get("sessionId"));
  if (!sessionId) {
    return { success: false, error: "Invalid session ID" };
  }

  const rawName = formData.get("sessionName");
  const sessionName = typeof rawName === "string" ? rawName.trim() : "";
  if (!sessionName) {
    return { success: false, error: "Session name is required" };
  }

  const capacity = parsePositiveInt(formData.get("capacity"));
  if (!capacity) {
    return { success: false, error: "Capacity must be a positive integer" };
  }

  const trainerId = parsePositiveInt(formData.get("trainerId"));
  if (!trainerId) {
    return { success: false, error: "Invalid trainer ID" };
  }

  const roomId = parsePositiveInt(formData.get("roomId"));
  if (!roomId) {
    return { success: false, error: "Invalid room ID" };
  }

  const rawDuration = formData.get("durationMinutes");
  const hasDurationField =
    rawDuration !== null &&
    !(typeof rawDuration === "string" && rawDuration.trim() === "");
  const parsedDuration = hasDurationField
    ? parseDurationMinutes(rawDuration)
    : null;
  if (hasDurationField && parsedDuration === null) {
    return {
      success: false,
      error: "Duration must be a whole number between 1 and 480 minutes",
    };
  }

  const dateResult = parseFutureSessionDate(formData);
  if ("error" in dateResult) {
    return { success: false, error: dateResult.error };
  }

  try {
    const txResult = await prisma.$transaction(async (tx) => {
      const roomRows = await tx.$queryRaw<Array<{ capacity: number }>>`
        SELECT "capacity"
        FROM "Room"
        WHERE "id" = ${roomId}
        FOR UPDATE
      `;
      const room = roomRows[0];
      if (!room) {
        return { success: false, error: "Room not found" };
      }

      const trainerRows = await tx.$queryRaw<Array<{ id: number }>>`
        SELECT "id"
        FROM "Trainer"
        WHERE "id" = ${trainerId}
        FOR UPDATE
      `;
      if (!trainerRows[0]) {
        return { success: false, error: "Trainer not found" };
      }

      // Booking takes the same row lock, so the count below cannot go stale
      const rows = await tx.$queryRaw<
        Array<{
          id: number;
          roomId: number;
          dateTime: Date;
          durationMinutes: number;
          roomUpdatedAt: Date | null;
        }>
      >`
        SELECT "id", "roomId", "dateTime", "durationMinutes", "roomUpdatedAt"
        FROM "class_session"
        WHERE "id" = ${sessionId}
        FOR UPDATE
      `;
      const existingSession = rows[0];
      if (!existingSession) {
        return { success: false, error: "Session not found" };
      }

      const effectiveDuration =
        parsedDuration ?? existingSession.durationMinutes;

      if (capacity > room.capacity) {
        return {
          success: false,
          error: `Session capacity (${capacity}) cannot exceed room capacity (${room.capacity})`,
        };
      }

      const bookingCount = await tx.booking.count({
        where: { classSessionId: sessionId },
      });
      if (capacity < bookingCount) {
        return {
          success: false,
          error: `Capacity (${capacity}) cannot be less than existing bookings (${bookingCount})`,
        };
      }

      const now = new Date();
      const roomChanged = roomId !== existingSession.roomId;
      if (
        roomChanged &&
        isWithinCooldown(existingSession.roomUpdatedAt, getCooldownCutoff(now))
      ) {
        return {
          success: false,
          error: "You must wait 30 seconds between updating a session room",
        };
      }

      const { start, end } = getSessionInterval(
        dateResult.date,
        effectiveDuration,
      );
      const roomConflict = await findRoomConflict(
        tx,
        roomId,
        start,
        end,
        sessionId,
      );
      if (roomConflict) {
        return {
          success: false,
          error: `Room is already booked for "${roomConflict.name}" during this time`,
        };
      }

      const trainerConflict = await findTrainerConflict(
        tx,
        trainerId,
        start,
        end,
        sessionId,
      );
      if (trainerConflict) {
        return {
          success: false,
          error: `Trainer is already scheduled for "${trainerConflict.name}" during this time`,
        };
      }

      const scheduleChanged =
        dateResult.date.getTime() !== existingSession.dateTime.getTime() ||
        effectiveDuration !== existingSession.durationMinutes;
      if (scheduleChanged) {
        const memberConflict = await findBookedMemberConflict(
          tx,
          sessionId,
          start,
          end,
        );
        if (memberConflict) {
          return {
            success: false,
            error: `Cannot reschedule: booked member ${memberConflict.firstName} ${memberConflict.lastName} has a conflicting session ("${memberConflict.otherName}")`,
          };
        }
      }

      await tx.classSession.update({
        where: { id: sessionId },
        data: {
          name: sessionName,
          capacity,
          trainerId,
          roomId,
          dateTime: dateResult.date,
          durationMinutes: effectiveDuration,
          ...(roomChanged ? { roomUpdatedAt: now } : {}),
        },
      });

      return { success: true };
    });

    if (!txResult.success) {
      return txResult;
    }

    revalidatePortals();
    return { success: true };
  } catch (error) {
    return mapSessionWriteError(error, "Failed to update session");
  }
}

/*
 * Deletes a class session and cancels all associated bookings in a transaction.
 * Enforces admin authorization.
 */
export async function deleteSession(formData: FormData): Promise<ActionResult> {
  const authRes = await requireAdmin();
  if ("error" in authRes) return authRes.error;

  const sessionId = parsePositiveInt(formData.get("sessionId"));
  if (!sessionId) {
    return { success: false, error: "Invalid session ID" };
  }

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: number }>>`
        SELECT "id"
        FROM "class_session"
        WHERE "id" = ${sessionId}
        FOR UPDATE
      `;
      if (!rows[0]) {
        return false;
      }

      await tx.booking.deleteMany({
        where: { classSessionId: sessionId },
      });
      await tx.classSession.delete({
        where: { id: sessionId },
      });
      return true;
    });

    if (!deleted) {
      return { success: false, error: "Session not found" };
    }

    revalidatePortals();
    return { success: true };
  } catch {
    return { success: false, error: "Failed to delete session" };
  }
}

/*
 * @param formData - The form data
 * @returns The organization id and role
 * @throws An error if the member cannot be registered
 */
export const registerMember = async (
  formData: FormData,
): Promise<{ organizationId: string; role: string }> => {
  const session = await getSession();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  const submittedUserId = formData.get("userId");
  if (submittedUserId && submittedUserId !== session.user.id) {
    throw new Error("Forbidden: user mismatch");
  }
  const userId = session.user.id;
  const email = session.user.email;
  const rawFirst = formData.get("firstName");
  const rawLast = formData.get("lastName");
  const firstName = typeof rawFirst === "string" ? rawFirst.trim() : "";
  const lastName = typeof rawLast === "string" ? rawLast.trim() : "";
  const rawRole = formData.get("role");
  const requestedRole = typeof rawRole === "string" ? rawRole.trim() : "";
  const safeAllowedRoles = selfAssignableRoles();

  // Intentional: signup allows user-selected roles, constrained by allowlist.
  const role = safeAllowedRoles.includes(requestedRole)
    ? requestedRole
    : safeAllowedRoles[0];

  await prisma.$executeRaw`
    INSERT INTO "organization" ("id", "name", "slug", "createdAt")
    VALUES (${`org_${crypto.randomUUID()}`}, ${DEFAULT_ORGANIZATION.name}, ${DEFAULT_ORGANIZATION.slug}, NOW())
    ON CONFLICT ("slug") DO NOTHING
  `;
  const organization = await prisma.organization.findUniqueOrThrow({
    where: { slug: DEFAULT_ORGANIZATION.slug },
  });

  const existing = await prisma.member.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (existing) {
    throw new Error("You are already registered as a member");
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.member.create({
        data: {
          userId,
          email,
          firstName,
          lastName,
          organizationId: organization.id,
          role,
        },
      });

      if (role === "trainer") {
        await ensureLinkedTrainer(tx, {
          userId,
          firstName,
          lastName,
          email,
        });
      }
    });

    await auth.api
      .setActiveOrganization({
        body: { organizationId: organization.id },
        headers: await headers(),
      })
      .catch(() => null);

    revalidatePortals();
    return { organizationId: organization.id, role };
  } catch {
    throw new Error("Failed to register member");
  }
};

/*
 * @param formData - The form data
 * @returns Success or error status
 */
export const updateMember = async (
  formData: FormData,
): Promise<ActionResult> => {
  const session = await getSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const submittedUserId = formData.get("userId");
  const submittedMemberId = formData.get("memberId");
  if (submittedUserId && submittedUserId !== session.user.id) {
    return {
      success: false,
      error: "Forbidden: you can only update your own profile",
    };
  }

  const field = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() || null : null;
  };
  // Email is deliberately not read here. It changes only through BetterAuth's
  // verified change-email flow on /account.
  const firstName = field("firstName");
  const lastName = field("lastName");

  if (!firstName && !lastName)
    return { success: false, error: "No fields to update" };

  const memberUpdateData: Prisma.MemberUpdateManyMutationInput = {};
  if (firstName) memberUpdateData.firstName = firstName;
  if (lastName) memberUpdateData.lastName = lastName;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{
          id: number;
          firstName: string;
          lastName: string;
          profileUpdatedAt: Date | null;
        }>
      >`
        SELECT "id", "firstName", "lastName", "profileUpdatedAt"
        FROM "member"
        WHERE "userId" = ${session.user.id}
        FOR UPDATE
      `;

      const existingMember = rows[0];
      if (!existingMember) {
        return { success: false, error: "Member not found" };
      }
      if (submittedMemberId && Number(submittedMemberId) !== existingMember.id) {
        return {
          success: false,
          error: "Forbidden: you can only update your own profile",
        };
      }

      const now = new Date();
      if (
        isWithinCooldown(
          existingMember.profileUpdatedAt,
          getCooldownCutoff(now),
        )
      ) {
        return {
          success: false,
          error: "You must wait 30 seconds between updating your profile",
        };
      }

      const updatedFirstName = firstName || existingMember.firstName || "";
      const updatedLastName = lastName || existingMember.lastName || "";
      const fullName = `${updatedFirstName} ${updatedLastName}`.trim();

      await tx.member.update({
        where: { userId: session.user.id },
        data: {
          ...memberUpdateData,
          profileUpdatedAt: now,
        },
      });

      await tx.user.update({
        where: { id: session.user.id },
        data: { name: fullName },
      });

      await tx.trainer.updateMany({
        where: { userId: session.user.id },
        data: { name: fullName },
      });

      return { success: true };
    });

    if (!result.success) {
      return result;
    }

    revalidatePortals();
    return { success: true };
  } catch {
    return { success: false, error: "Failed to update member profile" };
  }
};

const parseMetricInt = (value: FormDataEntryValue | null): number | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  if (
    Number.isNaN(parsed) ||
    !Number.isInteger(parsed) ||
    parsed < 1 ||
    parsed > 999
  ) {
    return null;
  }
  return parsed;
};

/*
 * @param formData - The form data
 * @returns Success or error status
 */
export const updateMetrics = async (
  formData: FormData,
): Promise<ActionResult> => {
  const session = await getSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }
  const member = await prisma.member.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!member) {
    return { success: false, error: "Member not found" };
  }

  const submittedMemberId = formData.get("memberId");
  if (
    submittedMemberId !== null &&
    submittedMemberId !== "" &&
    (typeof submittedMemberId !== "string" ||
      Number(submittedMemberId) !== member.id)
  ) {
    return {
      success: false,
      error: "Forbidden: you can only update your own health metrics",
    };
  }

  const weight = parseMetricInt(formData.get("currWeight"));
  const weightGoal = parseMetricInt(formData.get("weightTarget"));
  if (weight === null || weightGoal === null) {
    return {
      success: false,
      error:
        "Weight and weight target must be valid whole numbers between 1 and 999",
    };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const onCooldown = await acquireMemberActionCooldown(
        tx,
        ADVISORY_LOCK_KEYS.metrics,
        member.id,
        async () => {
          const lastMetric = await tx.healthMetric.findFirst({
            where: { memberId: member.id },
            orderBy: { timestamp: "desc" },
            select: { timestamp: true },
          });
          return lastMetric?.timestamp ?? null;
        },
      );

      if (onCooldown) {
        return {
          success: false,
          error: "You must wait 30 seconds between updating your metrics",
        };
      }

      await tx.healthMetric.create({
        data: { weight, weightGoal, memberId: member.id },
      });

      return { success: true };
    });

    if (!result.success) {
      return result;
    }

    revalidatePath("/member", "page");
    return { success: true };
  } catch {
    return { success: false, error: "Failed to create health metric" };
  }
};

/*
 * @param formData - The form data
 * @returns The success or failure of the registration
 */
export const registerSessions = async (
  _prevState: { success: boolean; error?: string },
  formData: FormData,
): Promise<ActionResult> => {
  const session = await getSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }
  const member = await prisma.member.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!member) {
    return { success: false, error: "Member not found" };
  }
  const submittedMemberId = formData.get("memberId");
  if (submittedMemberId && Number(submittedMemberId) !== member.id) {
    return {
      success: false,
      error: "Forbidden: you can only register sessions for yourself",
    };
  }

  const entries = formData.getAll("sessionIds");
  if (entries.length === 0) return { success: true };
  const sessionIds = parseSessionIds(entries);
  if (!sessionIds) {
    return { success: false, error: "Invalid session selection" };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const onCooldown = await acquireMemberActionCooldown(
        tx,
        ADVISORY_LOCK_KEYS.bookings,
        member.id,
        async () => {
          const lastBooking = await tx.booking.findFirst({
            where: { memberId: member.id },
            orderBy: { createdAt: "desc" },
            select: { createdAt: true },
          });
          return lastBooking?.createdAt ?? null;
        },
      );

      if (onCooldown) {
        return {
          success: false,
          error: "You must wait 30 seconds between booking sessions",
        };
      }

      // Lock the classes so two members cannot both take the last spot. Id order avoids deadlocks.
      await tx.$queryRaw`
        SELECT "id"
        FROM "class_session"
        WHERE "id" = ANY(${sessionIds}::int[])
        ORDER BY "id"
        FOR UPDATE
      `;
      const classes = await tx.classSession.findMany({
        where: { id: { in: sessionIds } },
        select: {
          id: true,
          name: true,
          dateTime: true,
          durationMinutes: true,
          capacity: true,
          bookings: { select: { memberId: true } },
        },
      });

      if (classes.length !== sessionIds.length) {
        return {
          success: false,
          error: "One or more selected sessions were not found",
        };
      }
      if (
        classes.some((c) => c.bookings.some((b) => b.memberId === member.id))
      ) {
        return {
          success: false,
          error: "You are already registered for one or more of these sessions",
        };
      }
      const now = new Date();
      if (classes.some((c) => c.dateTime < now)) {
        return { success: false, error: "Cannot register for past sessions" };
      }
      const full = classes.find((c) => c.bookings.length >= c.capacity);
      if (full) {
        return { success: false, error: `Session "${full.name}" is full` };
      }

      const selfOverlap = findOverlappingPair(classes);
      if (selfOverlap) {
        return {
          success: false,
          error: `Selected sessions "${selfOverlap[0].name}" and "${selfOverlap[1].name}" overlap in time`,
        };
      }

      const existingBookings = await tx.booking.findMany({
        where: {
          memberId: member.id,
          classSessionId: { notIn: sessionIds },
        },
        select: {
          classSession: {
            select: {
              id: true,
              name: true,
              dateTime: true,
              durationMinutes: true,
            },
          },
        },
      });

      for (const reqClass of classes) {
        const reqInterval = getSessionInterval(
          reqClass.dateTime,
          reqClass.durationMinutes,
        );
        for (const existing of existingBookings) {
          const existingInterval = getSessionInterval(
            existing.classSession.dateTime,
            existing.classSession.durationMinutes,
          );
          if (intervalsOverlap(reqInterval, existingInterval)) {
            return {
              success: false,
              error: `Session "${reqClass.name}" conflicts with your existing booking "${existing.classSession.name}"`,
            };
          }
        }
      }

      for (const classSessionId of sessionIds) {
        await tx.booking.create({
          data: {
            memberId: member.id,
            classSessionId,
          },
        });
      }

      return { success: true };
    });

    if (!result.success) {
      return result;
    }

    revalidatePath("/member", "page");
    return { success: true };
  } catch (error: unknown) {
    if (isUniqueConstraintError(error)) {
      return {
        success: false,
        error: "You are already registered for one or more of these sessions",
      };
    }
    return { success: false, error: "Failed to create booking" };
  }
};

/*
 * @param formData - The form data containing classSessionId and optional memberId
 * @returns The success or failure of the booking cancellation
 */
export async function cancelBooking(
  formData: FormData,
): Promise<ActionResult> {
  let session;
  try {
    session = await getSession();
  } catch {
    return { success: false, error: "Unauthorized" };
  }

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  try {
    const member = await prisma.member.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });
    if (!member) {
      return { success: false, error: "Member not found" };
    }

    const submittedMemberId = formData.get("memberId");
    if (submittedMemberId !== null && submittedMemberId !== "") {
      if (
        typeof submittedMemberId !== "string" ||
        Number(submittedMemberId) !== member.id
      ) {
        return {
          success: false,
          error: "Forbidden: you can only cancel your own bookings",
        };
      }
    }

    const classSessionId = parsePositiveInt(formData.get("classSessionId"));
    if (!classSessionId) {
      return { success: false, error: "Invalid session" };
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: {
          memberId_classSessionId: {
            memberId: member.id,
            classSessionId,
          },
        },
        include: {
          classSession: {
            select: { dateTime: true },
          },
        },
      });

      if (!booking) {
        return { success: false, error: "Booking not found" };
      }

      if (booking.classSession.dateTime < new Date()) {
        return { success: false, error: "Cannot cancel a past session" };
      }

      await tx.booking.delete({
        where: {
          memberId_classSessionId: {
            memberId: member.id,
            classSessionId,
          },
        },
      });

      return { success: true };
    });

    if (!txResult.success) {
      return txResult;
    }

    revalidatePath("/member", "page");
    return { success: true };
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return { success: false, error: "Booking not found" };
    }
    return { success: false, error: "Failed to cancel booking" };
  }
}
