import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import { verifyPassword } from "better-auth/crypto";
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { DEFAULT_ORGANIZATION } from "../src/lib/roles";
import {
  FITNESS_ROOT,
  applyAllMigrations,
  applyMigrationDir,
  applyMigrationsUpTo,
  startEphemeralPostgres,
  type EphemeralPostgres,
} from "./helpers/pg-test-harness";

describe("database migrations, constraints, triggers, and seed integrity", () => {
  let pg: EphemeralPostgres;
  let prisma: PrismaClient;

  async function createTestOrg(suffix: string) {
    return prisma.organization.create({
      data: {
        id: `org_${suffix}_${crypto.randomUUID()}`,
        name: `Org ${suffix}`,
        slug: `org-${suffix}-${crypto.randomUUID().slice(0, 8)}`,
      },
    });
  }

  before(async () => {
    pg = await startEphemeralPostgres();
    await applyAllMigrations(pg.pool);
    const adapter = new PrismaPg({ connectionString: pg.databaseUrl });
    prisma = new PrismaClient({ adapter });
  });

  after(async () => {
    await prisma?.$disconnect().catch(() => {});
    await pg?.stop();
  });

  it("applies updatedAt and schema update migrations cleanly on populated tables (Bug 6 & Low 2)", async () => {
    const popPg = await startEphemeralPostgres();
    try {
      await applyMigrationsUpTo(popPg.pool, "20260308233118_changed");

      await popPg.pool.query(
        `INSERT INTO "organization" ("id", "name", "slug", "createdAt")
         VALUES ('org_pop', 'Populated Gym', 'populated-gym', NOW())`,
      );
      await popPg.pool.query(
        `INSERT INTO "user" ("id", "name", "email", "emailVerified", "updatedAt")
         VALUES ('u_pop_trainer', 'Casey Coach', 'casey@pop.test', true, NOW()),
                ('u_pop_member', 'Pat Member', 'pat@pop.test', true, NOW())`,
      );
      const memberRes = await popPg.pool.query<{ id: number }>(
        `INSERT INTO "member" ("userId", "firstName", "lastName", "email", "organizationId", "role")
         VALUES ('u_pop_member', 'Pat', 'Member', 'pat@pop.test', 'org_pop', 'member')
         RETURNING "id"`,
      );
      const roomRes = await popPg.pool.query<{ id: number }>(
        `INSERT INTO "Room" ("name", "capacity") VALUES ('Pop Room', 10) RETURNING "id"`,
      );
      const trainerRes = await popPg.pool.query<{ id: number }>(
        `INSERT INTO "Trainer" ("name", "email") VALUES ('Casey Coach', 'CASEY@pop.test') RETURNING "id"`,
      );
      const sessionRes = await popPg.pool.query<{ id: number }>(
        `INSERT INTO "class_session" ("trainerId", "roomId", "name", "dateTime", "capacity")
         VALUES ($1, $2, 'Pop Session', NOW() + INTERVAL '2 days', 8)
         RETURNING "id"`,
        [trainerRes.rows[0].id, roomRes.rows[0].id],
      );

      await applyMigrationDir(popPg.pool, "20260308233118_changed");
      await applyMigrationDir(
        popPg.pool,
        "20260309002237_add_updated_at_field_for_class_session",
      );
      await applyMigrationDir(popPg.pool, "20261213000000_add_rate_limit_table");
      await applyMigrationDir(
        popPg.pool,
        "20261214000000_integrity_constraints_and_schema_updates",
      );

      const mRow = await popPg.pool.query<{
        updatedAt: Date;
        profileUpdatedAt: Date | null;
      }>(`SELECT "updatedAt", "profileUpdatedAt" FROM "member" WHERE "id" = $1`, [
        memberRes.rows[0].id,
      ]);
      assert.ok(mRow.rows[0].updatedAt instanceof Date);
      assert.equal(mRow.rows[0].profileUpdatedAt, null);

      const sRow = await popPg.pool.query<{
        updatedAt: Date;
        durationMinutes: number;
        roomUpdatedAt: Date | null;
      }>(
        `SELECT "updatedAt", "durationMinutes", "roomUpdatedAt" FROM "class_session" WHERE "id" = $1`,
        [sessionRes.rows[0].id],
      );
      assert.ok(sRow.rows[0].updatedAt instanceof Date);
      assert.equal(sRow.rows[0].durationMinutes, 60);
      assert.equal(sRow.rows[0].roomUpdatedAt, null);

      const tRow = await popPg.pool.query<{ userId: string | null }>(
        `SELECT "userId" FROM "Trainer" WHERE "id" = $1`,
        [trainerRes.rows[0].id],
      );
      assert.equal(tRow.rows[0].userId, "u_pop_trainer");

      const infoRow = await popPg.pool.query<{
        email: string;
        weight: number | null;
      }>(`SELECT "email", "weight" FROM "MemberInfo" WHERE "email" = 'pat@pop.test'`);
      assert.equal(infoRow.rows[0].email, "pat@pop.test");
      assert.equal(infoRow.rows[0].weight, null);
    } finally {
      await popPg.stop();
    }
  });

  it("enforces class_session capacity trigger and positive/nonempty check constraints (Bugs 4 & 5)", async () => {
    const room = await prisma.room.create({
      data: {
        name: `Trigger Room ${crypto.randomUUID()}`,
        capacity: 5,
      },
    });
    const trainer = await prisma.trainer.create({
      data: {
        name: "Trigger Trainer",
        email: `trig-${crypto.randomUUID()}@test.local`,
      },
    });

    await assert.rejects(
      () =>
        pg.pool.query(
          `INSERT INTO "class_session" ("trainerId", "roomId", "name", "dateTime", "capacity", "updatedAt")
           VALUES ($1, $2, 'Over Cap', NOW() + INTERVAL '1 day', 6, NOW())`,
          [trainer.id, room.id],
        ),
      /cannot exceed room capacity/i,
    );

    await assert.rejects(
      () =>
        pg.pool.query(
          `INSERT INTO "class_session" ("trainerId", "roomId", "name", "dateTime", "capacity", "updatedAt")
           VALUES ($1, $2, 'Zero Cap', NOW() + INTERVAL '1 day', 0, NOW())`,
          [trainer.id, room.id],
        ),
      /class_session_capacity_positive/,
    );

    await assert.rejects(
      () =>
        pg.pool.query(
          `INSERT INTO "class_session" ("trainerId", "roomId", "name", "dateTime", "capacity", "updatedAt")
           VALUES ($1, $2, '   ', NOW() + INTERVAL '1 day', 3, NOW())`,
          [trainer.id, room.id],
        ),
      /class_session_name_nonempty/,
    );

    const valid = await prisma.classSession.create({
      data: {
        trainerId: trainer.id,
        roomId: room.id,
        name: "Valid Session",
        dateTime: new Date(Date.now() + 86_400_000),
        durationMinutes: 60,
        capacity: 4,
      },
    });

    await assert.rejects(
      () =>
        pg.pool.query(`UPDATE "class_session" SET "capacity" = 6 WHERE "id" = $1`, [
          valid.id,
        ]),
      /cannot exceed room capacity/i,
    );
  });

  it("prevents overlapping room/trainer sessions via exclusion constraints while allowing adjacent slots (Bug 7)", async () => {
    const room1 = await prisma.room.create({
      data: {
        name: `Excl Room 1 ${crypto.randomUUID()}`,
        capacity: 15,
      },
    });
    const room2 = await prisma.room.create({
      data: {
        name: `Excl Room 2 ${crypto.randomUUID()}`,
        capacity: 15,
      },
    });
    const trainer1 = await prisma.trainer.create({
      data: {
        name: "Excl Trainer 1",
        email: `et1-${crypto.randomUUID()}@test.local`,
      },
    });
    const trainer2 = await prisma.trainer.create({
      data: {
        name: "Excl Trainer 2",
        email: `et2-${crypto.randomUUID()}@test.local`,
      },
    });

    const t10 = new Date("2030-05-01T10:00:00.000Z");
    const t1030 = new Date("2030-05-01T10:30:00.000Z");
    const t11 = new Date("2030-05-01T11:00:00.000Z");

    await prisma.classSession.create({
      data: {
        roomId: room1.id,
        trainerId: trainer1.id,
        name: "Base Slot",
        dateTime: t10,
        durationMinutes: 60,
        capacity: 10,
      },
    });

    await assert.rejects(
      () =>
        prisma.classSession.create({
          data: {
            roomId: room1.id,
            trainerId: trainer2.id,
            name: "Room Conflict",
            dateTime: t1030,
            durationMinutes: 60,
            capacity: 10,
          },
        }),
      /class_session_no_room_overlap/,
    );

    await assert.rejects(
      () =>
        prisma.classSession.create({
          data: {
            roomId: room2.id,
            trainerId: trainer1.id,
            name: "Trainer Conflict",
            dateTime: t1030,
            durationMinutes: 60,
            capacity: 10,
          },
        }),
      /class_session_no_trainer_overlap/,
    );

    const adjacent = await prisma.classSession.create({
      data: {
        roomId: room1.id,
        trainerId: trainer1.id,
        name: "Adjacent Slot",
        dateTime: t11,
        durationMinutes: 60,
        capacity: 10,
      },
    });
    assert.ok(adjacent.id > 0);
  });

  it("prevents concurrent over-booking via row locks on class_session (Bug 7 / capacity race)", async () => {
    const org = await createTestOrg("race");
    const room = await prisma.room.create({
      data: {
        name: `Race Room ${crypto.randomUUID()}`,
        capacity: 5,
      },
    });
    const trainer = await prisma.trainer.create({
      data: {
        name: "Race Trainer",
        email: `rt-${crypto.randomUUID()}@test.local`,
      },
    });
    const session = await prisma.classSession.create({
      data: {
        roomId: room.id,
        trainerId: trainer.id,
        name: "One Spot Class",
        dateTime: new Date("2030-06-01T12:00:00.000Z"),
        durationMinutes: 60,
        capacity: 1,
      },
    });

    const createMember = async (suffix: string) => {
      const uid = `u_race_${suffix}_${crypto.randomUUID()}`;
      await prisma.user.create({
        data: {
          id: uid,
          name: `Race ${suffix}`,
          email: `${uid}@test.local`,
          emailVerified: true,
        },
      });
      return prisma.member.create({
        data: {
          userId: uid,
          firstName: "Race",
          lastName: suffix,
          email: `${uid}@test.local`,
          organizationId: org.id,
          role: "member",
        },
      });
    };

    const m1 = await createMember("A");
    const m2 = await createMember("B");

    const attemptBook = async (memberId: number): Promise<boolean> => {
      const client = await pg.pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(
          `SELECT "id" FROM "class_session" WHERE "id" = $1 FOR UPDATE`,
          [session.id],
        );
        const capRes = await client.query<{ capacity: number }>(
          `SELECT "capacity" FROM "class_session" WHERE "id" = $1`,
          [session.id],
        );
        const countRes = await client.query<{ count: string }>(
          `SELECT COUNT(*) AS count FROM "Booking" WHERE "classSessionId" = $1`,
          [session.id],
        );
        if (Number(countRes.rows[0].count) >= capRes.rows[0].capacity) {
          await client.query("ROLLBACK");
          return false;
        }
        await client.query(
          `INSERT INTO "Booking" ("memberId", "classSessionId") VALUES ($1, $2)`,
          [memberId, session.id],
        );
        await client.query("COMMIT");
        return true;
      } finally {
        client.release();
      }
    };

    const outcomes = await Promise.all([attemptBook(m1.id), attemptBook(m2.id)]);
    assert.equal(outcomes.filter(Boolean).length, 1);
    assert.equal(outcomes.filter((v) => !v).length, 1);
  });

  it("returns null metrics from MemberInfo when a member has no HealthMetric rows (Low 6)", async () => {
    const org = await createTestOrg("info");
    const uid = `u_nometrics_${crypto.randomUUID()}`;
    await prisma.user.create({
      data: {
        id: uid,
        name: "No Metrics",
        email: `${uid}@test.local`,
        emailVerified: true,
      },
    });
    await prisma.member.create({
      data: {
        userId: uid,
        firstName: "No",
        lastName: "Metrics",
        email: `${uid}@test.local`,
        organizationId: org.id,
        role: "member",
      },
    });

    const info = await prisma.memberInfo.findFirst({
      where: { email: `${uid}@test.local` },
    });
    assert.ok(info !== null);
    assert.equal(info.weight, null);
    assert.equal(info.weightGoal, null);
  });

  it("upserts the single DEFAULT_ORGANIZATION slug consistently under concurrency (Bug 8)", async () => {
    await prisma.organization.deleteMany({
      where: { slug: { in: [DEFAULT_ORGANIZATION.slug, "default-org"] } },
    });

    const upsertOrg = async () => {
      await prisma.$executeRaw`
        INSERT INTO "organization" ("id", "name", "slug", "createdAt")
        VALUES (${`org_${crypto.randomUUID()}`}, ${DEFAULT_ORGANIZATION.name}, ${DEFAULT_ORGANIZATION.slug}, NOW())
        ON CONFLICT ("slug") DO NOTHING
      `;
      return prisma.organization.findUniqueOrThrow({
        where: { slug: DEFAULT_ORGANIZATION.slug },
      });
    };

    const [orgA, orgB] = await Promise.all([upsertOrg(), upsertOrg()]);
    assert.equal(orgA.id, orgB.id);
    assert.equal(orgA.slug, "fitnesspro-gym");
    const defaultOrg = await prisma.organization.findUnique({
      where: { slug: "default-org" },
    });
    assert.equal(defaultOrg, null);
  });

  it("runs bun prisma/seed.ts with valid credential accounts, future sessions, and linked trainers (Low 3)", async () => {
    execFileSync("bun", ["prisma/seed.ts"], {
      cwd: FITNESS_ROOT,
      env: { ...process.env, DATABASE_URL: pg.databaseUrl },
      stdio: "pipe",
    });

    const org1 = await prisma.organization.findUnique({
      where: { slug: DEFAULT_ORGANIZATION.slug },
    });
    assert.ok(org1 !== null);
    assert.equal(await prisma.organization.count(), 1);

    const accounts = await prisma.account.findMany({
      where: { providerId: "credential" },
    });
    assert.equal(accounts.length, 4);
    for (const account of accounts) {
      assert.ok(account.password);
      const valid = await verifyPassword({
        password: "Password123!",
        hash: account.password,
      });
      assert.equal(valid, true);
    }

    const sessions = await prisma.classSession.findMany();
    assert.equal(sessions.length, 4);
    const now = new Date();
    for (const session of sessions) {
      assert.ok(
        session.dateTime > now,
        `Expected future dateTime for ${session.name}`,
      );
      assert.equal(session.durationMinutes, 60);
    }

    const linkedTrainer = await prisma.trainer.findUnique({
      where: { userId: "user_john_004" },
    });
    assert.ok(linkedTrainer !== null);
    assert.equal(linkedTrainer.email, "johnp@example.com");
  });

  it("blocks removing the last admin under concurrent demotion attempts (Low 5)", async () => {
    const org = await createTestOrg("adminguard");
    const uid1 = `u_adm1_${crypto.randomUUID()}`;
    const uid2 = `u_adm2_${crypto.randomUUID()}`;
    await prisma.user.createMany({
      data: [
        {
          id: uid1,
          name: "Admin One",
          email: `${uid1}@test.local`,
          emailVerified: true,
        },
        {
          id: uid2,
          name: "Admin Two",
          email: `${uid2}@test.local`,
          emailVerified: true,
        },
      ],
    });
    await prisma.member.createMany({
      data: [
        {
          userId: uid1,
          firstName: "Admin",
          lastName: "One",
          email: `${uid1}@test.local`,
          organizationId: org.id,
          role: "admin",
        },
        {
          userId: uid2,
          firstName: "Admin",
          lastName: "Two",
          email: `${uid2}@test.local`,
          organizationId: org.id,
          role: "admin",
        },
      ],
    });

    const demote = async (userId: string): Promise<boolean> => {
      const client = await pg.pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(
          `SELECT "id" FROM "organization" WHERE "id" = $1 FOR UPDATE`,
          [org.id],
        );
        await client.query(
          `SELECT "id" FROM "member" WHERE "userId" = $1 FOR UPDATE`,
          [userId],
        );
        const admins = await client.query<{ id: number }>(
          `SELECT "id" FROM "member" WHERE "organizationId" = $1 AND "role" = 'admin' ORDER BY "id" FOR UPDATE`,
          [org.id],
        );
        if (admins.rows.length <= 1) {
          await client.query("ROLLBACK");
          return false;
        }
        await client.query(
          `UPDATE "member" SET "role" = 'trainer' WHERE "userId" = $1`,
          [userId],
        );
        await client.query("COMMIT");
        return true;
      } finally {
        client.release();
      }
    };

    const results = await Promise.all([demote(uid1), demote(uid2)]);
    assert.equal(results.filter(Boolean).length, 1);
    const remainingAdmins = await prisma.member.count({
      where: { organizationId: org.id, role: "admin" },
    });
    assert.equal(remainingAdmins, 1);
  });
});
