export const dynamic = "force-dynamic";

import prisma from "@/lib/prisma";
import { GroupClass } from "./(components)/GroupClass";
import { MemberSearch } from "./(components)/MemberSearch";
import { TrainerSchedule } from "./(components)/TrainerSchedule";
import { getActiveMemberRole, getSession } from "@/lib/actions";
import { TrainerScheduleSession } from "@/lib/types";
import { forbidden, unauthorized } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { StatCard } from "@/components/dashboard/DashboardPrimitives";
import { LocalDate } from "@/components/dashboard/LocalDate";

export default async function Trainer() {
  const [session, role] = await Promise.all([
    getSession(),
    getActiveMemberRole(),
  ]);

  if (!session) unauthorized();

  if (role !== "trainer" || !role) forbidden();

  const now = new Date();

  const [sessions, trainers, member] = await Promise.all([
    prisma.classSession.findMany({
      where: {
        dateTime: {
          gte: now,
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
    prisma.member.findUnique({
      where: { userId: session.user.id },
      select: { email: true },
    }),
  ]);

  const candidateEmails = Array.from(
    new Set(
      [member?.email, session.user.email]
        .map((email) => email?.trim())
        .filter((email): email is string => Boolean(email)),
    ),
  );

  const signedInTrainer =
    candidateEmails.length > 0
      ? await prisma.trainer.findFirst({
          where: {
            OR: candidateEmails.map((email) => ({
              email: { equals: email, mode: "insensitive" },
            })),
          },
          select: { id: true },
        })
      : null;

  const trainerSchedule: TrainerScheduleSession[] = signedInTrainer
    ? await prisma.classSession.findMany({
        where: { trainerId: signedInTrainer.id, dateTime: { gte: now } },
        include: {
          room: true,
          bookings: {
            include: {
              member: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { dateTime: "asc" },
      })
    : [];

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
        { href: "#my-schedule", label: "My schedule" },
        { href: "#member-lookup", label: "Member lookup" },
        { href: "#classes", label: "Upcoming classes" },
      ]}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Upcoming sessions"
          value={sessions.length}
          detail={
            nextSession ? (
              <>
                Next{" "}
                <LocalDate value={nextSession.dateTime} format="dateTime" />
              </>
            ) : (
              "No upcoming classes"
            )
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="min-w-0 xl:col-span-7">
          <TrainerSchedule sessions={trainerSchedule} />
        </div>
        <div className="min-w-0 xl:col-span-5">
          <MemberSearch />
        </div>
      </div>

      <GroupClass sessions={sessions} trainers={trainers} />
    </DashboardShell>
  );
}
