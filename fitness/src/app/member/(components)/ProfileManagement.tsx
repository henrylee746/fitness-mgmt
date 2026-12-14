"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateMember } from "@/lib/actions";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { toast } from "sonner";
import { Loader } from "@/components/ui/loader";
import { LogMetricsDrawer } from "./LogMetricsDrawer";
import {
  Panel,
  PanelHeader,
  dashInputClass,
  dashSecondaryBtn,
} from "@/components/dashboard/DashboardPrimitives";

const optionalString = z
  .string()
  .transform((val) => (val.trim() === "" ? undefined : val))
  .optional();

const formSchema = z.object({
  firstName: optionalString,
  lastName: optionalString,
});

type FormData = z.infer<typeof formSchema>;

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
    },
    mode: "onTouched",
  });

  const onSubmit = async (data: FormData) => {
    if (!data.firstName && !data.lastName) {
      return;
    }
    form.clearErrors();
    const formData = new FormData();
    formData.append("userId", userId);
    formData.append("memberId", memberId.toString());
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

  return (
    <Panel id="profile-metrics">
      <PanelHeader
        title="Profile and health metrics"
        description="Log a weight entry or update your member profile"
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[var(--dash-hairline)]">
        <div className="p-6 flex flex-col justify-between gap-5">
          <div>
            <h3 className="text-[14px] font-medium text-[var(--dash-text-primary)]">
              Log health metrics
            </h3>
            <p className="text-[13px] text-[var(--dash-text-secondary)] mt-0.5">
              Both values are saved as a timestamped entry
            </p>
          </div>
          <div className="flex justify-end">
            <LogMetricsDrawer
              memberId={memberId}
              defaults={{
                currWeight: initialValues?.currWeight,
                weightTarget: initialValues?.weightTarget,
              }}
            />
          </div>
        </div>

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

            <p className="text-[13px] text-[var(--dash-text-secondary)]">
              To change your email{initialValues?.email ? ` (${initialValues.email})` : ""},
              go to{" "}
              <Link href="/account" className="underline underline-offset-2">
                account settings
              </Link>
              .
            </p>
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
