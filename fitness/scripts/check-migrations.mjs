// A NOT NULL column added without a DEFAULT fails on a table that has rows.
// Prisma's @default(now()) emits one, @updatedAt does not.
import { existsSync, readdirSync, readFileSync } from "node:fs";

const root = new URL("../prisma/migrations/", import.meta.url);
// Migrations up to this one are already applied and cannot be edited.
const applied = "20261213000000_add_rate_limit_table";

const failures = readdirSync(root)
  .filter((name) => name > applied)
  .flatMap((name) => {
    const file = new URL(`${name}/migration.sql`, root);
    if (!existsSync(file)) return [];
    return readFileSync(file, "utf8")
      .replace(/--.*$/gm, "")
      .split(/;|,(?=\s*(?:ADD|DROP|ALTER)\b)/i)
      .filter(
        (clause) =>
          /\bADD\s+COLUMN\b/i.test(clause) &&
          /\bNOT\s+NULL\b/i.test(clause) &&
          !/\b(?:DEFAULT|GENERATED|(?:BIG|SMALL)?SERIAL)\b/i.test(clause),
      )
      .map((clause) => `${name}: ${clause.trim().replace(/\s+/g, " ")}`);
  });

if (failures.length > 0) {
  console.error(
    "NOT NULL column added without a DEFAULT. Add a SQL DEFAULT to the migration:\n" +
      failures.join("\n"),
  );
  process.exit(1);
}
