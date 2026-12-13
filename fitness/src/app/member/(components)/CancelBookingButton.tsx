"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { cancelBooking } from "@/lib/actions";

export const CancelBookingButton = ({
  memberId,
  classSessionId,
}: {
  memberId: number;
  classSessionId: number;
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
    <Button
      type="button"
      variant="destructive"
      size="sm"
      disabled={isPending}
      onClick={handleCancel}
      className="cursor-pointer rounded-none text-xs font-bold tracking-wider uppercase"
    >
      {isPending ? <Loader /> : "Cancel"}
    </Button>
  );
};
