export const dynamic = "force-dynamic";

import { getMember, getSession, getSessions } from "@/lib/actions";
import { Suspense } from "react";
import { ProfileManagement } from "./(components)/ProfileManagement";
import { MemberDashboard } from "./(components)/MemberDashboard";
import { MetricsHistory } from "./(components)/MetricsHistory";
import { GroupClass } from "./(components)/GroupClass";
import { WeightChart } from "./(components)/WeightChart";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { unauthorized } from "next/navigation";
import { SkeletonCard } from "@/components/SkeletonCard";
import {
  ClassSessionWithRoomAndTrainer,
  MemberWithBookingsAndMetrics,
} from "@/lib/types";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { StatCard, DetailTone } from "@/components/dashboard/DashboardPrimitives";
import { LocalDate } from "@/components/dashboard/LocalDate";

async function GroupClassLoader({
  member,
}: {
  member: MemberWithBookingsAndMetrics | null;
}) {
  const sessions: ClassSessionWithRoomAndTrainer[] = await getSessions();
  return <GroupClass sessions={sessions} member={member} />;
}

export default async function Members() {
  const session = await getSession();

  if (!session) unauthorized();

  const member: MemberWithBookingsAndMetrics | null = await getMember(
    session.user.id,
  );

  if (!member) {
    return (
      <div className="min-h-[80vh] flex flex-col gap-3 items-center justify-center p-6 text-center text-lg font-medium text-foreground">
        <p>
          Member not found. Select your role on the onboarding page to
          continue.
        </p>
        <Button asChild>
          <Link href="/onboarding">Go to onboarding</Link>
        </Button>
      </div>
    );
  }

  const { user } = session;
  const metrics = member.metrics ?? [];
  const latestMetric =
    metrics.length > 0 ? metrics[metrics.length - 1] : null;
  const prevMetric =
    metrics.length > 1 ? metrics[metrics.length - 2] : null;

  const weightDelta =
    latestMetric && prevMetric
      ? latestMetric.weight - prevMetric.weight
      : null;

  let weightDetail: React.ReactNode = latestMetric ? (
    <>
      Updated <LocalDate value={latestMetric.timestamp} format="shortDate" />
    </>
  ) : (
    "No weigh-ins logged"
  );
  let weightTone: DetailTone = "muted";

  if (weightDelta !== null) {
    weightDetail =
      weightDelta === 0
        ? "No change vs previous entry"
        : `${weightDelta > 0 ? "+" : ""}${weightDelta} lbs vs previous entry`;
    weightTone = weightDelta < 0 ? "positive" : weightDelta > 0 ? "accent" : "muted";
  }

  const targetGap =
    latestMetric !== null
      ? latestMetric.weight - latestMetric.weightGoal
      : null;
  const targetDetail =
    targetGap === null
      ? "Set a target below"
      : targetGap === 0
        ? "At target weight"
        : `${Math.abs(targetGap)} lbs ${targetGap > 0 ? "to go" : "below goal"}`;
  const targetTone: DetailTone =
    targetGap === 0 ? "positive" : targetGap !== null ? "accent" : "muted";

  const now = new Date();
  const upcomingBookings = member.bookings
    .filter((b) => new Date(b.classSession.dateTime) >= now)
    .sort(
      (a, b) =>
        new Date(a.classSession.dateTime).getTime() -
        new Date(b.classSession.dateTime).getTime(),
    );
  const completedCount = member.bookings.length - upcomingBookings.length;
  const nextBooking = upcomingBookings[0];

  return (
    <DashboardShell
      activeRoute="member"
      role={member.role}
      user={user}
      title="Member hub"
      contextMeta={`${member.firstName} ${member.lastName}`}
      sectionLinks={[
        { href: "#weight-trend", label: "Weight trajectory" },
        { href: "#schedule", label: "Booked sessions" },
        { href: "#history", label: "Check-in history" },
        { href: "#classes", label: "Group classes" },
        { href: "#profile-metrics", label: "Profile & metrics" },
      ]}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Current weight"
          value={latestMetric ? latestMetric.weight : "—"}
          unit={latestMetric ? "lbs" : undefined}
          detail={weightDetail}
          detailTone={weightTone}
        />
        <StatCard
          label="Target weight"
          value={latestMetric ? latestMetric.weightGoal : "—"}
          unit={latestMetric ? "lbs" : undefined}
          detail={targetDetail}
          detailTone={targetTone}
        />
        <StatCard
          label="Upcoming classes"
          value={upcomingBookings.length}
          detail={
            nextBooking
              ? (
                  <>
                    Next{" "}
                    <LocalDate value={nextBooking.classSession.dateTime} format="dateTime" />
                  </>
                )
              : "No upcoming bookings"
          }
          detailTone={nextBooking ? "accent" : "muted"}
        />
        <StatCard
          label="Completed classes"
          value={completedCount}
          detail="All time"
          detailTone="muted"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="min-w-0 xl:col-span-8">
          <WeightChart metrics={metrics.slice(-30)} />
        </div>
        <div className="min-w-0 xl:col-span-4">
          <MemberDashboard member={member} />
        </div>
      </div>

      <MetricsHistory metrics={metrics} />

      <Suspense fallback={<SkeletonCard className="w-full" />}>
        <GroupClassLoader member={member} />
      </Suspense>

      <ProfileManagement
        userId={user.id}
        memberId={member.id}
        initialValues={{
          firstName: member.firstName,
          lastName: member.lastName,
          email: member.email,
          currWeight: latestMetric?.weight ?? null,
          weightTarget: latestMetric?.weightGoal ?? null,
        }}
      />
    </DashboardShell>
  );
}
