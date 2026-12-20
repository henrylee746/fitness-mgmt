import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import {
  canAccessAdminPortal,
  canAccessTrainerPortal,
  getRoleHomePath,
  isAppRole,
} from "../src/lib/roles";
import {
  findOverlappingPair,
  getSessionInterval,
  intervalsOverlap,
  parseDurationMinutes,
  parsePositiveInt,
} from "../src/lib/schedule";
import {
  EmailDeliveryError,
  isLogOnlyEmailMode,
  sendEmail,
  type EmailClient,
} from "../src/lib/email";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, isDemoMode } from "../src/lib/demo";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(CURRENT_DIR, "../src");

describe("roles helpers", () => {
  it("routes each role to its portal and treats admin as trainer-capable", () => {
    assert.equal(getRoleHomePath("admin"), "/admin");
    assert.equal(getRoleHomePath("ADMIN"), "/admin");
    assert.equal(getRoleHomePath("trainer"), "/trainer");
    assert.equal(getRoleHomePath("member"), "/member");
    assert.equal(getRoleHomePath(null), "/member");

    assert.equal(canAccessTrainerPortal("trainer"), true);
    assert.equal(canAccessTrainerPortal("admin"), true);
    assert.equal(canAccessTrainerPortal("member"), false);
    assert.equal(canAccessTrainerPortal(null), false);

    assert.equal(canAccessAdminPortal("admin"), true);
    assert.equal(canAccessAdminPortal("trainer"), false);
    assert.equal(canAccessAdminPortal("member"), false);

    assert.equal(isAppRole("member"), true);
    assert.equal(isAppRole("trainer"), true);
    assert.equal(isAppRole("admin"), true);
    assert.equal(isAppRole("owner"), false);
  });
});

describe("schedule validation and interval overlap", () => {
  it("strictly parses positive pg int4 identifiers and capacities", () => {
    assert.equal(parsePositiveInt("1"), 1);
    assert.equal(parsePositiveInt(" 42 "), 42);
    assert.equal(parsePositiveInt(2147483647), 2147483647);

    for (const invalid of ["", "   ", "0", "-1", "1.5", "1e2", "0x10", "+5", "2147483648", null]) {
      assert.equal(parsePositiveInt(invalid), null, `Expected null for ${String(invalid)}`);
    }
    assert.equal(parsePositiveInt(0), null);
    assert.equal(parsePositiveInt(2147483648), null);
  });

  it("parses durationMinutes within [1, 480] with optional default", () => {
    assert.equal(parseDurationMinutes(null, 60), 60);
    assert.equal(parseDurationMinutes("", 60), 60);
    assert.equal(parseDurationMinutes(null), null);
    assert.equal(parseDurationMinutes("45"), 45);
    assert.equal(parseDurationMinutes("480"), 480);

    for (const invalid of ["0", "-30", "481", "30.5", "abc"]) {
      assert.equal(parseDurationMinutes(invalid), null, `Expected null for ${invalid}`);
    }
  });

  it("treats session intervals as half-open [start, end) ranges", () => {
    const s1 = getSessionInterval(new Date("2030-01-01T10:00:00.000Z"), 60);
    const adjacent = getSessionInterval(new Date("2030-01-01T11:00:00.000Z"), 60);
    const partial = getSessionInterval(new Date("2030-01-01T10:30:00.000Z"), 60);
    const contained = getSessionInterval(new Date("2030-01-01T10:15:00.000Z"), 15);

    assert.equal(intervalsOverlap(s1, adjacent), false);
    assert.equal(intervalsOverlap(adjacent, s1), false);
    assert.equal(intervalsOverlap(s1, partial), true);
    assert.equal(intervalsOverlap(s1, contained), true);

    assert.equal(
      findOverlappingPair([
        { name: "A", dateTime: new Date("2030-01-01T09:00:00.000Z"), durationMinutes: 60 },
        { name: "B", dateTime: new Date("2030-01-01T10:00:00.000Z"), durationMinutes: 60 },
      ]),
      null,
    );

    const conflict = findOverlappingPair([
      { name: "A", dateTime: new Date("2030-01-01T09:00:00.000Z"), durationMinutes: 90 },
      { name: "B", dateTime: new Date("2030-01-01T10:00:00.000Z"), durationMinutes: 60 },
    ]);
    assert.ok(conflict !== null);
    assert.equal(conflict[0].name, "A");
    assert.equal(conflict[1].name, "B");
  });
});

describe("email delivery error handling", () => {
  it("propagates EmailDeliveryError and omits raw recipient email from logs", async () => {
    const errors: string[] = [];
    const failingClient: EmailClient = {
      emails: {
        send: async () => ({
          error: {
            message: "Domain not verified",
            name: "validation_error",
            statusCode: 403,
          },
        }),
      },
    };

    await assert.rejects(
      () =>
        sendEmail(
          {
            to: "sensitive.user@example.com",
            subject: "Verify your email address",
            react: createElement("p", null, "Verify"),
          },
          {
            client: failingClient,
            env: { NODE_ENV: "production", EMAIL_DELIVERY_MODE: "log" } as NodeJS.ProcessEnv,
            logger: {
              error: (msg?: unknown) => errors.push(String(msg)),
              info: () => {},
            },
          },
        ),
      (err: unknown) => err instanceof EmailDeliveryError && err.code === "RESEND_API_ERROR",
    );

    assert.equal(errors.length, 1);
    assert.equal(errors[0].includes("sensitive.user@example.com"), false);
    assert.equal(errors[0].includes("example.com"), true);
  });

  it("throws MISSING_API_KEY when RESEND_API_KEY is absent outside log mode", async () => {
    await assert.rejects(
      () =>
        sendEmail(
          {
            to: "user@example.com",
            subject: "Reset password",
            react: createElement("p", null, "Reset"),
          },
          {
            env: { NODE_ENV: "development" } as NodeJS.ProcessEnv,
            logger: { error: () => {}, info: () => {} },
          },
        ),
      (err: unknown) => err instanceof EmailDeliveryError && err.code === "MISSING_API_KEY",
    );
  });

  it("allows log-only mode in development/test and ignores it in production", async () => {
    assert.equal(
      isLogOnlyEmailMode({ NODE_ENV: "development", EMAIL_DELIVERY_MODE: "log" } as NodeJS.ProcessEnv),
      true,
    );
    assert.equal(
      isLogOnlyEmailMode({ NODE_ENV: "production", EMAIL_DELIVERY_MODE: "log" } as NodeJS.ProcessEnv),
      false,
    );

    const infoLogs: string[] = [];
    await sendEmail(
      {
        to: "dev@verify.test",
        subject: "Verify",
        react: createElement("p", null, "Hello"),
      },
      {
        env: { NODE_ENV: "development", EMAIL_DELIVERY_MODE: "log" } as NodeJS.ProcessEnv,
        logger: { error: () => {}, info: (msg?: unknown) => infoLogs.push(String(msg)) },
      },
    );
    assert.equal(infoLogs.length, 1);
  });
});

describe("authorization & config regressions", () => {
  it("does not expose IDOR or unauthenticated data fetchers from actions.ts", () => {
    const actionsSource = fs.readFileSync(path.join(SRC_ROOT, "lib", "actions.ts"), "utf8");
    const forbiddenExports = [
      "export async function getMember",
      "export async function getSessions",
      "export async function getRooms",
      "export async function isMember",
      "export async function getSession",
      "export const getMember",
      "export const getSessions",
      "export const getRooms",
      "export const isMember",
      "export const getSession",
    ];
    for (const signature of forbiddenExports) {
      assert.equal(
        actionsSource.includes(signature),
        false,
        `Forbidden server action export found: ${signature}`,
      );
    }
  });

  it("configures nextCookies() on server auth after organization() and shares one Prisma client", () => {
    const authSource = fs.readFileSync(path.join(SRC_ROOT, "lib", "auth.ts"), "utf8");
    const clientSource = fs.readFileSync(path.join(SRC_ROOT, "lib", "auth-client.ts"), "utf8");

    assert.equal(clientSource.includes("nextCookies"), false);
    assert.equal(authSource.includes("new PrismaClient"), false);
    assert.equal(authSource.includes("new PrismaPg"), false);
    assert.equal(authSource.includes('import prisma from "./prisma"'), true);

    const orgIdx = authSource.indexOf("organization({");
    const nextCookiesIdx = authSource.indexOf("nextCookies()");
    assert.ok(orgIdx !== -1 && nextCookiesIdx !== -1 && nextCookiesIdx > orgIdx);
  });

  it("enables demo mode by default and disables it only when DEMO_MODE=false", () => {
    assert.equal(isDemoMode({} as NodeJS.ProcessEnv), true);
    assert.equal(isDemoMode({ DEMO_MODE: "true" } as NodeJS.ProcessEnv), true);
    assert.equal(isDemoMode({ DEMO_MODE: "false" } as NodeJS.ProcessEnv), false);
    assert.equal(isDemoMode({ DEMO_MODE: " FALSE " } as NodeJS.ProcessEnv), false);

    assert.deepEqual(
      DEMO_ACCOUNTS.map((account) => account.role),
      ["member", "trainer", "admin"],
    );
    assert.equal(DEMO_PASSWORD.length >= 8, true);

    const seedSource = fs.readFileSync(
      path.resolve(CURRENT_DIR, "../prisma/seed.ts"),
      "utf8",
    );
    for (const account of DEMO_ACCOUNTS) {
      assert.equal(
        seedSource.includes(account.email),
        true,
        `Seed file missing demo account ${account.email}`,
      );
    }
  });
});
