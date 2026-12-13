/*Server Actions*/
"use server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  ClassSessionWithRoomAndTrainer,
  MemberWithBookingsAndMetrics,
  Room,
} from "@/lib/types";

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
          take: 1,
        },
        bookings: {
          include: {
            classSession: true,
          },
        },
      },
    });
    return member;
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
      include: {
        room: true,
        trainer: true,
      },
    });
    return sessions;
  } catch {
    throw new Error("Failed to get sessions");
  }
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
    return { success: true };
  } catch {
    return { success: false, error: "Failed to update role" };
  }
}

const MAX_PG_INT = 2_147_483_647;

async function requireAdmin(): Promise<{ success: false; error: string } | null> {
  const session = await getSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const role = await getActiveMemberRole();
  if (role !== "admin") {
    return { success: false, error: "Forbidden: admin access required" };
  }

  return null;
}

function parseSessionIds(
  rawIds: FormDataEntryValue[],
): { ids: number[] } | { error: string } {
  const uniqueIds = new Set<number>();
  for (const entry of rawIds) {
    if (typeof entry !== "string") {
      return { error: "Invalid session selection" };
    }
    const trimmed = entry.trim();
    if (!/^\d+$/.test(trimmed)) {
      return { error: "Invalid session selection" };
    }
    const id = Number(trimmed);
    if (!Number.isSafeInteger(id) || id <= 0 || id > MAX_PG_INT) {
      return { error: "Invalid session selection" };
    }
    uniqueIds.add(id);
  }
  return { ids: Array.from(uniqueIds) };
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
  if (authError) {
    return authError;
  }

  const sessionId = formData.get("sessionId");
  const roomId = formData.get("roomId");

  if (!sessionId || !roomId) {
    return { success: false, error: "Missing sessionId or room" };
  }

  const COOLDOWN_SECONDS = 30;

  const lastUpdate = await prisma.classSession.findFirst({
    where: { id: Number(sessionId) },
    select: { updatedAt: true },
  });

  if (lastUpdate) {
    const secondsSince = (Date.now() - lastUpdate.updatedAt.getTime()) / 1000;
    if (secondsSince < COOLDOWN_SECONDS) {
      return {
        success: false,
        error: "You must wait 30 seconds between updating a session room",
      };
    }
  }

  // Get current class session to check its capacity
  const classSession = await prisma.classSession.findUnique({
    where: { id: Number(sessionId) },
    select: { capacity: true },
  });

  if (!classSession) {
    return { success: false, error: "Session not found" };
  }

  let room;
  try {
    room = await prisma.room.findUnique({
      where: { id: Number(roomId) },
      select: { capacity: true },
    });
  } catch {
    return { success: false, error: "Failed to update session room" };
  }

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

  try {
    await prisma.classSession.update({
      where: { id: Number(sessionId) },
      data: { roomId: Number(roomId) },
    });
    // Re-fetch the table data after updating
    revalidatePath("/admin");
  } catch {
    return { success: false, error: "Failed to update session room" };
  }

  return { success: true };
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
  if (authError) {
    return authError;
  }

  const sessionName = formData.get("sessionName") as string;
  const capacity = Number(formData.get("capacity"));
  const trainerId = formData.get("trainer") as string;
  const roomId = formData.get("roomId") as string;

  const date = formData.get("date") as string;
  const time = formData.get("time") as string;

  // Combine into 1 ISO datetime if needed:
  const datetime = new Date(`${date}T${time}`);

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

  const submittedUserId = formData.get("userId") as string | null;
  if (submittedUserId && submittedUserId !== session.user.id) {
    throw new Error("Forbidden: user mismatch");
  }

  const userId = session.user.id;
  const email = (formData.get("email") as string) || session.user.email;
  const firstName = formData.get("firstName") as string;
  const lastName = formData.get("lastName") as string;
  const requestedRole = (formData.get("role") as string)?.trim() ?? "";
  const allowedRoles = (
    process.env.ALLOWED_SIGNUP_ROLES ?? "member,trainer,admin"
  )
    .split(",")
    .map((role) => role.trim())
    .filter(Boolean);
  const safeAllowedRoles = allowedRoles.length > 0 ? allowedRoles : ["member"];

  // Intentional: signup allows user-selected roles, constrained by allowlist.
  const role = safeAllowedRoles.includes(requestedRole)
    ? requestedRole
    : safeAllowedRoles[0];

  try {
    // Get or create a default organization for new members
    // In a multi-tenant application with multiple gyms, this would be passed from the signup form
    let organization = await prisma.organization.findFirst({
      where: {
        slug: "fitnesspro-gym",
      },
    });

    if (!organization) {
      // Create a default organization if none exists
      organization = await prisma.organization.create({
        data: {
          id: `org_${Date.now()}`,
          name: "Default Organization",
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

  const submittedUserId = formData.get("userId");
  const submittedMemberId = formData.get("memberId");

  const callerMember = await prisma.member.findUnique({
    where: { userId: session.user.id },
    select: { id: true, updatedAt: true },
  });
  if (!callerMember) {
    return { success: false, error: "Member not found" };
  }

  if (
    (submittedUserId && submittedUserId !== session.user.id) ||
    (submittedMemberId && Number(submittedMemberId) !== callerMember.id)
  ) {
    return {
      success: false,
      error: "Forbidden: you can only update your own profile",
    };
  }

  const rawEmail = formData.get("email");
  const rawFirstName = formData.get("firstName");
  const rawLastName = formData.get("lastName");
  const email = typeof rawEmail === "string" ? rawEmail.trim() || null : null;
  const firstName =
    typeof rawFirstName === "string" ? rawFirstName.trim() || null : null;
  const lastName =
    typeof rawLastName === "string" ? rawLastName.trim() || null : null;

  const memberUpdateData: Record<string, unknown> = {};
  const userUpdateData: Record<string, unknown> = {};

  if (!email && !firstName && !lastName)
    return { success: false, error: "No fields to update" };

  const COOLDOWN_SECONDS = 30;
  const secondsSince = (Date.now() - callerMember.updatedAt.getTime()) / 1000;
  if (secondsSince < COOLDOWN_SECONDS) {
    return {
      success: false,
      error: "You must wait 30 seconds between updating your profile",
    };
  }

  // Update Member fields
  if (email) memberUpdateData.email = email;
  if (firstName) memberUpdateData.firstName = firstName;
  if (lastName) memberUpdateData.lastName = lastName;

  // Update User fields (email and name)
  if (email) userUpdateData.email = email;
  try {
    // Ensures both updates are atomic (both succeed or both fail)
    await prisma.$transaction(async (tx) => {
      if (firstName || lastName) {
        // Construct full name for User model using a consistent read
        const member = await tx.member.findUnique({
          where: { id: callerMember.id },
          select: { firstName: true, lastName: true },
        });

        const updatedFirstName = firstName || member?.firstName || "";
        const updatedLastName = lastName || member?.lastName || "";
        userUpdateData.name = `${updatedFirstName} ${updatedLastName}`;
      }

      await tx.member.update({
        where: { id: callerMember.id },
        data: memberUpdateData,
      });

      await tx.user.update({
        where: { id: session.user.id },
        data: userUpdateData,
      });
    });
    revalidatePath("/member", "page");
  } catch {
    return { success: false, error: "Failed to update member profile" };
  }
  return { success: true };
};

/*
 * @param formData - The form data
 * @returns Void
 * @throws An error if the metrics cannot be updated
 */
export const updateMetrics = async (
  formData: FormData,
): Promise<{ success: boolean; error?: string }> => {
  const memberId = formData.get("memberId");
  const weight = formData.get("currWeight");
  const weightGoal = formData.get("weightTarget");

  if (!memberId || !weight || !weightGoal) {
    return { success: false, error: "Missing required fields" };
  }

  const COOLDOWN_SECONDS = 30;

  //Finds most recent metric for the member and grabs only the timestamp field
  const lastMetric = await prisma.healthMetric.findFirst({
    where: {
      memberId: Number(memberId),
    },
    orderBy: {
      timestamp: "desc",
    },
    select: {
      timestamp: true,
    },
  });

  if (lastMetric) {
    const secondsSince = (Date.now() - lastMetric.timestamp.getTime()) / 1000;
    if (secondsSince < COOLDOWN_SECONDS) {
      return {
        success: false,
        error: "You must wait 30 seconds between updating your metrics",
      };
    }
  }

  try {
    await prisma.healthMetric.create({
      data: {
        weight: Number(weight),
        weightGoal: Number(weightGoal),
        memberId: Number(memberId),
      },
    });
    revalidatePath("/member", "page");
  } catch {
    return { success: false, error: "Failed to create health metric" };
  }
  return { success: true };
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

  const callerMember = await prisma.member.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!callerMember) {
    return { success: false, error: "Member not found" };
  }

  const submittedMemberId = formData.get("memberId");
  if (submittedMemberId && Number(submittedMemberId) !== callerMember.id) {
    return {
      success: false,
      error: "Forbidden: you can only register sessions for yourself",
    };
  }

  const rawSessionIds = formData.getAll("sessionIds");
  if (rawSessionIds.length === 0) {
    return { success: true };
  }

  const parsed = parseSessionIds(rawSessionIds);
  if ("error" in parsed) {
    return { success: false, error: parsed.error };
  }
  const parsedIds = parsed.ids;

  const COOLDOWN_SECONDS = 30;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const lastBooking = await tx.booking.findFirst({
        where: {
          memberId: callerMember.id,
        },
        orderBy: {
          createdAt: "desc",
        },
        select: {
          createdAt: true,
        },
      });

      if (lastBooking) {
        const secondsSince =
          (Date.now() - lastBooking.createdAt.getTime()) / 1000;
        if (secondsSince < COOLDOWN_SECONDS) {
          return {
            success: false,
            error: "You must wait 30 seconds between booking sessions",
          };
        }
      }

      const sessions = await tx.classSession.findMany({
        where: { id: { in: parsedIds } },
        include: { _count: { select: { bookings: true } } },
      });

      if (sessions.length !== parsedIds.length) {
        return {
          success: false,
          error: "One or more selected sessions were not found",
        };
      }

      const now = new Date();
      for (const s of sessions) {
        if (s.dateTime < now) {
          return {
            success: false,
            error: "Cannot register for past sessions",
          };
        }
        if (s._count.bookings >= s.capacity) {
          return {
            success: false,
            error: `Session "${s.name}" is full`,
          };
        }
      }

      const existingBooking = await tx.booking.findFirst({
        where: {
          memberId: callerMember.id,
          classSessionId: { in: parsedIds },
        },
        select: { id: true },
      });
      if (existingBooking) {
        return {
          success: false,
          error: "You are already registered for one or more of these sessions",
        };
      }

      for (const classSessionId of parsedIds) {
        await tx.booking.create({
          data: {
            memberId: callerMember.id,
            classSessionId,
          },
        });
      }

      return { success: true };
    });

    if (result.success) {
      revalidatePath("/member", "page");
    }
    return result;
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      ((error as { code?: string }).code === "P2002" ||
        error.message.toLowerCase().includes("unique constraint"))
    ) {
      return {
        success: false,
        error: "You are already registered for one or more of these sessions",
      };
    }
    return { success: false, error: "Failed to create booking" };
  }
};
