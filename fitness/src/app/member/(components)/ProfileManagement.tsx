"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateMember, updateMetrics } from "@/lib/actions";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Loader } from "@/components/ui/loader";
import {
  Panel,
  PanelHeader,
  dashInputClass,
  dashPrimaryBtn,
  dashSecondaryBtn,
} from "@/components/dashboard/DashboardPrimitives";

const optionalString = z
  .string()
  .transform((val) => (val.trim() === "" ? undefined : val))
  .optional();

const optionalEmail = z
  .string()
  .transform((val) => (val.trim() === "" ? undefined : val))
  .refine((val) => val === undefined || z.email().safeParse(val).success, {
    message: "Invalid email address",
  })
  .optional();

const formSchema = z.object({
  firstName: optionalString,
  lastName: optionalString,
  email: optionalEmail,
});

type FormData = z.infer<typeof formSchema>;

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

export interface ProfileInitialValues {
  firstName?: string;
  lastName?: string;
  email?: string;
  currWeight?: number | null;
  weightTarget?: number | null;
}

export const ProfileManagement = ({
  userId,
  memberId,
  initialValues,
}: {
  userId: string;
  memberId: number;
  initialValues?: ProfileInitialValues;
}) => {
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      firstName: undefined,
      lastName: undefined,
      email: undefined,
    },
    mode: "onBlur",
  });

  const fitnessForm = useForm<FitnessFormData>({
    resolver: zodResolver(fitnessFormSchema),
    defaultValues: {
      currWeight: initialValues?.currWeight ?? 0,
      weightTarget: initialValues?.weightTarget ?? 0,
    },
    mode: "onBlur",
  });

  const onSubmit = async (data: FormData) => {
    if (!data.email && !data.firstName && !data.lastName) {
      return;
    }
    form.clearErrors();
    const formData = new FormData();
    formData.append("userId", userId);
    formData.append("memberId", memberId.toString());
    if (data.email) formData.append("email", data.email);
    if (data.firstName) formData.append("firstName", data.firstName);
    if (data.lastName) formData.append("lastName", data.lastName);

    try {
      const result = await updateMember(formData);
      if (!result.success && result.error) {
        form.setError("root.serverError", { message: result.error });
        toast.error(result.error);
        return;
      }
      toast.success("Profile details updated");
      form.reset();
    } catch {
      form.setError("root.serverError", {
        message: "Failed to update profile details",
      });
      toast.error("Failed to update profile details");
    }
  };

  const onFitnessSubmit = async (data: FitnessFormData) => {
    fitnessForm.clearErrors();
    const formData = new FormData();
    formData.append("memberId", String(memberId));
    formData.append("currWeight", data.currWeight.toString());
    formData.append("weightTarget", data.weightTarget.toString());

    try {
      const result = await updateMetrics(formData);
      if (!result.success && result.error) {
        fitnessForm.setError("root.serverError", { message: result.error });
        toast.error(result.error);
        return;
      }
      toast.success("Health metrics logged");
      fitnessForm.reset({
        currWeight: data.currWeight,
        weightTarget: data.weightTarget,
      });
    } catch {
      fitnessForm.setError("root.serverError", {
        message: "Failed to update health metrics",
      });
      toast.error("Failed to update health metrics");
    }
  };

  return (
    <Panel id="profile-metrics">
      <PanelHeader
        title="Profile and health metrics"
        description="Log a weight entry or update your member profile"
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[var(--dash-hairline)]">
        <form
          onSubmit={fitnessForm.handleSubmit(onFitnessSubmit)}
          noValidate
          className="p-6 flex flex-col justify-between gap-5"
        >
          <input type="hidden" name="memberId" value={memberId} />
          <div className="space-y-4">
            <div>
              <h3 className="text-[14px] font-medium text-[var(--dash-text-primary)]">
                Log health metrics
              </h3>
              <p className="text-[13px] text-[var(--dash-text-secondary)] mt-0.5">
                Both values are saved as a timestamped entry
              </p>
            </div>

            {fitnessForm.formState.errors.root?.serverError ? (
              <p className="text-[13px] text-[var(--dash-negative)]">
                {fitnessForm.formState.errors.root.serverError.message}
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
                  {...fitnessForm.register("currWeight", {
                    valueAsNumber: true,
                  })}
                  id="currWeight"
                  type="number"
                  inputMode="numeric"
                  name="currWeight"
                  placeholder="175"
                  required
                  className={`${dashInputClass} font-mono tabular-nums`}
                />
                {fitnessForm.formState.errors.currWeight ? (
                  <p className="text-[12px] text-[var(--dash-negative)]">
                    {fitnessForm.formState.errors.currWeight.message}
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
                  {...fitnessForm.register("weightTarget", {
                    valueAsNumber: true,
                  })}
                  id="weightTarget"
                  type="number"
                  inputMode="numeric"
                  name="weightTarget"
                  placeholder="170"
                  required
                  className={`${dashInputClass} font-mono tabular-nums`}
                />
                {fitnessForm.formState.errors.weightTarget ? (
                  <p className="text-[12px] text-[var(--dash-negative)]">
                    {fitnessForm.formState.errors.weightTarget.message}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className={dashPrimaryBtn}
              disabled={fitnessForm.formState.isSubmitting}
            >
              {fitnessForm.formState.isSubmitting ? <Loader /> : "Save metrics"}
            </button>
          </div>
        </form>

        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="p-6 flex flex-col justify-between gap-5"
        >
          <input type="hidden" name="userId" value={userId} />
          <div className="space-y-4">
            <div>
              <h3 className="text-[14px] font-medium text-[var(--dash-text-primary)]">
                Personal details
              </h3>
              <p className="text-[13px] text-[var(--dash-text-secondary)] mt-0.5">
                Update only the fields you want to change
              </p>
            </div>

            {form.formState.errors.root?.serverError ? (
              <p className="text-[13px] text-[var(--dash-negative)]">
                {form.formState.errors.root.serverError.message}
              </p>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label
                  htmlFor="firstName"
                  className="text-[13px] font-normal text-[var(--dash-text-secondary)]"
                >
                  First name
                </Label>
                <Input
                  {...form.register("firstName")}
                  id="firstName"
                  type="text"
                  name="firstName"
                  placeholder={initialValues?.firstName || "First name"}
                  className={dashInputClass}
                />
                {form.formState.errors.firstName ? (
                  <p className="text-[12px] text-[var(--dash-negative)]">
                    {form.formState.errors.firstName.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="lastName"
                  className="text-[13px] font-normal text-[var(--dash-text-secondary)]"
                >
                  Last name
                </Label>
                <Input
                  {...form.register("lastName")}
                  id="lastName"
                  type="text"
                  name="lastName"
                  placeholder={initialValues?.lastName || "Last name"}
                  className={dashInputClass}
                />
                {form.formState.errors.lastName ? (
                  <p className="text-[12px] text-[var(--dash-negative)]">
                    {form.formState.errors.lastName.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="email"
                className="text-[13px] font-normal text-[var(--dash-text-secondary)]"
              >
                Email
              </Label>
              <Input
                {...form.register("email")}
                id="email"
                type="email"
                name="email"
                placeholder={initialValues?.email || "name@example.com"}
                className={dashInputClass}
              />
              {form.formState.errors.email ? (
                <p className="text-[12px] text-[var(--dash-negative)]">
                  {form.formState.errors.email.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className={dashSecondaryBtn}
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? <Loader /> : "Save details"}
            </button>
          </div>
        </form>
      </div>
    </Panel>
  );
};
