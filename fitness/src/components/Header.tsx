"use client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { HeaderDock } from "./Dock";
import { getActiveMemberRole } from "@/lib/actions";
import { useState, useEffect } from "react";
import { CircleUserRoundIcon, LogOutIcon } from "lucide-react";
import Link from "next/link";
import { Loader } from "./ui/loader";
import Image from "next/image";

export const Header = () => {
  const router = useRouter();
  const pathname = usePathname();
  //useSession triggers on window focus (or page refresh)
  const { data: session, isPending } = authClient.useSession();
  const [roleState, setRoleState] = useState<
    { sessionKey: string; role: string | null } | undefined
  >(undefined);

  const sessionKey = session
    ? (session.session?.id ?? session.user.id)
    : undefined;
  const activeRole =
    sessionKey && roleState?.sessionKey === sessionKey
      ? roleState.role
      : undefined;
  const isRolesLoading = Boolean(
    sessionKey && roleState?.sessionKey !== sessionKey,
  );

  useEffect(() => {
    if (!session) {
      return;
    }

    const currentSessionKey = session.session?.id ?? session.user.id;
    let cancelled = false;

    const fetchRole = async () => {
      try {
        const fetchedRole = await getActiveMemberRole();
        if (!cancelled) {
          setRoleState({ sessionKey: currentSessionKey, role: fetchedRole });
        }
      } catch {
        if (!cancelled) {
          toast.error(`Failed to fetch role: Unknown error`);
          setRoleState((prev) =>
            prev?.sessionKey === currentSessionKey
              ? prev
              : { sessionKey: currentSessionKey, role: null },
          );
        }
      }
    };

    void fetchRole();

    return () => {
      cancelled = true;
    };
  }, [session, pathname]);

  const handleSignOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          setRoleState(undefined);
          router.push("/");
          toast.success(`Signed out successfully`);
        },
        onError: (error) => {
          toast.error(`Failed to sign out: ${error.error.message}`);
        },
      },
    });
  };

  return (
    <div className="bg-background/50 backdrop-blur-sm border-b border-border/50 flex flex-col sm:flex-row px-4 py-4 flex-wrap items-center justify-between gap-4 text-base font-medium">
      <HeaderDock
        role={activeRole}
        session={session?.user ?? undefined}
        rolesLoading={isRolesLoading}
      />
      <div className="flex flex-col sm:flex-row gap-2 items-center">
        {isRolesLoading && session ? (
          <Loader />
        ) : !isPending && session ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="cursor-pointer size-9 rounded-full border-2 border-primary overflow-hidden flex items-center justify-center bg-muted text-muted-foreground text-sm font-semibold">
                {session.user?.image ? (
                  <Image
                    src={session.user.image}
                    alt={session.user?.name ?? "avatar"}
                    className="w-full h-full object-cover"
                    width={36}
                    height={36}
                  />
                ) : (
                  session.user?.name
                    ?.split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="start">
              <DropdownMenuItem asChild>
                <Link href="/account" className="flex items-center gap-2">
                  <CircleUserRoundIcon />
                  Account
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleSignOut}
                className="flex items-center gap-2"
              >
                <LogOutIcon className="size-4" />
                <p className="text-sm font-medium">Sign Out</p>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </div>
  );
};
