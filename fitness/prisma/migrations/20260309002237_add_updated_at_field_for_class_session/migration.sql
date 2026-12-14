-- AlterTable
ALTER TABLE "class_session" ADD COLUMN "updatedAt" TIMESTAMP(3);

UPDATE "class_session"
SET "updatedAt" = CURRENT_TIMESTAMP
WHERE "updatedAt" IS NULL;

ALTER TABLE "class_session" ALTER COLUMN "updatedAt" SET NOT NULL;
