export const dynamic = "force-dynamic";
import Link from "next/link";
import { AccountPage } from "./AccountPage";
import { SessionGuard } from "@/components/SessionGuard";
import { getPostAuthRedirectPath, getSession } from "@/lib/server-queries";
import { unauthorized } from "next/navigation";
import { RoleSelect } from "./RoleSelect";
import { DeleteAccount } from "./DeleteAccount";
import { UpdateEmail } from "./UpdateEmail";
import { isDemoMode } from "@/lib/demo";
import { Button } from "@/components/ui/button";

export default async function Account() {
  const session = await getSession();

  if (!session) unauthorized();

  const demoMode = isDemoMode();
  const portalHref = demoMode ? await getPostAuthRedirectPath() : "/member";

  return (
    <div className="h-full w-full">
      <SessionGuard />
      {/* Page header */}
      <div className="text-center space-y-2 mb-10 mt-6">
        <div className="inline-flex items-center gap-3 justify-center mb-2">
          <div className="h-px w-6 bg-primary/50" />
          <span className="text-xs font-mono font-bold tracking-[0.2em] uppercase text-primary/70">
            Settings
          </span>
          <div className="h-px w-6 bg-primary/50" />
        </div>
        <h1
          className="font-black uppercase leading-none text-foreground"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "clamp(1.6rem, 4vw, 2.2rem)",
          }}
        >
          Account Settings
        </h1>
        <p className="text-xs text-muted-foreground tracking-wider uppercase pt-1">
          Manage your account settings and preferences.
        </p>
      </div>
      {demoMode ? (
        <div className="flex justify-center mx-4 md:mx-0">
          <div className="relative w-full max-w-xl p-6 space-y-4 bg-card text-card-foreground border shadow-lg">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-primary" />
            <div className="text-center space-y-1">
              <h2
                className="font-black uppercase leading-none text-foreground"
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "clamp(1.2rem, 3vw, 1.6rem)",
                }}
              >
                Demo Mode Active
              </h2>
              <p className="text-xs text-muted-foreground tracking-wider uppercase">
                Signed in as {session.user.name} ({session.user.email})
              </p>
            </div>
            <p className="text-sm text-muted-foreground text-center leading-relaxed">
              Email updates, password changes, role switching, and account
              deletion are disabled in demo mode so the shared demo accounts stay
              working for everyone. Sign out and choose another demo account on
              the sign-in page to explore a different portal.
            </p>
            <div className="flex justify-center pt-2">
              <Button
                asChild
                className="rounded-none text-xs font-bold tracking-widest uppercase"
              >
                <Link href={portalHref}>Back to portal</Link>
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-8 justify-center items-start mx-4 md:mx-0">
          <div className="flex flex-col gap-8 w-full max-w-xl">
            <AccountPage />
            <UpdateEmail />
          </div>
          <div className="flex flex-col gap-8 w-full max-w-xl">
            <RoleSelect userId={session.user.id} />
            <DeleteAccount />
          </div>
        </div>
      )}
    </div>
  );
}
