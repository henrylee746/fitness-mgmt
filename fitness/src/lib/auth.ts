import { betterAuth } from "better-auth";
import {
  createAuthMiddleware,
  APIError,
  getSessionFromCtx,
} from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import prisma from "./prisma";
import type { ReactElement } from "react";
import { EmailTemplate } from "@/components/emailtemplates/EmailTemplate";
import { organization } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { ac, member, trainer, admin } from "./permissions";
import { ResetPasswordTemplate } from "@/components/emailtemplates/ResetPasswordTemplate";
import { DeleteAccountTemplate } from "@/components/emailtemplates/DeleteAccountTemplate";
import { EmailDeliveryError, sendEmail } from "./email";
import { isDemoMode } from "./demo";

async function sendAuthEmail({
  to,
  subject,
  react,
}: {
  to: string;
  subject: string;
  react: ReactElement;
}): Promise<void> {
  try {
    await sendEmail({ to, subject, react });
  } catch (error) {
    if (error instanceof EmailDeliveryError) {
      throw new APIError("SERVICE_UNAVAILABLE", {
        message: "Unable to send email right now. Please try again later.",
      });
    }
    throw error;
  }
}

// A preview deployment answers on its own hosts, not on BETTER_AUTH_URL. List
// them exactly: a *.vercel.app wildcard would trust every site on Vercel.
const previewHosts =
  process.env.VERCEL_ENV === "preview"
    ? [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].filter(
        (host): host is string => Boolean(host),
      )
    : [];

const productionBaseURL =
  process.env.BETTER_AUTH_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

const DEMO_DISABLED_PATHS = new Set([
  "/sign-up/email",
  "/send-verification-email",
  "/verify-email",
  "/request-password-reset",
  "/reset-password",
  "/reset-password/:token",
  "/change-email",
  "/change-password",
  "/delete-user",
  "/delete-user/callback",
  "/sign-in/social",
  "/link-social",
]);

const demoMode = isDemoMode();

export const auth = betterAuth({
  //Needed if accessing organization data server-side
  plugins: [
    organization({
      ac,
      roles: {
        member,
        trainer,
        admin,
      },
    }),
    nextCookies(),
  ],
  baseURL: previewHosts.length
    ? { allowedHosts: previewHosts, fallback: `https://${previewHosts[0]}` }
    : productionBaseURL,
  socialProviders:
    !demoMode && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {},
  rateLimit: {
    enabled: true,
    storage: "database",
    max: 25, //25 requests per minute
    window: 60, //1 min,
    customRules: {
      // Session checks happen on every page load - exempt from the low global limit
      "/get-session": {
        max: 150,
        window: 60,
      },
      "/sign-in/social": {
        max: 3,
        window: 60,
      },
      "/sign-in/email": {
        max: 3,
        window: 60,
      },
      "/sign-up/email": {
        max: 3,
        window: 60,
      },
      "/send-verification-email": {
        max: 3,
        window: 60,
      },
      "/change-password": {
        max: 3,
        window: 60,
      },
      "/change-email": {
        max: 3,
        window: 60,
      },
    },
  },
  //This links Google accounts to those who originally signed up with email and password
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
    },
  },
  secret: process.env.BETTER_AUTH_SECRET!,

  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  //Fetches related data from multiple tables (e.g. /get-session)
  experimental: { joins: true },
  session: {
    /*
    Tradeoffs:
    - Don't need to hit the database everytime for session data
    - However, no immediate invalidation of sessions
    */
    cookieCache: {
      enabled: true,
      maxAge: 60, //1 minute
      strategy: "compact",
    },
    // 1 day
    expiresIn: 60 * 60 * 24,
    updateAge: 60 * 60 * 24, // Extend session by 1 day
  },
  user: {
    changeEmail: {
      enabled: true,
    },
    deleteUser: {
      enabled: true,
      sendDeleteAccountVerification: async ({ user, url }) => {
        const name = user.name.split(" ")[0];
        await sendAuthEmail({
          to: user.email,
          subject: "Delete your account",
          react: DeleteAccountTemplate({
            firstName: name,
            deleteAccountUrl: url,
          }),
        });
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    //Users must verify their email after signing up before logging in
    sendResetPassword: async ({ user, url }) => {
      const name = user.name.split(" ")[0];
      await sendAuthEmail({
        to: user.email,
        subject: "Reset your password",
        react: ResetPasswordTemplate({
          firstName: name,
          resetPasswordUrl: url,
        }),
      });
    },
    resetPasswordTokenExpiresIn: 3600, // 1 hour
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      const name = user.name.split(" ")[0];

      // Important: In dev mode, Resend only sends to your registered email address
      await sendAuthEmail({
        to: user.email,
        subject: "Verify your email address",
        react: EmailTemplate({
          firstName: name,
          verificationUrl: url,
        }),
      });
    },
    autoSignInAfterVerification: true,
    sendOnSignUp: true,
    expiresIn: 3600, // 1 hour
  },
  hooks: {
    //Before BetterAuth processes the request (like signup or signin), we check if a previous unverified signup exists for this email
    before: createAuthMiddleware(async (ctx) => {
      if (isDemoMode() && DEMO_DISABLED_PATHS.has(ctx.path)) {
        throw new APIError("FORBIDDEN", {
          message:
            "This action is disabled in demo mode. Please use one of the demo accounts to sign in.",
        });
      }
      if (ctx.path === "/sign-up/email") {
        const body = ctx.body as { email?: string } | undefined;
        const email = body?.email;
        if (email) {
          // If a previous unverified signup exists for this email, remove it
          // so the real owner can always sign up. Verified accounts are left
          // untouched so "email already in use" still fires for them.
          const existing = await prisma.user.findUnique({
            where: { email },
            select: { id: true, emailVerified: true },
          });
          if (existing && !existing.emailVerified) {
            await prisma.user.delete({ where: { id: existing.id } });
          } else if (existing?.emailVerified) {
            throw new APIError("BAD_REQUEST", {
              message:
                "Email already registered. Please use a different email or sign in with Google if you already signed in with Google.",
            });
          }
        }
      }
      if (ctx.path === "/sign-in/email") {
        const body = ctx.body as { email?: string } | undefined;
        const email = body?.email;
        if (email) {
          const existing = await prisma.user.findUnique({
            where: { email },
            include: {
              accounts: {
                where: { providerId: "credential" },
                select: { id: true },
              },
            },
          });
          // Only block if the user exists but has no credential account (OAuth-only)
          /*
          The logic behind this is: 
          - Email/Pw users have a credential account (accounts.length > 0)
          - OAuth users have no credential account (accounts.length === 0)
          - Linked accounts also have a credential account (accounts.length > 0)
          */
          if (existing?.emailVerified && existing.accounts.length === 0) {
            throw new APIError("BAD_REQUEST", {
              message:
                "This email is linked to a Google account. Please sign in with Google.",
            });
          }
        }
      }
      if (
        ctx.path === "/change-email" &&
        (!ctx.method || ctx.method === "POST")
      ) {
        // Skip the 60s cookie cache so a revoked session cannot change email
        const session = await getSessionFromCtx(ctx, {
          disableCookieCache: true,
        });
        if (session?.user?.id) {
          const credentialAccount = await prisma.account.findFirst({
            where: {
              userId: session.user.id,
              providerId: "credential",
            },
            select: { id: true },
          });
          if (!credentialAccount) {
            throw new APIError("FORBIDDEN", {
              message:
                "Email changes are only supported for email and password accounts.",
            });
          }
        }
      }
    }),
  },
  databaseHooks: {
    /*Before BetterAuth creates a session, we look up the user's organization from their Member record
    and set the activeOrganizationId on the session
    */

    /*databaseHooks differ from hooks.before in that they are executed
    after the request is processed by BetterAuth and before/after something
    gets inserted into the database (can access the obj about to be inserted)
    */
    user: {
      update: {
        after: async (user) => {
          // Keep Member.email and linked Trainer.email synchronized on verified email changes
          await Promise.all([
            prisma.member.updateMany({
              where: { userId: user.id },
              data: { email: user.email },
            }),
            prisma.trainer.updateMany({
              where: { userId: user.id },
              data: { email: user.email },
            }),
          ]);
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const member = await prisma.member.findUnique({
            where: { userId: session.userId },
            select: { organizationId: true },
          });

          // Set the active organization if member exists
          return {
            data: {
              ...session,
              activeOrganizationId: member?.organizationId || null,
            },
          };
        },
      },
    },
  },
});
