export const dynamic = "force-dynamic";

import { GroupClass } from "./(components)/GroupClass";
import { MemberSearch } from "./(components)/MemberSearch";
import { TrainerSchedule } from "./(components)/TrainerSchedule";
import { SessionGuard } from "@/components/SessionGuard";
import { getActiveMemberRole, getSession } from "@/lib/actions";
import prisma from "@/lib/prisma";
import { TrainerScheduleSession } from "@/lib/types";
import { forbidden, unauthorized } from "next/navigation";
import { Suspense } from "react";
import { SkeletonCard } from "@/components/SkeletonCard";

async function TrainerScheduleLoader({
  userId,
  userEmail,
}: {
  userId: string;
  userEmail: string;
}) {
  const member = await prisma.member.findUnique({
    where: { userId },
    select: { email: true },
  });
  const trainerEmail = member?.email ?? userEmail;

  const trainer = trainerEmail
    ? await prisma.trainer.findUnique({
        where: { email: trainerEmail },
        select: { id: true },
      })
    : null;

  const sessions: TrainerScheduleSession[] = trainer
    ? await prisma.classSession.findMany({
        where: { trainerId: trainer.id, dateTime: { gte: new Date() } },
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

  return <TrainerSchedule sessions={sessions} />;
}

export default async function Trainer() {
  const [session, role] = await Promise.all([
    getSession(),
    getActiveMemberRole(),
  ]);

  if (!session) unauthorized();

  //Forbidden if user is not a trainer
  if (role !== "trainer" || !role) forbidden();

  return (
    <>
      <div className="my-6 text-center">
        <div className="inline-flex items-center gap-3 justify-center mb-1">
          <div className="h-px w-8 bg-primary/50" />
          <span className="text-xs font-mono font-bold tracking-[0.2em] uppercase text-primary/70">
            Trainer Portal
          </span>
          <div className="h-px w-8 bg-primary/50" />
        </div>
        <h1
          className="font-black uppercase leading-none text-foreground"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "clamp(2.2rem, 6vw, 4rem)",
          }}
        >
          Trainers
        </h1>
      </div>
      <div className="flex flex-wrap items-start justify-center font-sans gap-8 py-6 px-4">
        <SessionGuard />
        <Suspense
          fallback={
            <SkeletonCard className="w-full xl:max-w-xl md:max-w-lg max-w-xs" />
          }
        >
          <TrainerScheduleLoader
            userId={session.user.id}
            userEmail={session.user.email}
          />
        </Suspense>
        <Suspense
          fallback={
            <SkeletonCard className="w-full xl:max-w-xl md:max-w-lg max-w-xs" />
          }
        >
          <GroupClass />
        </Suspense>
        <MemberSearch />
      </div>
    </>
  );
}
