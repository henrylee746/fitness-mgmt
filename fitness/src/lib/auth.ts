import { betterAuth } from "better-auth";
import {
  createAuthMiddleware,
  APIError,
  getSessionFromCtx,
} from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
// If your Prisma file is located elsewhere, you can change the path
import { PrismaClient } from "../../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import type { ReactElement } from "react";
import { Resend } from "resend";
import { render } from "@react-email/components";
import { EmailTemplate } from "@/components/emailtemplates/EmailTemplate";
import { organization } from "better-auth/plugins";
import { ac, member, trainer, admin } from "./permissions";
import { ResetPasswordTemplate } from "@/components/emailtemplates/ResetPasswordTemplate";
import { DeleteAccountTemplate } from "@/components/emailtemplates/DeleteAccountTemplate";

const resend = new Resend(process.env.RESEND_API_KEY);

async function sendEmailSafe({
  to,
  subject,
  react,
}: {
  to: string;
  subject: string;
  react: ReactElement;
}): Promise<void> {
  const from = `FitnessApp <${
    process.env.NODE_ENV === "development"
      ? "onboarding@resend.dev"
      : "henry@fitnessmgmt.tech"
  }>`;

  try {
    const html = await render(react);
    const { error } = await resend.emails.send({
      from,
      to,
      subject,
      html,
    });
    if (error) {
      console.error("Failed to send email:", error);
    }
  } catch (error) {
    console.error("Failed to send email:", error);
  }
}

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

// A preview deployment answers on its own hosts, not on BETTER_AUTH_URL. List
// them exactly: a *.vercel.app wildcard would trust every site on Vercel.
const previewHosts =
  process.env.VERCEL_ENV === "preview"
    ? [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].filter(
        (host): host is string => Boolean(host),
      )
    : [];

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
  ],
  baseURL: previewHosts.length
    ? { allowedHosts: previewHosts, fallback: `https://${previewHosts[0]}` }
    : process.env.BETTER_AUTH_URL || "http://localhost:3000",
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },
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
        await sendEmailSafe({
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
      await sendEmailSafe({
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
      await sendEmailSafe({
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
          // Keep Member.email synchronized when a verified email change updates User.email
          await prisma.member.updateMany({
            where: { userId: user.id },
            data: { email: user.email },
          });
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          // Look up the user's organization from their Member record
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
