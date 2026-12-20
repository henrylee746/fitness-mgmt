export const dynamic = "force-dynamic";
import { Login } from "./SigninForm";
import { redirect } from "next/navigation";
import { getPostAuthRedirectPath, getSession } from "@/lib/server-queries";
import { isDemoMode } from "@/lib/demo";

export default async function SigninPage() {
  const session = await getSession();

  if (session) {
    redirect(await getPostAuthRedirectPath());
  }

  return (
    <div className="h-full w-full flex flex-col justify-center items-center">
      <Login demoMode={isDemoMode()} />
    </div>
  );
}
