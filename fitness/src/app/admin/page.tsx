export const dynamic = "force-dynamic";

import prisma from "@/lib/prisma";
import { RoomBooking } from "./(components)/RoomBooking";
import { ClassManagement } from "./(components)/ClassManagement";
import { MemberManagement } from "./(components)/MemberManagement";
import {
  getActiveMemberRole,
  getRooms,
  getSession,
} from "@/lib/actions";
import { forbidden, unauthorized } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { StatCard } from "@/components/dashboard/DashboardPrimitives";
import { AdminMemberSummary } from "@/lib/types";
import { LocalDate } from "@/components/dashboard/LocalDate";

export default async function Admin() {
  const [session, role] = await Promise.all([
    getSession(),
    getActiveMemberRole(),
  ]);

  if (!session) unauthorized();

  if (role !== "admin") forbidden();

  const [sessions, trainers, rooms, adminMember] = await Promise.all([
    prisma.classSession.findMany({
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
    }),
    prisma.trainer.findMany({
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
    getRooms(),
    prisma.member.findUnique({
      where: { userId: session.user.id },
      select: { organizationId: true },
    }),
  ]);

  const members: AdminMemberSummary[] = adminMember
    ? await prisma.member.findMany({
        where: { organizationId: adminMember.organizationId },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          createdAt: true,
          _count: { select: { bookings: true } },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const totalRoomCapacity = rooms.reduce((sum, r) => sum + r.capacity, 0);
  const totalBooked = sessions.reduce(
    (sum, s) => sum + (s._count?.bookings ?? 0),
    0,
  );
  const totalSessionCapacity = sessions.reduce(
    (sum, s) => sum + s.capacity,
    0,
  );
  const utilizationPct =
    totalSessionCapacity > 0
      ? Math.round((totalBooked / totalSessionCapacity) * 100)
      : 0;
  const nextSession = sessions[0];

  return (
    <DashboardShell
      activeRoute="admin"
      role={role}
      user={session.user}
      title="Admin schedule"
      contextMeta={`${sessions.length} ${sessions.length === 1 ? "session" : "sessions"} across ${rooms.length} rooms`}
      sectionLinks={[
        { href: "#room-booking", label: "Room schedule" },
        { href: "#create-session", label: "Schedule class" },
        { href: "#member-management", label: "Members" },
      ]}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Scheduled sessions"
          value={sessions.length}
          detail={
            nextSession
              ? (
                  <>
                    Next{" "}
                    <LocalDate value={nextSession.dateTime} format="dateTime" />
                  </>
                )
              : "No upcoming sessions"
          }
          detailTone={nextSession ? "accent" : "muted"}
        />
        <StatCard
          label="Studio rooms"
          value={rooms.length}
          detail={`${totalRoomCapacity} total max seats`}
          detailTone="muted"
        />
        <StatCard
          label="Trainers"
          value={trainers.length}
          detail="Available for assignment"
          detailTone="muted"
        />
        <StatCard
          label="Booked seats"
          value={`${totalBooked} / ${totalSessionCapacity}`}
          detail={`${utilizationPct}% booked`}
          detailTone="muted"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
        <div className="min-w-0">
          <RoomBooking
            sessions={sessions}
            rooms={rooms}
            trainers={trainers}
          />
        </div>
        <div className="min-w-0">
          <ClassManagement trainers={trainers} rooms={rooms} />
        </div>
      </div>

      <MemberManagement members={members} />
    </DashboardShell>
  );
}
