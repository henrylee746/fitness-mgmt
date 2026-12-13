export const dynamic = "force-dynamic";

import prisma from "@/lib/prisma";
import { GroupClass } from "./(components)/GroupClass";
import { MemberSearch } from "./(components)/MemberSearch";
import { getActiveMemberRole, getSession } from "@/lib/actions";
import { forbidden, unauthorized } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { StatCard } from "@/components/dashboard/DashboardPrimitives";
import { formatSessionDateTime } from "@/components/dashboard/format";

export default async function Trainer() {
  const [session, role] = await Promise.all([
    getSession(),
    getActiveMemberRole(),
  ]);

  if (!session) unauthorized();

  if (role !== "trainer" || !role) forbidden();

  const [sessions, trainers] = await Promise.all([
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
  ]);

  const totalBooked = sessions.reduce(
    (sum, s) => sum + (s._count?.bookings ?? 0),
    0,
  );
  const totalCapacity = sessions.reduce((sum, s) => sum + s.capacity, 0);
  const utilizationPct =
    totalCapacity > 0 ? Math.round((totalBooked / totalCapacity) * 100) : 0;
  const nextSession = sessions[0];

  return (
    <DashboardShell
      activeRoute="trainer"
      role={role}
      user={session.user}
      title="Trainer roster"
      contextMeta={`${sessions.length} upcoming ${sessions.length === 1 ? "session" : "sessions"}`}
      sectionLinks={[
        { href: "#classes", label: "Upcoming classes" },
        { href: "#member-lookup", label: "Member lookup" },
      ]}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Upcoming sessions"
          value={sessions.length}
          detail={
            nextSession
              ? `Next ${formatSessionDateTime(nextSession.dateTime)}`
              : "No upcoming classes"
          }
          detailTone={nextSession ? "accent" : "muted"}
        />
        <StatCard
          label="Active trainers"
          value={trainers.length}
          detail="Teaching scheduled classes"
          detailTone="muted"
        />
        <StatCard
          label="Booked seats"
          value={`${totalBooked} / ${totalCapacity}`}
          detail={`${utilizationPct}% filled across ${sessions.length} classes`}
          detailTone="muted"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="min-w-0 xl:col-span-8">
          <GroupClass sessions={sessions} trainers={trainers} />
        </div>
        <div className="min-w-0 xl:col-span-4">
          <MemberSearch />
        </div>
      </div>
    </DashboardShell>
  );
}
