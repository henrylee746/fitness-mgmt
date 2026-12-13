"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Loader } from "@/components/ui/loader";
import { cancelBooking } from "@/lib/actions";
import { dashSecondaryBtn } from "@/components/dashboard/DashboardPrimitives";
import { cn } from "@/lib/utils";

export const CancelBookingButton = ({
  memberId,
  classSessionId,
  sessionName,
}: {
  memberId: number;
  classSessionId: number;
  sessionName: string;
}) => {
  const [isPending, startTransition] = useTransition();

  const handleCancel = () => {
    startTransition(async () => {
      const formData = new FormData();
      formData.append("memberId", String(memberId));
      formData.append("classSessionId", String(classSessionId));

      try {
        const result = await cancelBooking(formData);
        if (!result.success) {
          toast.error(result.error ?? "Failed to cancel booking");
          return;
        }
        toast.success("Booking cancelled");
      } catch {
        toast.error("Failed to cancel booking");
      }
    });
  };

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={handleCancel}
      aria-label={`Cancel booking for ${sessionName}`}
      className={cn(dashSecondaryBtn, "h-7 px-2.5 text-[12px]")}
    >
      {isPending ? <Loader /> : "Cancel"}
    </button>
  );
};
