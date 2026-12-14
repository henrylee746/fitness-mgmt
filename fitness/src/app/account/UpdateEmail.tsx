"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import { Loader } from "@/components/ui/loader";

const formSchema = z.object({
  newEmail: z.email({ message: "Invalid email address" }),
});

type FormData = z.infer<typeof formSchema>;

export const UpdateEmail = () => {
  const [isCredentialUser, setIsCredentialUser] = useState<boolean | null>(
    null,
  );
  const [accountsError, setAccountsError] = useState<string | null>(null);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      newEmail: "",
    },
    mode: "onTouched",
  });

  useEffect(() => {
    let cancelled = false;

    const loadAccounts = async () => {
      try {
        const { data: accounts, error } = await authClient.listAccounts();
        if (cancelled) return;
        if (error) {
          setAccountsError(error.message || "Failed to load account details");
          return;
        }
        setIsCredentialUser(
          accounts?.some((a) => a.providerId === "credential") ?? false,
        );
      } catch {
        if (cancelled) return;
        setAccountsError("Failed to load account details");
      }
    };

    void loadAccounts();

    return () => {
      cancelled = true;
    };
  }, []);

  const onSubmit = async (data: FormData) => {
    form.clearErrors();
    try {
      await authClient.changeEmail(
        {
          newEmail: data.newEmail,
          callbackURL: "/account",
        },
        {
          onSuccess: () => {
            toast.success("Check your new email for a verification link.");
            form.reset();
          },
          onError: (error) => {
            form.setError("root.serverError", {
              message: error.error.message || "Failed to update email",
            });
          },
        },
      );
    } catch {
      form.setError("root.serverError", {
        message: "Failed to update email",
      });
    }
  };

  return (
    <div className="relative w-full max-w-xl p-6 space-y-4 bg-card text-card-foreground border shadow-lg hover:border-primary/40 transition-colors duration-200">
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-primary" />
      <div className="text-center space-y-1">
        <h2
          className="font-black uppercase leading-none text-foreground"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "clamp(1.2rem, 3vw, 1.6rem)",
          }}
        >
          Update Email
        </h2>
        <p className="text-xs text-muted-foreground tracking-wider uppercase">
          A verification link will be sent to your new email.
        </p>
      </div>

      {accountsError ? (
        <p className="text-xs text-destructive text-center">{accountsError}</p>
      ) : isCredentialUser === null ? (
        <div className="flex items-center justify-center py-4">
          <Loader />
        </div>
      ) : !isCredentialUser ? (
        <p className="text-sm text-muted-foreground text-center">
          You signed in with Google and cannot change your email here.
        </p>
      ) : (
        <>
          {form.formState.errors.root?.serverError && (
            <p className="text-xs text-destructive text-center">
              {form.formState.errors.root.serverError.message}
            </p>
          )}

          <form
            className="flex flex-col gap-3"
            onSubmit={form.handleSubmit(onSubmit)}
            noValidate
          >
            <div className="space-y-1">
              <label
                htmlFor="newEmail"
                className="text-xs font-bold tracking-widest uppercase text-muted-foreground"
              >
                New Email
              </label>
              <InputGroup>
                <InputGroupInput
                  id="newEmail"
                  type="email"
                  placeholder="Enter new email"
                  {...form.register("newEmail")}
                />
              </InputGroup>
              {form.formState.errors.newEmail && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.newEmail.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full mt-2 cursor-pointer rounded-none text-sm font-bold tracking-widest uppercase"
              variant="secondary"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? <Loader /> : "Update Email"}
            </Button>
          </form>
        </>
      )}
    </div>
  );
};
