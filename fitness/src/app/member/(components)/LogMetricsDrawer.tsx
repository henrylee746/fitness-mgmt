"use client";

import { useState } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  dashInputClass,
  dashPrimaryBtn,
  dashSecondaryBtn,
} from "@/components/dashboard/DashboardPrimitives";
import { updateMetrics } from "@/lib/actions";

const fitnessFormSchema = z.object({
  currWeight: z
    .number({ message: "Current weight is required" })
    .min(1, { message: "Current weight is required" })
    .max(999, { message: "Current weight must be less than 999" }),
  weightTarget: z
    .number({ message: "Weight target is required" })
    .min(1, { message: "Weight target is required" })
    .max(999, { message: "Weight target must be less than 999" }),
});

type FitnessFormData = z.infer<typeof fitnessFormSchema>;

interface MetricsDefaults {
  currWeight?: number | null;
  weightTarget?: number | null;
}

export const LogMetricsDrawer = ({
  memberId,
  defaults,
}: {
  memberId: number;
  defaults: MetricsDefaults;
}) => {
  const [open, setOpen] = useState(false);

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <button type="button" className={dashPrimaryBtn}>
          Update metrics
        </button>
      </DrawerTrigger>
      <DrawerContent className="bg-[var(--dash-card)] border-[var(--dash-hairline)] [&>div:first-child]:bg-[var(--dash-hairline-strong)]">
        <LogMetricsForm
          memberId={memberId}
          defaults={defaults}
          onSaved={() => setOpen(false)}
        />
      </DrawerContent>
    </Drawer>
  );
};

const LogMetricsForm = ({
  memberId,
  defaults,
  onSaved,
}: {
  memberId: number;
  defaults: MetricsDefaults;
  onSaved: () => void;
}) => {
  const form = useForm<FitnessFormData>({
    resolver: zodResolver(fitnessFormSchema),
    defaultValues: {
      currWeight: defaults.currWeight ?? 0,
      weightTarget: defaults.weightTarget ?? 0,
    },
    mode: "onTouched",
  });

  const onSubmit = async (data: FitnessFormData) => {
    form.clearErrors();
    const formData = new FormData();
    formData.append("memberId", String(memberId));
    formData.append("currWeight", data.currWeight.toString());
    formData.append("weightTarget", data.weightTarget.toString());

    try {
      const result = await updateMetrics(formData);
      if (!result.success && result.error) {
        form.setError("root.serverError", { message: result.error });
        toast.error(result.error);
        return;
      }
      toast.success("Health metrics logged");
      onSaved();
    } catch {
      form.setError("root.serverError", {
        message: "Failed to update health metrics",
      });
      toast.error("Failed to update health metrics");
    }
  };

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="mx-auto w-full max-w-md"
    >
      <DrawerHeader className="text-left">
        <DrawerTitle className="text-[16px] font-medium text-[var(--dash-text-primary)]">
          Log health metrics
        </DrawerTitle>
        <DrawerDescription className="text-[13px] text-[var(--dash-text-secondary)]">
          Both values are saved as a timestamped entry
        </DrawerDescription>
      </DrawerHeader>

      <div className="space-y-4 px-4">
        {form.formState.errors.root?.serverError ? (
          <p className="text-[13px] text-[var(--dash-negative)]">
            {form.formState.errors.root.serverError.message}
          </p>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label
              htmlFor="currWeight"
              className="text-[13px] font-normal text-[var(--dash-text-secondary)]"
            >
              Current weight (lbs)
            </Label>
            <Input
              {...form.register("currWeight", { valueAsNumber: true })}
              id="currWeight"
              // Drawer's own autoFocus selects the text, which disables swipe-to-dismiss.
              autoFocus
              type="number"
              inputMode="numeric"
              placeholder="175"
              required
              className={`${dashInputClass} font-mono tabular-nums`}
            />
            {form.formState.errors.currWeight ? (
              <p className="text-[12px] text-[var(--dash-negative)]">
                {form.formState.errors.currWeight.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="weightTarget"
              className="text-[13px] font-normal text-[var(--dash-text-secondary)]"
            >
              Target weight (lbs)
            </Label>
            <Input
              {...form.register("weightTarget", { valueAsNumber: true })}
              id="weightTarget"
              type="number"
              inputMode="numeric"
              placeholder="170"
              required
              className={`${dashInputClass} font-mono tabular-nums`}
            />
            {form.formState.errors.weightTarget ? (
              <p className="text-[12px] text-[var(--dash-negative)]">
                {form.formState.errors.weightTarget.message}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <DrawerFooter className="sm:flex-row-reverse sm:justify-start">
        <button
          type="submit"
          className={dashPrimaryBtn}
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? <Loader /> : "Save metrics"}
        </button>
        <DrawerClose asChild>
          <button type="button" className={dashSecondaryBtn}>
            Cancel
          </button>
        </DrawerClose>
      </DrawerFooter>
    </form>
  );
};
