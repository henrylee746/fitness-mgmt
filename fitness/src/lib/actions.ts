/*Server Actions*/
"use server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import crypto from "node:crypto";
import {
  ClassSessionWithRoomAndTrainer,
  MemberWithBookingsAndMetrics,
  Room,
} from "@/lib/types";
import type { Prisma } from "../../generated/prisma/client";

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

function isValidPgInt4(value: number): boolean {
  return Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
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

function isUniqueConstraintError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  if (
    msg.includes("unique constraint") ||
    msg.includes("uniqueconstraintviolation")
  ) {
    return true;
  }
  const cause = (
    error as {
      cause?: {
        kind?: string;
        originalCode?: string;
        originalMessage?: string;
      };
    }
  ).cause;
  return (
    cause?.kind === "UniqueConstraintViolation" ||
    cause?.originalCode === "23505" ||
    Boolean(cause?.originalMessage?.toLowerCase().includes("unique constraint")) ||
    (error as { code?: string }).code === "P2002"
  );
}

async function requireAdmin(): Promise<{ success: false; error: string } | null> {
  const session = await getSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }
  if ((await getActiveMemberRole()) !== "admin") {
    return { success: false, error: "Forbidden: admin access required" };
  }
  return null;
}

/* Returns the distinct class session ids, or null if any entry is not a positive int4 */
function parseSessionIds(entries: FormDataEntryValue[]): number[] | null {
  const ids = entries.map((entry) =>
    typeof entry === "string" && /^\s*\d+\s*$/.test(entry) ? Number(entry) : NaN,
  );
  return ids.every((id) => isValidPgInt4(id) && id > 0) ? [...new Set(ids)] : null;
}

/*
 * @returns The session object
 * @throws An error if the session cannot be loaded
 */
export async function getSession() {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    return session;
  } catch {
    throw new Error("Failed to load session");
  }
}

/*
 * @returns The rooms object, array of Room objects
 * @throws An error if the rooms cannot be fetched
 */
export async function getRooms(): Promise<Room[]> {
  try {
    const rooms = await prisma.room.findMany({
      orderBy: {
        id: "asc",
      },
    });
    return rooms;
  } catch {
    throw new Error("Failed to get rooms");
  }
}

/*
 * @returns The active member role or null if no role is found
 */
export async function getActiveMemberRole(): Promise<string | null> {
  try {
    const member = await auth.api.getActiveMemberRole({
      headers: await headers(),
    });
    return member?.role ?? null;
  } catch {
    return null;
  }
}

/*
 * @param userId - The user id
 * @returns True if a Member record exists, false otherwise
 */
export async function isMember(userId: string): Promise<boolean> {
  try {
    const member = await prisma.member.findUnique({
      where: { userId },
      select: { id: true },
    });
    return member !== null;
  } catch {
    return false;
  }
}

/*
 * @param userId - The user id
 * @returns The member object
 * @throws An error if the member cannot be fetched
 */
export async function getMember(
  userId: string,
): Promise<MemberWithBookingsAndMetrics | null> {
  try {
    const member = await prisma.member.findUnique({
      where: { userId },
      include: {
        metrics: {
          orderBy: { timestamp: "desc" },
        },
        bookings: {
          include: {
            classSession: {
              include: {
                room: true,
                trainer: true,
              },
            },
          },
          orderBy: {
            classSession: {
              dateTime: "asc",
            },
          },
        },
      },
    });
    if (!member) return null;
    return {
      ...member,
      metrics: [...member.metrics].reverse(),
    };
  } catch {
    throw new Error("Failed to get member");
  }
}

/*
 * @returns The sessions object (ClassSessionWithRoomAndTrainer[])
 * @throws An error if the sessions cannot be fetched
 */
export async function getSessions(): Promise<ClassSessionWithRoomAndTrainer[]> {
  try {
    const sessions = await prisma.classSession.findMany({
      where: {
        dateTime: {
          gte: new Date(),
        },
      },
      orderBy: {
        dateTime: "asc",
      },
      include: {
        room: true,
        trainer: true,
        _count: {
          select: { bookings: true },
        },
      },
    });
    return sessions;
  } catch {
    throw new Error("Failed to get sessions");
  }
}

const VALID_ROLES = ["member", "trainer", "admin"] as const;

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
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Unauthorized" };
    }

    if (
      typeof role !== "string" ||
      !(VALID_ROLES as readonly string[]).includes(role)
    ) {
      return { success: false, error: "Invalid role" };
    }

    if (typeof userId !== "string" || userId.trim().length === 0) {
      return { success: false, error: "Invalid user" };
    }

    const callerRole = await getActiveMemberRole();
    if (session.user.id !== userId) {
      if (callerRole !== "admin") {
        return {
          success: false,
          error: "Forbidden: only admins can update another user's role",
        };
      }
    } else if (callerRole !== "admin" && !selfAssignableRoles().includes(role)) {
      return {
        success: false,
        error: "Forbidden: you cannot give yourself that role",
      };
    }

    const member = await prisma.member.findUnique({
      where: { userId },
    });
    if (!member) {
      return { success: false, error: "Member not found" };
    }
    await prisma.member.update({
      where: { userId },
      data: { role },
    });
    revalidatePath("/account");
    revalidatePath("/admin");
    revalidatePath("/trainer");
    revalidatePath("/member");
    return { success: true };
  } catch {
    return { success: false, error: "Failed to update role" };
  }
}

/*
 * @param formData - The form data
 * @returns The success or failure of the update
 * @throws An error if the session room cannot be updated
 */
export async function updateSessionRoom(
  formData: FormData,
): Promise<{ success: boolean; error?: string }> {
  const authError = await requireAdmin();
  if (authError) return authError;

  const sessionId = formData.get("sessionId");
  const roomId = formData.get("roomId");

  if (!sessionId || !roomId) {
    return { success: false, error: "Missing sessionId or room" };
  }

  const parsedSessionId = Number(sessionId);
  const parsedRoomId = Number(roomId);
  if (!isValidPgInt4(parsedSessionId) || !isValidPgInt4(parsedRoomId)) {
    return { success: false, error: "Failed to update session room" };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Get current class session to check its capacity
      const classSession = await tx.classSession.findUnique({
        where: { id: parsedSessionId },
        select: { capacity: true },
      });

      if (!classSession) {
        return { success: false, error: "Session not found" };
      }

      const room = await tx.room.findUnique({
        where: { id: parsedRoomId },
        select: { capacity: true },
      });

      if (!room) {
        return { success: false, error: "Room not found" };
      }

      /*Client-side validation
      but there is also a trigger in the database that will throw an error
      if the session capacity exceeds the room capacity
      */
      if (classSession.capacity > room.capacity) {
        return {
          success: false,
          error: `Session capacity (${classSession.capacity}) cannot exceed room capacity (${room.capacity})`,
        };
      }

      const now = new Date();
      const updated = await tx.classSession.updateMany({
        where: {
          id: parsedSessionId,
          updatedAt: { lte: getCooldownCutoff(now) },
        },
        data: {
          roomId: parsedRoomId,
          updatedAt: now,
        },
      });

      if (updated.count === 0) {
        return {
          success: false,
          error: "You must wait 30 seconds between updating a session room",
        };
      }

      return { success: true };
    });

    if (!result.success) {
      return result;
    }

    // Re-fetch the table data after updating
    revalidatePath("/admin");
    return { success: true };
  } catch {
    return { success: false, error: "Failed to update session room" };
  }
}

/*
 * @param formData - The form data
 * @returns The success or failure of the creation
 * @throws An error if the session cannot be created
 */
export async function createSession(
  formData: FormData,
): Promise<{ success: boolean; error?: string }> {
  const authError = await requireAdmin();
  if (authError) return authError;

  const sessionName = formData.get("sessionName") as string;
  const capacity = Number(formData.get("capacity"));
  const trainerId = formData.get("trainer") as string;
  const roomId = formData.get("roomId") as string;

  const rawDate = formData.get("date");
  const rawTime = formData.get("time");

  if (
    typeof rawDate !== "string" ||
    typeof rawTime !== "string" ||
    !rawDate.trim() ||
    !rawTime.trim()
  ) {
    return { success: false, error: "Invalid session date or time" };
  }

  // The browser sends the instant it computed from the admin's own zone
  const dateTimeIso = formData.get("dateTimeIso");
  const datetime =
    typeof dateTimeIso === "string" && dateTimeIso.trim()
      ? new Date(dateTimeIso)
      : new Date(`${rawDate.trim()}T${rawTime.trim()}`);

  if (Number.isNaN(datetime.getTime())) {
    return { success: false, error: "Invalid session date or time" };
  }
  if (datetime <= new Date()) {
    return { success: false, error: "Session date must be in the future" };
  }

  let room;
  try {
    room = await prisma.room.findUnique({
      where: { id: Number(roomId) },
      select: { capacity: true },
    });
  } catch {
    return { success: false, error: "Failed to create session" };
  }

  if (!room) {
    return { success: false, error: "Room not found" };
  }

  /*Client-side validation
  but there is also a trigger in the database that will throw an error
  if the session capacity exceeds the room capacity
  */
  if (capacity > room.capacity) {
    return {
      success: false,
      error: `Session capacity (${capacity}) cannot exceed room capacity (${room.capacity})`,
    };
  }

  try {
    await prisma.classSession.create({
      data: {
        name: sessionName,
        capacity,
        trainerId: Number(trainerId),
        roomId: Number(roomId),
        dateTime: datetime,
      },
    });
    revalidatePath("/admin");
  } catch {
    return { success: false, error: "Failed to create session" };
  }

  return { success: true };
}

type ActionResult = { success: boolean; error?: string };

function parsePositiveInt(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!isValidPgInt4(num) || num < 1) return null;
  return num;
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
 * Updates an existing class session's details, trainer, room, capacity, and schedule.
 * Enforces admin authorization, room capacity bounds, and existing booking counts.
 */
export async function updateSession(formData: FormData): Promise<ActionResult> {
  const authError = await requireAdmin();
  if (authError) return authError;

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

  const dateResult = parseFutureSessionDate(formData);
  if ("error" in dateResult) {
    return { success: false, error: dateResult.error };
  }

  try {
    const txResult = await prisma.$transaction(async (tx) => {
      // Booking takes the same row lock, so the count below cannot go stale
      const rows = await tx.$queryRaw<
        Array<{ id: number }>
      >`SELECT "id" FROM "class_session" WHERE "id" = ${sessionId} FOR UPDATE`;
      if (!rows[0]) {
        return { success: false, error: "Session not found" };
      }

      const trainer = await tx.trainer.findUnique({
        where: { id: trainerId },
        select: { id: true },
      });
      if (!trainer) {
        return { success: false, error: "Trainer not found" };
      }

      const room = await tx.room.findUnique({
        where: { id: roomId },
        select: { capacity: true },
      });
      if (!room) {
        return { success: false, error: "Room not found" };
      }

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

      await tx.classSession.update({
        where: { id: sessionId },
        data: {
          name: sessionName,
          capacity,
          trainerId,
          roomId,
          dateTime: dateResult.date,
        },
      });

      return { success: true };
    });

    if (!txResult.success) {
      return txResult;
    }

    revalidatePath("/admin");
    revalidatePath("/member");
    revalidatePath("/trainer");
    return { success: true };
  } catch {
    return { success: false, error: "Failed to update session" };
  }
}

/*
 * Deletes a class session and cancels all associated bookings in a transaction.
 * Enforces admin authorization.
 */
export async function deleteSession(formData: FormData): Promise<ActionResult> {
  const authError = await requireAdmin();
  if (authError) return authError;

  const sessionId = parsePositiveInt(formData.get("sessionId"));
  if (!sessionId) {
    return { success: false, error: "Invalid session ID" };
  }

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ id: number }>
      >`SELECT "id" FROM "class_session" WHERE "id" = ${sessionId} FOR UPDATE`;
      if (!rows[0]) {
        return false;
      }

      // Booking.classSession does not cascade on delete in schema.prisma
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

    revalidatePath("/admin");
    revalidatePath("/member");
    revalidatePath("/trainer");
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
  const firstName = formData.get("firstName") as string;
  const lastName = formData.get("lastName") as string;
  const requestedRole = (formData.get("role") as string)?.trim() ?? "";
  const safeAllowedRoles = selfAssignableRoles();

  // Intentional: signup allows user-selected roles, constrained by allowlist.
  const role = safeAllowedRoles.includes(requestedRole)
    ? requestedRole
    : safeAllowedRoles[0];

  try {
    // Get or create a default organization for new members
    // In a multi-tenant application with multiple gyms, this would be passed from the signup form
    let organization = await prisma.organization.findUnique({
      where: {
        slug: "fitnesspro-gym",
      },
    });

    if (!organization) {
      await prisma.$executeRaw`
        INSERT INTO "organization" ("id", "name", "slug")
        VALUES (${`org_${crypto.randomUUID()}`}, 'Default Organization', 'default-org')
        ON CONFLICT ("slug") DO NOTHING
      `;
      organization = await prisma.organization.findUniqueOrThrow({
        where: {
          slug: "default-org",
        },
      });
    }

    await prisma.member.create({
      data: {
        userId,
        email,
        firstName,
        lastName,
        organizationId: organization.id,
        role,
      },
    });

    revalidatePath("/member", "page");
    return { organizationId: organization.id, role };
  } catch {
    throw new Error("Failed to register member");
  }
};

/*
 * @param formData - The form data
 * @returns Void
 * @throws An error if the member cannot be updated
 */
export const updateMember = async (
  formData: FormData,
): Promise<{ success: boolean; error?: string }> => {
  const session = await getSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }
  const userId = session.user.id;
  const submittedUserId = formData.get("userId");
  const submittedMemberId = formData.get("memberId");
  if (submittedUserId && submittedUserId !== userId) {
    return { success: false, error: "Forbidden: you can only update your own profile" };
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

  // Update Member fields
  if (firstName) memberUpdateData.firstName = firstName;
  if (lastName) memberUpdateData.lastName = lastName;

  try {
    // Ensures row lock, cooldown enforcement, and both updates are atomic
    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ id: number; firstName: string; lastName: string }>
      >`SELECT "id", "firstName", "lastName" FROM "member" WHERE "userId" = ${userId} FOR UPDATE`;

      const existingMember = rows[0];
      if (!existingMember) {
        return { success: false, error: "Member not found" };
      }
      if (submittedMemberId && Number(submittedMemberId) !== existingMember.id) {
        return { success: false, error: "Forbidden: you can only update your own profile" };
      }

      const now = new Date();
      // Construct full name for User model using the locked member row
      const updatedFirstName = firstName || existingMember.firstName || "";
      const updatedLastName = lastName || existingMember.lastName || "";

      const updated = await tx.member.updateMany({
        where: {
          userId,
          updatedAt: { lte: getCooldownCutoff(now) },
        },
        data: {
          ...memberUpdateData,
          updatedAt: now,
        },
      });

      if (updated.count === 0) {
        return {
          success: false,
          error: "You must wait 30 seconds between updating your profile",
        };
      }

      await tx.user.update({
        where: { id: userId },
        data: { name: `${updatedFirstName} ${updatedLastName}` },
      });

      return { success: true };
    });

    if (!result.success) {
      return result;
    }

    revalidatePath("/member", "page");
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
 * @returns Void
 * @throws An error if the metrics cannot be updated
 */
export const updateMetrics = async (
  formData: FormData,
): Promise<{ success: boolean; error?: string }> => {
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
 * @throws An error if the sessions cannot be registered
 */
export const registerSessions = async (
  _prevState: { success: boolean; error?: string },
  formData: FormData,
): Promise<{ success: boolean; error?: string }> => {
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
    return { success: false, error: "Forbidden: you can only register sessions for yourself" };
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
      await tx.$queryRaw`SELECT "id" FROM "class_session" WHERE "id" = ANY(${sessionIds}::int[]) ORDER BY "id" FOR UPDATE`;
      const classes = await tx.classSession.findMany({
        where: { id: { in: sessionIds } },
        select: {
          name: true,
          dateTime: true,
          capacity: true,
          bookings: { select: { memberId: true } },
        },
      });

      if (classes.length !== sessionIds.length) {
        return { success: false, error: "One or more selected sessions were not found" };
      }
      if (classes.some((c) => c.bookings.some((b) => b.memberId === member.id))) {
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
): Promise<{ success: boolean; error?: string }> {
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

    const rawClassSessionId = formData.get("classSessionId");
    const classSessionId =
      typeof rawClassSessionId === "string" && rawClassSessionId.trim() !== ""
        ? Number(rawClassSessionId)
        : NaN;

    if (
      !Number.isSafeInteger(classSessionId) ||
      classSessionId <= 0 ||
      classSessionId > 2147483647
    ) {
      return { success: false, error: "Invalid session" };
    }

    const booking = await prisma.booking.findUnique({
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

    await prisma.booking.delete({
      where: {
        memberId_classSessionId: {
          memberId: member.id,
          classSessionId,
        },
      },
    });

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
