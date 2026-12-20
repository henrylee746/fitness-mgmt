export const DEMO_PASSWORD = "Password123!";

export const DEMO_ACCOUNTS = [
  {
    role: "member" as const,
    label: "Member",
    name: "Henry Lee",
    email: "henry@example.com",
    password: DEMO_PASSWORD,
    description: "Book classes, log weight, track goals",
  },
  {
    role: "trainer" as const,
    label: "Trainer",
    name: "John Peterson",
    email: "johnp@example.com",
    password: DEMO_PASSWORD,
    description: "View assigned classes and search members",
  },
  {
    role: "admin" as const,
    label: "Admin",
    name: "Michael Tran",
    email: "michael@example.com",
    password: DEMO_PASSWORD,
    description: "Manage rooms, schedules, and members",
  },
] as const;

export type DemoAccount = (typeof DEMO_ACCOUNTS)[number];

/**
 * Demo mode disables email-dependent flows (sign-up verification, password
 * reset, email change, account deletion) and Google OAuth, and exposes
 * pre-seeded Member, Trainer, and Admin accounts on /signin.
 *
 * Enabled by default so deployments without a custom domain work out of the
 * box. Set DEMO_MODE=false to restore full email verification and Google OAuth.
 */
export function isDemoMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DEMO_MODE?.trim().toLowerCase() !== "false";
}
