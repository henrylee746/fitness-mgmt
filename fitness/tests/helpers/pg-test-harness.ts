import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import net from "node:net";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

export interface EphemeralPostgres {
  databaseUrl: string;
  pool: Pool;
  stop: () => Promise<void>;
}

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const FITNESS_ROOT = path.resolve(CURRENT_DIR, "../..");
const MIGRATIONS_ROOT = path.join(FITNESS_ROOT, "prisma", "migrations");

function findPostgresBinDir(): string {
  const envDir = process.env.PG_BIN_DIR;
  if (envDir && fs.existsSync(path.join(envDir, "postgres"))) {
    return envDir;
  }

  const cacheRoot = path.join(os.homedir(), ".cache", "verify-fitness");
  if (fs.existsSync(cacheRoot)) {
    const postgresDirs = fs
      .readdirSync(cacheRoot)
      .filter((entry) => entry.startsWith("postgres-"))
      .sort()
      .reverse();
    for (const pgDir of postgresDirs) {
      const nmDir = path.join(cacheRoot, pgDir, "node_modules", "@embedded-postgres");
      if (!fs.existsSync(nmDir)) continue;
      for (const archDir of fs.readdirSync(nmDir)) {
        const binDir = path.join(nmDir, archDir, "native", "bin");
        if (
          fs.existsSync(path.join(binDir, "postgres")) &&
          fs.existsSync(path.join(binDir, "initdb"))
        ) {
          return binDir;
        }
      }
    }
  }

  try {
    const resolved = execFileSync("which", ["postgres"], { encoding: "utf8" }).trim();
    if (resolved) {
      return path.dirname(resolved);
    }
  } catch {
    // Fall through to error
  }

  throw new Error(
    "Could not locate PostgreSQL binaries. Set PG_BIN_DIR or populate ~/.cache/verify-fitness.",
  );
}

async function getFreePort(): Promise<number> {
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

async function waitForPostgres(logFile: string, proc: ChildProcess, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      const logs = fs.existsSync(logFile) ? fs.readFileSync(logFile, "utf8") : "";
      throw new Error(`postgres exited early with code ${proc.exitCode}: ${logs}`);
    }
    if (fs.existsSync(logFile)) {
      const logs = fs.readFileSync(logFile, "utf8");
      if (logs.includes("ready to accept connections")) {
        return;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Timed out waiting for ephemeral Postgres");
}

export async function startEphemeralPostgres(): Promise<EphemeralPostgres> {
  const binDir = findPostgresBinDir();
  const port = await getFreePort();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fitness-pg-test-"));
  const dataDir = path.join(tmpDir, "pgdata");
  const logFile = path.join(tmpDir, "postgres.log");

  execFileSync(
    path.join(binDir, "initdb"),
    ["-D", dataDir, "-U", "postgres", "--auth=trust", "-E", "UTF8"],
    { stdio: "ignore" },
  );

  const fd = fs.openSync(logFile, "a");
  let proc: ChildProcess;
  try {
    proc = spawn(
      path.join(binDir, "postgres"),
      ["-D", dataDir, "-h", "127.0.0.1", "-p", String(port), "-k", "", "-c", "max_connections=40"],
      {
        cwd: tmpDir,
        env: { ...process.env, TZ: "UTC" },
        stdio: ["ignore", fd, fd],
      },
    );
  } finally {
    fs.closeSync(fd);
  }

  try {
    await waitForPostgres(logFile, proc);
  } catch (err) {
    try {
      proc.kill("SIGKILL");
    } catch {
      // Ignore cleanup failure
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw err;
  }

  const databaseUrl = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable`;
  const pool = new Pool({ connectionString: databaseUrl });

  return {
    databaseUrl,
    pool,
    stop: async () => {
      await pool.end().catch(() => {});
      if (proc.exitCode === null) {
        proc.kill("SIGTERM");
        const deadline = Date.now() + 3000;
        while (proc.exitCode === null && Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
        if (proc.exitCode === null) {
          proc.kill("SIGKILL");
        }
      }
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

export function getOrderedMigrationDirs(): string[] {
  return fs
    .readdirSync(MIGRATIONS_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

export async function applyMigrationDir(pool: Pool, dirName: string): Promise<void> {
  const sqlPath = path.join(MIGRATIONS_ROOT, dirName, "migration.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  await pool.query(sql);
}

export async function applyMigrationsUpTo(pool: Pool, stopBeforeDir?: string): Promise<string[]> {
  const dirs = getOrderedMigrationDirs();
  const applied: string[] = [];
  for (const dir of dirs) {
    if (stopBeforeDir && dir === stopBeforeDir) break;
    await applyMigrationDir(pool, dir);
    applied.push(dir);
  }
  return applied;
}

export async function applyAllMigrations(pool: Pool): Promise<void> {
  for (const dir of getOrderedMigrationDirs()) {
    await applyMigrationDir(pool, dir);
  }
}

export { FITNESS_ROOT };
