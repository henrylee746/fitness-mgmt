-- Dedicated cooldown timestamps (populated-table safe)
ALTER TABLE "member" ADD COLUMN "profileUpdatedAt" TIMESTAMP(3);
ALTER TABLE "class_session"
  ADD COLUMN "durationMinutes" INTEGER NOT NULL DEFAULT 60,
  ADD COLUMN "roomUpdatedAt" TIMESTAMP(3);

-- Link Trainer to User by foreign key (populated-table safe, one-time backfill)
ALTER TABLE "Trainer" ADD COLUMN "userId" TEXT;
CREATE UNIQUE INDEX "Trainer_userId_key" ON "Trainer"("userId");
ALTER TABLE "Trainer"
  ADD CONSTRAINT "Trainer_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "user"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

WITH matched AS (
  SELECT DISTINCT ON (u."id") t."id" AS trainer_id, u."id" AS user_id
  FROM "Trainer" AS t
  JOIN "user" AS u ON LOWER(t."email") = LOWER(u."email")
  WHERE t."userId" IS NULL
  ORDER BY u."id", t."id"
)
UPDATE "Trainer" AS t
SET "userId" = m.user_id
FROM matched AS m
WHERE t."id" = m.trainer_id;

-- Index for room schedule conflict queries
CREATE INDEX "class_session_roomId_dateTime_idx" ON "class_session"("roomId", "dateTime");

-- DB-level session validation checks (Bug 4 & Bug 7)
ALTER TABLE "class_session"
  ADD CONSTRAINT "class_session_capacity_positive" CHECK ("capacity" > 0),
  ADD CONSTRAINT "class_session_name_nonempty" CHECK (btrim("name") <> ''),
  ADD CONSTRAINT "class_session_duration_positive" CHECK ("durationMinutes" > 0);

-- Recreate lost session capacity trigger on class_session (Bug 5)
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

-- DB-level exclusion constraints preventing room and trainer double-booking (Bug 7)
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE OR REPLACE FUNCTION class_session_time_range(start_time TIMESTAMP(3), duration_minutes INTEGER)
RETURNS tsrange AS $$
  SELECT tsrange(start_time, start_time + (duration_minutes * INTERVAL '1 minute'), '[)');
$$ LANGUAGE sql IMMUTABLE STRICT;

ALTER TABLE "class_session"
  ADD CONSTRAINT "class_session_no_room_overlap"
  EXCLUDE USING gist (
    "roomId" WITH =,
    class_session_time_range("dateTime", "durationMinutes") WITH &&
  );

ALTER TABLE "class_session"
  ADD CONSTRAINT "class_session_no_trainer_overlap"
  EXCLUDE USING gist (
    "trainerId" WITH =,
    class_session_time_range("dateTime", "durationMinutes") WITH &&
  );
