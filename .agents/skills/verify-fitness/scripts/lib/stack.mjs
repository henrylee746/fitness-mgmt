import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import os from "node:os";
import { spawn, execFileSync } from "node:child_process";
import { createRequire } from "node:module";

export const RUN_SCRATCH_PREFIX = "/tmp/verify-fitness-";
export const DEFAULT_EVIDENCE_ROOT = "/tmp/verify-fitness-evidence";

export const SEED_USERS = [
  {
    key: "member",
    email: "alex.member@verify.test",
    password: "Password123!",
    name: "Alex Member",
    firstName: "Alex",
    lastName: "Member",
    organizationId: "org_verify_gym",
    role: "member",
    ip: "127.0.0.10",
  },
  {
    key: "member2",
    email: "sam.member@verify.test",
    password: "Password123!",
    name: "Sam Member",
    firstName: "Sam",
    lastName: "Member",
    organizationId: "org_verify_gym",
    role: "member",
    ip: "127.0.0.11",
  },
  {
    key: "trainer",
    email: "taylor.trainer@verify.test",
    password: "Password123!",
    name: "Taylor Trainer",
    firstName: "Taylor",
    lastName: "Trainer",
    organizationId: "org_verify_gym",
    role: "trainer",
    ip: "127.0.0.12",
  },
  {
    key: "admin",
    email: "morgan.admin@verify.test",
    password: "Password123!",
    name: "Morgan Admin",
    firstName: "Morgan",
    lastName: "Admin",
    organizationId: "org_verify_gym",
    role: "admin",
    ip: "127.0.0.13",
  },
];

export function scratchDirFor(runId) {
  return `${RUN_SCRATCH_PREFIX}${runId}`;
}

export function statePathFor(runId) {
  return path.join(scratchDirFor(runId), "state.json");
}

export function loadState(runId) {
  const file = statePathFor(runId);
  if (!fs.existsSync(file)) {
    throw new Error(`No active verification run found for run-id "${runId}" (${file} missing)`);
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function saveState(state) {
  fs.writeFileSync(statePathFor(state.runId), JSON.stringify(state, null, 2));
}

export function buildChildEnv(extra = {}) {
  const nodeDir = path.dirname(process.execPath);
  const currentPath = process.env.PATH || "/usr/local/bin:/usr/bin:/bin";
  const mergedPath = currentPath.includes(nodeDir) ? currentPath : `${nodeDir}:${currentPath}`;
  return {
    HOME: process.env.HOME || "/tmp",
    TMPDIR: process.env.TMPDIR || "/tmp",
    USER: process.env.USER || "verify",
    LANG: process.env.LANG || "en_US.UTF-8",
    TERM: process.env.TERM || "xterm-256color",
    PATH: mergedPath,
    ...extra,
  };
}

export function isLocalDatabaseUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  return ["127.0.0.1", "localhost", "::1"].includes(parsed.hostname);
}

export async function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

export function isPidAlive(pid) {
  if (!pid || typeof pid !== "number") return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function getRepoGitSha(appDir) {
  try {
    return execFileSync("git", ["-C", appDir, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

export function requirePg(appDir) {
  const req = createRequire(import.meta.url);
  const pgEntry = path.join(appDir, "node_modules", "pg");
  if (!fs.existsSync(pgEntry)) {
    throw new Error(`Cannot find pg in ${appDir}/node_modules. Run npm install in ${appDir} first.`);
  }
  const pg = req(pgEntry);
  // The app stores UTC in `timestamp without time zone`. pg would otherwise write
  // and read those columns in this machine's zone.
  pg.defaults.parseInputDatesAsUTC = true;
  pg.types.setTypeParser(1114, (value) => `${value.replace(" ", "T")}Z`);
  return pg;
}

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_BIN,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  for (const name of ["google-chrome", "chromium", "chromium-browser"]) {
    try {
      const resolved = execFileSync("which", [name], { encoding: "utf8" }).trim();
      if (resolved) return resolved;
    } catch {}
  }
  throw new Error("Could not locate Google Chrome or Chromium. Set CHROME_BIN to its executable path.");
}

function assertAppDirIsolated(appDir, currentRunId) {
  const resolvedAppDir = path.resolve(appDir);
  if (!fs.existsSync(path.join(resolvedAppDir, "package.json"))) {
    throw new Error(`Invalid --app-dir: ${resolvedAppDir} (package.json not found)`);
  }

  for (const entry of fs.readdirSync("/tmp")) {
    if (!entry.startsWith("verify-fitness-") || entry === "verify-fitness-evidence") continue;
    const otherId = entry.slice("verify-fitness-".length);
    if (otherId === currentRunId) continue;
    const stateFile = path.join("/tmp", entry, "state.json");
    if (!fs.existsSync(stateFile)) continue;
    try {
      const other = JSON.parse(fs.readFileSync(stateFile, "utf8"));
      if (path.resolve(other.appDir) === resolvedAppDir && isPidAlive(other.pids?.next)) {
        throw new Error(
          `App directory ${resolvedAppDir} is already owned by active verification run "${otherId}" (Next PID ${other.pids.next}). Use a separate worktree or run cleanup first.`,
        );
      }
    } catch (err) {
      if (err.message.includes("already owned")) throw err;
    }
  }

  const devLock = path.join(resolvedAppDir, ".next", "dev", "lock");
  if (fs.existsSync(devLock)) {
    try {
      const out = execFileSync("lsof", ["-t", devLock], { encoding: "utf8" }).trim();
      if (out) {
        throw new Error(
          `Another Next.js dev server (PID ${out.replace(/\s+/g, ",")}) holds ${devLock}. Refusing to double-drive a shared app directory.`,
        );
      }
    } catch (err) {
      if (err.message.includes("Refusing to double-drive")) throw err;
    }
  }
}

function spawnDetachedLogged(cmd, args, { cwd, env, logFile }) {
  const fd = fs.openSync(logFile, "a");
  try {
    const child = spawn(cmd, args, {
      cwd,
      env,
      detached: true,
      stdio: ["ignore", fd, fd],
    });
    child.unref();
    return child.pid;
  } finally {
    fs.closeSync(fd);
  }
}

async function waitUntil(fn, { timeoutMs = 45000, intervalMs = 200, label = "condition" } = {}) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const val = await fn();
      if (val) return val;
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ""}`);
}

async function killTrackedPid(pid) {
  if (!isPidAlive(pid)) return false;
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    try {
      process.kill(pid, "SIGTERM");
    } catch {}
  }
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    if (!isPidAlive(pid)) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    try {
      process.kill(pid, "SIGKILL");
    } catch {}
  }
  return true;
}

// A real Postgres, not PGlite: PGlite multiplexes every connection onto one session, and
// concurrent queries then receive each other's rows. PostgreSQL 17 matches production.
const PG_PACKAGE = `@embedded-postgres/${process.platform}-${process.arch}`;
const PG_VERSION = "17.12.0-beta.19";

function ensurePostgres() {
  const dir = path.join(os.homedir(), ".cache", "verify-fitness", `postgres-${PG_VERSION}`);
  const bin = path.join(dir, "node_modules", PG_PACKAGE, "native", "bin");
  if (!fs.existsSync(path.join(bin, "postgres"))) {
    execFileSync("npm", ["install", "--silent", "--prefix", dir, `${PG_PACKAGE}@${PG_VERSION}`], { stdio: "inherit" });
  }
  return bin;
}

async function applySchemaAndTriggers(appDir, databaseUrl, childEnv) {
  const schemaPath = path.join(appDir, "prisma", "schema.prisma");
  const generatedClient = path.join(appDir, "generated", "prisma", "client.ts");
  const needsGenerate =
    !fs.existsSync(generatedClient) ||
    fs.statSync(schemaPath).mtimeMs > fs.statSync(generatedClient).mtimeMs;

  if (needsGenerate) {
    execFileSync("npx", ["prisma", "generate"], {
      cwd: appDir,
      env: childEnv,
      stdio: "pipe",
    });
  }

  const schemaSql = execFileSync(
    "npx",
    ["prisma", "migrate", "diff", "--from-empty", "--to-schema", "prisma/schema.prisma", "--script"],
    { cwd: appDir, env: childEnv, encoding: "utf8" },
  );

  const { Pool } = requirePg(appDir);
  const pool = new Pool({ connectionString: databaseUrl });
  try {
    await pool.query(schemaSql);
    await pool.query(`
      DROP VIEW IF EXISTS "MemberInfo";
      CREATE VIEW "MemberInfo" AS
      SELECT DISTINCT ON (m."id")
        h."weight",
        h."weightGoal",
        m."firstName",
        m."lastName",
        m."email"
      FROM "member" AS m
      LEFT JOIN "HealthMetric" AS h
        ON m."id" = h."memberId"
      ORDER BY m."id", h."timestamp" DESC NULLS LAST;
    `);
    await pool.query(`
      CREATE OR REPLACE FUNCTION check_session_capacity()
      RETURNS TRIGGER AS $$
      DECLARE
        room_capacity INTEGER;
      BEGIN
        SELECT "capacity" INTO room_capacity
        FROM "Room"
        WHERE "id" = NEW."roomId";
        IF room_capacity IS NULL THEN
          RAISE EXCEPTION 'Room with id % does not exist', NEW."roomId";
        END IF;
        IF NEW."capacity" > room_capacity THEN
          RAISE EXCEPTION 'Session capacity (%) cannot exceed room capacity (%)', NEW."capacity", room_capacity;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;

      DROP TRIGGER IF EXISTS session_capacity_check_insert ON "class_session";
      CREATE TRIGGER session_capacity_check_insert
        BEFORE INSERT ON "class_session"
        FOR EACH ROW
        EXECUTE FUNCTION check_session_capacity();

      DROP TRIGGER IF EXISTS session_capacity_check_update ON "class_session";
      CREATE TRIGGER session_capacity_check_update
        BEFORE UPDATE ON "class_session"
        FOR EACH ROW
        WHEN (NEW."capacity" IS DISTINCT FROM OLD."capacity" OR NEW."roomId" IS DISTINCT FROM OLD."roomId")
        EXECUTE FUNCTION check_session_capacity();

      CREATE EXTENSION IF NOT EXISTS btree_gist;

      CREATE OR REPLACE FUNCTION class_session_time_range(start_time TIMESTAMP(3), duration_minutes INTEGER)
      RETURNS tsrange AS $$
        SELECT tsrange(start_time, start_time + (duration_minutes * INTERVAL '1 minute'), '[)');
      $$ LANGUAGE sql IMMUTABLE STRICT;

      ALTER TABLE "class_session"
        DROP CONSTRAINT IF EXISTS "class_session_capacity_positive",
        DROP CONSTRAINT IF EXISTS "class_session_name_nonempty",
        DROP CONSTRAINT IF EXISTS "class_session_duration_positive",
        DROP CONSTRAINT IF EXISTS "class_session_no_room_overlap",
        DROP CONSTRAINT IF EXISTS "class_session_no_trainer_overlap";

      ALTER TABLE "class_session"
        ADD CONSTRAINT "class_session_capacity_positive" CHECK ("capacity" > 0),
        ADD CONSTRAINT "class_session_name_nonempty" CHECK (btrim("name") <> ''),
        ADD CONSTRAINT "class_session_duration_positive" CHECK ("durationMinutes" > 0),
        ADD CONSTRAINT "class_session_no_room_overlap"
          EXCLUDE USING gist ("roomId" WITH =, class_session_time_range("dateTime", "durationMinutes") WITH &&),
        ADD CONSTRAINT "class_session_no_trainer_overlap"
          EXCLUDE USING gist ("trainerId" WITH =, class_session_time_range("dateTime", "durationMinutes") WITH &&);
    `);
  } finally {
    await pool.end();
  }
}

async function seedBaselineData(appDir, databaseUrl, baseUrl) {
  const { Pool } = requirePg(appDir);
  const pool = new Pool({ connectionString: databaseUrl });
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  try {
    for (const u of SEED_USERS) {
      const res = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Origin": baseUrl,
          "x-forwarded-for": u.ip,
        },
        body: JSON.stringify({
          email: u.email,
          password: u.password,
          name: u.name,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Seed signup failed for ${u.email} (${res.status}): ${text}`);
      }
      await pool.query(`UPDATE "user" SET "emailVerified" = true WHERE "email" = $1`, [u.email]);
    }

    await pool.query(
      `INSERT INTO "organization" ("id", "name", "slug", "createdAt")
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT ("slug") DO NOTHING`,
      ["org_verify_gym", "FitnessPro Gym", "fitnesspro-gym"],
    );

    const userIds = {};
    const memberIds = {};
    for (const u of SEED_USERS) {
      const userRes = await pool.query(`SELECT "id" FROM "user" WHERE "email" = $1`, [u.email]);
      const userId = userRes.rows[0]?.id;
      userIds[u.key] = userId;
      const mRes = await pool.query(
        `INSERT INTO "member" ("userId", "firstName", "lastName", "email", "organizationId", "role", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, NOW() - INTERVAL '2 minutes', NOW() - INTERVAL '2 minutes')
         RETURNING "id"`,
        [userId, u.firstName, u.lastName, u.email, u.organizationId, u.role],
      );
      memberIds[u.key] = mRes.rows[0].id;
    }

    const r1 = (await pool.query(`INSERT INTO "Room" ("name", "capacity") VALUES ('Studio A', 20) RETURNING "id"`)).rows[0].id;
    const r2 = (await pool.query(`INSERT INTO "Room" ("name", "capacity") VALUES ('Studio B', 12) RETURNING "id"`)).rows[0].id;
    const r3 = (await pool.query(`INSERT INTO "Room" ("name", "capacity") VALUES ('Cycle Room', 15) RETURNING "id"`)).rows[0].id;

    const t1 = (
      await pool.query(
        `INSERT INTO "Trainer" ("userId", "name", "email") VALUES ($1, 'Taylor Trainer', 'taylor.trainer@verify.test') RETURNING "id"`,
        [userIds.trainer],
      )
    ).rows[0].id;
    const t2 = (
      await pool.query(`INSERT INTO "Trainer" ("name", "email") VALUES ('Jordan Coach', 'jordan.coach@verify.test') RETURNING "id"`)
    ).rows[0].id;

    const pastDate = new Date(now - 7 * dayMs);
    const futureDate1 = new Date(now + 3 * dayMs);
    futureDate1.setUTCHours(10, 0, 0, 0);
    const futureDate2 = new Date(now + 5 * dayMs);
    futureDate2.setUTCHours(14, 0, 0, 0);

    const sPast = (
      await pool.query(
        `INSERT INTO "class_session" ("trainerId", "roomId", "name", "dateTime", "updatedAt", "capacity")
         VALUES ($1, $2, 'Past Mobility Flow', $3, NOW() - INTERVAL '2 minutes', 15) RETURNING "id"`,
        [t1, r1, pastDate],
      )
    ).rows[0].id;
    const sUp1 = (
      await pool.query(
        `INSERT INTO "class_session" ("trainerId", "roomId", "name", "dateTime", "updatedAt", "capacity")
         VALUES ($1, $2, 'Morning Strength', $3, NOW() - INTERVAL '2 minutes', 15) RETURNING "id"`,
        [t1, r1, futureDate1],
      )
    ).rows[0].id;
    const sUp2 = (
      await pool.query(
        `INSERT INTO "class_session" ("trainerId", "roomId", "name", "dateTime", "updatedAt", "capacity")
         VALUES ($1, $2, 'Evening HIIT', $3, NOW() - INTERVAL '2 minutes', 10) RETURNING "id"`,
        [t2, r2, futureDate2],
      )
    ).rows[0].id;

    await pool.query(
      `INSERT INTO "Booking" ("memberId", "classSessionId", "createdAt")
       VALUES ($1, $2, NOW() - INTERVAL '2 minutes'),
              ($1, $3, NOW() - INTERVAL '2 minutes')`,
      [memberIds.member, sPast, sUp1],
    );

    await pool.query(
      `INSERT INTO "HealthMetric" ("memberId", "timestamp", "weight", "weightGoal")
       VALUES ($1, $2, 192, 175), ($1, $3, 184, 175), ($4, $5, 165, 160)`,
      [
        memberIds.member,
        new Date(now - 14 * dayMs),
        new Date(now - 1 * dayMs),
        memberIds.member2,
        new Date(now - 2 * dayMs),
      ],
    );

    return {
      organizationId: "org_verify_gym",
      memberIds,
      rooms: [
        { id: r1, name: "Studio A", capacity: 20 },
        { id: r2, name: "Studio B", capacity: 12 },
        { id: r3, name: "Cycle Room", capacity: 15 },
      ],
      trainers: [
        { id: t1, name: "Taylor Trainer", email: "taylor.trainer@verify.test" },
        { id: t2, name: "Jordan Coach", email: "jordan.coach@verify.test" },
      ],
      sessions: {
        pastId: sPast,
        upcomingBookedId: sUp1,
        upcomingOpenId: sUp2,
      },
      credentials: SEED_USERS.map((u) => ({
        role: u.key,
        email: u.email,
        password: u.password,
      })),
    };
  } finally {
    await pool.end();
  }
}

// Vercel installs from bun.lock. An `npm install` resolves the ranges afresh, and verifying
// against those versions once passed a build that failed in production.
function assertLockedDependencies(appDir) {
  const lockPath = path.join(appDir, "bun.lock");
  if (!fs.existsSync(lockPath)) return;
  const lock = fs.readFileSync(lockPath, "utf8");
  const pkg = JSON.parse(fs.readFileSync(path.join(appDir, "package.json"), "utf8"));
  const drift = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).flatMap((name) => {
    const locked = lock.split(`\n    "${name}": ["${name}@`)[1]?.split('"')[0];
    const manifest = path.join(appDir, "node_modules", name, "package.json");
    const installed = fs.existsSync(manifest) ? JSON.parse(fs.readFileSync(manifest, "utf8")).version : "missing";
    return locked && locked !== installed ? [`  ${name}: installed ${installed}, bun.lock ${locked}`] : [];
  });
  if (drift.length) {
    throw new Error(`node_modules does not match bun.lock:\n${drift.join("\n")}\nRun: cd ${appDir} && bun install --frozen-lockfile`);
  }
}

export async function launchStack(opts) {
  const runId = opts.runId || `run-${Date.now()}`;
  const appDir = path.resolve(opts.appDir || path.join(process.cwd(), "fitness"));
  const scratchDir = scratchDirFor(runId);
  const evidenceDir = path.resolve(opts.evidenceDir || path.join(DEFAULT_EVIDENCE_ROOT, runId));

  if (fs.existsSync(statePathFor(runId))) {
    throw new Error(`Run "${runId}" already has state at ${statePathFor(runId)}. Clean it up or choose another --run-id.`);
  }
  assertAppDirIsolated(appDir, runId);
  assertLockedDependencies(appDir);

  const port = opts.port ? Number(opts.port) : await getFreePort();
  const cdpPort = opts.cdpPort ? Number(opts.cdpPort) : await getFreePort();
  let dbPort = opts.dbPort ? Number(opts.dbPort) : await getFreePort();

  let databaseUrl = opts.databaseUrl;
  let postgresPid = null;

  if (databaseUrl) {
    if (!isLocalDatabaseUrl(databaseUrl) && !opts.allowRemoteDb) {
      throw new Error(`Refusing non-local database URL (${databaseUrl}) without --allow-remote-db`);
    }
    dbPort = Number(new URL(databaseUrl).port || 5432);
  } else {
    databaseUrl = `postgresql://postgres:postgres@127.0.0.1:${dbPort}/postgres?sslmode=disable`;
  }

  fs.mkdirSync(scratchDir, { recursive: true });
  fs.mkdirSync(evidenceDir, { recursive: true });

  const baseUrl = `http://127.0.0.1:${port}`;
  const childEnv = buildChildEnv({
    // Production (Vercel) runs in UTC. Matching it exposes time zone bugs that a
    // server sharing the browser's zone hides.
    TZ: "UTC",
    DATABASE_URL: databaseUrl,
    BETTER_AUTH_SECRET: "verify-fitness-local-secret-at-least-32-chars",
    BETTER_AUTH_URL: baseUrl,
    NEXT_PUBLIC_BETTER_AUTH_URL: baseUrl,
    RESEND_API_KEY: "re_verify_dummy_key",
    EMAIL_DELIVERY_MODE: "log",
    GOOGLE_CLIENT_ID: "verify-google-client-id",
    GOOGLE_CLIENT_SECRET: "verify-google-client-secret",
    ALLOWED_SIGNUP_ROLES: "member,trainer,admin",
    NODE_ENV: "development",
  });

  const pgLog = path.join(scratchDir, "postgres.log");
  const nextLog = path.join(scratchDir, "next.log");
  const chromeLog = path.join(scratchDir, "chrome.log");
  const chromeProfile = path.join(scratchDir, "chrome-profile");
  const pids = { postgres: null, next: null, chrome: null };

  try {
    if (!opts.databaseUrl) {
      const bin = ensurePostgres();
      const dataDir = path.join(scratchDir, "pgdata");
      execFileSync(path.join(bin, "initdb"), ["-D", dataDir, "-U", "postgres", "--auth=trust", "-E", "UTF8"], { stdio: "ignore" });
      // -k "" turns off the Unix socket, whose path would exceed the OS limit under scratch dirs.
      pids.postgres = spawnDetachedLogged(
        path.join(bin, "postgres"),
        ["-D", dataDir, "-h", "127.0.0.1", "-p", String(dbPort), "-k", "", "-c", "max_connections=60", "-c", "timezone=UTC"],
        { cwd: scratchDir, env: childEnv, logFile: pgLog },
      );
      postgresPid = pids.postgres;
      await waitUntil(
        () => fs.existsSync(pgLog) && fs.readFileSync(pgLog, "utf8").includes("ready to accept connections"),
        { timeoutMs: 25000, label: `Postgres on 127.0.0.1:${dbPort}` },
      );
    }

    await applySchemaAndTriggers(appDir, databaseUrl, childEnv);

    pids.next = spawnDetachedLogged(
      "npx",
      ["next", "dev", "--hostname", "127.0.0.1", "--port", String(port)],
      { cwd: appDir, env: childEnv, logFile: nextLog },
    );

    await waitUntil(
      async () => {
        if (!isPidAlive(pids.next)) {
          throw new Error(`next dev exited early:\n${fs.readFileSync(nextLog, "utf8")}`);
        }
        const [homeRes, sessRes] = await Promise.all([
          fetch(`${baseUrl}/`),
          fetch(`${baseUrl}/api/auth/get-session`),
        ]);
        return homeRes.status === 200 && sessRes.status === 200;
      },
      { timeoutMs: 90000, intervalMs: 500, label: `Next.js ready at ${baseUrl}` },
    );

    const seed = opts.noSeed ? null : await seedBaselineData(appDir, databaseUrl, baseUrl);

    const chromeBin = findChromeBinary();
    const chromeEnv = opts.tz ? buildChildEnv({ TZ: opts.tz }) : buildChildEnv();
    // Chrome's "password found in a data breach" bubble fires on the seeded password and
    // silently swallows all later CDP input, so turn password management off in the profile.
    fs.mkdirSync(path.join(chromeProfile, "Default"), { recursive: true });
    fs.writeFileSync(
      path.join(chromeProfile, "Default", "Preferences"),
      JSON.stringify({
        credentials_enable_service: false,
        profile: { password_manager_enabled: false, password_manager_leak_detection: false },
      }),
    );
    pids.chrome = spawnDetachedLogged(
      chromeBin,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "--enable-logging=stderr",
        "--v=0",
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${chromeProfile}`,
        "--window-size=1440,900",
        "about:blank",
      ],
      { cwd: scratchDir, env: chromeEnv, logFile: chromeLog },
    );

    await waitUntil(
      async () => {
        if (!isPidAlive(pids.chrome)) {
          throw new Error(`Chrome exited early:\n${fs.readFileSync(chromeLog, "utf8")}`);
        }
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/version`);
        return res.ok;
      },
      { timeoutMs: 20000, intervalMs: 200, label: `Chrome CDP on 127.0.0.1:${cdpPort}` },
    );

    const state = {
      runId,
      appDir,
      gitSha: getRepoGitSha(appDir),
      baseUrl,
      port,
      dbPort,
      databaseUrl,
      cdpPort,
      tz: opts.tz || null,
      scratchDir,
      evidenceDir,
      logs: { postgres: pgLog, next: nextLog, chrome: chromeLog },
      pids,
      seed,
      launchedAt: new Date().toISOString(),
    };
    fs.writeFileSync(statePathFor(runId), JSON.stringify(state, null, 2));
    return state;
  } catch (err) {
    await killTrackedPid(pids.chrome);
    await killTrackedPid(pids.next);
    await killTrackedPid(postgresPid);
    fs.rmSync(scratchDir, { recursive: true, force: true });
    throw err;
  }
}

export async function runDoctor(runId) {
  const state = loadState(runId);
  const checks = {};

  checks.pids = {
    postgres: state.pids.postgres ? isPidAlive(state.pids.postgres) : "external",
    next: isPidAlive(state.pids.next),
    chrome: isPidAlive(state.pids.chrome),
  };

  const currentSha = getRepoGitSha(state.appDir);
  checks.gitShaMatch = currentSha === state.gitSha;
  checks.gitSha = currentSha;

  const { Pool } = requirePg(state.appDir);
  const pool = new Pool({ connectionString: state.databaseUrl });
  try {
    const [rooms, members, viewRows] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS c FROM "Room"`),
      pool.query(`SELECT COUNT(*)::int AS c FROM "member"`),
      pool.query(`SELECT COUNT(*)::int AS c FROM "MemberInfo"`),
    ]);
    checks.db = {
      ok: true,
      rooms: rooms.rows[0].c,
      members: members.rows[0].c,
      memberInfoView: viewRows.rows[0].c,
    };
  } finally {
    await pool.end();
  }

  const [homeRes, signinRes, sessRes, cdpRes] = await Promise.all([
    fetch(`${state.baseUrl}/`),
    fetch(`${state.baseUrl}/signin`),
    fetch(`${state.baseUrl}/api/auth/get-session`),
    fetch(`http://127.0.0.1:${state.cdpPort}/json/version`),
  ]);

  checks.http = {
    home: homeRes.status,
    signin: signinRes.status,
    getSession: sessRes.status,
  };
  checks.cdpOk = cdpRes.ok;

  const healthy =
    (checks.pids.postgres === true || checks.pids.postgres === "external") &&
    checks.pids.next === true &&
    checks.pids.chrome === true &&
    checks.gitShaMatch &&
    checks.db.ok &&
    checks.http.home === 200 &&
    checks.http.signin === 200 &&
    checks.http.getSession === 200 &&
    checks.cdpOk;

  return { healthy, runId, baseUrl: state.baseUrl, appDir: state.appDir, checks };
}

export async function runSql(runId, sql) {
  const state = loadState(runId);
  const { Pool } = requirePg(state.appDir);
  const pool = new Pool({ connectionString: state.databaseUrl });
  try {
    const res = await pool.query(sql);
    return { rowCount: res.rowCount, rows: res.rows };
  } finally {
    await pool.end();
  }
}

export async function cleanupStack(runId) {
  const scratchDir = scratchDirFor(runId);
  const stateFile = statePathFor(runId);
  if (!fs.existsSync(stateFile)) {
    fs.rmSync(scratchDir, { recursive: true, force: true });
    return { runId, cleaned: false, reason: "state.json not found; removed scratch dir if present" };
  }

  const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  const killed = {
    chrome: await killTrackedPid(state.pids?.chrome),
    next: await killTrackedPid(state.pids?.next),
    postgres: await killTrackedPid(state.pids?.postgres),
  };

  fs.rmSync(scratchDir, { recursive: true, force: true });
  const evidencePreserved = Boolean(state.evidenceDir && fs.existsSync(state.evidenceDir));
  return {
    runId,
    cleaned: true,
    killed,
    evidenceDir: state.evidenceDir,
    evidencePreserved,
  };
}
