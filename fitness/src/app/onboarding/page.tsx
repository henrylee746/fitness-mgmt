export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import {
  getPostAuthRedirectPath,
  getSession,
  isCurrentUserMember,
} from "@/lib/server-queries";
import { OnboardingForm } from "./OnboardingForm";
import { SessionGuard } from "@/components/SessionGuard";

export default async function Onboarding() {
  const session = await getSession();

  if (!session) redirect("/signin");

  // If the user already has a Member record, they don't need onboarding
  if (await isCurrentUserMember()) {
    redirect(await getPostAuthRedirectPath());
  }

  const nameParts = session.user.name?.split(" ") ?? [""];
  const firstName = nameParts[0];
  const lastName = nameParts.slice(1).join(" ");

  return (
    <>
      <SessionGuard />
      <OnboardingForm
        userId={session.user.id}
        email={session.user.email}
        firstName={firstName}
        lastName={lastName}
      />
    </>
  );
}
