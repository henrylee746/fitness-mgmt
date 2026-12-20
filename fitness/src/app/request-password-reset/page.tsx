export const dynamic = "force-dynamic";
import { RequestPasswordResetForm } from "./RequestPasswordReset";
import { redirect } from "next/navigation";
import { getPostAuthRedirectPath, getSession } from "@/lib/server-queries";
import { isDemoMode } from "@/lib/demo";

export default async function RequestPasswordResetPage() {
  const session = await getSession();

  if (session) {
    redirect(await getPostAuthRedirectPath());
  }

  if (isDemoMode()) {
    redirect("/signin");
  }

  return (
    <div className="h-full w-full flex flex-col justify-center items-center">
      <RequestPasswordResetForm />
    </div>
  );
}
