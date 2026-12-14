import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { canAccessAdminPortal, getRoleHomePath } from "@/lib/roles";
import type {
  ClassSessionWithRoomAndTrainer,
  MemberWithBookingsAndMetrics,
  Room,
} from "@/lib/types";

export async function getSession() {
  try {
    return await auth.api.getSession({
      headers: await headers(),
    });
  } catch {
    throw new Error("Failed to load session");
  }
}

export async function getActiveMemberRole(): Promise<string | null> {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return null;
    }
    const member = await prisma.member.findUnique({
      where: { userId: session.user.id },
      select: { role: true },
    });
    return member?.role ?? null;
  } catch {
    return null;
  }
}

export async function getPostAuthRedirectPath(): Promise<string> {
  const session = await getSession();
  if (!session?.user?.id) {
    return "/signin";
  }
  const member = await prisma.member.findUnique({
    where: { userId: session.user.id },
    select: { role: true },
  });
  if (!member) {
    return "/onboarding";
  }
  return getRoleHomePath(member.role);
}

export async function isCurrentUserMember(): Promise<boolean> {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return false;
    }
    const member = await prisma.member.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });
    return member !== null;
  } catch {
    return false;
  }
}

export async function getCurrentMember(): Promise<MemberWithBookingsAndMetrics | null> {
  const session = await getSession();
  if (!session?.user?.id) {
    return null;
  }
  try {
    const member = await prisma.member.findUnique({
      where: { userId: session.user.id },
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

export async function getUpcomingSessions(): Promise<
  ClassSessionWithRoomAndTrainer[]
> {
  const session = await getSession();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  try {
    return await prisma.classSession.findMany({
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
  } catch {
    throw new Error("Failed to get sessions");
  }
}

export async function getRooms(): Promise<Room[]> {
  const session = await getSession();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  const role = await getActiveMemberRole();
  if (!canAccessAdminPortal(role)) {
    throw new Error("Forbidden");
  }
  try {
    return await prisma.room.findMany({
      orderBy: {
        id: "asc",
      },
    });
  } catch {
    throw new Error("Failed to get rooms");
  }
}
