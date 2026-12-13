import { Separator } from "@/components/ui/separator";
import { IconDashboardFilled } from "@tabler/icons-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MemberWithBookingsAndMetrics, Booking } from "@/lib/types";
import { CancelBookingButton } from "./CancelBookingButton";

export const MemberDashboard = async ({
  member,
}: {
  member: MemberWithBookingsAndMetrics | null;
}) => {
  const currWeight =
    member?.metrics && member?.metrics.length > 0
      ? member?.metrics[member.metrics.length - 1]?.weight
      : null;
  const lastSubmitted =
    member?.metrics && member?.metrics.length > 0
      ? member?.metrics[member.metrics.length - 1]?.timestamp
      : null;
  const weightGoal =
    member?.metrics && member?.metrics.length > 0
      ? member?.metrics[member.metrics.length - 1]?.weightGoal
      : null;
  const now = new Date();
  const pastBookings =
    member?.bookings.filter(
      (booking: Booking) => booking.classSession.dateTime < now,
    ) ?? [];
  const upcomingBookings =
    member?.bookings.filter(
      (booking: Booking) => booking.classSession.dateTime >= now,
    ) ?? [];

  return (
    <Card className="w-full xl:max-w-2xl lg:max-w-lg md:max-w-md sm:max-w-sm max-w-xs">
      <CardHeader>
        <CardTitle className="flex gap-2 items-center">
          <span
            style={{ fontFamily: "var(--font-display)" }}
            className="font-black uppercase tracking-wide text-2xl leading-none"
          >
            Dashboard
          </span>
          <IconDashboardFilled className="text-primary" />
        </CardTitle>
        <CardDescription className="text-xs tracking-wider uppercase">
          Check your metrics and upcoming sessions here
        </CardDescription>
      </CardHeader>

      <CardContent>
        <div className="flex items-end justify-between mb-1">
          <div>
            <p
              className="font-black leading-none"
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(2.5rem, 6vw, 3.5rem)",
              }}
            >
              {currWeight ?? "N/A"}{" "}
              <span className="text-base font-sans font-normal text-muted-foreground">
                lbs
              </span>
            </p>
            <p className="text-muted-foreground text-xs mt-2 tracking-wider uppercase">
              Last updated:{" "}
              {lastSubmitted?.toLocaleDateString("en-CA") ?? "Never"}
            </p>
          </div>
          <div className="flex flex-col gap-1 p-3">
            <p className="text-xs text-muted-foreground tracking-wider uppercase">
              Weight Target
            </p>
            <p className="font-semibold">
              {weightGoal ?? "N/A"}{" "}
              <span className="text-xs font-normal">lbs</span>
            </p>
          </div>
        </div>
        <Separator className="my-4" />
        <div className="flex flex-col gap-3 text-sm">
          <div className="flex flex-col gap-1 p-3 bg-primary/5">
            <p className="text-xs text-muted-foreground tracking-wider uppercase">
              Past Classes
            </p>
            {member === null ? (
              <p className="text-sm font-mono">{null}</p>
            ) : pastBookings.length === 0 ? (
              <p className="text-sm font-mono">N/A</p>
            ) : (
              <ul className="list-disc pl-5 space-y-1">
                {pastBookings.map((booking: Booking) => (
                  <li
                    key={booking.classSessionId}
                    className="text-muted-foreground text-sm"
                  >
                    {booking.classSession.name}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex flex-col gap-1 p-3 bg-primary/5">
            <p className="text-xs text-muted-foreground tracking-wider uppercase">
              Upcoming
            </p>
            {member === null ? (
              <p className="text-sm font-mono">{null}</p>
            ) : upcomingBookings.length === 0 ? (
              <p className="text-sm font-mono">N/A</p>
            ) : (
              <ul className="list-disc pl-5 space-y-2">
                {upcomingBookings.map((booking: Booking) => (
                  <li
                    key={booking.classSessionId}
                    className="text-primary font-semibold"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span>{booking.classSession.name}</span>
                      <CancelBookingButton
                        memberId={member.id}
                        classSessionId={booking.classSessionId}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </CardContent>

      <CardFooter className="flex-col gap-2"></CardFooter>
    </Card>
  );
};
